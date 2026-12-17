create table if not exists public.ferrari_provisioned_ids (
  id uuid primary key,
  email text not null,
  expires_at timestamptz not null default now()+interval '3 minutes',
  claimed boolean not null default false
);
alter table public.ferrari_provisioned_ids enable row level security;
revoke all on public.ferrari_provisioned_ids from anon,authenticated;
grant select,insert on public.ferrari_provisioned_ids to service_role;
create or replace function public.ferrari_block_registration() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update public.ferrari_provisioned_ids
    set claimed=true
    where id=new.id and email=lower(new.email) and not claimed and expires_at>now();
  if not found then raise exception 'Cadastro público não disponível.'; end if;
  return new;
end; $$;
