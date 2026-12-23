import {merge} from './social-chrome.mjs';
import {plan,config} from './social-rotation.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const now=Date.parse('2026-12-23T06:00:00Z'),base={kind:'daily',day:'2026-12-23',generatedAt:new Date(now).toISOString(),records:[],manual:[],note:''};
const r={platform:'Instagram',url:'https://www.instagram.com/pericorporate/p/DhNlk-WEq5M/',title:'Bridge',publishedAt:'2026-12-21',metrics:{likes:0,comments:null}};
const b={observedAt:base.generatedAt,items:[r,{...r,url:'https://www.instagram.com/p/DhNlk-WEq5M/?tracking=1'},{...r,url:'https://example.com/'},{...r,url:'https://www.instagram.com/p/abcd1234/',publishedAt:'2026-11-23'}]};
test('Chrome dedupe, missing values and date isolation',()=>{
 const out=merge(base,[b],now);
 assert.equal(out.manual.length,1);assert.deepEqual(out.manual[0].metrics,{likes:0});
 assert.equal(merge({...base,records:[r]},[b],now).manual.length,0);
 assert.equal(merge(base,[{...b,observedAt:'2026-12-22T12:00:00Z'}],now).manual.length,0);
 assert.throws(()=>merge({...base,day:'2026-12-21'},[b],now));
});
test('weekly keeps prior batches only from Monday Beijing',()=>{
 const weekly={...base,kind:'weekly'};
 assert.equal(merge(weekly,[{...b,observedAt:'2026-12-22T02:00:00Z'}],now).manual.length,1);
 assert.equal(merge(weekly,[{...b,observedAt:'2026-12-20T15:00:00Z'}],now).manual.length,0);
});
test('daily rotation reaches every profile and keyword',()=>{
 const all=Array.from({length:30},(_,i)=>plan('2026-12-'+String(i+1).padStart(2,'0'))).flat();
 for(const [p,a] of Object.entries(config.accounts)){
 const rows=all.filter(r=>r.platform===p);
 assert.equal(new Set(rows.flatMap(x=>x.profiles)).size,a.length);
 assert.equal(new Set(rows.flatMap(x=>x.queries)).size,Object.values(config.topics).flat().length);
 }
});