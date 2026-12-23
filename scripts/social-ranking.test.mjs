import test from 'node:test';
import assert from 'node:assert/strict';
import {measure,category,analyze,audit,unrelated} from './social-ranking.mjs';
import {followup} from './social-followup.mjs';
const now=Date.parse('2026-12-23T01:00:00Z');
const row=(h,v)=>({url:'https://www.youtube.com/watch?v=abcdefghijk',title:'Table formwork',platform:'YouTube',observedAt:new Date(now-h*36e5).toISOString(),metrics:{viewCount:v}});
test('growth uses nearest observation at each horizon, across same posts only',()=>{
 const a=measure(row(0,150),[row(24,100),row(25,17),row(72,0),row(168,12),{...row(24,0),url:'other'}],now);
 assert.deepEqual(Object.values(a.growth).map(g=>g.delta),[50,150,138]);
 assert.deepEqual(measure(row(0,500),[row(36,0)],now).growth,{});
 assert.deepEqual(measure(row(48,500),[row(72,0)],now).growth,{});
});
test('separate specialties and reject irrelevant titles',()=>{
 assert.equal(category(row(0,2)),'台模');
 assert.equal(category({title:'H20 Timber Beam Table Formwork System'}),'H20 木梁模板');
 assert.equal(category({title:'reinforcing steel'}),'钢材与钢筋');
 assert.ok(unrelated({title:'Car tinting in Dubai'}));
});
test('rank-only archival records excluded from intake counts',()=>{
 const d=analyze({generatedAt:new Date(now).toISOString(),records:[],tracked:[row(0,4)]},[{records:[row(168,1)]}]);
 assert.equal(d.summary.total,0);assert.equal(d.summary.windows[168].rising,1);
 assert.throws(()=>audit({...d,day:'2026-12-23'},''));
});
test('follow-up matches prior IDs and never exposes credentials',async()=>{
 const history=[{records:[row(24,100),row(72,20)]}];
 const r=await followup(history,now,'dummy',async()=>({ok:true,json:async()=>({items:[{id:'abcdefghijk',statistics:{viewCount:'180'}}]})}));
 assert.equal(r.rows.length,1);assert.equal(r.rows[0].metrics.viewCount,180);
 assert.ok(!JSON.stringify(await followup(history,now,'dummy',async()=>{throw Error('dummy')})).includes('dummy'));
});
test('refresh preserves a valid earlier comparison without changing current count',()=>{
 const d=analyze({kind:'daily',day:'2026-12-23',generatedAt:new Date(now).toISOString(),records:[row(0,200)]},[{day:'2026-12-23',records:[row(6,110)]},{day:'2026-12-22',records:[row(30,100)]}]);
 assert.equal(d.records[0].analysis.growth[24].delta,10);
 assert.equal(d.records[0].metrics.viewCount,200);
 assert.equal(d.checkpoints.length,1);
});