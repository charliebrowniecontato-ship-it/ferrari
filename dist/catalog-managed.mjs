const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const regions = { sul: 'Zona Sul', leste: 'Zona Leste', oeste: 'Zona Oeste', norte: 'Zona Norte', jundiai: 'Jundiaí' };
const stages = ['Lançamento', 'Em obras', 'Pronto para morar', 'Entregue'];
const availability = { available: 'Disponível', unavailable: 'Indisponível no momento', sold_out: 'Esgotado', unknown: 'Disponibilidade sob consulta' };
const safeSlug = value => typeof value === 'string' && value.length <= 90 && slugPattern.test(value) ? value : null;
const clean = (value, fallback = '', limit = 200) => typeof value === 'string' ? value.trim().slice(0, limit) : fallback;
const obj = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function safeURL(value) {
  if (typeof value !== 'string' || value.length > 1500 || /[\u0000-\u0020\u007f\\]/.test(value)) return '';
  if (/^\/?assets\/[a-zA-Z0-9/_.-]+$/.test(value) && !value.split('/').includes('..')) return '/' + value.replace(/^\//, '');
  if (/^\/api\/gestao\?action=asset&key=[a-f0-9-]{36}(?:%2F|\/)[a-f0-9-]{36}\.(?:pdf|webp|jpe?g|png|avif)$/i.test(value)) return value;
  if (!/^https:\/\//i.test(value)) return '';
  try {
    const u = new URL(value);
    if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
  } catch {}
  return '';
}
export function projectPath(project) {
  return (project.newManaged ? '/empreendimentos/' : '/imoveis/') + project.id + '/';
}
export function contact(project, message) {
  const digits = String(project?.whatsapp || '').replace(/\D/g, '');
  const number = digits.length === 10 || digits.length === 11 ? '55' + digits : digits;
  return 'https://wa.me/' + (/^55[1-9][0-9]{9,10}$/.test(number) ? number : '5511954909531') + '?text=' + encodeURIComponent(message);
}
export const availabilityLabel = p => availability[p.availability] || availability.unknown;
function positive(value) { const n=Number(value); return Number.isFinite(n) && n>0 ? n : null; }
export function rowID(row) { return safeSlug(row?.base_slug || row?.slug); }
export function publishedProject(row, base = {}) {
  const id = rowID(row);
  if (!id || row?.visibility !== 'published') return null;
  const d = obj(row.data);
  const name = clean(d.name, base.name);
  if (!name) return null;
  const gallery = (Array.isArray(d.gallery) ? d.gallery : base.gallery || []).slice(0,32).flatMap(item => {
    const g = obj(item), src = safeURL(g.src);
    return src ? [{src, caption:clean(g.caption, name), type:g.type==='plan'?'plan':'photo', width:positive(g.width)||700,height:positive(g.height)||440}] : [];
  });
  const image = safeURL(d.image) || gallery[0]?.src || safeURL(base.image);
  const regionKey = clean(d.region, base.region);
  const region = Object.hasOwn(regions, regionKey) ? regionKey : '';
  const links = {};
  for (const key of ['book', 'tour', 'imagens', 'map']) {
    const value = obj(d.links)[key];
    links[key] = safeURL(value === undefined ? base.links?.[key] : value);
  }
  const beds = Array.isArray(d.beds) ? d.beds : base.beds || [];
  const area = clean(d.area, base.area);
  return {
    id, name, neighborhood:clean(d.neighborhood,base.neighborhood), city:clean(d.city,base.city || 'São Paulo'),
    region, regionLabel:region ? regions[region] : clean(d.regionLabel,base.regionLabel),
    beds:[...new Set(beds.map(Number).filter(n=>Number.isInteger(n)&&n>0&&n<=20))].sort((a,b)=>a-b),
    area, maxArea:Math.max(0,...(area.match(/[0-9]+(?:[,.][0-9]+)?/g)||[]).map(x=>Number(x.replace(',','.')))),
    status:stages.includes(d.status)?d.status:stages.includes(base.status)?base.status:'Fase sob consulta',
    description:clean(d.description,base.description,5000), highlight:clean(d.highlight,base.highlight),
    delivery:clean(d.delivery,base.delivery), address:clean(d.address,base.address),
    salesOffice:clean(d.salesOffice,base.salesOffice), amenities:(Array.isArray(d.amenities)?d.amenities:base.amenities||[]).slice(0,30).map(a=>clean(a)).filter(Boolean),
    links, gallery, image, facade:safeURL(d.facade)||image, responsive:[],
    whatsapp:clean(d.whatsapp, '', 48), fromPrice:positive(d.fromPrice ?? d.price),
    availability:Object.hasOwn(availability,row.availability)?row.availability:'unknown',
    promotion:row.promotion===true, managed:true, newManaged:!row.base_slug
  };
}
export function mergeCatalog(legacy, base, rows) {
  const original = new Map(base.map(p=>[p.id,p]));
  const items = new Map(legacy.map(p=>[p.id,p]));
  const archived = new Set();
  for (const row of rows) {
    const id = rowID(row);
    if (!id) continue;
    if (row.visibility==='archived' || (row.visibility==='draft' && row.base_slug)) {
      archived.add(id); items.delete(id); continue;
    }
    const old = items.get(id);
    const p = publishedProject(row, old || original.get(id));
    if (!p) continue;
    if (old?.inventory && ['unknown','available'].includes(p.availability)) p.inventory=old.inventory;
    items.set(id,p);
  }
  return {items:[...items.values()],archived};
}
export async function fetchRows(fetcher=fetch) {
  try {
    const res = await fetcher('/api/gestao?action=public', { credentials:'omit', signal:AbortSignal.timeout(3200) });
    const payload = res.ok ? await res.json() : null;
    return payload && Array.isArray(payload.projects) && !payload.fallback ? payload.projects : [];
  } catch { return []; }
}
