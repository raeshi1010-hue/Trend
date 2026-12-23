import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,discover,redditFeed,metadata,collect} from './social-discovery.mjs';
test('restrict discovery to standalone posts on exact hosts',()=>{
 assert.equal(normalize('https://www.instagram.com.evil.net/p/abcdefg','Instagram'),null);
 assert.equal(normalize('https://www.instagram.com/login/','Instagram'),null);
 assert.deepEqual(discover('<a href="/reel/abc12345/"> https://instagram.com/reel/abc12345/?igsh=123','Instagram'),['https://www.instagram.com/reel/abc12345/']);
 assert.equal(discover('https://www.tiktok.com/@scaffold/video/7711739008014880033','TikTok').length,1);
});
test('Atom updated field never qualifies as initial publication',async()=>{
 const xml='<feed xmlns="http://www.w3.org/2005/Atom"><entry><link href="https://www.reddit.com/r/Construction/comments/abcd/title/"/><title>roof</title><updated>2026-12-21T01:02:03Z</updated><published>2026-12-19T01:02:03Z</published></entry></feed>';
 assert.equal((await redditFeed(xml))[0].publishedAt,'2026-12-19T01:02:03.000Z');
 assert.equal((await redditFeed(xml.replace(/<published>.*?<.published>/,''))).length,0);
});
test('Meta requires canonical match and publication',()=>{
 const u='https://www.facebook.com/reel/1513005194003934';
 const page='<meta property="og:url" content="'+u+'"><meta property="og:title" content="Scaffold">';
 assert.equal(metadata(page,u,'Facebook'),null);
 assert.equal(metadata(page+'<meta property="article:published_time" content="2026-12-20T12:00:00Z">',u,'Facebook').title,'Scaffold');
});
test('stop on access restrictions and preserve API data',async()=>{
 const s=new Map(['Reddit','Facebook','Instagram','TikTok'].map(n=>[n,{items:[{url:'existing'}],status:'API'}]));
 await collect(s,async()=>({ok:false,kind:'access_restricted'}));
 for(const v of s.values()){assert.equal(v.publicChecks.log.length,1);assert.equal(v.items.length,1)}
});