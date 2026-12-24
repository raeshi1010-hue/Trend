import test from 'node:test';
import assert from 'node:assert/strict';
import {intel} from './social-intel.mjs';
const check=(title,extra)=>intel({title,...extra});
test('query, profile, size and hashtag cannot establish geography',()=>{
 assert.equal(check('scafolding uk 190 cm #Dubai',{author:'London',discoveryRegion:'北美'}).region,'市场未确认');
 assert.equal(check('Formwork in Dubai and London').region,'多地区');
 assert.equal(check('سقالات في الرياض').region,'中东');
 assert.ok(check('Construction site in India').reject);
 assert.equal(check('roof #Philippines').eligible,false);
});
test('separate purchase leads, budgets and sellers',()=>{
 assert.equal(check('RFQ for concrete panels').stage,'招标询价待核');
 assert.equal(check('Roofing supplier - get a quote').stage,'供应推广');
 assert.equal(check('How much should I pay for a roof?').stage,'费用咨询');
 assert.equal(check('Scaffold contract awarded').stage,'成交或并购');
 assert.equal(check('Looking for a roofing contractor').stage,'寻源待核');
});
test('one tag per post and generic sound excluded from music',()=>{
 const x=check('Table formwork #DOKA',{hashtags:['#doka'],bgm:'original sound - A'});
 assert.deepEqual(x.tags,['#doka']);assert.ok(x.original);assert.equal(x.script.length,3);
 assert.equal(check('compares the holidays #construction').eligible,false);
});
test('screen unrelated concrete mentions and mixed locations',()=>{
 assert.ok(check('USA vs Canada! World championship #concrete').reject);
 assert.ok(check('Amaravati concrete pouring').reject);
 assert.equal(check('Фундаменты в США и Великобритании').region,'多地区');
 assert.equal(check('UK 190cm scafolding').eligible,false);
});
test('buyer stage respects engagement, resale and quote comparisons',()=>{
 assert.equal(check('MHCLG seeks tenders for Grenfell Memorial',{description:'前期市场调研'}).stage,'前期调研');
 assert.equal(check('Leak in Basement - Mitigation Quote').stage,'已有报价待比较');
 assert.equal(check('Recommend a ceiling to finish this garage').stage,'选材咨询');
 assert.equal(check('Scaffold supplier wanted in Sharjah').stage,'寻源待核');
 assert.equal(check('Scaffold supplier wanted - contract awarded').stage,'成交或并购');
 assert.equal(check('أبحث عن مورد سقالات في الدمام').region,'中东');
});
test('geography confidence separated from text mentions',()=>{
 assert.equal(check('Scaffold in Hamburg').verified,false);
 assert.equal(check('Roofing',{locationNote:'Seattle'}).confidence,'拍摄地点线索');
 assert.equal(check('Formwork #Texas',{author:'UK',market:'欧洲'}).region,'市场未确认');
 assert.equal(check('Thulba bridge',{market:'欧洲',marketBasis:'Germany project'}).verified,true);
});
test('scene scripts avoid unrelated budgets and audio guessing',()=>{
 assert.ok(!check('Leak in basement quote').script.join('').includes('$6,000'));
 assert.ok(check('Advice for Bathroom Window Repair').script.join('').includes('timber'));
 assert.equal(check('Scaffolding',{bgm:'suara asli - Artist'}).original,true);
 assert.equal(check('Scaffolding',{bgm:'Song',audioId:123}).audioId,null);
});
