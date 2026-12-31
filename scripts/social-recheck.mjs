import {normalize} from './social-discovery.mjs';
import {readFileSync} from 'node:fs';
export const targets=['Instagram','LinkedIn','X','Pinterest','Behance'];
export function identity(p,url){
 const u=normalize(url,p);
 if(!u)return null;
 const path=new URL(u).pathname.split('/').filter(Boolean);
 return p+':'+(p==='LinkedIn'?u.match(/(?:activity-|activity:)(\d+)/)?.[1]:
  p==='Pinterest'||p==='Behance'?path[1]:path.at(-1));
}
export function linksFrom(text,p,local=false){
 const hosts={Instagram:'www.instagram.com',LinkedIn:'www.linkedin.com',X:'x.com',Pinterest:'www.pinterest.com',Behance:'www.behance.net'};
 const found=new Map();
 const s=text.replace(/\\u002[fF]|\\\//g,'/');
 for(const m of s.matchAll(/https:\/\/(?:[\w-]+\.)?(?:instagram\.com|linkedin\.com|x\.com|pinterest\.com|behance\.net)\/[\w.%:@/-]+|href\s*=\s*["'](\/(?!\/)[\w.%:@/-]+)/gi)){
  if(m[1]&&!local)continue;
  const u=normalize(m[1]?'https://'+hosts[p]+m[1]:m[0],p);
  if(u)found.set(identity(p,u),u);
  if(found.size>=24)break;
 }
 return [...found.values()];
}
export function blocked(r){
 return [400,401,403,429,451,999].includes(r.attempts?.at(-1)?.httpStatus)||['rate_limited','access_restricted','certificate_error'].includes(r.kind)||/<title[^>]*>\s*(?:log ?in|sign in|captcha|security check|just a moment|登录)|<form[^>]+action=["'][^"']*\/checkpoint\//i.test(r.body||'');
}
export function history(now=Date.now()){
 const state={};
 for(let i=0;i<7;i++){
  const day=new Date(now+28800000-i*86400000).toISOString().slice(0,10);
  try{
   const d=JSON.parse(readFileSync('docs/social/delivery/'+day+'/daily/data.json','utf8'));
   if(d.day!==day||Date.parse(d.generatedAt)>now)continue;
   for(const c of d.coverage)if(targets.includes(c.platform)&&!state[c.platform]&&c.publicChecks?.queue)state[c.platform]=c.publicChecks;
  }catch{}
 }
 return state;
}
export function structuredDate(html,p,url){
 const expected=identity(p,url);
 for(const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{
   const a=JSON.parse(m[1]);
   for(const x of [a].flat().flatMap(r=>r?.['@graph']||[r])){
    const ref=x?.url||x?.mainEntityOfPage?.['@id']||x?.['@id'];
    if(!expected||identity(p,ref)!==expected||!x.datePublished)continue;
    return {title:x.headline||x.name||x.caption,time:x.datePublished};
   }
  }catch{}
 }
}
export async function probe(source,p,inputs,old,read,parse,now=Date.now()){
 const checks=source.publicChecks??={},known=new Set(source.items.map(i=>identity(p,i.url)));
 const queue=new Map(),direct=[];
 if(source.accessAttempts?.some(a=>[400,401,403,429,451,999].includes(a.httpStatus)))checks.blocked=true;
 for(const v of old?.queue||[]){
  const link=normalize(v.link,p);
  if(link&&now-Date.parse(v.firstSeen)<7*86400000)queue.set(identity(p,link),{...v,link});
 }
 const iso=new Date(now).toISOString();
 const enqueue=list=>{for(const candidate of list){
  const link=normalize(candidate,p),key=identity(p,link);
  if(link&&key&&!queue.has(key))queue.set(key,{link,firstSeen:iso,tries:0});
 }};
 enqueue(inputs);
 let until=Date.parse(old?.retryAfter)||0;
 if(!checks.cooldown&&(checks.blocked||/access_restricted|rate_limited|certificate_error/.test(source.status)))until=now+12*3600000;
 const stop=r=>{if(blocked(r)){until=now+12*3600000;return true}return false};
 const seeds={X:['https://x.com/NASCscaffolding','https://x.com/scaffoldingnews','https://x.com/watesgroup'],Pinterest:['https://www.pinterest.com/search/pins/?q=concrete%20formwork','https://www.pinterest.com/search/pins/?q=scaffolding'],Behance:['https://www.behance.net/search/projects?search=formwork']};
 if(seeds[p]&&until<=now){
  const pool=seeds[p],link=pool[Math.floor((now+28800000)/86400000)%pool.length];
  const r=await read(link,{timeoutMs:5500});
  const links=stop(r)||!r.ok?[]:linksFrom(r.body,p,true);
  direct.push({link,status:until>now?'restricted':r.ok?'候选 '+links.length:r.kind});enqueue(links);
 }
 let remaining=3;
 for(const [key,v] of queue){
  if(known.has(key)){queue.delete(key);continue}
  if(until>now||remaining<=0||Date.parse(v.retryAfter)>now||v.tries>=3)continue;
  remaining--;
  const r=await read(v.link,{timeoutMs:5500});
  const restricted=stop(r),post=!restricted&&r.ok?parse(p,v.link,r.body):null;
  const date=Date.parse(post?.publishedAt);
  const status=restricted?'restricted':!r.ok?r.kind:!Number.isFinite(date)?'missing_date_or_identity':date>now?'future':date<now-604800000?'outside_window':'dated';
  direct.push({link:v.link,status,at:iso});
  if(status==='dated'){source.items.push(post);known.add(key);queue.delete(key)}
  else if(['outside_window','not_found'].includes(status)){v.tries=3;v.status=status}
  else{v.tries++;v.status=status;v.retryAfter=new Date(Math.max(until,now+3600000*6*v.tries)).toISOString()}
 }
 checks.queue=[...queue.values()].sort((a,b)=>a.tries-b.tries).slice(0,24);
 checks.direct=direct;checks.retryAfter=until>now?new Date(until).toISOString():null;
 source.status+=' · 本轮直链核实 '+direct.filter(x=>x.status==='dated').length+' · 待核 '+checks.queue.filter(v=>v.tries<3).length+(checks.retryAfter?' · 暂停至 '+checks.retryAfter:'');
}
