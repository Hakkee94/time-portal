import test from 'node:test';
import assert from 'node:assert/strict';
import { approval, draft, findAssetCandidates, providerConfig, spotCheck, validatePacket } from '../scripts/editorial.mjs';

const bilingual=(ru,en)=>({ru,en});
function sample() {
  return {city:'sample-town',cityName:bilingual('Учебный город','Sample town'),year:1900,
    editorTitle:bilingual('Город у станции','Town by the station'),
    editorSummary:bilingual('Вымышленный пример о городском движении.','A fictional example about traffic in a town.'),
    place:bilingual('Учебное место около вымышленной станции','A sample location by the fictional station'),
    sources:[{id:'municipal-intake',label:'Fictional record, for this test only',class:'primary',url:'https://www.loc.gov/item/fictional'}],
    evidence:[
      {id:'platform',sourceId:'municipal-intake',kind:'fact',locator:'Example, line 2',text:bilingual('Платформа находилась рядом с выходом.','The platform was near the exit.')},
      {id:'stop',sourceId:'municipal-intake',kind:'fact',locator:'Example, line 3',text:bilingual('Возле выхода отмечена остановка.','The plan marks a stop near the exit.'),eventScope:'city'}
    ],
    scene:bilingual('На выходе воображаемый пассажир сверяется с планом.','At the exit an imaginary passenger consults the plan.'),
    sceneEvidenceIds:['platform','stop']
  };
}
const completion=(o)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(o)}}]}));
const env={TP_AI_MODEL:'local-inference'};
const review=(v,ids=['platform','stop'])=>({approved:true,packetDigest:v.packetDigest,reviewer:'Human reviewer',note:'Read each relevant source and reviewed the scene.',checkedEvidenceIds:ids});
test('offline mode never uses a network and never treats a draft as a publication',async()=>{
 const out=await draft(sample(),{fetcher:()=>assert.fail('offline contacted network')});
 assert.equal(out.status,'needs-human-review');
 assert.equal(out.modelCandidate,null);
 assert.equal(out.journey.facts.length,2);
 assert.equal(out.journey.events.length,1);
 assert.notEqual(out.journey.daily,null);
});
test('unknown source IDs, missing locators, duplicate claims, and sourced non-price fail validation',()=>{
 const v=sample();v.evidence[0].sourceId='missing';assert.throws(()=>validatePacket(v),/source/);
 const q=sample();q.evidence[0].locator='';assert.throws(()=>validatePacket(q),/locator/);
 const dup=sample();dup.evidence[0].text=dup.evidence[1].text;assert.throws(()=>validatePacket(dup),/Duplicate/);
 const bad=sample();bad.evidence[0].price={item:bilingual('Билет','Ticket'),amount:bilingual('2 шиллинга','2 shillings')};
 bad.sources[0].class='secondary';assert.throws(()=>validatePacket(bad),/Price requires/);
});
test('conflicting records (including repeated values) not published as facts or used for an automatic scene',async()=>{
 const p=sample();
 p.evidence[0].conflictKey=p.evidence[1].conflictKey='entry-address';
 p.evidence[0].conflictValue='Left';p.evidence[1].conflictValue='Right';
 p.evidence.push({...p.evidence[0],id:'last-record',text:bilingual('Вторая запись: вход слева.','A second record places the entrance to the left.'),conflictValue:'Left'});
 const d=await draft(p);
 assert.equal(d.journey.facts.length,0);assert.equal(d.journey.daily,null);
 assert.deepEqual(d.conflicts[0].evidenceIds,['platform','last-record','stop']);
 assert.throws(()=>approval(p,d,review(d)),/conflicting/);
});
test('remote requires explicitly permitted mode, localhost is numeric, cloudy labels are rejected',()=>{
 assert.throws(()=>providerConfig('openai',{TP_OPENAI_KEY:'synthetic',TP_AI_MODEL:'test'}),/disabled/);
 assert.throws(()=>providerConfig('ollama',{...env,TP_OLLAMA_URL:'http://some.host/v1'}),/loopback/);
 assert.throws(()=>providerConfig('ollama',{TP_AI_MODEL:'q-model:cloud'}),/cloud/);
 assert.equal(providerConfig('ollama',env).url.href,'http://127.0.0.1:11434/v1/chat/completions');
});
test('malformed structure, fake sources and unknown evidence fall back to editor',async()=>{
 const p=sample();
 const o={title:p.editorTitle,summary:p.editorSummary,scene:p.scene,sceneEvidenceIds:['platform']};
 for (const candidate of [null,{...o,sources:['https://invalid.example']},{...o,sceneEvidenceIds:['missing']},
   {...o,summary:bilingual('Вложенная ссылка https://invalid.example в тексте','Invented link https://invalid.example in prose')}]){
   const d=await draft(p,{mode:'ollama',env,fetcher:()=>completion(candidate)});
   assert.equal(d.providerState,'ollama-rejected-to-editor');assert.equal(d.modelCandidate,null);
   assert.deepEqual(d.journey.facts, (await draft(p)).journey.facts);
 }
});
test('accepted structured response is an isolated suggestion; size and timeout produce fallback',async()=>{
 const p=sample();
 const o={title:bilingual('Черновик','An AI candidate'),summary:p.editorSummary,scene:p.scene,sceneEvidenceIds:['platform']};
 const d=await draft(p,{mode:'ollama',env,fetcher:(_u,req)=>{
   assert.equal(JSON.parse(req.body).response_format.json_schema.strict,true);
   return completion(o);
 }});
 assert.equal(d.providerState,'ollama-candidate');
 assert.equal(d.modelCandidate.title.en,'An AI candidate');assert.deepEqual(d.journey.title,p.editorTitle);
 for (const fetcher of [()=>{throw new Error('timeout')},()=>new Response('x'.repeat(128001))]){
  assert.equal((await draft(p,{mode:'ollama',env,fetcher})).providerState,'ollama-rejected-to-editor');
 }
});
test('review requires known packet hash, human record and explicit coverage', async()=>{
 const s=sample(),v=await draft(s);
 assert.throws(()=>approval(s,v,review(v,['stop'])),/needs review/);
 assert.throws(()=>approval({...s,year:1901},v,review(v)),/does not belong/);
 assert.equal(approval(s,v,review(v)).status,'ready-for-manual-merge-not-published');
});
test('spot-check does not fetch unknown origins or follow redirects or pretend to fact-check',async()=>{
 const s=sample();
 s.sources.push({id:'manual',label:'Only manual',class:'institution',url:'https://unlisted.example/item'});
 const out=await spotCheck(s,{fetcher:(u,o)=>{
  assert.equal(u.hostname,'www.loc.gov');assert.equal(o.redirect,'manual');
  return new Response('',{status:302,headers:{Location:'https://unlisted.example/private'}});
 }});
 assert.deepEqual(out.checked,[{id:'municipal-intake',status:'manual-redirect'},{id:'manual',status:'manual-origin-not-allowlisted'}]);
 assert.equal((await spotCheck(s,{fetcher:()=>new Response('<title>Catalog</title>')})).checked[0].status,'reachable-not-fact-checked');
});
test('Commons discovery only returns open-license metadata candidates from fixed hosts',async()=>{
 const page=(license,url)=>({title:'File:Study object',imageinfo:[{width:1100,height:900,url,descriptionurl:'https://commons.wikimedia.org/wiki/File:Study_object',
   extmetadata:{LicenseShortName:{value:license},Artist:{value:'<b>Example author</b>'}}}]});
 const r=await findAssetCandidates('a curated search',{fetcher:(u)=>{
  assert.equal(u.hostname,'commons.wikimedia.org');
  assert.equal(u.searchParams.get('gsrsearch'),'a curated search');
  return new Response(JSON.stringify({query:{pages:[page('CC BY 4.0','https://upload.wikimedia.org/test'),page('All rights reserved','https://upload.wikimedia.org/test'),page('Public domain','https://private.example/test')]}}));
 }});
 assert.equal(r.results.length,1);assert.equal(r.results[0].creator,'Example author');
 assert.equal(r.results[0].status,'candidate-check-origin-and-date');
});
