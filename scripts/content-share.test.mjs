import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const code=fs.readFileSync('public/content-share.js','utf8');
function fixture({canShare=false,failShare=false,failImage=false}={}){
 const downloads=[],shares=[],clipboard=[],canvases=[],revocations=[];
 class Node{
  constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.style={};this.hidden=false;this.disabled=false;this.textContent='';}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node)}}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]??null}
  set innerHTML(html){this.markup=html;this.children=[];if(html.includes('<svg'))this.append(new Node('svg'))}
  querySelector(sel){return this.all().find(n=>sel.startsWith('.')?n.className===sel.slice(1):n.tagName===sel)||null}
  all(){return this.children.flatMap(n=>[n,...n.all()])}
  click(){if(this.download)downloads.push(this.download);return this.onclick?.()}
 }
 const document={readyState:'loading',body:new Node('body'),addEventListener(){},createElement(tag){const n=new Node(tag);if(tag==='canvas'){
  canvases.push(n);n.getContext=()=>({fillRect(){},fillText(){},measureText(text){return {width:text.length*12}}});
  n.toBlob=fn=>fn(failImage?null:new Blob(['mock-png'],{type:'image/png'}));
 }return n}};
 const navigator={clipboard:{writeText:async text=>clipboard.push(text)}};
 if(canShare){navigator.canShare=({files})=>files.length===1&&files[0].type==='image/png';navigator.share=async data=>{shares.push(data);if(failShare)throw Error('share failed')}};
 const window={};
 vm.runInNewContext(code,{document,navigator,window,Blob,File,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:u=>revocations.push(u)},setTimeout:fn=>fn(),encodeURIComponent});
 function mount(lang){const host=new Node('article');window.hablaShare(host,{title:'KLK',meaning:'Was geht?',source:'https://example.com/source',url:'https://hablard.pages.dev/'+lang+'/woerterbuch/klk/',lang});return host;}
 return {mount,downloads,shares,clipboard,canvases,revocations};
}
const locales={de:['Link kopieren','PNG herunterladen','Bild teilen'],es:['Copiar enlace','Descargar PNG','Compartir imagen'],en:['Copy link','Download PNG','Share image'],fr:['Copier le lien','Télécharger le PNG','Partager l’image'],pt:['Copiar link','Baixar PNG','Compartilhar imagem']};
for(const [lang,[copy,download,share]] of Object.entries(locales)){
 test(lang+': visible Instagram SVG, explicit download, correct share destinations',async()=>{
  const f=fixture(),host=f.mount(lang),nodes=host.all(),button=nodes.find(x=>x.getAttribute('aria-label')==='Instagram'),panel=host.querySelector('.instagram-options');
  assert.match(button.markup,/<svg.*<rect/);assert.equal(button.getAttribute('aria-expanded'),'false');assert.equal(panel.hidden,true);
  assert.equal(nodes.filter(x=>x.tagName==='a').length,4);
  for(const a of nodes.filter(x=>x.tagName==='a'))assert(decodeURIComponent(a.href).includes('/'+lang+'/woerterbuch/klk/'));
  const copyButton=nodes.find(x=>x.getAttribute('aria-label')===copy);assert(copyButton.querySelector('svg'));await copyButton.click();assert(f.clipboard[0].endsWith('/klk/'));
  await button.click();assert.equal(panel.hidden,false);assert.equal(button.getAttribute('aria-expanded'),'true');assert.equal(f.downloads.length,0);assert.equal(f.canvases[0].width,1080);assert.equal(f.canvases[0].height,1350);
  assert.equal(nodes.find(x=>x.textContent===share).hidden,true);
  const save=nodes.find(x=>x.textContent===download);assert.equal(save.disabled,false);await save.click();assert.deepEqual(f.downloads,['hablard.png']);assert.deepEqual(f.revocations,['blob:test']);
  await button.click();assert.equal(panel.hidden,true);await button.click();assert.equal(f.canvases.length,1);
 });
}
test('supported Web Share gets a PNG File only after explicit user action',async()=>{
 const f=fixture({canShare:true}),host=f.mount('en'),nodes=host.all();await nodes.find(x=>x.getAttribute('aria-label')==='Instagram').click();
 assert.equal(f.shares.length,0);const share=nodes.find(x=>x.textContent==='Share image');assert.equal(share.hidden,false);await share.click();assert.equal(f.shares[0].files[0].type,'image/png');assert.equal(f.downloads.length,0);
});
test('failed native share leaves explicit download available without starting it',async()=>{
 const f=fixture({canShare:true,failShare:true}),host=f.mount('en'),nodes=host.all();await nodes.find(x=>x.getAttribute('aria-label')==='Instagram').click();await nodes.find(x=>x.textContent==='Share image').click();assert.match(host.querySelector('output').textContent,/Sharing failed/);assert.equal(nodes.find(x=>x.textContent==='Download PNG').disabled,false);assert.equal(f.downloads.length,0);
});
test('PNG preparation failure is reported and no download is started',async()=>{
 const f=fixture({failImage:true}),host=f.mount('en'),nodes=host.all();await nodes.find(x=>x.getAttribute('aria-label')==='Instagram').click();assert.match(host.querySelector('output').textContent,/Could not create image/);assert.equal(nodes.find(x=>x.textContent==='Download PNG').disabled,true);assert.equal(f.downloads.length,0);
});
