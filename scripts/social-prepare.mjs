import {normalize} from './social-discovery.mjs';
import fs from 'node:fs';
import {unrelated} from './social-ranking.mjs';
import {pathToFileURL} from 'node:url';

// Output a candidate file only. Publish via the authenticated GitHub connector.
export function prepare(existing,batches,now=Date.now()){
 const day=t=>new Date(t+28800000).toISOString().slice(0,10);
 const seen=new Set(existing.map(r=>normalize(r.url,r.platform)||r.url));
 const result=[...existing];
 for(const batch of batches)for(const r of batch.items||batch){
  const url=normalize(r.url,r.platform),pub=Date.parse(r.publishedAt),obs=Date.parse(r.observedAt||batch.observedAt||batch.now);
  if(!url||seen.has(url)||!r.title?.trim()||unrelated(r)||r.intel?.eligible===false||r.via?.startsWith('Trend ·'))continue;
  if(![r.publishedAt,r.observedAt||batch.observedAt||batch.now].every(t=>/T\d\d:\d\d.*(Z|[+-]\d\d:\d\d)$/.test(t)&&Number.isFinite(Date.parse(t))))continue;
  if(pub>obs||obs>now||day(pub)!==day(now))continue;
  const metrics=Object.fromEntries(Object.entries(r.metrics||{}).filter(([k,v])=>/^(views?|likes?|comments?|shares?|reposts?|replies|viewCount|likeCount|commentCount|shareCount|repostCount|view_count|like_count|comment_count|repost_count)$/.test(k)&&Number.isFinite(v)&&v>=0));
  const row={platform:r.platform,url,title:r.title.trim().slice(0,500),day:day(pub),observedAt:new Date(obs).toISOString(),publishedAt:new Date(pub).toISOString(),sourceKind:'本地公开补采',market:'市场未确认',metrics};
  if(typeof r.bgm==='string')row.bgm=r.bgm.slice(0,150);
  if(Array.isArray(r.hashtags))row.hashtags=r.hashtags.filter(t=>typeof t==='string'&&/^#[\p{L}\p{N}_]{1,80}$/u.test(t)).slice(0,25);
  if(['TikTok','YouTube','Instagram','Facebook'].includes(r.platform)&&typeof r.author==='string')row.author=r.author.slice(0,100);
  seen.add(url);result.push(row);
 }
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [base,...inputs]=process.argv.slice(2);
 const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
 console.log(JSON.stringify(prepare(read(base),inputs.map(read)),null,2));
}
