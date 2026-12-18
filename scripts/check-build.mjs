import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const langs=['de','es','en','fr','pt'];
const base=(process.env.SITE_URL||'https://hablard.pages.dev').replace(/\/$/,'');
const sitemap=fs.readFileSync('public/sitemap.xml','utf8');
const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
assert.equal(urls.length,new Set(urls).size);
assert(urls.length>=510);
for(const url of urls){
 const html=fs.readFileSync('public'+new URL(url).pathname+'index.html','utf8');
 assert(html.includes('rel="canonical" href="'+url+'"'),url);
 assert.equal((html.match(/hreflang="x-default"/g)||[]).length,1,url);
 for(const l of langs)assert(html.includes('hreflang="'+l+'"'),url);
}
for(const l of langs){
 const html=fs.readFileSync('public/'+l+'/index.html','utf8');
 const links=[...html.matchAll(/<h3><a href="([^"]+)">/g)].map(m=>m[1]);
 assert.equal(links.length,(urls.length-10)/langs.length);
 for(const link of links)assert(urls.includes(base+link),link);
 for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
 assert(html.includes("apply('"+l+"')"));
 assert(html.includes('id="flash-nav"'));
 assert(html.includes('function shuffled'));
 assert(html.includes('id="dict-sort"')&&html.includes('id="dict-more"')&&html.includes('id="dict-favorites"'));
 assert(html.includes('id="round-score"')&&html.includes('href="/learn.css"'));
 const details=links.map(link=>fs.readFileSync('public'+link+'index.html','utf8'));
 for(const detail of details)assert(detail.includes('<dd>')&&detail.includes('https://'),l);
}
assert(fs.readFileSync('public/robots.txt','utf8').includes('Sitemap: '+base+'/sitemap.xml'));
new vm.Script(fs.readFileSync('public/content-share.js','utf8'));
console.log('PASS:',urls.length,'canonical URLs, hreflang, five locales, dictionary links, script syntax, robots.txt');

/* Check the expanded lexicon on every actual localized, generated detail page. */
const root=fs.readFileSync('public/index.html','utf8');
const take=(start,end)=>{const a=root.indexOf(start),b=root.indexOf(end,a);assert(a>=0&&b>a,start);return root.slice(a,b)};
const declarations=[take('const words=','function quiz()'),take('const newWords=','function lesson(i)'),take('const moreRows=','function more(i)'),take('const slang=','const termSlug='),take('if(words.length===3){','quiz();progress();lesson(i);')].join('\n');
const entries=vm.runInNewContext(declarations+'\n;dictionaryEntries()',Object.create(null),{timeout:1000});
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
assert(entries.length>=100);
assert.equal(new Set(entries.map(e=>slug(e[0]))).size,entries.length);
assert.equal(urls.length,10+entries.length*langs.length);
const expansion=["Colmado","Calimete","Pasola","Patana","Parqueo","Moro","Sancocho","Mofongo","Pica pollo","Frío-frío","Ñapa","Bulto","Rebulú","Teteo","Juntadera","Papaúpa","Asfixie","Quillarse","Enllavado","Coger lucha","Hacer un serrucho","Cuartos","Chiripa","Amemao","Carajito","Chuflay","Cotorro","Maipiolo"];
for(const name of expansion){
 const e=entries.find(row=>row[0]===name);
 assert(e,name+' missing');
 assert.equal(e.length,7,name);
 assert(e[2]&&e[5]&&e[4].length===5&&e[4].every(t=>typeof t==='string'&&t.trim()),name);
 assert(['chat','street','warning','daily'].includes(e[3]),name);
 assert.equal(new URL(e[6]).protocol,'https:',name);
 for(const [i,l] of langs.entries()){
  const path='/'+l+'/woerterbuch/'+slug(name)+'/';
  const page=fs.readFileSync('public'+path+'index.html','utf8');
  assert(urls.includes(base+path),path);
  for(const field of [e[4][i],e[2],e[5]])assert(page.includes('<dd>'+esc(field)+'</dd>'),path+' missing '+field);
  assert(page.includes('href="'+esc(e[6])+'"'),path+' missing source');
  assert(page.includes('src="/content-share.js"'),path+' missing share script');
 }
}
console.log('PASS:',expansion.length,'new entries across five languages with examples, meanings, sources and sharing; total:',entries.length);
