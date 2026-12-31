import assert from 'node:assert/strict';
import test from 'node:test';
import {demand} from './social-demand.mjs';
import {discover} from './social-discovery.mjs';
const lead=title=>demand({title,intel:{eligible:true},platform:'LinkedIn'});
test('explicit sourcing with quantities and deadline',()=>{
 const x=lead('We need 200 panels of formwork, delivery by 2027-03-22');
 assert.equal(x.qty,'200 panels');assert.ok(x.deadline);assert.equal(x.priority,2);
 assert.ok(lead('أبحث عن مورد سقالات في الرياض').direct);
});
test('exclude sellers, cancelled requests and recruitment',()=>{
 for(const s of ['We supply scaffolding, contact us for a request for quotation','No longer looking for a contractor','Hiring a scaffolder, send your CV. We need scaffolding','What is an RFQ?','Request for quotation template for construction'])assert.equal(lead(s),null);
});
test('LinkedIn profiles never count as original posts',()=>{
 const url='https://www.linkedin.com/posts/brand_project-activity-1234567890-aaaa/';
 assert.deepEqual(discover(url+' https://www.linkedin.com/company/brand/','LinkedIn'),[url]);
});
