import {readFileSync,readdirSync,existsSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
const EXPECTED={
 moscow:[1812,1896,1913,1957,1985,2000],'saint-petersburg':[1825,1900,1917,1960,1991,2000],yerevan:[1828,1918,1935,1965,1988,2000],tbilisi:[1801,1880,1918,1955,1989,2000],
 paris:[1789,1889,1920,1944,1968,2000],london:[1666,1851,1888,1940,1966,2000],berlin:[1871,1920,1936,1961,1989,2000],rome:[100,1500,1870,1930,1960,2000],
 vienna:[1780,1850,1900,1918,1955,2000],prague:[1618,1850,1918,1968,1989,2000],barcelona:[1714,1888,1929,1936,1992,2000],amsterdam:[1650,1850,1900,1945,1970,2000],
 tokyo:[1603,1868,1923,1964,1985,1995],beijing:[1420,1750,1900,1949,1978,2008],shanghai:[1843,1900,1930,1949,1980,2000],
 'hong-kong':[1842,1900,1950,1970,1997,2000],seoul:[1394,1900,1953,1970,1988,2000],singapore:[1819,1900,1945,1965,1980,2000],
 istanbul:[537,1453,1700,1900,1923,2000],cairo:[969,1517,1800,1900,1952,2000],dubai:[1833,1900,1950,1971,1990,2010],
 'new-york':[1776,1880,1920,1950,1985,2000],'los-angeles':[1850,1910,1930,1960,1984,2000],'rio-de-janeiro':[1763,1822,1900,1950,1960,2000]
};
const app=resolve(process.argv[2]||'.');
const isFinal=process.argv.includes('--final');
const read=(x)=>JSON.parse(readFileSync(x,'utf8'));
const listed=(p,regex)=>existsSync(p)?readdirSync(p).filter(f=>regex.test(f)):[];
const cities=listed(join(app,'content/cities'),/\.json$/).flatMap(f=>read(join(app,'content/cities',f)).cities);
const assets=listed(join(app,'content'),/^art(?:-.*)?\.json$/).map(f=>read(join(app,'content',f)));
const artwork=assets.flatMap(x=>x.items);
const comparisons=assets.flatMap(x=>x.comparisons||[]);
const findings={catalogErrors:[],assetsErrors:[],missingCities:[],localeWarnings:[],unlistedSources:[],sources:[],counts:{}};
const normalize=(u)=>{let v=new URL(u);return v.host+v.pathname.replace(/\/$/,'')+v.search+v.hash};
const refs=new Map(), seen=new Set(), covered=new Set();
let factCount=0,priceCount=0,eventCount=0,scenes=0;
for(const c of cities){
 if (seen.has(c.slug)) findings.catalogErrors.push('Duplicate city '+c.slug);
 seen.add(c.slug);
 const actual=c.journeys.map(j=>j.year).sort((a,b)=>a-b);
 if (String(actual)!==String(EXPECTED[c.slug])) findings.catalogErrors.push('Wrong years '+c.slug+' '+actual.join(','));
 for(const j of c.journeys) {
   const id=c.slug+'/'+j.year;
   for (const [key,v] of Object.entries({title:j.title,summary:j.summary,place:j.place,daily:j.daily})) {
     if(!v?.ru||!v?.en) findings.catalogErrors.push('Missing locale '+id+' '+key);
     else if(v.ru===v.en||!/[А-ЯЁ]/i.test(v.ru)||!/[A-Z]/i.test(v.en)) findings.localeWarnings.push(id+'/'+key);
   }
   if (j.daily) scenes++;
   if ((j.facts??[]).length<2) findings.catalogErrors.push('Fewer than 2 facts '+id);
   factCount+=(j.facts??[]).length;eventCount+=(j.events??[]).length;priceCount+=(j.prices??[]).length;
   const sourceURLs=new Set((j.sources||[]).map(s=>normalize(s.url)));
   for(const s of [...j.sources,...j.facts,...(j.events||[]),...(j.prices||[])]) {
     const u=new URL(s.url);
     if(u.protocol!=='https:'||u.username||u.password) findings.catalogErrors.push('Unexpected or sensitive URL '+id);
     const normalized=normalize(u);
     refs.set(normalized,u.host);
     if(!sourceURLs.has(normalized)) findings.unlistedSources.push(id+' '+s.url);
   }
 }
}
findings.missingCities=Object.keys(EXPECTED).filter(c=>!seen.has(c));
let mediaBytes=0;
for(const a of artwork){
 if(!a.url||!a.artist||!a.date||!a.license||!a.source||!/public domain|cc0|CC BY/i.test(a.license))findings.assetsErrors.push('Missing or undeclared rights '+a.id);
 if(a.url && new URL(a.url).hostname==='upload.wikimedia.org')findings.assetsErrors.push('CDN used as attribution page '+a.id);
 covered.add(a.city);
 for(const f of new Set([a.path,a.thumb].filter(Boolean))) {
   const local=join(app,'public',f.replace(/^\//,''));
   if(existsSync(local))mediaBytes+=statSync(local).size;
   else findings.assetsErrors.push('Broken image '+a.id+'/'+f);
 }
}
findings.counts={cities:cities.length,journeys:cities.reduce((n,c)=>n+c.journeys.length,0),factCount,eventCount,priceCount,scenes,uniqueSourceLocators:refs.size,media:artwork.length,citiesWithMedia:covered.size,comparisons:comparisons.length,mediaBytes};
findings.sources=Object.entries([...refs.values()].reduce((m,domain)=>(m[domain]=(m[domain]||0)+1,m),{})).sort((a,b)=>b[1]-a[1]);
console.log(JSON.stringify(findings,null,2));
if (findings.catalogErrors.length||findings.assetsErrors.length||(isFinal&&findings.missingCities.length))process.exitCode=1;
