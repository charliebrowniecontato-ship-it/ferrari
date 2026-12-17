import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const configured=process.env.FERRARI_DASHBOARD_URL;
const endpoint=configured || 'https://xxojbplmsbhiboxcmjdh.supabase.co/functions/v1/ferrari-dashboard';
const allowed=new Set(['public','asset','me','list','users','login','logout','save','password','upload']);
const cookies=(req)=>Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=').map(part=>part.trim())).filter(([k,v])=>k&&v));
const cookie=(name,v,age)=>name+'='+v+'; Max-Age='+age+'; Path=/api/gestao; HttpOnly; Secure; SameSite=Strict';
const frontendHost=req=> String(req.headers.host||'').toLowerCase();
const assetPublic=key=>'/api/gestao?action=asset&key='+encodeURIComponent(key);
let base;
function catalog() {
  if (!base) base=JSON.parse(fs.readFileSync(fileURLToPath(new URL('../dist/properties.json',import.meta.url)),'utf8'));
  return base;
}
function result(res,status,payload){return res.status(status).json(payload);}
export default async function handler(req,res){
  const action=String(req.query?.action||'');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  if (!allowed.has(action)) return result(res,404,{error:'Operação não encontrada.'});
  const isGet=req.method==='GET';
  const isPublic=action==='public'||action==='asset';
  const getOnly=['public','asset','me','list'].includes(action);
  if ((!isGet&&req.method!=='POST') || (getOnly&&!isGet) || (isGet&&!getOnly&&action!=='users')) return result(res,405,{error:'Método não permitido.'});
  if(!isGet){
    const origin=req.headers.origin;
    try{if(!origin||new URL(origin).protocol!=='https:'||new URL(origin).host.toLowerCase()!==frontendHost(req)) throw new Error();}
    catch{return result(res,403,{error:'Origem não autorizada.'});}
    if(!String(req.headers['content-type']||'').startsWith('application/json')) return result(res,415,{error:'Formato não aceito.'});
  }
  const client=cookies(req);
  if(action==='logout'&&!client.ferrari_at&&!client.ferrari_rt){
    res.setHeader('Set-Cookie',[cookie('ferrari_at','',0),cookie('ferrari_rt','',0)]);
    return result(res,200,{ok:true});
  }
  const payload=isGet?{}:req.body||{};
  if(JSON.stringify(payload).length>120000)return result(res,413,{error:'Dados muito grandes.'});
  try {
    const u=new URL(endpoint);u.searchParams.set('action',action);
    if(action==='asset')u.searchParams.set('key',String(req.query.key||''));
    const headers={'Content-Type':'application/json'};
    if(!isPublic&&client.ferrari_at)headers.Authorization='Bearer '+client.ferrari_at;
    if(!isPublic&&client.ferrari_rt)headers['X-Ferrari-Refresh']=client.ferrari_rt;
    const edge=await fetch(u,{method:isGet?'GET':'POST',headers,body:isGet?undefined:JSON.stringify(payload),signal:AbortSignal.timeout(isPublic?2400:16000),redirect:'manual'});
    const data=await edge.json();
    if (data.session && !isPublic){
      res.setHeader('Set-Cookie',[cookie('ferrari_at',data.session.access_token,Math.min(3600,Number(data.session.expires_in)||3600)),cookie('ferrari_rt',data.session.refresh_token,60*60*24*7)]);
      delete data.session;
    }
    if(action==='logout'||(!isPublic&&edge.status===401))res.setHeader('Set-Cookie',[cookie('ferrari_at','',0),cookie('ferrari_rt','',0)]);
    if(edge.ok&&action==='asset'){
      const signed=new URL(data.signedUrl);
      if(signed.protocol!=='https:'||signed.host!==u.host||!signed.pathname.startsWith('/storage/v1/object/sign/ferrari-material/'))return result(res,502,{error:'Arquivo indisponível.'});
      return res.redirect(302,signed.toString());
    }
    if(edge.ok&&action==='public')res.setHeader('Cache-Control','public, max-age=0, s-maxage=30, stale-while-revalidate=30');
    if(edge.ok&&action==='upload')data.assetUrl=assetPublic(data.key);
    if(edge.ok&&action==='list'){
      const projects=Array.isArray(data.projects)?data.projects:[];
      const taken=new Set(projects.map(p=>p.base_slug||p.slug));
      const current=catalog().filter(p=>!taken.has(p.id)).map(p=>({slug:p.id,base_slug:p.id,visibility:'published',availability:'unknown',promotion:false,data:p}));
      data.projects=[...projects,...current];
    }
    return result(res,edge.status,data);
  } catch {
    if(action==='logout')res.setHeader('Set-Cookie',[cookie('ferrari_at','',0),cookie('ferrari_rt','',0)]);
    if (action==='public') return result(res,200,{projects:[],fallback:true});
    return result(res,503,{error:'Gestão temporariamente indisponível. Tente novamente.'});
  }
}
