import { createClient } from "npm:@supabase/supabase-js@2.98.0";

const env = (key: string) => Deno.env.get(key)!;
const url = env("SUPABASE_URL");
const opts = {auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}};
const db = createClient(url,env("SUPABASE_SERVICE_ROLE_KEY"),opts);
const auth = () => createClient(url,env("SUPABASE_ANON_KEY"),opts).auth;
const material = db.storage.from("ferrari-material");
const S = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const assetPattern = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:jpg|png|webp|pdf)$/i;
const basenames = new Set(["line-praca","mob-barra","origem","mob-campo","iconico","line-parada","serena","villagio","view","nostro","vision","altus","sinfonia","atlas"]);
const format = { "image/png":"png","image/jpeg":"jpg","image/webp":"webp","application/pdf":"pdf" };
const visibleMember = (m:any) => ({id:m.id,email:m.email,name:m.name,role:m.role,active:m.active,mustChangePassword:m.must_change_password});
const j = (d:unknown,status=200) => new Response(JSON.stringify(d),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const jerr = (error:string,status=400) => j({error},status);
const fail = (message="Não foi possível concluir. Tente novamente.",status=500) => jerr(message,status);
function clean(v:unknown,max=200){return typeof v==="string" ? v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g,"").trim().slice(0,max) : "";}
const emailOf = (x:unknown) => clean(x,254).toLowerCase();
const isEmail = (x:string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const strong = (x:unknown):x is string => typeof x==="string" && x.length>=12 && x.length<=128 && /[a-z]/.test(x) && /[A-Z]/.test(x) && /\d/.test(x);
const tokenParts = (s:string) => { try {const x=s.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");return JSON.parse(atob(x.padEnd(Math.ceil(x.length/4)*4,"=")));} catch {return {}; } };
function appAsset(path:string) {
  try {
    const x=new URL(path,"https://ferrariassessoria.com");
    const key=x.searchParams.get("key");
    return x.pathname==="/api/gestao" && x.searchParams.get("action")==="asset" && key && assetPattern.test(key) ? key : null;
  } catch { return null; }
}
function link(x:unknown,local=false) {
  const v=clean(x,1600);
  if (!v) return "";
  if (local && v.startsWith("/") && appAsset(v)) return "/api/gestao?action=asset&key="+encodeURIComponent(appAsset(v)!);
  if (local && /^\/?assets\/[\w./%() -]+$/i.test(v) && !v.includes("..")) return v.startsWith("/")?v:"/"+v;
  try {const u = new URL(v);return u.protocol==="https:"&&!u.username&&!u.password ? u.href : "";} catch { return ""; }
}
function mediaPaths(data:any){
  return [data?.image,data?.facade,data?.links?.book,...(Array.isArray(data?.gallery)?data.gallery.map((x:any)=>x?.src):[])].filter(x=>typeof x==="string").map(x=>appAsset(x)).filter(Boolean);
}
function rowFrom(b:any,member:any){
  const slug=clean(b.slug,100);
  const base=b.base_slug===slug && basenames.has(slug)?slug:null;
  if (!S.test(slug)||slug.length>90||(basenames.has(slug)&&!base))return null;
  if (!["draft","published","archived"].includes(b.visibility)||!["available","unavailable","sold_out","unknown"].includes(b.availability))return null;
  const x=b.data;
  if(!x||typeof x!=="object"||Array.isArray(x))return null;
  const data:any={id:slug};
  for(const k of ["name","neighborhood","city","region","regionLabel","area","status","delivery","address","salesOffice","highlight","description","areaNote","contentReference"]){
    data[k]=clean(x[k],k==="description"?3500:300);
  }
  if(!data.name || !data.city || !data.neighborhood) return null;
  if(!["sul","leste","oeste","norte","jundiai","outra"].includes(data.region))data.region="outra";
  if(!["Lançamento","Em obras","Pronto para morar","Entregue"].includes(data.status))data.status="Lançamento";
  data.beds = Array.isArray(x.beds)?[...new Set(x.beds.map(Number).filter((n:number)=>Number.isInteger(n)&&n>0&&n<=12))].sort((a:any,b:any)=>a-b):[];
  data.amenities=Array.isArray(x.amenities)? x.amenities.slice(0,35).map((t:unknown)=>clean(t,100)).filter(Boolean):[];
  const price=Number(x.fromPrice);
  if(!base&&Number.isFinite(price)&&price>0&&price<=1e9)data.fromPrice=Math.round(price*100)/100;
  data.whatsapp=clean(x.whatsapp,60).replace(/\D/g,"");
  if(data.whatsapp.length===10||data.whatsapp.length===11)data.whatsapp="55"+data.whatsapp;
  if(data.whatsapp && !/^55\d{10,11}$/.test(data.whatsapp))return null;
  data.image=link(x.image,true);
  data.facade=link(x.facade,true) || data.image;
  data.gallery=Array.isArray(x.gallery)? x.gallery.slice(0,35).map((g:any)=>({src:link(g?.src,true),caption:clean(g?.caption,160),width:Math.min(10000,Math.max(1,Number(g?.width)||1200)),height:Math.min(10000,Math.max(1,Number(g?.height)||800)),type:g?.type==="plan"?"plan":"image"})).filter((g:any)=>g.src):[];
  data.responsive=Array.isArray(x.responsive)?x.responsive.slice(0,10).map((a:any)=>({src:link(a?.src,true),width:Number(a?.width)})).filter((a:any)=>a.src&&Number.isInteger(a.width)&&a.width>0&&a.width<=10000):[];
  data.links={book:link(x.links?.book,true),tour:link(x.links?.tour),imagens:link(x.links?.imagens),map:link(x.links?.map),book_drive:link(x.links?.book_drive)};
  if(b.visibility==="published"&&!data.image)return null;
  return {slug,base_slug:base,visibility:b.visibility,availability:b.availability,promotion:b.promotion===true&&b.availability==="available",data,updated_by:member.id,updated_at:new Date().toISOString()};
}
async function addPerson(email:string,name:string,role:string,password:string) {
  const id=crypto.randomUUID();
  const reserved=await db.from("ferrari_provisioned_ids").insert({id,email});
  if(reserved.error) return null;
  const created=await db.auth.admin.createUser({id,email,password,email_confirm:true,app_metadata:{ferrari_provisioned:"yes"}} as any);
  if(created.error || !created.data.user) return null;
  const saved=await db.from("ferrari_members").insert({id:created.data.user.id,email,name,role});
  if(saved.error){await db.auth.admin.deleteUser(created.data.user.id);return null;}
  return created.data.user.id;
}
function makePassword(){
  return "Fe4!"+Array.from(crypto.getRandomValues(new Uint8Array(18))).map(v=>v.toString(16).padStart(2,"0")).join("");
}
async function getSession(req:Request){
  let tok=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"")||"";
  const refresh=req.headers.get("x-ferrari-refresh");
  let session=null, provider=auth();
  let user=tok?(await provider.getUser(tok)).data.user:null;
  if(!user&&refresh){
    const replacement=await provider.refreshSession({refresh_token:refresh});
    user=replacement.data.user;session=replacement.data.session;
    if(session)tok=session.access_token;
  }
  if(!user)return {tok,session,member:null};
  const {data:member}=await db.from("ferrari_members").select("*").eq("id",user.id).maybeSingle();
  const age=tokenParts(tok).iat;
  if(!member || !member.active || !Number.isFinite(age) || age < member.reject_before) return {tok,session:null,member:null};
  return {tok,session,member};
}

Deno.serve(async req=>{
 try {
  const params=new URL(req.url).searchParams;
  const action=params.get("action");
  const get=req.method==="GET";
  if (!get && req.method!=="POST") return jerr("Método não permitido.",405);
  if (action==="public"&&get){
    const {data,error}=await db.from("ferrari_catalog").select("slug,base_slug,visibility,availability,promotion,data").in("visibility",["published","archived"]).order("updated_at",{ascending:false}).limit(301);
    if (error)return fail();
    return j({projects:(data||[]).map(x=>x.visibility==="published"?x:{slug:x.slug,base_slug:x.base_slug,visibility:x.visibility})});
  }
  if (action==="asset"&&get){
    const key=params.get("key")||"";
    if(!assetPattern.test(key))return jerr("Arquivo não encontrado.",404);
    const {data,error}=await db.from("ferrari_catalog").select("data").eq("visibility","published").limit(301);
    if(error || !data?.some(r=>mediaPaths(r.data).includes(key)))return jerr("Arquivo não encontrado.",404);
    const signed=await material.createSignedUrl(key,180);
    return signed.error?jerr("Arquivo não encontrado.",404):j({signedUrl:signed.data.signedUrl});
  }
  const raw=get?"{}":await req.text();
  if(raw.length>120000)return jerr("Dados muito grandes.",413);
  let b:any;try{b=JSON.parse(raw);}catch{return jerr("Dados inválidos.");}
  if(!b||typeof b!=="object"||Array.isArray(b))return jerr("Dados inválidos.");
  if(action==="bootstrap"&&!get){
    const email=emailOf(b.email);
    const secret=clean(b.secret,200);
    if(secret.length<40||!isEmail(email)||!strong(b.password)||!clean(b.name))return jerr("Configuração inválida.");
    const {data:claimed}=await db.rpc("ferrari_claim_bootstrap",{p_secret:secret});
    if(!claimed)return jerr("Operação não autorizada.",403);
    return await addPerson(email,clean(b.name),"owner",b.password)?j({ok:true}):fail();
  }
  if(action==="login"&&!get){
    const email=emailOf(b.email);
    if(!isEmail(email)||typeof b.password!=="string"||b.password.length>128)return jerr("E-mail ou senha incorretos.",401);
    const {data:allowed,error}=await db.rpc("ferrari_allow_login",{p_email:email});
    if(error)return fail();
    if(!allowed)return jerr("Muitas tentativas. Aguarde alguns minutos.",429);
    const login=await auth().signInWithPassword({email,password:b.password});
    if(login.error||!login.data.user||!login.data.session)return jerr("E-mail ou senha incorretos.",401);
    const {data:member}=await db.from("ferrari_members").select("*").eq("id",login.data.user.id).maybeSingle();
    if(!member||!member.active)return jerr("E-mail ou senha incorretos.",401);
    return j({user:visibleMember(member),session:login.data.session});
  }
  if(action==="logout"&&!get){
    const access=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"");
    if(access)await db.auth.admin.signOut(access,"local");
    return j({ok:true});
  }
  const {tok,session,member}=await getSession(req);
  if(!member)return jerr("Entre para continuar.",401);
  const out=(x:any)=>j({...x,...(session?{session}:{})});
  if(action==="me"&&get)return out({user:visibleMember(member)});
  if(action==="password"&&!get){
    if(!strong(b.newPassword)||typeof b.currentPassword!=="string"||b.currentPassword===b.newPassword)return jerr("Use uma nova senha com pelo menos 12 caracteres, maiúscula, minúscula e número.");
    const checked=await auth().signInWithPassword({email:member.email,password:b.currentPassword});
    if(checked.error)return jerr("Senha atual incorreta.");
    const changed=await db.auth.admin.updateUserById(member.id,{password:b.newPassword});
    if(changed.error)return fail("Não foi possível alterar a senha.");
    await db.auth.admin.signOut(tok,"global");
    const since=Math.floor(Date.now()/1000);
    const saved=await db.from("ferrari_members").update({must_change_password:false,reject_before:since}).eq("id",member.id);
    if(saved.error)return fail();
    const next=await auth().signInWithPassword({email:member.email,password:b.newPassword});
    if(next.error||!next.data.session)return jerr("Senha alterada. Entre novamente.",401);
    return j({user:visibleMember({...member,must_change_password:false}),session:next.data.session});
  }
  if(member.must_change_password)return jerr("Altere sua senha temporária antes de continuar.",403);
  if(action==="list"&&get){
    const {data,error}=await db.from("ferrari_catalog").select("slug,base_slug,visibility,availability,promotion,data").order("updated_at",{ascending:false}).limit(301);
    return error?fail():out({projects:data});
  }
  if(action==="save"&&!get){
    const row=rowFrom(b,member);
    if(!row)return jerr("Revise nome, bairro, cidade, WhatsApp e foto de capa antes de salvar.");
    const prev=await db.from("ferrari_catalog").select("data").eq("slug",row.slug).maybeSingle();
    if(prev.error)return fail();
    const prior=new Set(mediaPaths(prev.data?.data));
    for(const path of mediaPaths(row.data)){
      if(!prior.has(path)&&!path!.startsWith(member.id+"/"))return jerr("Anexo não pertence a este envio.",403);
      if(!prior.has(path)){
        const [folder,file]=path!.split("/");
        const {data:files,error}=await material.list(folder,{search:file,limit:5});
        if(error||!files?.some(x=>x.name===file))return jerr("Um anexo ainda não chegou. Envie o arquivo novamente.");
      }
    }
    if(!prev.data){
      const {count,error}=await db.from("ferrari_catalog").select("slug",{count:"exact",head:true});
      if(error || (count??0)>=300)return jerr("Limite de empreendimentos atingido.");
    }
    const {error}=await db.from("ferrari_catalog").upsert(row,{onConflict:"slug"});
    return error?fail():out({ok:true});
  }
  if(action==="upload"&&!get){
    const type=clean(b.contentType,50) as keyof typeof format;
    if(!Object.hasOwn(format,type)||!Number.isInteger(b.size)||b.size<=0||b.size>(type==="application/pdf"?24:10)*1024*1024)return jerr("Envie PDF de até 24 MB ou foto JPG, PNG ou WebP de até 10 MB.");
    const key=member.id+"/"+crypto.randomUUID()+"."+format[type];
    const signed=await material.createSignedUploadUrl(key);
    return signed.error?fail("Não foi possível iniciar o envio."):out({uploadUrl:signed.data.signedUrl,key});
  }
  if(action==="users"){
    if(member.role!=="owner")return jerr("Somente o proprietário gerencia a equipe.",403);
    if(get){
      const {data,error}=await db.from("ferrari_members").select("id,email,name,role,active,must_change_password").order("name");
      return error?fail():out({users:data?.map(visibleMember)});
    }
    if(b.action==="create"){
      const email=emailOf(b.email), name=clean(b.name);
      if(!isEmail(email)||!name||b.role!=="editor")return jerr("Informe nome e e-mail válidos.");
      const {count}=await db.from("ferrari_members").select("id",{count:"exact",head:true});
      if((count??50)>=30)return jerr("Limite de contas atingido.");
      const temporaryPassword=makePassword();
      return await addPerson(email,name,"editor",temporaryPassword)?out({temporaryPassword}):jerr("Não foi possível criar a conta. Confira se o e-mail já está cadastrado.");
    }
    if(!uid.test(b.id||""))return jerr("Conta inválida.");
    const {data:target}=await db.from("ferrari_members").select("id,active").eq("id",b.id).eq("role","editor").maybeSingle();
    if(!target)return jerr("Conta não encontrada.",404);
    if(b.action==="disable"||b.action==="enable"){
      const {error}=await db.from("ferrari_members").update({active:b.action==="enable",reject_before:Math.floor(Date.now()/1000)+1}).eq("id",target.id);
      return error?fail():out({ok:true});
    }
    if(b.action==="reset"){
      const temporaryPassword=makePassword();
      const stamp=Math.floor(Date.now()/1000)+1;
      const freeze=await db.from("ferrari_members").update({must_change_password:true,reject_before:stamp}).eq("id",target.id);
      if(freeze.error)return fail();
      const changed=await db.auth.admin.updateUserById(target.id,{password:temporaryPassword});
      return changed.error?fail():out({temporaryPassword});
    }
  }
  return jerr("Operação não encontrada.",404);
 }catch{ return fail(); }
});
