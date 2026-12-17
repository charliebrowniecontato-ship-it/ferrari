'use strict';
const app = document.getElementById('app');
const state = { user:null, projects:[], users:[], tab:'projects', filter:{ query:'', availability:'', visibility:'', promotion:false } };
const available = { available:'Disponível', unavailable:'Indisponível', sold_out:'Esgotado', unknown:'Sem informação' };
const visible = { published:'Publicado', draft:'Rascunho', archived:'Arquivado' };
const text = (s) => String(s ?? '');
const trim = (s) => text(s).trim();
const fold = (s) => text(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const slugify = (s) => fold(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90).replace(/-$/,'');
const errorText = (e) => e instanceof Error ? e.message : 'Não foi possível concluir a operação.';
function el(tag, attrs={}, ...children){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(v==null || v===false) continue;
    if(k==='class') n.className=v;
    else if(k==='value') n.value=v;
    else if(k==='checked') n.checked=!!v;
    else if(k==='onClick') n.addEventListener('click',v);
    else n.setAttribute(k,v===true?'':v);
  }
  for(const child of children.flat(Infinity)){
    if(child!=null && child!==false) n.append(child instanceof Node?child:document.createTextNode(text(child)));
  }
  return n;
}
const safePath = (value) => {
  if (!trim(value)) return '';
  try {
    const u=new URL(/^assets\//i.test(value)?'/'+value:value,location.origin);
    if(u.username || u.password) return '';
    if(u.origin===location.origin && /^(?:assets\/|\/(?!\/))/i.test(value)) return u.href;
    return u.protocol==='https:'?u.href:'';
  } catch { return ''; }
};
const button = (label, handler, type='button', cls='') => el('button',{type,class:'button '+cls,onClick:handler},label);
const notice = () => el('div',{class:'notice',role:'status','aria-live':'polite'});
const flash = (node,msg,error=false) => {node.textContent=msg;node.classList.toggle('error',error);};
const field = (label,node,hint) => el('label',{class:'field'},el('span',{},label),node,hint&&el('small',{},hint));
const input = (name,value='',attrs={}) => el('input',{name,value,...attrs});
const select = (name,options,value='') => {
  const n=el('select',{name},Object.entries(options).map(([k,v])=>el('option',{value:k},v)));n.value=value;return n;
};
const check = (name,label,checked=false) => el('label',{},el('input',{type:'checkbox',name,checked}),label);
const group = (...children) => el('div',{class:'form-grid'},children);
async function api(action,data){
  let response;
  try {
    response=await fetch('/api/gestao?action='+encodeURIComponent(action),{
      credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(data===undefined?{}:{'Content-Type':'application/json'})},
      ...(data===undefined?{}:{method:'POST',body:JSON.stringify(data)})
    });
  } catch { throw new Error('Sem conexão com o painel. Tente novamente.'); }
  let payload;try{payload=await response.json();}catch{payload={};}
  if(!response.ok) {
    const e=new Error(typeof payload.error==='string'?payload.error:response.status===503?'Painel temporariamente indisponível.':'Não foi possível concluir a operação.');
    e.status=response.status;throw e;
  }
  return payload;
}
function screen(content){app.replaceChildren(content);app.removeAttribute('aria-busy');}
function useForm(form,job,msg){
  form.addEventListener('submit',async(e)=>{
    e.preventDefault();if(form.dataset.busy==='true')return;
    const submit=form.querySelector('button[type=submit]');
    form.dataset.busy='true';if(submit)submit.disabled=true;flash(msg,'');
    try{await job(new FormData(form));}catch(err){flash(msg,errorText(err),true);msg.scrollIntoView({block:'nearest'});}
    finally{delete form.dataset.busy;if(submit)submit.disabled=false;}
  });
}
const loggedOut=()=>{state.user=null;state.projects=[];state.users=[];state.tab='projects';renderLogin();};
function renderLogin(err=''){
  const msg=notice(); if(err)flash(msg,err,true);
  const form=el('form',{class:'form'},msg,
    field('E-mail',input('email','',{type:'email',autocomplete:'username',required:true,maxlength:254})),
    field('Senha',input('password','',{type:'password',autocomplete:'current-password',required:true,maxlength:128})),
    button('Entrar',null,'submit','primary wide'));
  useForm(form,async(data)=>{
    const result=await api('login',{email:trim(data.get('email')),password:data.get('password')});
    state.user=result.user??(await api('me')).user;
    if(!state.user)throw new Error('Não foi possível iniciar a sessão.');
    await enter();
  },msg);
  screen(el('section',{class:'solo'},el('span',{class:'eyebrow'},'Acesso da equipe'),el('h1',{},'Gestão Ferrari'),
    el('p',{class:'intro'},'Entre com o e-mail e a senha fornecidos pelo administrador.'),form));
}
async function enter(){
  if(state.user.mustChangePassword)return renderPassword(true);
  await openTab('projects');
}
async function openTab(tab,feedback=''){
  if(!state.user)return loggedOut();
  if(state.user.mustChangePassword)return renderPassword(true);
  if(tab==='team'&&state.user.role!=='owner')tab='projects';
  state.tab=tab;
  if(tab==='password')return renderPassword(false);
  try {
    if(tab==='team')state.users=(await api('users')).users??[];
    else state.projects=(await api('list')).projects??[];
    return tab==='team'?renderTeam(feedback):renderProjects(feedback);
  } catch(e){
    if(e.status===401)return loggedOut();
    const msg=notice();flash(msg,errorText(e),true);
    screen(layout(el('section',{class:'panel'},msg,button('Tentar novamente',()=>openTab(tab)))));
  }
}
async function logout(){
  try{await api('logout',{});loggedOut();}
  catch(e){if(e.status===401)return loggedOut();const msg=notice();flash(msg,errorText(e),true);app.prepend(msg);}
}
function layout(content){
  const pages=[['projects','Empreendimentos'],...(state.user.role==='owner'?[['team','Equipe']]:[]),['password','Minha senha']];
  return el('div',{},el('div',{class:'heading'},
    el('div',{},el('span',{class:'eyebrow'},'Painel administrativo'),el('h1',{},'Gestão Ferrari'),
      el('p',{class:'intro'},'Olá, '+(state.user.name||state.user.email)+'.')),
    el('div',{class:'toolbar'},button('Sair',logout))),
    el('nav',{class:'tabs','aria-label':'Seções da gestão'},pages.map(([id,label])=>el('button',{
      type:'button',class:'tab','aria-current':state.tab===id?'page':null,onClick:()=>openTab(id)},label))),content);
}
function renderPassword(required){
  const msg=notice(), form=el('form',{class:'form'},msg,
    field('Senha atual',input('currentPassword','',{type:'password',autocomplete:'current-password',required:true,maxlength:128})),
    field('Nova senha',input('newPassword','',{type:'password',autocomplete:'new-password',required:true,minlength:12,maxlength:128}),
      'Use pelo menos 12 caracteres, com maiúscula, minúscula, número e símbolo.'),
    field('Confirme a nova senha',input('confirm','',{type:'password',autocomplete:'new-password',required:true,minlength:12,maxlength:128})),
    button('Salvar nova senha',null,'submit','primary'));
  useForm(form,async(data)=>{
    const currentPassword=data.get('currentPassword'),newPassword=data.get('newPassword');
    if(newPassword===currentPassword)throw new Error('Escolha uma senha diferente da atual.');
    if(newPassword!==data.get('confirm'))throw new Error('A confirmação não corresponde à nova senha.');
    if(!/[A-Z]/.test(newPassword)||!/[a-z]/.test(newPassword)||!/[0-9]/.test(newPassword)||!/[\W_]/.test(newPassword))
      throw new Error('Inclua maiúscula, minúscula, número e símbolo.');
    await api('password',{currentPassword,newPassword});
    form.reset();
    try{
      state.user=(await api('me')).user;
      if(!state.user)throw new Error();
      if(state.user.mustChangePassword)throw new Error('A troca não foi confirmada. Saia e entre com a nova senha.');
    }catch{loggedOut();renderLogin('Senha alterada. Entre novamente com a nova senha.');return;}
    await openTab('projects','Senha atualizada.');
  },msg);
  const panel=el('section',{class:required?'solo':'panel'},el('h2',{},required?'Crie sua nova senha':'Minha senha'),
    el('p',{class:'intro'},required?'Troque a senha temporária antes de acessar o painel.':'Altere sua senha de acesso ao painel.'),
    form,required&&el('p',{class:'remove-bottom'},button('Sair',logout)));
  screen(required?panel:layout(panel));
}
function card(project){
  const data=project.data??{}, source=data.image||data.facade, img=project.visibility!=='published'&&text(source).startsWith('/api/gestao?')?'':safePath(source);
  const label=available[project.availability]??available.unknown;
  const item=el('article',{class:'card'},el('div',{class:'card-body'},
    img&&el('img',{src:img,alt:'',loading:'lazy',width:68,height:58}),
    el('div',{},el('h3',{},data.name||project.slug),el('small',{},[data.neighborhood,data.city].filter(Boolean).join(' · ')))),
    el('div',{class:'row'},el('span',{class:'badge '+(project.availability==='available'?'good':project.availability==='sold_out'?'bad':'')},label),
      el('span',{class:'badge'},visible[project.visibility]??visible.published),project.promotion&&el('span',{class:'badge bad'},'Promoção')),
    el('div',{class:'actions'},button('Editar',()=>renderEditor(project)),
      project.visibility!=='archived'&&button('Arquivar',async (event)=>{
        if(!window.confirm('Arquivar '+(data.name||project.slug)+'? Ele ficará fora da vitrine pública.'))return;
        event.currentTarget.disabled=true;
        try{await api('save',{...project,visibility:'archived'});await openTab('projects','Empreendimento arquivado.');}
        catch(e){event.target.disabled=false;const msg=notice();flash(msg,errorText(e),true);item.prepend(msg);}
      },'button','danger')));
  return item;
}
function renderProjects(feedback){
  const msg=notice();if(feedback)flash(msg,feedback);
  const list=el('div',{class:'cards','aria-live':'polite'});
  const f=state.filter;
  const query=input('q',f.query,{type:'search',placeholder:'Nome, bairro ou cidade'});
  const a=select('availability',{'':'Todos os status',...available},f.availability);
  const v=select('visibility',{'':'Toda visibilidade',...visible},f.visibility);
  const promo=check('promotion','Só em promoção',f.promotion);
  const apply=()=>{
    Object.assign(f,{query:query.value,availability:a.value,visibility:v.value,promotion:promo.firstChild.checked});
    const q=fold(trim(f.query));
    const results=state.projects.filter(p=>{
      const d=p.data??{}, visibility=p.visibility||'published', availability=p.availability||'unknown';
      return (!q || fold([d.name,d.neighborhood,d.city,p.slug].join(' ')).includes(q)) &&
        (!f.availability || availability===f.availability) && (!f.visibility || visibility===f.visibility) &&
        (!f.promotion || p.promotion);
    });
    list.replaceChildren(...(results.length?results.map(card):[el('p',{class:'empty'},'Nenhum empreendimento com esses filtros.')]));
  };
  query.addEventListener('input',apply);for(const n of [a,v,promo])n.addEventListener('change',apply);apply();
  const publicOnes=state.projects.filter(p=>p.visibility==='published'||!p.visibility);
  const stats=el('div',{class:'stats'},[['Publicados',publicOnes.length],...['available','unavailable','sold_out'].map(k=>
    [{available:'Disponíveis',unavailable:'Indisponíveis',sold_out:'Esgotados'}[k],publicOnes.filter(p=>p.availability===k).length])]
    .map(([title,count])=>el('div',{class:'stat'},el('strong',{},count),el('span',{},title))));
  screen(layout(el('section',{},msg,
    el('div',{class:'heading'},el('div',{},el('h2',{},'Empreendimentos'),
      el('p',{class:'intro'},'Gerencie o que aparece na vitrine. Os indicadores contam empreendimentos publicados, não unidades.')),
      button('Adicionar empreendimento',()=>renderEditor(null),'button','primary')),
    stats,el('div',{class:'filters'},field('Buscar',query),field('Disponibilidade',a),field('Visibilidade',v),el('div',{class:'checks'},promo)),list)));
}
const isWebAsset=(value)=>{
  if(!value)return true;
  if(/^\/?assets\/[\w./%() -]+$/i.test(value)&&!value.includes('..'))return true;
  if(/^\/api\/gestao\?action=asset&key=[a-f0-9%-]+(?:\.(?:png|webp|jpe?g|pdf))$/i.test(value))return true;
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}
};
const imageMimes=['image/jpeg','image/png','image/webp'];
const pdfMimes=['application/pdf'];
const byteLimit = (mimes) => (mimes===pdfMimes?24:10)*1024*1024;
function assetField(name,label,value,mimes,msg,hint){
  const link=input(name,value,{maxlength:3072,placeholder:'https://… ou caminho do arquivo existente'});
  const picker=input('pick_'+name,'',{type:'file',accept:mimes.join(',')});
  const upload=button('Enviar arquivo',async()=>{
    const file=picker.files?.[0];
    if(!file){flash(msg,'Selecione um arquivo antes de enviar.',true);return;}
    if(!mimes.includes(file.type)||!file.size||file.size>byteLimit(mimes)){
      flash(msg,'Arquivo inválido. Use o formato indicado e até '+(mimes===pdfMimes?24:10)+' MB.',true);return;
    }
    upload.disabled=true;
    picker.dataset.uploading='true';flash(msg,'Enviando '+file.name+'…');
    try{
      const { uploadUrl,assetUrl }=await api('upload',{fileName:file.name,contentType:file.type,size:file.size});
      const target=new URL(uploadUrl,location.origin);
      if(target.protocol!=='https:'&&target.origin!==location.origin)throw new Error('Endereço de upload inválido.');
      if(!assetUrl||!isWebAsset(assetUrl))throw new Error('O servidor não retornou o endereço do arquivo.');
      const r=await fetch(target.href,{method:'PUT',headers:{'Content-Type':file.type,'x-upsert':'false'},body:file,
        credentials:'omit',referrerPolicy:'no-referrer'});
      if(!r.ok)throw new Error('O arquivo não foi anexado. Tente novamente.');
      link.value=assetUrl;picker.value='';flash(msg,'Arquivo anexado. Salve o empreendimento para concluir.');
    }catch(e){flash(msg,errorText(e),true);}
    finally{delete picker.dataset.uploading;upload.disabled=false;}
  });
  return el('div',{class:'form'},field(label,link,hint),
    el('div',{class:'file-row'},field('Ou selecionar arquivo',picker),upload));
}
function renderEditor(project){
  const prev=project?.data??{}, prevLinks=prev.links??{}, msg=notice();
  const galleryContainer=el('div',{class:'form'});let seq=0;
  const addPhoto=(item={})=>{
    const n=seq++;
    const row=el('div',{class:'panel form'},
      assetField('photo_'+n,'Foto da galeria',item.src??'',imageMimes,msg),
      field('Legenda',input('caption_'+n,item.caption??'',{maxlength:255})),
      el('div',{class:'actions'},button('Remover foto',()=>row.remove(),'button','danger')));
    row.dataset.galleryId=n;row.originalPhoto=item;galleryContainer.append(row);
  };
  (Array.isArray(prev.gallery)?prev.gallery:[]).forEach(addPhoto);
  const name=input('name',prev.name??'',{required:true,maxlength:180});
  const slug=input('slug',project?.slug??'',{required:true,maxlength:90,pattern:'[a-z0-9]+(-[a-z0-9]+)*',readonly:!!project});
  if(!project){
    slug.addEventListener('input',()=>slug.dataset.edited=slug.value?'yes':'');
    name.addEventListener('input',()=>{if(!slug.dataset.edited)slug.value=slugify(name.value);});
  }
  const basicKeys=['neighborhood','city','region','regionLabel','area','status','delivery','address','salesOffice','highlight','description','whatsapp','image','facade'];
  const controls={neighborhood:'Bairro',city:'Cidade',regionLabel:'Nome da região',area:'Área (m²)',delivery:'Previsão de entrega',address:'Endereço do empreendimento',salesOffice:'Endereço do plantão de vendas',highlight:'Destaque na vitrine'};
  const f=el('form',{class:'form'},msg,
    group(field('Nome do empreendimento',name),field('Endereço da página (slug)',slug,'Exemplo: vision-penha. Não muda depois de salvar.')),
    group(Object.entries(controls).map(([key,label])=>field(label,input(key,key==='city'&&!project?'São Paulo':prev[key]??'',{maxlength:240,required:['neighborhood','city'].includes(key)})))),
    group(field('Região',select('region',{sul:'Zona Sul',leste:'Zona Leste',oeste:'Zona Oeste',norte:'Zona Norte',jundiai:'Jundiaí',outra:'Outra'},prev.region??'outra')),
      field('Fase da obra',select('status',Object.fromEntries(['Lançamento','Em obras','Pronto para morar','Entregue'].map(k=>[k,k])),prev.status??'Lançamento'))),
    group(field('Dormitórios',input('beds',(prev.beds??[]).join(', '),{maxlength:70,placeholder:'Ex.: 1, 2, 3'})),
      field('WhatsApp comercial',input('whatsapp',prev.whatsapp??'',{type:'tel',maxlength:35,placeholder:'Ex.: 55 11 95490-9531'}),'Se vazio, usa o contato padrão do site.')),
    !project?.base_slug&&field('Preço inicial (R$)',input('fromPrice',prev.fromPrice??'',{type:'number',min:'1',max:'1000000000',step:'0.01',inputmode:'decimal',placeholder:'Opcional'}),'Deixe em branco para mostrar preço sob consulta.'),
    field('Descrição',el('textarea',{name:'description',maxlength:3500},prev.description??'')),
    field('Comodidades e diferenciais',el('textarea',{name:'amenities',maxlength:3500},(prev.amenities??[]).join('\n')),'Digite um por linha.'),
    el('div',{class:'section'},el('h3',{},'Fotos, PDF e links'),
      group(assetField('image','Imagem principal',prev.image??'',imageMimes,msg,'JPEG, PNG ou WebP até 10 MB.'),
      assetField('facade','Foto da fachada',prev.facade??'',imageMimes,msg,'JPEG, PNG ou WebP até 10 MB.')),
      assetField('book','Book do empreendimento (PDF)',prevLinks.book??'',pdfMimes,msg,'PDF de até 24 MB.'),
      group(field('Tour digital',input('tour',prevLinks.tour??'',{maxlength:3072,placeholder:'https://…'})),
        field('Pasta de imagens',input('imagens',prevLinks.imagens??'',{maxlength:3072,placeholder:'https://…'})),
        field('Link do mapa',input('map',prevLinks.map??'',{maxlength:3072,placeholder:'https://…'}))),
      galleryContainer,el('div',{},button('Adicionar foto à galeria',()=>addPhoto()))),
    el('div',{class:'section'},el('h3',{},'Publicação'),
      group(field('Disponibilidade',select('availability',available,project?.availability??'unknown')),
        field('Visibilidade',select('visibility',visible,project?.visibility??'draft'))),
      el('div',{class:'checks'},check('promotion','Destacar como promoção',project?.promotion??false))),
    el('div',{class:'actions'},button('Cancelar',()=>openTab('projects')),button('Salvar empreendimento',null,'submit','primary'))
  );
  useForm(f,async(form)=>{
    if([...f.querySelectorAll('input[type=file]')].some(n=>n.files?.length||n.dataset.uploading==='true'))
      throw new Error('Clique em Enviar arquivo para concluir os anexos, ou desmarque o arquivo.');
    const data={...prev,name:trim(form.get('name')),links:{...prevLinks}};
    if(!data.name)throw new Error('Informe o nome do empreendimento.');
    for(const k of basicKeys)data[k]=trim(form.get(k));
    if(data.whatsapp){
      if(!/^[+()\s\d-]+$/.test(data.whatsapp))throw new Error('Digite o WhatsApp com DDD e somente números.');
      data.whatsapp=data.whatsapp.replace(/\D/g,'');
      if(data.whatsapp.length===10||data.whatsapp.length===11)data.whatsapp='55'+data.whatsapp;
      if(!/^55\d{10,11}$/.test(data.whatsapp))throw new Error('Digite um WhatsApp válido com DDI e DDD.');
    }
    const beds=trim(form.get('beds'));
    if(beds&&(!/^\d{1,2}(?:[\s,;]+\d{1,2})*$/.test(beds)||beds.split(/[\s,;]+/).map(Number).some(n=>n<1||n>12)))throw new Error('Informe os dormitórios como números separados por vírgula.');
    data.beds=beds?[...new Set(beds.split(/[\s,;]+/).map(Number))]:[];
    if(!project?.base_slug){
      const price=Number(form.get('fromPrice'));
      if(price>0&&price<=1e9)data.fromPrice=price;else delete data.fromPrice;
    }
    data.amenities=text(form.get('amenities')).split(/\r?\n/).map(trim).filter(Boolean);
    for(const k of ['book','tour','imagens','map'])data.links[k]=trim(form.get(k));
    if(data.image!==text(prev.image))delete data.responsive;
    data.gallery=[...galleryContainer.children].map(row=>{
      const n=row.dataset.galleryId, src=trim(form.get('photo_'+n)),caption=trim(form.get('caption_'+n));
      if(!src&&caption)throw new Error('Anexe a imagem de uma foto da galeria ou remova a legenda.');
      return {...(src===row.originalPhoto?.src?row.originalPhoto:{}),src,caption};
    }).filter(photo=>photo.src);
    const assets=[data.image,data.facade,...data.gallery.map(x=>x.src),...['book','tour','imagens','map'].map(k=>data.links[k])];
    if(!assets.every(isWebAsset))throw new Error('Use links HTTPS ou caminhos válidos de arquivos existentes.');
    const slugValue=trim(form.get('slug'));
    if(!project&&state.projects.some(p=>p.slug===slugValue))throw new Error('Já existe um empreendimento com esse endereço. Escolha outro slug.');
    const visibility=trim(form.get('visibility'));
    if(visibility==='published'&&!data.image)throw new Error('Anexe uma imagem principal para publicar.');
    if(form.has('promotion')&&form.get('availability')!=='available')throw new Error('Marque o empreendimento como disponível antes de destacar como promoção.');
    if(visibility==='published'&&project?.visibility!=='published'&&!window.confirm('Publicar '+data.name+' na vitrine pública?'))return;
    if(visibility==='archived'&&project?.visibility!=='archived'&&!window.confirm('Arquivar '+data.name+' e retirar da vitrine pública?'))return;
    await api('save',{
      slug:slugValue,base_slug:project?.base_slug??null,visibility,availability:trim(form.get('availability')),
      promotion:form.has('promotion'),data
    });
    await openTab('projects',visibility==='published'?'Empreendimento publicado.':visibility==='archived'?'Empreendimento arquivado.':'Rascunho salvo.');
  },msg);
  f.addEventListener('submit',()=>{setTimeout(()=>{if(msg.textContent)msg.scrollIntoView({block:'nearest'});},0);});
  screen(layout(el('section',{class:'panel'},el('h2',{},project?'Editar empreendimento':'Novo empreendimento'),f)));
  window.scrollTo(0,0);
}
function renderTeam(feedback='',temporary=''){
  const msg=notice();if(feedback)flash(msg,feedback);
  const secrets=el('div',{class:'secret',hidden:!temporary,role:'status'});
  if(temporary) {
    const code=el('code',{},temporary);
    secrets.append(el('strong',{},'Senha temporária'),code,
      el('p',{},'Compartilhe em um canal privado. A pessoa precisa trocar a senha no primeiro acesso. Ela não aparecerá novamente.'),
      el('div',{class:'actions'},button('Copiar senha',async()=>{
        try{await navigator.clipboard.writeText(code.textContent);flash(msg,'Senha copiada.');}
        catch{flash(msg,'Selecione a senha e copie manualmente.',true);}
      }),button('Ocultar senha',()=>{code.textContent='';secrets.replaceChildren();secrets.hidden=true;})));
  }
  const fname=input('name','',{maxlength:150,required:true,autocomplete:'off'});
  const femail=input('email','',{type:'email',maxlength:254,required:true,autocomplete:'off'});
  const form=el('form',{class:'form'},group(field('Nome',fname),field('E-mail de acesso',femail)),
    el('div',{},button('Adicionar pessoa',null,'submit','primary')));
  const change=async (body,label)=>{
    const {temporaryPassword}=await api('users',body);
    try{state.users=(await api('users')).users??[];}
    catch{renderTeam(label+' A lista não pôde ser atualizada.',temporaryPassword);return;}
    renderTeam(label,temporaryPassword);
  };
  useForm(form,async(d)=>{
    const name=trim(d.get('name')), email=trim(d.get('email'));
    if(!name||!email)throw new Error('Informe o nome e o e-mail.');
    await change({name,email,role:'editor',action:'create'},'Acesso criado.');
  },msg);
  const members=state.users.map(u=>{
    const member=el('div',{class:'member'},el('div',{},el('h3',{},u.name||u.email),el('small',{},u.email),
      el('div',{class:'row'},el('span',{class:'badge'},u.role==='owner'?'Proprietário':'Editor'),
        el('span',{class:'badge '+(u.active?'good':'bad')},u.active?'Ativo':'Desativado'))));
    if(u.role!=='owner'){
      const update=(kind,question,label)=>async(e)=>{
        if(!window.confirm(question+' '+u.email+'?'))return;
        const control=e.currentTarget;control.disabled=true;
        try{await change({id:u.id,action:kind},label);}catch(err){flash(msg,errorText(err),true);msg.scrollIntoView({block:'nearest'});}
        finally{control.disabled=false;}
      };
      member.append(el('div',{class:'actions'},
        u.active&&button('Reiniciar senha',update('reset','Gerar nova senha temporária para','Nova senha temporária gerada.')),
        button(u.active?'Desativar':'Reativar',u.active?update('disable','Desativar o acesso de','Acesso desativado.'):
          update('enable','Reativar o acesso de','Acesso reativado.'),'button',u.active?'danger':'')));
    }
    return member;
  });
  screen(layout(el('section',{class:'panel form'},el('h2',{},'Equipe'),
    el('p',{class:'intro'},'Edite os acessos da sua equipe. Editores gerenciam empreendimentos, mas não podem adicionar pessoas.'),
    msg,secrets,form,
    el('div',{class:'section'},el('h3',{},'Pessoas com acesso'),members.length?members:el('p',{class:'empty'},'Nenhum acesso listado.')))));
}
(async()=>{try{state.user=(await api('me')).user;if(state.user)await enter();else renderLogin();}
catch(e){renderLogin(e.status===401?'':errorText(e));}})();
