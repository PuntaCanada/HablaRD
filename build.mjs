import {buildPartners} from './partners.mjs';
import {runInNewContext} from 'node:vm';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const html=readFileSync('public/index.html','utf8');
const langs=['de','es','en','fr','pt'];
const titles=JSON.parse(html.match(/titles=(\[[^\]]+\])/)[1]);
const intros=JSON.parse(html.match(/intro=(\[[^\]]+\])/)[1]);
const origin=(process.env.SITE_URL||'https://hablard.pages.dev').replace(/\/$/,'');
if(origin && !/^https:\/\/[a-z0-9.-]+$/i.test(origin)) throw Error('Invalid SITE_URL');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const alternates=langs.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+(origin||'')+'/'+l+'/">').join('')+'<link rel="alternate" hreflang="x-default" href="'+origin+'/es/">';
writeFileSync('public/robots.txt','User-agent: *\nAllow: /\n'+(origin?'Sitemap: '+origin+'/sitemap.xml\n':''));
const sitemapPages=langs.map(l=>'/'+l+'/');

/* Read only trusted, repository-owned data declarations, not browser event code. */
const take=(start,end)=>{const a=html.indexOf(start),z=html.indexOf(end,a);if(a<0||z<0)throw Error('Missing dictionary data: '+start);return html.slice(a,z)};
const declarations=[
 take('const words=','function quiz()'),
 take('const newWords=','function lesson(i)'),
 take('const moreRows=','function more(i)'),
 take('const slang=','const termSlug='),
 take('if(words.length===3){','quiz();progress();lesson(i);')
].join('\n');
const entries=runInNewContext(declarations+"\n;dictionaryEntries()",Object.create(null),{timeout:1000});
const termSlug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const clean=html.replace(/<link rel="(?:canonical|alternate)"[^>]*>/g,'');
const dictTitles=['Dominikanisches Wörterbuch','Diccionario dominicano','Dominican dictionary','Dictionnaire dominicain','Dicionário dominicano'];
const localizedDescriptions=['Dominikanische Ausdrücke mit Bedeutungen, Beispielen, Wörterbuch, Quiz und Karteikarten.','Expresiones dominicanas con significados, ejemplos, diccionario, quiz y tarjetas.','Dominican Spanish expressions with meanings, examples, dictionary, quiz and flashcards.','Expressions dominicaines avec sens, exemples, dictionnaire, quiz et cartes.','Expressões dominicanas com significados, exemplos, dicionário, quiz e cartões.'];
for(const [i,l] of langs.entries()){
 const title=titles[i]+' | HablaRD',desc=localizedDescriptions[i],url=origin+'/'+l+'/';
 const cards=entries.map(e=>'<article data-category="'+esc(e[3])+'"><h3><a href="/'+l+'/woerterbuch/'+termSlug(e[0])+'/">'+esc(e[0])+'</a></h3><p>'+esc(e[4][i])+'</p><p>'+esc(e[5])+'</p></article>').join('');
 let page=clean.replace('<html lang="es">','<html lang="'+l+'">').replace(/<title>.*?<\/title>/,'<title>'+esc(title)+'</title>').replace(/<meta name="description" content="[^"]*">/,'<meta name="description" content="'+esc(desc)+'">').replace(/(<h1 id="heading">).*?(<\/h1>)/,'$1'+esc(titles[i])+'$2').replace(/(<p id="intro">).*?(<\/p>)/,'$1'+esc(intros[i])+'$2').replace(/(<h2 id="dict-title">).*?(<\/h2>)/,'$1'+esc(dictTitles[i])+'$2').replace(/<!--dictionary:start-->[\s\S]*?<!--dictionary:end-->/,'<!--dictionary:start-->'+cards+'<!--dictionary:end-->').replace('</head>',alternates+'<link rel="canonical" href="'+url+'"></head>');
 for(const [key,val] of [['og:title',title],['og:description',desc],['og:url',url],['twitter:title',title],['twitter:description',desc]])page=page.replace(new RegExp('(<meta (?:name|property)="'+key+'" content=")[^"]*(">)'),'$1'+esc(val)+'$2');
 mkdirSync('public/'+l,{recursive:true});
 writeFileSync('public/'+l+'/index.html',page.replace("apply(stored||navigator.language.slice(0,2))","apply('"+l+"')"));
 if(l==='es')writeFileSync('public/index.html',page);
}
const seen=new Set();
const shareLabels=[['Diesen Ausdruck teilen','Link kopieren','Teilen'],['Compartir esta expresión','Copiar enlace','Compartir'],['Share this expression','Copy link','Share'],['Partager cette expression','Copier le lien','Partager'],['Compartilhar esta expressão','Copiar link','Compartilhar']];
function shareMarkup(i,title,url){const q=encodeURIComponent;const links=[['WhatsApp','https://wa.me/?text='+q(title+' '+url)],['Facebook','https://www.facebook.com/sharer/sharer.php?u='+q(url)],['X','https://twitter.com/intent/tweet?text='+q(title)+'&url='+q(url)],['Telegram','https://t.me/share/url?url='+q(url)+'&text='+q(title)]];return '<section class="content-share" aria-label="'+esc(shareLabels[i][0])+'"><h2>'+esc(shareLabels[i][0])+'</h2><nav>'+links.map(([name,href])=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">'+name+'</a>').join('')+'<button type="button" data-copy>'+esc(shareLabels[i][1])+'</button><button type="button" data-native hidden>'+esc(shareLabels[i][2])+'</button></nav><output aria-live="polite"></output></section>'}

const labels=[['Dominikanisches Wörterbuch','Bedeutung','Standardspanisch','Schreibvarianten','Beispiel','Quelle','Sprachgebrauch','Zurück zum Wörterbuch','Umgangssprachlich / Kontext beachten'],['Diccionario dominicano','Significado','Español general','Variantes','Ejemplo','Fuente','Uso','Volver al diccionario','Coloquial / depende del contexto'],['Dominican dictionary','Meaning','General Spanish','Variants','Example','Source','Usage','Back to dictionary','Informal / context matters'],['Dictionnaire dominicain','Sens','Espagnol général','Variantes','Exemple','Source','Usage','Retour au dictionnaire','Familier / selon le contexte'],['Dicionário dominicano','Significado','Espanhol geral','Variantes','Exemplo','Fonte','Uso','Voltar ao dicionário','Coloquial / depende do contexto']];
const usage=[['Chat','Straßensprache','Abwertend / vorsichtig verwenden','Alltag'],['Chat','Calle','Despectivo / usar con cuidado','Cotidiano'],['Chat','Street','Derogatory / use with caution','Everyday'],['Chat','Rue','Péjoratif / prudence','Quotidien'],['Chat','Rua','Pejorativo / cuidado','Cotidiano']];
for(const e of entries){
 const id=termSlug(e[0]);if(!id||seen.has(id)||e[4].length!==5||!/^https:\/\//.test(e[6]))throw Error('Invalid or duplicate dictionary entry: '+e[0]);seen.add(id);
 const path=l=>'/'+l+'/woerterbuch/'+id+'/';
 for(const [i,l] of langs.entries()){
 const t=labels[i],title=e[0]+' – '+e[4][i]+' | HablaRD',url=path(l);
 const alt=langs.map(x=>'<link rel="alternate" hreflang="'+x+'" href="'+(origin||'')+path(x)+'">').join('')+'<link rel="alternate" hreflang="x-default" href="'+(origin||'')+path('es')+'">';
 const field=(k,v)=>v?'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>':'';
 const nav=langs.map(x=>'<a hreflang="'+x+'" href="'+path(x)+'">'+x.toUpperCase()+'</a>').join(' ');
 const absolute=(origin||'https://hablard.pages.dev')+url;
 const page='<!doctype html><html lang="'+l+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><meta name="description" content="'+esc(e[0]+' – '+e[4][i])+'">'+alt+(origin?'<link rel="canonical" href="'+origin+url+'">':'')+'<meta property="og:type" content="article"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(e[4][i])+'"><meta property="og:url" content="'+esc(absolute)+'"><meta name="twitter:card" content="summary"><link rel="stylesheet" href="/content-share.css"><script defer src="/content-share.js"></script><style>body{font:18px system-ui;background:#f4f6fb;color:#17233b;margin:0}main{max-width:720px;margin:auto;padding:24px}article{background:#fff;padding:24px;border-radius:18px}a{color:#6744a8;overflow-wrap:anywhere}nav{display:flex;gap:16px;flex-wrap:wrap}dt{font-weight:bold;margin-top:16px}dd{margin:4px 0}h1{font-size:clamp(30px,7vw,56px);overflow-wrap:anywhere}a:focus-visible{outline:3px solid #6744a8}.content-share nav{gap:8px}.content-share a,.content-share button{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:8px;cursor:pointer}.content-share output{overflow-wrap:anywhere}@media(prefers-color-scheme:dark){body{background:#141927;color:#e8ecf5}article{background:#222a3b}a{color:#c7b5ff}}</style></head><body><main><a href="/'+l+'/#dictionary">HablaRD · '+esc(t[7])+'</a><nav aria-label="Language">'+nav+'</nav><article><p>'+esc(t[0])+'</p><h1>'+esc(e[0])+'</h1><dl>'+field(t[1],e[4][i])+field(t[2],e[2])+field(t[3],e[1])+field(t[4],e[5])+field(t[6],usage[i][['chat','street','warning','daily'].indexOf(e[3])]||t[8])+'</dl><p><a href="'+esc(e[6])+'">'+esc(t[5])+'</a></p>'+shareMarkup(i,title,absolute)+'</article></main></body></html>';
 mkdirSync('public'+url,{recursive:true});writeFileSync('public'+url+'index.html',page);sitemapPages.push(url);
 }
}
sitemapPages.push(...buildPartners(origin));
if(origin)writeFileSync('public/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+sitemapPages.map(p=>'<url><loc>'+origin+p+'</loc></url>').join('')+'</urlset>');

