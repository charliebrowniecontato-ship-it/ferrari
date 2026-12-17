import test from 'node:test';
import assert from 'node:assert/strict';
import { availabilityLabel, contact, esc, fetchRows, mergeCatalog, projectPath, publishedProject, safeURL } from '../dist/catalog-managed.mjs';
const row=(slug, props={})=>({slug,visibility:'published',availability:'available',data:{name:'Jardim <Vista> & Sol',region:'leste',beds:[2,2,3],area:'80 a 105,5',image:'/assets/jardim.webp',links:{tour:'https://example.com/visita'}},...props});

test('managed catalog sanitizes markup and links at the presentation boundary',()=>{
 const p=publishedProject(row('jardim'));
 assert.deepEqual(p.beds,[2,3]);
 assert.equal(p.maxArea,105.5);
 assert.equal(esc(p.name),'Jardim &lt;Vista&gt; &amp; Sol');
 assert.equal(projectPath(p),'/empreendimentos/jardim/');
 assert.equal(availabilityLabel(p),'Disponível');
 assert.equal(contact({whatsapp:'(11) 91234-5678'},'Olá'), 'https://wa.me/5511912345678?text=Ol%C3%A1');
 assert.equal(contact({whatsapp:'javascript:wat'},'Oi'), 'https://wa.me/5511954909531?text=Oi');
 assert.equal(safeURL('/api/gestao?action=asset&key=12345678-1234-1234-1234-123456789abc%2F12345678-1234-1234-1234-123456789abc.pdf').includes('%2F'),true);
 for(const bad of ['javascript:alert(1)','//evil.example','https://user:pass@example.com/','https://foo.example/\\bar','/assets/../gestao/index.html','/api/gestao?action=login']) assert.equal(safeURL(bad),'');
});

test('publication preserves legacy route/snapshot, filters archives, and never creates unit inventory',()=>{
 const inventory={units:14,options:[{bedrooms:2}]};
 const legacy=[{id:'atlas',name:'Atlas',inventory},{id:'vision',name:'Vision',inventory}];
 const edit=row('atlas',{base_slug:'atlas',availability:'sold_out'});
 const managed=[edit,row('new'),{slug:'vision',base_slug:'vision',visibility:'archived'},{slug:'draft',visibility:'draft'}];
 const out=mergeCatalog(legacy,legacy,managed);
 assert.deepEqual(out.items.map(p=>p.id),['atlas','new']);
 assert.deepEqual([...out.archived],['vision']);
 assert.equal(out.items[0].inventory,undefined);
 assert.equal(out.items[1].inventory,undefined);
 assert.equal(projectPath(out.items[0]),'/imoveis/atlas/');
 assert.equal(mergeCatalog(legacy,legacy,[{...edit,availability:'unknown'}]).items[0].inventory,inventory);
 assert.deepEqual(mergeCatalog(legacy,legacy,[]).items,legacy);
});

test('backend unavailability or malformed response leaves the established site alone',async()=>{
 const json=value=>Promise.resolve({ok:true,json:()=>Promise.resolve(value)});
 assert.deepEqual(await fetchRows(()=>json({fallback:true,projects:[row('x')]})),[]);
 assert.deepEqual(await fetchRows(()=>json({projects:123})),[]);
 assert.deepEqual(await fetchRows(()=>Promise.reject()),[]);
 assert.equal((await fetchRows(()=>json({projects:[row('fine')]}))).length,1);
});
