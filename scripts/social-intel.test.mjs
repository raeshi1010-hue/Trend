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