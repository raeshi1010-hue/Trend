import test from 'node:test';
import assert from 'node:assert/strict';
import {recentLinks,directPost} from './social-public-links.mjs';
test('profile lookup validates source and timing',()=>{
 const url='https://www.tiktok.com/@a/video/7724794700577656103';
 const line=JSON.stringify({url,timestamp:1798568928});
 assert.deepEqual(recentLinks(line,'a',1798568999000),[url]);
 assert.deepEqual(recentLinks(line,'b',1798568999000),[]);
 assert.deepEqual(recentLinks(line,'a',1798768999000),[]);
});
test('Pinterest time belongs to exact pin and canonical host',()=>{
 const link='https://www.pinterest.com/pin/123/';
 const html='<meta name="og:url" content="https://au.pinterest.com/pin/123/"><meta name="og:title" content="Scaffolding"><script type="application/json">[{"id":"567","created_at":"2026-12-29T17:00:00Z"},{"id":"123","created_at":"2016-06-06T09:46:24Z"}]</script>';
 assert.equal(directPost('Pinterest',link,html).publishedAt,'2016-06-06T09:46:24.000Z');
 assert.equal(directPost('Pinterest',link,html.replace('au.pinterest.com','evil.test')),undefined);
});
