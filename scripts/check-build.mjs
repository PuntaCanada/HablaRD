import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const langs=['de','es','en','fr','pt'];
const base=(process.env.SITE_URL||'https://hablard.pages.dev').replace(/\/$/,'');
const sitemap=fs.readFileSync('public/sitemap.xml','utf8');
const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
assert.equal(urls.length,new Set(urls).size);
assert(urls.length>=370);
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
