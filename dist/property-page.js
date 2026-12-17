'use strict';
window.FerrariUI?.init({page:true});
const inventorySection=document.querySelector('[data-inventory-property]');
if(inventorySection){
 const inventoryUI=window.FerrariInventory;
 const content=inventorySection.querySelector('[data-inventory-content]');
 inventoryUI.load().then(inventory=>{
  const entry=inventory[inventorySection.dataset.inventoryProperty];
  content.innerHTML=inventoryUI.optionsHTML(entry);
  if(entry?.delivery){
   const delivered=entry.delivery==='Entregue';
   const label=document.querySelector('[data-delivery-label]');
   if(label)label.textContent=delivered?'Fase':'Previsão informada';
   const delivery=document.querySelector('[data-delivery-value]');
   if(delivery)delivery.textContent=entry.delivery;
   if(delivered&&label)document.querySelector('.detail-status').textContent='Pronto para morar';
  }
  const related=document.querySelector('.related-section');
  if(!related)return;
  const cards=[...related.querySelectorAll('[data-project-id]')];
  cards.forEach(card=>card.hidden=!Object.hasOwn(inventory,card.dataset.projectId));
  related.hidden=cards.every(card=>card.hidden);
 }).catch(()=>{content.textContent=inventoryUI.unavailable});
}
const photoButton=document.getElementById('page-photo-toggle');
const mainPhotoSrcset=document.getElementById('page-photo')?.getAttribute('srcset')||'';
photoButton?.addEventListener('click',()=>{const active=photoButton.getAttribute('aria-pressed')==='true';const photo=document.getElementById('page-photo');photo.srcset=active?mainPhotoSrcset:'';photo.src=active?photoButton.dataset.main:photoButton.dataset.facade;photoButton.setAttribute('aria-pressed',!active);photoButton.innerHTML=window.FerrariUI.icon('image')+(active?' Ver fachada':' Ver perspectiva')});
const shareButton=document.getElementById('page-share');
let toastTimer;
const notify=text=>{const t=document.getElementById('toast');if(!t)return;t.textContent=text;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3000)};
shareButton?.addEventListener('click',()=>window.FerrariUI.share(shareButton.dataset.title,document.querySelector('link[rel=canonical]').href,shareButton,notify));

const managedDetail=document.querySelector('[data-managed-detail]');
if(managedDetail||inventorySection){
 import('/catalog-managed.mjs').then(async catalog=>{
  const {contact,esc,fetchRows,publishedProject,rowID,availabilityLabel}=catalog;
  const rows=await fetchRows();
  const slug=managedDetail?location.pathname.match(/^\/empreendimentos\/([a-z0-9-]+)\/?$/)?.[1]:inventorySection.dataset.inventoryProperty;
  const row=rows.find(r=>rowID(r)===slug && (managedDetail?!r.base_slug:!!r.base_slug));
  const main=managedDetail||document.querySelector('main.property-page');
  if(!main)return;
  const removed=row?.visibility==='archived'||row?.visibility==='draft';
  if(removed || managedDetail&&!row){
   document.title='Empreendimento indisponível | Ferrari Assessoria Imobiliária';
   document.querySelector('meta[name="robots"]')?.setAttribute('content','noindex, follow');
   document.querySelectorAll('script[type="application/ld+json"]').forEach(el=>el.remove());
   document.querySelector('.floating-wa')?.remove();
   main.className='wrap not-found';
   main.innerHTML='<p class="eyebrow"><span></span> CATÁLOGO FERRARI</p><h1>Empreendimento indisponível.</h1><p>Explore as opções do catálogo ou fale com o Ferrari.</p><a class="btn btn-red" href="/#imoveis">Explorar os imóveis</a>';
   return;
  }
  const related=main.querySelector('.related-section');
  if(related){
   const hidden=new Set(rows.filter(r=>r.visibility==='archived'||r.visibility==='draft').map(rowID));
   related.querySelectorAll('[data-project-id]').forEach(card=>{if(hidden.has(card.dataset.projectId))card.remove()});
   if(!related.querySelector('[data-project-id]'))related.hidden=true;
  }
  if(!row)return;
  const base=managedDetail?null:await fetch('/properties.json').then(res=>res.ok?res.json():[]).then(items=>items.find(p=>p.id===slug)).catch(()=>null);
  const p=publishedProject(row,base||{});
  if(!p)return;
  const canon=new URL(catalog.projectPath(p), 'https://ferrariassessoria.com').href;
  const text=[p.name,[p.neighborhood,p.city].filter(Boolean).join(', '),p.description].filter(Boolean).join(' · ');
  const getLink=(rel)=>{let el=document.querySelector('link[rel="'+rel+'"]');if(!el){el=document.createElement('link');el.rel=rel;document.head.append(el)}return el};
  const setMeta=(selector,key,value)=>{let el=document.querySelector('meta['+selector+'="'+key+'"]');if(!el){el=document.createElement('meta');el.setAttribute(selector,key);document.head.append(el)}el.content=value};
  document.title=p.name+' | Ferrari Assessoria Imobiliária';
  getLink('canonical').href=canon;
  setMeta('name','robots','index, follow, max-image-preview:large');
  setMeta('name','description',text.slice(0,160));
  setMeta('property','og:title',document.title);
  setMeta('property','og:description',text.slice(0,160));
  setMeta('property','og:url',canon);
  if(p.image)setMeta('property','og:image',new URL(p.image,canon).href);
  const status=availabilityLabel(p);
  const rooms=p.beds.length>1?p.beds.join(', ').replace(/, (\d+)$/,' e $1')+' dormitórios':p.beds.length===1?p.beds[0]+' dormitório'+(p.beds[0]===1?'':'s'):'Sob consulta';
  const wa=contact(p,'Olá! Tenho interesse no '+p.name+' e gostaria de consultar as condições.');
  const resources=Object.entries({book:'Baixar apresentação (PDF)',tour:'Tour virtual',imagens:'Mais imagens',map:'Ver localização'}).flatMap(([key,label])=>p.links[key]?[ `<a href="${esc(p.links[key])}" target="_blank" rel="noopener noreferrer">${label}</a>` ]:[]).join('');
  const gallery=p.gallery.map(g=>`<figure class="gallery-${g.type}"><a href="${esc(g.src)}" target="_blank" rel="noopener noreferrer"><img src="${esc(g.src)}" alt="${esc(g.caption)}" width="${g.width}" height="${g.height}" loading="lazy" decoding="async"></a><figcaption>${esc(g.caption)}</figcaption></figure>`).join('');
  const formatPrice=price=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0}).format(price);
  const details=[['Dormitórios',rooms],['Metragem',p.area&&p.area+' m²'],['Fase',p.status],['Entrega informada',p.delivery],['Diferencial',p.highlight],['A partir de',p.fromPrice&&formatPrice(p.fromPrice)]].filter(([,value])=>value);
  const available=!['sold_out','unavailable'].includes(p.availability);
  const preserved=available?inventorySection:null;
  if(!available)document.querySelector('.floating-wa')?.setAttribute('hidden','');
  else if(document.querySelector('.floating-wa'))document.querySelector('.floating-wa').href=wa;
  main.className='property-page';
  main.innerHTML=`<div class="wrap">
   <nav class="breadcrumbs" aria-label="Caminho de navegação"><a href="/">Início</a><span aria-hidden="true">/</span><a href="/#imoveis">Imóveis</a><span aria-hidden="true">/</span><span aria-current="page">${esc(p.name)}</span></nav>
   <section class="property-page-hero">
    <div class="page-photo">${p.image?`<img src="${esc(p.image)}" alt="Imagem de ${esc(p.name)}" width="700" height="440" fetchpriority="high">`:'<div class="managed-page-placeholder">Imagem não cadastrada</div>'}</div>
    <div class="detail-info"><p class="eyebrow"><span></span>${[p.neighborhood,p.city].filter(Boolean).map(esc).join(' · ')}</p>
     <h1>${esc(p.name)}</h1><span class="detail-status">${status}</span>
     ${p.description?`<p>${esc(p.description)}</p>`:''}
     <div class="detail-specs">${details.map(([label,value])=>`<div><small>${esc(label)}</small>${esc(value)}</div>`).join('')}</div>
     ${p.address?`<p class="detail-address">${esc(p.address)}</p>`:''}${p.salesOffice?`<p class="detail-address">Plantão: ${esc(p.salesOffice)}</p>`:''}
     ${p.promotion&&available?'<p>Condição promocional sob consulta.</p>':''}
     ${available?`<a class="btn btn-red" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">Consultar condições no WhatsApp</a>`:''}
     <div class="detail-utilities"><a href="/#imoveis">Voltar ao catálogo</a><button type="button" data-managed-share>Compartilhar</button></div>
    </div>
   </section>
   <div data-stock-slot></div>
   ${resources||p.amenities.length?`<section class="detail-bottom page-features" aria-label="Diferenciais e materiais">
    ${p.amenities.length?`<div><h2>Diferenciais</h2><div class="amenities">${p.amenities.map(a=>`<span>${esc(a)}</span>`).join('')}</div></div>`:''}
    ${resources?`<div><h2>Materiais e visita</h2><div class="resource-links">${resources}</div></div>`:''}
   </section>`:''}
   ${gallery?`<section class="property-gallery managed-gallery" aria-label="Galeria do empreendimento"><h2>Galeria</h2><div class="gallery-grid">${gallery}</div></section>`:''}
   <p class="inventory-note">Informações, valores e condições sujeitos à confirmação com a equipe Ferrari.</p>
   </div>`;
  if(preserved&&inventorySection.querySelector('[data-inventory-content]')) {
    const slot=main.querySelector('[data-stock-slot]');
    window.FerrariInventory.load().then(inventory=>{if(inventory[slug])slot.replaceWith(preserved)}).catch(()=>{});
  }
  if(related&&!related.hidden)main.querySelector('.wrap').append(related);
  main.querySelector('[data-managed-share]').addEventListener('click',event=>window.FerrariUI?.share(p.name,canon,event.currentTarget,notify));
 }).catch(()=>{});
}
