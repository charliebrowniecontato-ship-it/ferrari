create extension if not exists pgcrypto with schema extensions;

create table public.ferrari_members (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  name text not null,
  role text not null check (role in ('owner','editor')),
  active boolean not null default true,
  must_change_password boolean not null default true,
  reject_before bigint not null default 0
);
create unique index ferrari_one_owner on public.ferrari_members ((role)) where role = 'owner';

create table public.ferrari_catalog (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 90),
  base_slug text unique,
  visibility text not null check (visibility in ('draft','published','archived')),
  availability text not null check (availability in ('available','unavailable','sold_out','unknown')),
  promotion boolean not null default false,
  data jsonb not null check (jsonb_typeof(data)='object'),
  updated_at timestamptz not null default now(),
  updated_by uuid not null references public.ferrari_members(id)
);
create table public.ferrari_login_limits (
  identifier text primary key,
  opens_at timestamptz not null,
  attempts integer not null
);
create table public.ferrari_bootstrap (
  id boolean primary key default true check (id),
  secret_hash text not null,
  expires_at timestamptz not null
);
alter table public.ferrari_members enable row level security;
alter table public.ferrari_catalog enable row level security;
alter table public.ferrari_login_limits enable row level security;
alter table public.ferrari_bootstrap enable row level security;
revoke all on public.ferrari_members,public.ferrari_catalog,public.ferrari_login_limits,public.ferrari_bootstrap from anon, authenticated;
grant select, insert, update, delete on public.ferrari_members,public.ferrari_catalog,public.ferrari_login_limits,public.ferrari_bootstrap to service_role;

create function public.ferrari_block_registration() returns trigger language plpgsql set search_path='' as $$
begin
  if coalesce(new.raw_app_meta_data->>'ferrari_provisioned','') <> 'yes' then
    raise exception 'Cadastro público não disponível.';
  end if;
  return new;
end; $$;
revoke all on function public.ferrari_block_registration() from public, anon, authenticated;
create trigger ferrari_enforce_provisioned_auth before insert on auth.users
for each row execute function public.ferrari_block_registration();

create function public.ferrari_allow_login(p_email text) returns boolean
language plpgsql set search_path='' as $$
declare n integer;
begin
  delete from public.ferrari_login_limits where opens_at < now() - interval '1 day';
  insert into public.ferrari_login_limits as lim(identifier,opens_at,attempts)
  values (encode(extensions.digest(p_email,'sha256'),'hex'),now(),1)
  on conflict(identifier) do update set
    attempts=case when lim.opens_at < now() - interval '15 minutes' then 1 else least(100,lim.attempts+1) end,
    opens_at=case when lim.opens_at < now() - interval '15 minutes' then now() else lim.opens_at end
  returning attempts into n;
  return n <= 12;
end; $$;
revoke all on function public.ferrari_allow_login(text) from public, anon, authenticated;
grant execute on function public.ferrari_allow_login(text) to service_role;

create function public.ferrari_claim_bootstrap(p_secret text) returns boolean
language sql set search_path='' as $$
  with claimed as (
    delete from public.ferrari_bootstrap
    where id and expires_at > now()
      and secret_hash=encode(extensions.digest(p_secret,'sha256'),'hex')
    returning id
  )
  select exists(select 1 from claimed);
$$;
revoke all on function public.ferrari_claim_bootstrap(text) from public, anon, authenticated;
grant execute on function public.ferrari_claim_bootstrap(text) to service_role;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('ferrari-material','ferrari-material',false,25165824,array['image/jpeg','image/png','image/webp','application/pdf']);
