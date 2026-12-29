import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from './social-prepare.mjs';
import {structuredSource} from './social-structured.mjs';
test('Beijing boundary, URL validation and idempotent imports',()=>{
 const now=Date.parse('2026-12-28T17:00:00Z');
 const post={platform:'YouTube',url:'https://www.youtube.com/watch?v=Yg7ibFaruzU&t=42',publishedAt:'2026-12-28T16:00:00Z',title:'Formwork',privateData:1};
 const items=[post,post,{...post,url:'https://evil.test/watch?v=Yg7ibFaruzU'}];
 const run=base=>prepare(base,[{now:new Date(now).toISOString(),items}],now);
 const r=run([]);assert.equal(r.length,1);assert.equal(r[0].day,'2026-12-29');assert.equal(r[0].privateData,undefined);assert.deepEqual(run(r),r);
 post.publishedAt='2026-12-28T15:59:59Z';assert.equal(run([]).length,0);
});
test('Screwfix ignores the feed reply time',async()=>{
 const url='https://community.screwfix.com/forums/builders-talk.2004/index.rss';
 const request=async u=>new Response(u===url?'<item><title>Roof</title><link>https://community.screwfix.com/threads/roof.123/</link><pubDate>2026-12-28T22:00:00Z</pubDate></item>':'<article data-author="a"><time datetime="2025-11-10T00:00:00Z"></time></article>');
 const r=await structuredSource({name:'Screwfix Community',url},{request});
 assert.equal(r.items[0].publishedAt,'2025-11-10T00:00:00.000Z');
});
