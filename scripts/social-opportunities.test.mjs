import test from 'node:test';
import assert from 'node:assert/strict';
import {parse,csv,current,classify,collect,renderBoard,insights} from './social-opportunities.mjs';
test('CSV quoted multiline fields and escaped quotes',()=>{
 assert.deepEqual(csv('"title-titre-eng",id\r\n"a, b\n""c""",123')[0],{'title-titre-eng':'a, b\n"c"',id:'123'});
 assert.throws(()=>csv('login'));
});
test('materials versus project signals',()=>{
 for(const [s,p] of [['scaffolding','脚手架'],['concrete formwork','模板'],['guardrail','工程配件'],['bridge rehabilitation','关联工程']])assert.equal(classify(s)[0].product,p);
 assert.equal(classify('software scaffolding').length,0);
});
test('exclude awards, same-day deadlines, deduplicate',()=>{
 const n={type_of_notice_description:'Solicitation',due_date:'2027-03-05',request_id:'1234',short_title:'scaffolding',agency_name:'test'};
 const {rows}=parse('NYC',JSON.stringify([n,n,{...n,type_of_notice_description:'Award'}]));
 assert.equal(rows.length,2);
 assert.equal(current(rows,Date.parse('2027-03-04')).length,1);
 assert.equal(current(rows,Date.parse('2027-03-05')).length,0);
});
test('expired fallback cannot appear live and external text is escaped',async()=>{
 const d={records:[],window:{start:'2029-01-01'},generatedAt:'2029-01-03',day:'2029-01-03'};
 d.opportunities=insights(d,await collect(Date.parse(d.generatedAt),async()=>({ok:false,status:403})));
 assert.equal(d.opportunities.rows.length,0);
 assert.ok(d.opportunities.checks.every(x=>x.status.includes('缺口')));
 d.opportunities.leads.push({title:'<img src=x>',url:'javascript:alert(1)'});
 const html=renderBoard(d);assert.ok(!html.includes('<img'));assert.ok(!html.includes('javascript:'));
});