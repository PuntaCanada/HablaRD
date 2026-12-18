import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const html=fs.readFileSync('public/index.html','utf8');
const dict=html.slice(html.indexOf('let refreshDictionaryFavorites='),html.indexOf('</script>',html.indexOf('let refreshDictionaryFavorites=')));
const quiz=html.slice(html.indexOf('function quiz()'),html.indexOf('</script>',html.indexOf('function quiz()')));
const langs=['de','es','en','fr','pt'];
const entries=Array.from({length:29},(_,i)=>['Term '+String(29-i).padStart(2,'0'),'', 'General '+i,i%2?'chat':'daily',langs.map(l=>l+' meaning '+i),'Example '+i,'https://example.com/'+i]);
entries[0][0]="To' frío";entries[0][1]='to frio';entries[1][0]='Bacanería';
class Node{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.hidden=false;this.disabled=false;this.value='';this.checked=false;this.textContent='';}
 append(...nodes){for(const node of nodes)if(typeof node==='object')this.children.push(node)}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 setAttribute(name,value){this.attrs[name]=String(value)}
 getAttribute(name){return this.attrs[name]??null}
 focus(){}
 all(){return this.children.flatMap(n=>[n,...n.all()])}
 querySelectorAll(s){return this.all().filter(n=>s[0]==='.'?n.className===s.slice(1):s==='[data-favorite-id]'?!!n.dataset.favoriteId:n.tagName===s)}
 querySelector(s){return this.querySelectorAll(s)[0]||null}
 click(){if(!this.disabled)this.onclick?.()}
}
function fixture(lang){
 const elements=new Map(),storage=new Map();const get=id=>{if(!elements.has(id))elements.set(id,new Node(id==='dict-results'?'div':'span'));return elements.get(id)};
 const document={documentElement:{lang},querySelector:s=>get(s.slice(1)),getElementById:get,createElement:t=>new Node(t),createTextNode:t=>{const n=new Node('text');n.textContent=t;return n}};
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))};
 const flashFavorites=new Set(),window={},termSlug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const ctx=vm.createContext({document,window,localStorage,flashFavorites,langs,termSlug,dictionaryEntries:()=>entries,shuffled:a=>[...a],flashcards:()=>{},Date});
 vm.runInContext(dict+'\n'+quiz+'\n;dictionary(langs.indexOf(document.documentElement.lang));quiz();progress()',ctx);
 return {get,storage,flashFavorites,ctx};
}
for(const lang of langs)test(lang+': dictionary pagination, accent search, sorting and shared favourites',()=>{
 const f=fixture(lang),{get}=f,root=get('dict-results'),count=get('dict-count'),more=get('dict-more');
 assert.equal(root.querySelectorAll('article').length,12);assert.equal(count.dataset.total,29);assert.match(count.textContent,/^12 .+ 29 /);assert.equal(count.textContent.match(/29/g).length,1);assert.equal(more.hidden,false);
 more.click();assert.equal(root.querySelectorAll('article').length,24);more.click();assert.equal(root.querySelectorAll('article').length,29);assert.equal(more.hidden,true);
 get('dict-search').value='to frio';get('dict-search').oninput();assert.equal(root.querySelectorAll('article').length,1);assert.equal(root.querySelector('h3').textContent,"To' frío");
 get('dict-search').value='zzzzz';get('dict-search').oninput();assert.equal(root.querySelectorAll('article').length,0);assert.equal(more.hidden,true);
 get('dict-search').value='';get('dict-search').oninput();
 get('dict-sort').value='asc';get('dict-sort').onchange();let names=root.querySelectorAll('h3').map(n=>n.textContent);assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'es',{sensitivity:'base'})));
 get('dict-sort').value='desc';get('dict-sort').onchange();names=root.querySelectorAll('h3').map(n=>n.textContent);assert.deepEqual(names,[...names].sort((a,b)=>b.localeCompare(a,'es',{sensitivity:'base'})));
 get('dict-sort').value='original';get('dict-sort').onchange();
 const fav=root.querySelector('.dict-favorite');fav.click();assert.equal(fav.getAttribute('aria-pressed'),'true');assert.equal(JSON.parse(f.storage.get('hablard-favorites-v1')).length,1);
 get('dict-favorites').checked=true;get('dict-favorites').onchange();assert.equal(root.querySelectorAll('article').length,1);root.querySelector('.dict-favorite').click();assert.equal(root.querySelectorAll('article').length,0);assert.deepEqual(JSON.parse(f.storage.get('hablard-favorites-v1')),[]);
 get('dict-favorites').checked=false;get('dict-favorites').onchange();get('dict-category').value='chat';get('dict-category').onchange();assert(root.querySelectorAll('article').every(a=>a.dataset.category==='chat'));
});
for(const lang of langs)test(lang+': quiz retries, no duplicate round points, lifetime progress preserved',()=>{
 const f=fixture(lang),root=f.get('quiz'),a=root.querySelector('article'),answers=a.querySelector('.quiz-answers').querySelectorAll('button'),right=answers.find(b=>b.textContent===lang+' meaning 0'),wrong=answers.find(b=>b!==right);
 assert.equal(root.querySelectorAll('article').length,12);assert.equal(f.get('round-score').textContent,'0 / 12');wrong.click();assert.equal(wrong.dataset.answer,'wrong');assert.equal(f.get('round-score').textContent,'0 / 12');
 right.click();assert.equal(right.dataset.answer,'correct');assert.equal(f.get('round-score').textContent,'1 / 12');assert.equal(f.get('score').textContent,'1 / 29');assert(answers.every(b=>b.disabled));right.click();assert.equal(f.get('round-score').textContent,'1 / 12');root.querySelector('.quiz-next').click();assert.equal(f.get('round-score').textContent,'0 / 12');assert.equal(f.get('score').textContent,'1 / 29');
});
