import test from 'node:test';
import assert from 'node:assert/strict';
import {probe,linksFrom,identity,blocked} from './social-recheck.mjs';
import {directPost} from './social-public-links.mjs';
const link='https://www.instagram.com/company/reel/xyz1234/',now=Date.parse('2026-12-31T04:00Z');
test('same post variants share one key, unrelated hosts excluded',()=>{
 assert.equal(identity('Instagram',link),identity('Instagram','https://www.instagram.com/p/xyz1234/'));
 assert.deepEqual(linksFrom('<a href="/company/reel/xyz1234/">ok</a> https://fake.test/p/1234567','Instagram',true),[link]);
});
test('JSON-LD date belongs to exact post, never modification',()=>{
 const html=JSON.stringify({url:link,datePublished:'2026-12-28T12:00:00Z',name:'Formwork'});
 const page='<script type="application/ld+json">'+html+'</script>';
 assert.ok(directPost('Instagram',link,page));
 assert.ok(!directPost('Instagram',link,page.replace('datePublished','dateModified')));
 assert.ok(!directPost('Instagram',link,page.replace('xyz1234','other789')));
});
test('no requests during restricted cooldown, transient retry recovers',async()=>{
 const s={items:[],status:''};let calls=0;
 const read=async()=>{calls++;return {ok:false,kind:'access_restricted'}};
 await probe(s,'Instagram',[link,link],null,read,directPost,now);
 const next={items:[],status:''};
 await probe(next,'Instagram',[],s.publicChecks,read,directPost,now+1);
 assert.equal(calls,1);assert.equal(next.publicChecks.queue.length,1);
 await probe(next,'Instagram',[],next.publicChecks,async()=>({ok:true,body:''}),()=>({url:link,publishedAt:'2026-12-30T10:00Z'}),now+13*3600000);
 assert.equal(next.items.length,1);
 assert.ok(blocked({attempts:[{httpStatus:999}]}));
});
