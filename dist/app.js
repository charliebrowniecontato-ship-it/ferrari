'use strict';
const svgPaths={
'instagram':'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/>',
'chevron-down':'<path d="m6 9 6 6 6-6"/>','arrow-up':'<path d="M12 20V4m-6 6 6-6 6 6"/>','share':'<path d="M12 16V3m-5 5 5-5 5 5M5 13H3v8h18v-8h-2"/>','arrow-right':'<path d="M4 12h16m-6-6 6 6-6 6"/>','arrow-left':'<path d="M20 12H4m6-6-6 6 6 6"/>','arrow-up-right':'<path d="M6 18 18 6M6 6h12v12"/>','arrow-down':'<path d="M12 4v16m-6-6 6 6 6-6"/>',
'pin':'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
'heart':'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
'whatsapp':'<path d="m3 21 1.5-5.3A9 9 0 1 1 8 20l-5 1Z"/><path d="M8.2 7.5c.8 4.3 3.7 7.2 8 8l1-2.2-2.8-1.5-1.2 1.2c-1.8-.8-3.4-2.3-4.2-4.1l1.2-1.2-1.4-2.3-1.1.1c-.8 0-.7 1.6-.5 2Z"/>',
'menu':'<path d="M4 6h16M4 12h16M4 18h16"/>','search':'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>','home':'<path d="m3 10 9-7 9 7v11H3V10Z"/><path d="M9 21v-8h6v8"/>',
'key':'<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-4-4 3-3m-6 0 3-3"/>','check':'<path d="m5 12 4 4L20 5"/>','message':'<path d="M21 15a3 3 0 0 1-3 3H8l-5 4V5a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3Z"/><path d="M7 7h10M7 12h6"/>',
'plus':'<path d="M12 4v16M4 12h16"/>','x':'<path d="m6 6 12 12M18 6 6 18"/>','area':'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M7 12h10m-7-3-3 3 3 3m4-6 3 3-3 3"/>','bed':'<path d="M3 18V6m18 12V9M3 15h18M3 9h6v6m0-6h9a3 3 0 0 1 3 3v3M3 18v3m18-3v3"/>',
'compare':'<path d="M8 3v18M16 3v18M4 7h8M12 17h8"/><circle cx="8" cy="7" r="2" fill="currentColor"/><circle cx="16" cy="17" r="2" fill="currentColor"/>','image':'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-6-6L3 21"/>','play':'<path d="m9 5 11 7-11 7V5Z"/>','file':'<path d="M14 2H5v20h14V7l-5-5Z"/><path d="M14 2v6h5M8 12h8M8 16h8"/>'};
const icon=name=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${svgPaths[name]||svgPaths['arrow-right']}</svg>`;
function hydrateIcons(root=document){root.querySelectorAll('[data-icon]').forEach(e=>{const n=e.dataset.icon;e.outerHTML=icon(n)});}
function wa(message){return `https://wa.me/5511954909531?text=${encodeURIComponent(message)}`}
function hydrateLinks(){document.querySelectorAll('[data-wa]').forEach(a=>a.href=wa(a.dataset.wa))}
const $=s=>document.querySelector(s);
let properties=[],visibleCount=6,filters={region:'all',beds:'all',status:'all',saved:false,q:''},compare=new Set(),heroIndex=0;
let favorites=new Set();try{const v=JSON.parse(localStorage.getItem('ferrari-favorites')||'[]');if(Array.isArray(v))favorites=new Set(v.filter(x=>typeof x==='string'))}catch{}
let featureIds=[], managedCatalog;
let inventoryState='loading';
const inventoryUI=window.FerrariInventory;
const featuredOrder=['sinfonia','atlas','line-praca','mob-barra','origem','mob-campo','iconico','line-parada','serena','villagio','view','nostro','vision','altus'];
const regions={all:'Todas as regiões',sul:'Zona Sul',leste:'Zona Leste',oeste:'Zona Oeste',norte:'Zona Norte',jundiai:'Jundiaí'};
const bedsLabel=p=>p.beds.length>1?p.beds.join(', ').replace(/, (\d+)$/,' e $1')+' dormitórios':p.beds.length===1?`${p.beds[0]} dormitório${p.beds[0]>1?'s':''}`:escapeHTML(p.inventory?.options?.[0]?.label || 'Dormitórios sob consulta');
let toastTimer;
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
function persistFavorites(){try{localStorage.setItem('ferrari-favorites',JSON.stringify([...favorites]))}catch{}updateSavedCounter()}
function updateSavedCounter(){const count=$('#saved-count');count.textContent=favorites.size;count.hidden=favorites.size===0;$('#saved-btn').setAttribute('aria-label',`Ver ${favorites.size} ${favorites.size===1?'imóvel':'imóveis'} favorito${favorites.size!==1?'s':''}`)}
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function filteredProperties(){let result=properties.filter(p=>(filters.region==='all'||p.region===filters.region)&&(filters.beds==='all'||p.beds.includes(+filters.beds))&&(filters.status==='all'||p.status===filters.status)&&(!filters.saved||favorites.has(p.id))&&(!filters.campaign||p.promotion)&&(!(filters.q||'').trim()||normalize(p.name+' '+p.neighborhood+' '+p.regionLabel+' '+p.city).includes(normalize(filters.q.trim()))));switch($('#sort-select').value){case'name':result.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));break;case'area':result.sort((a,b)=>b.maxArea-a.maxArea);break;case'ready':result.sort((a,b)=>(a.status==='Pronto para morar'?-1:0)-(b.status==='Pronto para morar'?-1:0));break;default:result.sort((a,b)=>(featuredOrder.includes(a.id)?featuredOrder.indexOf(a.id):featuredOrder.length)-(featuredOrder.includes(b.id)?featuredOrder.indexOf(b.id):featuredOrder.length));}return result}
function renderCards(){if(inventoryState!=='ready')return;const result=filteredProperties();const shown=result.slice(0,visibleCount);$('#property-grid').innerHTML=shown.map(p=>p.managed?renderManagedCard(p):`<article class="property-card"><div class="card-image-wrap"><a class="image-open" href="/imoveis/${p.id}/" data-open="${p.id}" aria-label="Conhecer ${p.name}"><img class="card-image" src="${p.image}" alt="Perspectiva ilustrativa de ${p.name}" loading="lazy" width="700" height="440" ${window.FerrariUI.imageAttributes(p)}></a><span class="status-badge ${p.status==='Lançamento'?'launch':p.status==='Pronto para morar'?'ready':''}">${p.status}</span><button class="favorite" data-save="${p.id}" aria-label="${favorites.has(p.id)?'Remover':'Salvar'} ${p.name} ${favorites.has(p.id)?'dos':'nos'} favoritos" aria-pressed="${favorites.has(p.id)}">${icon('heart')}</button></div><div class="card-body"><p class="card-location">${icon('pin')} ${p.neighborhood} · ${p.region==='jundiai'?'Jundiaí':p.regionLabel}</p><a class="card-title" href="/imoveis/${p.id}/" data-open="${p.id}"><h3>${p.name}</h3></a><p class="card-highlight">${p.highlight}</p><div class="card-specs"><span>${icon('bed')}${bedsLabel(p)}</span><span>${icon('area')}${p.area?p.area+' m²':'Metragem sob consulta'}</span></div><p class="inventory-summary"><strong>${inventoryUI.price(p.inventory.price)}</strong><small>${inventoryUI.stock(p.inventory.units)}</small></p>${inventoryUI.offerHTML(p.inventory)}<div class="card-footer"><label class="compare-option"><input type="checkbox" aria-label="Comparar ${p.name}" data-compare="${p.id}" ${compare.has(p.id)?'checked':''}> Comparar</label><a class="card-more" href="/imoveis/${p.id}/" data-open="${p.id}">Conheça o imóvel ${icon('arrow-up-right')}</a></div></div></article>`).join('');$('#empty-state').hidden=result.length>0;$('#result-count').textContent=`${result.length} empreendimento${result.length!==1?'s':''}${filters.saved?' favorito'+(result.length!==1?'s':''):''}${result.length>shown.length?` · ${shown.length} em exibição`:''}`;$('#load-more').hidden=result.length<=visibleCount;document.querySelectorAll('[data-region]').forEach(b=>{const active=b.dataset.region===filters.region;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)});$('#favorites-filter').setAttribute('aria-pressed',filters.saved);$('#promotion-filter')?.setAttribute('aria-pressed',!!filters.campaign);$('#region-select').value=filters.region;$('#beds-select').value=filters.beds;$('#status-select').value=filters.status; updateFilterUX();}
function renderManagedCard(p) {
 const visit=managedCatalog.projectPath(p), status=managedCatalog.availabilityLabel(p), label=escapeHTML(p.name);
 const media=p.image
  ? `<img class="card-image" src="${escapeHTML(p.image)}" alt="Imagem de ${label}" loading="lazy" width="700" height="440">`
  : '<span class="card-image managed-card-placeholder">Imagem não cadastrada</span>';
 return `<article class="property-card" data-project-id="${p.id}">
  <div class="card-image-wrap"><a class="image-open" href="${visit}" aria-label="Conhecer ${label}">${media}</a>
  <span class="status-badge ${p.availability==='sold_out'?'sold':p.availability==='available'?'ready':''}">${status}</span>
  <button class="favorite" data-save="${p.id}" aria-label="${favorites.has(p.id)?'Remover':'Salvar'} ${label} ${favorites.has(p.id)?'dos':'nos'} favoritos" aria-pressed="${favorites.has(p.id)}">${icon('heart')}</button></div>
  <div class="card-body"><p class="card-location">${icon('pin')} ${[p.neighborhood,p.regionLabel].filter(Boolean).map(escapeHTML).join(' · ')}</p>
  <a class="card-title" href="${visit}"><h3>${label}</h3></a><p class="card-highlight">${escapeHTML(p.highlight || p.status)}</p>
  <div class="card-specs"><span>${icon('bed')}${bedsLabel(p)}</span><span>${icon('area')}${p.area?escapeHTML(p.area)+' m²':'Metragem sob consulta'}</span></div>
  <p class="inventory-summary"><strong>${inventoryUI.price(p.fromPrice || p.inventory?.price)}</strong><small>${p.inventory?inventoryUI.stock(p.inventory.units):status}</small></p>
  ${p.promotion?'<p class="card-highlight">Condição promocional sob consulta</p>':''}
  <div class="card-footer"><label class="compare-option"><input type="checkbox" aria-label="Comparar ${label}" data-compare="${p.id}" ${compare.has(p.id)?'checked':''}> Comparar</label><a class="card-more" href="${visit}">Conheça o imóvel ${icon('arrow-up-right')}</a></div></div></article>`;
}
function scrollToCatalog(){document.getElementById('imoveis').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
function resetFilters(){filters={region:'all',beds:'all',status:'all',saved:false,q:''};visibleCount=6;$('#sort-select').value='featured';renderCards()}
function showDialog(dialog){if(!dialog.open)dialog.showModal()}
function openDetail(id){const p=properties.find(x=>x.id===id);if(!p)return;if(p.managed){location.assign(managedCatalog.projectPath(p));return}const l=p.links;$('#detail-content').innerHTML=`<div class="detail-top"><div class="detail-photo"><img id="detail-photo" src="${p.image}" alt="Perspectiva ilustrativa de ${p.name}" width="700" height="440" ${window.FerrariUI.imageAttributes(p,'(max-width: 900px) 100vw, 50vw')}><small>Imagem ilustrativa</small>${p.facade!==p.image?`<button class="photo-toggle" data-photo="${p.id}" aria-pressed="false">${icon('image')} Ver fachada</button>`:''}</div><div class="detail-info"><p class="eyebrow"><span></span>${p.neighborhood.toUpperCase()} · ${p.city.toUpperCase()}</p><h2 id="detail-title">${p.name}</h2><span class="detail-status">${p.status}</span><p>${p.description}</p><div class="detail-specs"><div><small>Plantas</small>${bedsLabel(p)}</div><div><small>Áreas disponíveis</small>${p.area?p.area+' m²':'Consultar'}</div><div><small>Diferencial</small>${p.highlight}</div><div><small>${p.delivery && p.delivery!=='Entregue'?'Previsão de entrega':'Fase'}</small>${p.delivery||p.status}</div></div><p class="detail-address">${icon('pin')}${p.address}</p>${p.salesOffice?`<p class="detail-address">${icon('pin')}Plantão: ${p.salesOffice}</p>`:''}<a class="btn btn-red" href="${wa(`Olá! Tenho interesse no ${p.name}, em ${p.neighborhood}. Gostaria de consultar valores, disponibilidade e condições.`)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')} Fale com o Ferrari ${icon('arrow-up-right')}</a><a class="text-link" href="${wa(`Olá! Gostaria de agendar uma visita ao ${p.name}. Quais são as possibilidades?`)}" target="_blank" rel="noopener noreferrer">Quero agendar uma visita ${icon('arrow-right')}</a><a class="text-link planning-link" href="/atendimento/?imovel=${p.id}">Preparar meu atendimento ${icon('arrow-right')}</a><div class="detail-utilities"><a href="/imoveis/${p.id}/">Página completa ${icon('arrow-up-right')}</a><button data-share="${p.id}">${icon('share')} Compartilhar</button></div></div></div><section class="inventory-section detail-inventory" aria-label="Unidades disponíveis"><h3>Unidades disponíveis</h3>${inventoryUI.optionsHTML(p.inventory)}</section><div class="detail-bottom"><div><h3>Mais possibilidades no dia a dia.</h3><div class="amenities">${p.amenities.map(a=>`<span>${icon('check')}${a}</span>`).join('')}</div></div><div><h3>Explore os detalhes.</h3><div class="resource-links">${l.tour?`<a href="${l.tour}" target="_blank" rel="noopener noreferrer">${icon('play')}Tour virtual</a>`:''}${l.book?`<a href="${l.book}" target="_blank" rel="noopener noreferrer">${icon('file')}Apresentação</a>`:''}${l.imagens?`<a href="${l.imagens}" target="_blank" rel="noopener noreferrer">${icon('image')}Mais imagens</a>`:''}${l.map?`<a href="${l.map}" target="_blank" rel="noopener noreferrer">${icon('pin')}Ver localização</a>`:''}</div><p>Imagens ilustrativas. Confirme metragens, itens incluídos, disponibilidade, endereço e previsões com o atendimento.<br><small>Referências: books EMCCAMP fornecidos em outubro/2026.</small></p></div></div>`;$('#detail-dialog').setAttribute('aria-labelledby','detail-title');showDialog($('#detail-dialog'));history.replaceState(null,'',`#imovel/${p.id}`)}
function renderHero(){
 const id=featureIds[heroIndex];
 const vision=properties.find(x=>x.id==='vision');
 const launchSlides={
  'vibe':{name:'Vibe',location:'PENHA · SÃO PAULO',spec:'Entrega 2026 · Informações comerciais sob consulta',eyebrow:'LANÇAMENTO EM DESTAQUE · FERRARI',title:'Vibe<br><em>Entrega 2026.</em>',description:'Um dos empreendimentos em destaque da Ferrari na Penha. Consulte as informações comerciais com nossa equipe.',cta:'Consultar Vibe',url:wa('Olá! Quero receber informações sobre o Vibe, na Penha.')},
  'prime-penha':{name:'Prime Penha',location:'PENHA · SÃO PAULO',spec:'Entrega 2026 · Informações comerciais sob consulta',eyebrow:'LANÇAMENTO EM DESTAQUE · FERRARI',title:'Prime Penha<br><em>Entrega 2026.</em>',description:'Conheça o destaque Prime Penha e consulte as informações comerciais disponíveis com nossa equipe.',cta:'Consultar Prime Penha',url:wa('Olá! Quero receber informações sobre o Prime Penha.')}
 };
 const isVision=id==='vision';
 const p=isVision?vision:null;
 const data=isVision&&p?{
  name:p.name,location:p.managed?`${p.neighborhood.toUpperCase()} · ${p.city.toUpperCase()}`:'PENHA · SÃO PAULO',spec:`${bedsLabel(p)} · ${p.delivery==='Entregue'?'Empreendimento entregue':'Consulte a fase atual'}`,
  eyebrow:p.managed?'IMÓVEL EM DESTAQUE · FERRARI':'IMÓVEL EM DESTAQUE · PRONTO PARA MORAR',title:p.managed?`${escapeHTML(p.name)}<br><em>${managedCatalog.availabilityLabel(p)}</em>`:'Vision Penha<br><em>Pronto para morar.</em>',
  description:p.managed?(p.description || 'Consulte o empreendimento e as condições com o Ferrari.'):'Conheça o empreendimento entregue na Penha e consulte as unidades e condições disponíveis.',
  cta:'Conheça o Vision Penha',url:'/imoveis/vision/'
 }:launchSlides[id];
 if(!data)return;
 const heroImage=$('#hero-image');
 document.querySelector('.hero').classList.toggle('hero-launch-slide',!isVision);
 $('#hero-image-credit').hidden=!isVision;
 if(isVision&&p){
  heroImage.srcset=(p.responsive||[]).map(image=>`/${image.src} ${image.width}w`).join(', ');
  heroImage.sizes='(max-width: 900px) 100vw, 67vw';
  if(p.image)heroImage.src=p.image;
  heroImage.alt='Perspectiva ilustrativa do Vision Penha';
 }
 $('#hero-location').textContent=data.location;
 $('#hero-name').textContent=data.name;
 $('#hero-property').href=data.url;
 $('#hero-spec').textContent=data.spec;
 $('#hero-title').innerHTML=data.title;
 $('.hero-copy .eyebrow').innerHTML='<span></span> '+data.eyebrow;
 $('#hero-description').textContent=data.description;
 $('#hero-cta').href=data.url;
 $('#hero-cta').innerHTML=data.cta+' <i data-icon="arrow-right"></i>';
 hydrateIcons($('.hero-copy'));
 $('#hero-number').innerHTML=`0${heroIndex+1} <small>/ 0${featureIds.length}</small>`;
 $('.hero-progress').innerHTML=featureIds.map((_,i)=>`<b class="${i===heroIndex?'is-active':''}"></b>`).join('');
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&heroImage.animate&&!document.querySelector('.hero').classList.contains('hero-launch-slide'))heroImage.animate([{opacity:.45},{opacity:1}],{duration:450,easing:'ease-out'});
}
function updateCompare(){const selected=properties.filter(p=>compare.has(p.id));$('#compare-bar').hidden=selected.length===0;$('#compare-label').textContent=`${selected.length} ${selected.length===1?'imóvel':'imóveis'} selecionado${selected.length>1?'s':''}`;$('#compare-names').textContent=selected.map(p=>p.name).join(' · ');$('#open-compare').disabled=selected.length<2;$('#open-compare').title=selected.length<2?'Selecione pelo menos 2 imóveis':'Comparar imóveis selecionados';}
function openCompare(){const selected=properties.filter(p=>compare.has(p.id));if(selected.length<2)return;$('#compare-content').innerHTML=`<div class="compare-grid" style="grid-template-columns:repeat(${selected.length},minmax(0,1fr))">${selected.map(p=>`<article class="compare-item">${p.image?`<img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" width="700" height="440">`:''}<h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(p.neighborhood)} · ${escapeHTML(p.regionLabel)}</p><dl><div><dt>Planta</dt><dd>${bedsLabel(p)}</dd></div><div><dt>Área</dt><dd>${p.area?escapeHTML(p.area)+' m²':'Consultar'}</dd></div><div><dt>Fase</dt><dd>${escapeHTML(p.status)}</dd></div><div><dt>Entrega prevista</dt><dd>${escapeHTML(p.delivery||'Consultar unidade')}</dd></div><div><dt>Destaque</dt><dd>${escapeHTML(p.highlight)}</dd></div></dl><a class="btn btn-red" href="${p.managed?managedCatalog.contact(p,`Olá! Gostaria de saber mais sobre o ${p.name}.`):wa(`Olá! Estou comparando ${selected.map(x=>x.name).join(', ')} e gostaria de saber mais sobre o ${p.name}.`)}" target="_blank" rel="noopener noreferrer">Fale com o Ferrari ${icon('arrow-up-right')}</a></article>`).join('')}</div>`;showDialog($('#compare-dialog'))}
let quizStep=0,quizAnswers={region:null,beds:null,status:null};
const quizQuestions=[{key:'region',title:'Onde você imagina<br>sua próxima história?',text:'Escolha a região que faz sentido para a sua rotina.',options:[['sul','Zona Sul'],['leste','Zona Leste'],['oeste','Zona Oeste'],['norte','Zona Norte'],['jundiai','Jundiaí'],['all','Quero explorar todas']]},{key:'beds',title:'Quanto espaço<br>combina com você?',text:'Um começo mais compacto ou espaço para novos planos?',options:[['1','1 dormitório'],['2','2 dormitórios'],['3','3 dormitórios'],['all','Quero ver as possibilidades']]},{key:'status',title:'Qual é o seu<br>momento de vida?',text:'Encontre opções para o seu tempo.',options:[['Lançamento','Quero conhecer lançamentos'],['Em obras','Posso planejar a mudança'],['Pronto para morar','Procuro algo pronto'],['all','Estou explorando opções']]}];
function quizMatches(){return properties.filter(p=>(quizAnswers.region==='all'||p.region===quizAnswers.region)&&(quizAnswers.beds==='all'||p.beds.includes(+quizAnswers.beds))&&(quizAnswers.status==='all'||p.status===quizAnswers.status))}
function renderQuiz(){if(quizStep===3){const matches=quizMatches();const message=`Olá, Ferrari! Busco um imóvel em ${regions[quizAnswers.region]}, com ${quizAnswers.beds==='all'?'dormitórios a definir':quizAnswers.beds+' dormitório(s)'}. Meu momento: ${quizAnswers.status==='all'?'estou explorando opções':quizAnswers.status}.${matches.length?' Me interessei por '+matches.slice(0,3).map(p=>p.name).join(', ')+'.':''} Podem me ajudar?`;$('#quiz-content').innerHTML=`<p class="eyebrow"><span></span>SEU PONTO DE PARTIDA</p><h2>${matches.length?'Sua próxima história<br>já tem possibilidades.':'Vamos encontrar<br>outros caminhos.'}</h2><p>${matches.length?'Encontramos imóveis que combinam com suas escolhas.':'Essa combinação não tem opções no catálogo no momento. O atendimento pode ajudar a explorar alternativas.'}</p><div class="quiz-result"><strong>${matches.length} ${matches.length===1?'possibilidade encontrada':'possibilidades encontradas'}</strong><p>${regions[quizAnswers.region]} · ${quizAnswers.beds==='all'?'Todos os':quizAnswers.beds} dormitório${quizAnswers.beds==='1'?'':'s'} · ${quizAnswers.status==='all'?'Todas as fases':quizAnswers.status}</p><div class="quiz-result-list">${matches.slice(0,3).map(p=>`<span>↗ ${escapeHTML(p.name)}</span>`).join('')}</div></div><div class="quiz-final-actions"><a class="text-link" href="/atendimento/?regiao=${quizAnswers.region}&dormitorios=${quizAnswers.beds}">Preparar meu atendimento ${icon('arrow-right')}</a>${matches.length?`<button class="btn btn-dark" id="quiz-view">Explorar meus imóveis ${icon('arrow-right')}</button>`:''}<a class="btn btn-red" href="${wa(message)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}Conversar com o Ferrari</a></div><button class="text-btn" id="quiz-restart">Refazer minhas escolhas</button>`;return}const q=quizQuestions[quizStep];$('#quiz-content').innerHTML=`<div class="quiz-progress">${[0,1,2].map(i=>`<b class="${i<=quizStep?'done':''}"></b>`).join('')}</div><p class="eyebrow">PASSO 0${quizStep+1} DE 03</p><h2>${q.title}</h2><p>${q.text}</p><div class="quiz-options">${q.options.map(([value,label])=>`<button data-quiz-value="${value}" class="${quizAnswers[q.key]===value?'selected':''}" aria-pressed="${quizAnswers[q.key]===value}">${label}</button>`).join('')}</div><div class="quiz-actions"><button class="text-btn" id="quiz-back">${quizStep?icon('arrow-left')+' Voltar':'Cancelar'}</button><button class="btn btn-red" id="quiz-next" ${quizAnswers[q.key]===null?'disabled':''}>${quizStep===2?'Ver minhas opções':'Continuar'} ${icon('arrow-right')}</button></div>`}
let heroTimer;function advanceHero(){if(featureIds.length<2)return;heroIndex=(heroIndex+1)%featureIds.length;renderHero()}function restartHero(){clearInterval(heroTimer);if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&featureIds.length>1)heroTimer=setInterval(advanceHero,7000)}
function initEvents(){
// Shared navigation behavior is initialized by FerrariUI.
$('#main-nav').addEventListener('click',e=>{if(e.target.closest('a')){$('#main-nav').classList.remove('open');$('#menu-btn').setAttribute('aria-expanded','false');$('#menu-btn').setAttribute('aria-label','Abrir menu')}});
$('#search-form').addEventListener('submit',e=>{e.preventDefault();filters={q:$('#catalog-search').value,region:$('#region-select').value,beds:$('#beds-select').value,status:$('#status-select').value,saved:false,campaign:filters.campaign};visibleCount=6;renderCards();scrollToCatalog()});
$('#sort-select').addEventListener('change',renderCards);$('#clear-filters').addEventListener('click',resetFilters);$('#load-more').addEventListener('click',()=>{const previous=visibleCount;visibleCount=properties.length;renderCards();document.querySelectorAll('.card-title')[previous]?.focus({preventScroll:true})});
$('#favorites-filter').addEventListener('click',()=>{filters.saved=!filters.saved;visibleCount=properties.length;renderCards()});$('#saved-btn').addEventListener('click',()=>{filters={region:'all',beds:'all',status:'all',saved:true,q:''};visibleCount=properties.length;renderCards();scrollToCatalog()});
$('#hero-next').addEventListener('click',()=>{heroIndex=(heroIndex+1)%featureIds.length;renderHero();restartHero()});$('#hero-prev').addEventListener('click',()=>{heroIndex=(heroIndex+featureIds.length-1)%featureIds.length;renderHero();restartHero()});document.querySelector('.hero').addEventListener('mouseenter',()=>clearInterval(heroTimer));document.querySelector('.hero').addEventListener('mouseleave',restartHero);document.querySelector('.hero').addEventListener('focusin',()=>clearInterval(heroTimer));document.querySelector('.hero').addEventListener('focusout',restartHero);
$('#open-compare').addEventListener('click',openCompare);$('#clear-compare').addEventListener('click',()=>{compare.clear();updateCompare();renderCards()});
$('#open-quiz').addEventListener('click',()=>{quizStep=0;quizAnswers={region:null,beds:null,status:null};renderQuiz();showDialog($('#quiz-dialog'))});
$('#privacy-btn').addEventListener('click',()=>showDialog($('#privacy-dialog')));$('#erase-favorites').addEventListener('click',()=>{favorites.clear();persistFavorites();renderCards();toast('Seus favoritos foram apagados deste navegador.')});
document.addEventListener('click',e=>{
 const open=e.target.closest('[data-open]');if(open){if(open.tagName==='A'&&(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0||!properties.some(p=>p.id===open.dataset.open)))return;e.preventDefault();openDetail(open.dataset.open);return}
 const save=e.target.closest('[data-save]');if(save){const id=save.dataset.save;if(favorites.has(id)){favorites.delete(id);toast('Imóvel removido dos favoritos.')}else{favorites.add(id);toast('Imóvel salvo nos seus favoritos.')}persistFavorites();renderCards();document.querySelector(`[data-save="${id}"]`)?.focus({preventScroll:true});return}
 const region=e.target.closest('[data-region]');if(region){filters.region=region.dataset.region;visibleCount=6;renderCards();return}
 const life=e.target.closest('[data-lifestyle]');if(life){resetFilters();if(life.dataset.lifestyle==='first')filters.beds='1';if(life.dataset.lifestyle==='family')filters.beds='2';if(life.dataset.lifestyle==='ready')filters.status='Pronto para morar';renderCards();scrollToCatalog();return}
 const photo=e.target.closest('[data-photo]');if(photo){const p=properties.find(x=>x.id===photo.dataset.photo);const active=photo.getAttribute('aria-pressed')==='true';const photoImage=$('#detail-photo');photoImage.srcset=active?(p.responsive||[]).map(image=>`/${image.src} ${image.width}w`).join(', '):'';photoImage.src=active?p.image:p.facade;photo.setAttribute('aria-pressed',!active);photo.innerHTML=icon('image')+(active?' Ver fachada':' Ver perspectiva');return}
 const close=e.target.closest('.dialog-close');if(close){close.closest('dialog').close();return}
 const quizChoice=e.target.closest('[data-quiz-value]');if(quizChoice){quizAnswers[quizQuestions[quizStep].key]=quizChoice.dataset.quizValue;renderQuiz();return}
 if(e.target.closest('#quiz-next')){if(quizAnswers[quizQuestions[quizStep].key]!==null){quizStep++;renderQuiz()}return}
 if(e.target.closest('#quiz-back')){if(quizStep>0){quizStep--;renderQuiz()}else $('#quiz-dialog').close();return}
 if(e.target.closest('#quiz-restart')){quizStep=0;quizAnswers={region:null,beds:null,status:null};renderQuiz();return}
 if(e.target.closest('#quiz-view')){filters={...quizAnswers,saved:false};visibleCount=properties.length;renderCards();$('#quiz-dialog').close();scrollToCatalog();return}
});
document.addEventListener('change',e=>{if(e.target.matches('[data-compare]')){const id=e.target.dataset.compare;if(e.target.checked){if(compare.size>=3){e.target.checked=false;toast('Compare até 3 imóveis por vez.');return}compare.add(id)}else compare.delete(id);updateCompare()}});
document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}})});$('#detail-dialog').addEventListener('close',()=>{if(location.hash.startsWith('#imovel/'))history.replaceState(null,'','#imoveis')});window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#imovel/'))openDetail(location.hash.split('/')[1])});
}
hydrateIcons();hydrateLinks();updateSavedCounter();initEvents();
const phaseKeys={'Lançamento':'lancamento','Em obras':'obras','Pronto para morar':'pronto'};
const phaseValues={lancamento:'Lançamento',obras:'Em obras',pronto:'Pronto para morar'};
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function restoreFilterURL(){const u=new URL(location.href);const r=u.searchParams.get('regiao'),b=u.searchParams.get('dormitorios'),phase=u.searchParams.get('fase'),sort=u.searchParams.get('ordem');filters={region:Object.hasOwn(regions,r)?r:'all',beds:['1','2','3'].includes(b)?b:'all',status:phaseValues[phase]||'all',saved:false,campaign:u.searchParams.get('campanha')==='1',q:(u.searchParams.get('busca')||'').slice(0,120)};if(['featured','name','area','ready'].includes(sort))$('#sort-select').value=sort;$('#catalog-search').value=filters.q;}
function updateFilterUX(){
 const q=filters.q||'';if(document.activeElement!==$('#catalog-search'))$('#catalog-search').value=q;
 const chips=[];if(filters.region!=='all')chips.push(['region',regions[filters.region]]);if(filters.beds!=='all')chips.push(['beds',filters.beds+' dormitório'+(filters.beds!=='1'?'s':'')]);if(filters.status!=='all')chips.push(['status',filters.status]);if(q.trim())chips.push(['q','Busca: '+q.trim()]);if(filters.saved)chips.push(['saved','Favoritos']);if(filters.campaign)chips.push(['campaign','Com promoção']);
 $('#active-filters').innerHTML=chips.map(([key,label])=>`<button data-remove-filter="${key}" aria-label="Remover filtro ${escapeHTML(label)}">${escapeHTML(label)} ${icon('x')}</button>`).join('')+(chips.length>1?'<button class="clear-all-filters" data-reset-filters>Limpar tudo</button>':'');
 const url=new URL(location.href);for(const key of ['regiao','dormitorios','fase','busca','ordem','campanha'])url.searchParams.delete(key);if(filters.region!=='all')url.searchParams.set('regiao',filters.region);if(filters.beds!=='all')url.searchParams.set('dormitorios',filters.beds);if(filters.status!=='all'&&phaseKeys[filters.status])url.searchParams.set('fase',phaseKeys[filters.status]);if(filters.campaign)url.searchParams.set('campanha','1');if(q.trim())url.searchParams.set('busca',q.trim());if($('#sort-select').value!=='featured')url.searchParams.set('ordem',$('#sort-select').value);if(url.href!==location.href)history.replaceState(null,'',url);
 if(!filteredProperties().length){$('#empty-state h3').textContent=filters.saved?'Sua seleção começa aqui.':'Vamos ampliar as possibilidades?';$('#empty-state p').textContent=filters.saved?'Toque no coração de um imóvel para guardar suas opções favoritas.':'Não encontramos imóveis com essa combinação. Experimente ajustar os filtros.';}
}
function initRefinements(){
 window.FerrariUI?.init();let queryTimer;
 const favoritesFilter=$('#favorites-filter');
 const promo=document.createElement('button');promo.type='button';promo.id='promotion-filter';promo.className=favoritesFilter.className;
 promo.textContent='Com promoção';promo.hidden=true;promo.setAttribute('aria-pressed','false');
 promo.addEventListener('click',()=>{filters.campaign=!filters.campaign;visibleCount=6;renderCards()});
 favoritesFilter.after(promo);
 $('#catalog-search').addEventListener('input',()=>{clearTimeout(queryTimer);queryTimer=setTimeout(()=>{filters.q=$('#catalog-search').value;visibleCount=6;renderCards()},180)});
 $('#catalog-search').addEventListener('keydown',e=>{if(e.key==='Enter'){clearTimeout(queryTimer);filters.q=$('#catalog-search').value;visibleCount=properties.length;renderCards()}});
 document.addEventListener('click',e=>{
  const navRegion=e.target.closest('[data-nav-region]'),navStatus=e.target.closest('[data-nav-status]');
  if(navRegion||navStatus){if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();resetFilters();if(navRegion)filters.region=navRegion.dataset.navRegion;if(navStatus)filters.status=navStatus.dataset.navStatus;visibleCount=properties.length;renderCards();$('#property-menu').open=false;$('#main-nav').classList.remove('open');$('#menu-btn').setAttribute('aria-expanded','false');scrollToCatalog();}
  const chip=e.target.closest('[data-remove-filter]');if(chip){const key=chip.dataset.removeFilter;filters[key]=key==='saved'||key==='campaign'?false:key==='q'?'':'all';visibleCount=6;renderCards();$('#catalog-search').focus({preventScroll:true})}
  if(e.target.closest('[data-reset-filters]')){resetFilters();$('#catalog-search').focus({preventScroll:true})}
  const share=e.target.closest('[data-share]');if(share){const p=properties.find(p=>p.id===share.dataset.share);if(p)window.FerrariUI.share(p.name,new URL(`/imoveis/${p.id}/`,document.querySelector('link[rel=canonical]').href).href,share,toast);}
 });
 window.addEventListener('popstate',()=>{restoreFilterURL();renderCards()});
}

async function startCatalog() {
 const embedded=document.getElementById('property-data');
 const catalog=JSON.parse(embedded.textContent);
 restoreFilterURL();
 initRefinements();
 const overlay=import('/catalog-managed.mjs').then(async mod=>({mod,rows:await mod.fetchRows()})).catch(()=>null);
 const [inventory,management]=await Promise.all([inventoryUI.load().catch(()=>null),overlay]);
 const legacy=catalog.filter(p=>inventory && Object.hasOwn(inventory,p.id)).map(p=>{
  const entry=inventory[p.id];
  const rooms=[...new Set(entry.options.map(option=>option.bedrooms).filter(Number.isFinite))].sort((a,b)=>a-b);
  return {...p, inventory:entry, beds:p.id==='villagio' && !rooms.length ? p.beds : rooms,
   area:inventoryUI.area(entry.options),
   maxArea:Math.max(0,...entry.options.map(option=>option.areaMax??option.areaMin??0)),
   delivery:entry.delivery,
   status:entry.delivery==='Entregue'?'Entregue':p.status};
 });
 if(!inventory && !management?.rows.length)throw new Error('Estoque indisponível');
 managedCatalog=management?.mod;
 const merged=management?managedCatalog.mergeCatalog(legacy,catalog,management.rows):{items:legacy,archived:new Set()};
 properties=merged.items;
 if(!inventory){
   const note=document.createElement('p');note.className='inventory-note';note.textContent=inventoryUI.unavailable;
   $('#property-grid').before(note);
 }
 $('#promotion-filter').hidden=!properties.some(p=>p.promotion);
 inventoryState='ready';
 for(const link of document.querySelectorAll('a[href^="/imoveis/"]')){
  const id=new URL(link.href,location.href).pathname.split('/')[2];
  if(merged.archived.has(id))link.closest('.property-card')?.setAttribute('hidden','');
 }
 featureIds=['vision','vibe','prime-penha'].filter(id=>id==='vibe'||id==='prime-penha'||properties.some(p=>p.id===id && (!p.managed||['available','unknown'].includes(p.availability))));
 heroIndex=0;
 $('.hero-feature').hidden=!featureIds.length;
 $('#hero-prev').hidden=$('#hero-next').hidden=featureIds.length<2;
 renderHero();
 restartHero();
 $('#available-projects').textContent=properties.length;
 $('#property-grid').hidden=false;
 renderCards();
 updateCompare();
 if(location.hash.startsWith('#imovel/'))openDetail(location.hash.split('/')[1]);
}
startCatalog().catch(error=>{
 inventoryState='error';
 console.error('Não foi possível carregar a disponibilidade.',error);
 $('#result-count').textContent=inventoryUI.unavailable;
});
