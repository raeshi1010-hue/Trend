import {targets,linksFrom,blocked as mustStop} from './social-recheck.mjs';
import Parser from 'rss-parser';
import {publicText} from './social-public-http.mjs';

const rules={
 LinkedIn:['linkedin.com',/^\/(?:posts\/[\w%-]+-activity-\d+[-\w]*|feed\/update\/urn:li:activity:\d+)\/?$/],
 X:['x.com',/^\/(?:\w+|i\/web)\/status\/\d+\/?$/],
 Houzz:['houzz.com',/^\/discussions\/\d+\/[\w%-]+\/?$/],
 'Screwfix Community':['community.screwfix.com',/^\/threads\/[\w%-]+\.\d+\/?$/],
 DIYnot:['diynot.com',/^\/diy\/threads\/[\w%-]+\.\d+\/?$/],
 ContractorTalk:['contractortalk.com',/^\/threads\/[\w%-]+\.\d+\/?$/],
 SkyscraperCity:['skyscrapercity.com',/^\/threads\/[\w%-]+\.\d+\/?$/],
 Pinterest:['pinterest.com',/^\/pin\/\d+\/?$/],
 Behance:['behance.net',/^\/gallery\/\d+\/[\w%-]+\/?$/],
 ArchDaily:['archdaily.com',/^\/\d+\/[\w%-]+\/?$/],
 'The Construction Index':['theconstructionindex.co.uk',/^\/news\/view\/[\w%-]+\/?$/],
 TikTok:['tiktok.com',/^\/@[\w.-]+\/video\/\d{15,22}\/?$/],
 Instagram:['instagram.com',/^\/(?:[\w.]+\/)?(?:p|reel)\/[\w-]{6,20}\/?$/],
 Facebook:['facebook.com',/^\/(?:reel\/\d{8,22}|[\w.]+\/(?:posts|videos)\/[\w-]{8,120})\/?$/],
 Reddit:['reddit.com',/^\/r\/[\w]+\/comments\/[a-z0-9]+(?:\/[\w-]+)?\/?$/i]
};
export function normalize(value,name){
 try{
  const u=new URL(value);
  if(name==='YouTube'){
   const id=u.searchParams.get('v');
   if(u.origin!=='https://www.youtube.com'||u.username||u.password||u.pathname!=='/watch'||!id||!/^[-_A-Za-z0-9]{11}$/.test(id))return null;
   return 'https://www.youtube.com/watch?v='+id;
  }
  const [host,re]=rules[name];
  if(u.protocol!=='https:'||u.username||u.password||u.port||![host,'www.'+host].includes(u.hostname)||!re.test(u.pathname))return null;
  return (['X','Screwfix Community'].includes(name)?'https://':'https://www.')+host+u.pathname.replace(/\/$/,'')+(['Instagram','Reddit','Screwfix Community','DIYnot','ContractorTalk','SkyscraperCity','Pinterest','LinkedIn'].includes(name)?'/':'');
 }catch{return null}
}
export function discover(html,name){
 if(name==='LinkedIn'){
  const links=html.match(/https:\/\/(?:www\.)?linkedin\.com\/(?:posts|feed\/update)\/[\w.:%/-]+/gi)||[];
  return [...new Set(links.map(u=>normalize(u,name)).filter(Boolean))];
 }
 const clean=html.replace(/\\u002[fF]|\\\//g,'/');
 const matches=clean.match(/https:\/\/(?:www\.)?(?:tiktok|instagram|facebook)\.com\/[\w./@-]+|(?:href=["'])\/(?:reel|p|@[\w.-]+\/video|[\w.]+\/(?:posts|videos))\/[\w-]+/gi)||[];
 return [...new Set(matches.map(m=>normalize(m.replace(/^href=["']/i,'https://www.'+rules[name][0]),name)).filter(Boolean))];
}
export async function redditFeed(xml){
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))return [];
 const feed=await new Parser({customFields:{item:[['published','firstDate']]}}).parseString(xml);
 return feed.items.flatMap(p=>{
  const url=normalize(p.link,'Reddit'),time=Date.parse(p.firstDate);
  if(!url||!p.title||!Number.isFinite(time)||/^\[(removed|deleted)\]$/i.test(p.title))return [];
  return [{url,title:p.title,author:p.author||null,publishedAt:new Date(time).toISOString(),sourceKind:'Reddit Atom · published',metrics:{}}];
 });
}
export function metadata(html,url,name){
 const fields={};
 for(const [tag] of html.matchAll(/<meta\s[^>]{1,5000}>/gi)){
  const key=tag.match(/(?:property|name)=["']([^"']+)["']/i)?.[1];
  if(key)fields[key]=tag.match(/content=(["'])(.*?)\1/i)?.[2];
 }
 if(normalize(fields['og:url'],name)!==url)return null;
 const title=fields['og:description']||fields['og:title'];
 const time=Date.parse(fields['article:published_time']||fields['video:release_date']);
 if(!title||!Number.isFinite(time)||/log in to|sign in to/i.test(title))return null;
 return {url,title:title.slice(0,450),author:fields.author||null,publishedAt:new Date(time).toISOString(),metrics:{},sourceKind:'公开原帖 · Open Graph'};
}
import {pages as profiles,config} from './social-rotation.mjs';
const pages={...profiles,TikTok:profiles.TikTok.flatMap((u,i)=>[u,'https://www.tiktok.com/tag/'+encodeURIComponent(config.tags[i%config.tags.length])])};
export async function collect(sources,read=publicText,old={}){
 const diagnostics={},links={};
 const get=async(url,log)=>{
  const r=await read(url,{timeoutMs:7000});
  log.push({url,result:r.ok?'可读取':r.kind,http:r.attempts?.at(-1)?.httpStatus||null});
  return r;
 };
 const industry=[];
 const external=(await Promise.all(['https://scaffmag.com/','https://www.peri.com/en'].map(async u=>(await get(u,industry)).body||''))).join('\n');
 for(const p of targets){
  const source=sources.get(p);if(!source)continue;
  source.publicChecks={...source.publicChecks,candidates:[...(source.publicChecks?.candidates||[]),...linksFrom(external,p)]};
 }
 const cross=(sources.get('YouTube')?.items||[]).flatMap(i=>i.socialLinks||[]).join('\n');
 await Promise.all(Object.keys(pages).map(async name=>{
  const s=sources.get(name);if(!s)return;const log=[],seen=new Set(s.items.map(i=>normalize(i.url,name)));
  const add=i=>{if(i&&!seen.has(i.url)){seen.add(i.url);s.items.push(i)}};
  const count=s.items.length;
  let blocked=false;
  if(Date.parse(old[name]?.retryAfter)>Date.now())return;
  const queue=new Set(discover((external+'\n'+cross).replace(/href=/gi,''),name));
  try{
   const start=Math.floor((Date.now()+28800000)/86400000)*4%pages[name].length;
   for(let j=0;j<(name==='Reddit'?6:name==='LinkedIn'?2:4);j++){
    const url=pages[name][(start+j)%pages[name].length],r=await get(url,log);
    if(mustStop(r)){blocked=true;break}
    if(!r.ok){
     if(r.attempts?.at(-1)?.httpStatus===999||['rate_limited','access_restricted','certificate_error'].includes(r.kind)){blocked=true;break}
     continue;
    }
    if(name==='Reddit'){
     for(const item of (await redditFeed(r.body)).slice(0,15))add(item);
    }else for(const link of targets.includes(name)?linksFrom(r.body,name,true):discover(r.body,name))queue.add(link);
   }
   if(!blocked&&name==='Facebook'){
    for(const url of [...queue].slice(0,5)){
     const r=await get(url,log);
     if(!r.ok)break;
     add(metadata(r.body,url,name));
    }
   }
  }catch{log.push({result:'公开数据格式未识别'})}
  links[name]=blocked?[]:[...queue].slice(0,5);
  const results=[...new Set(log.map(x=>x.http||x.result))];
  diagnostics[name]={blocked,candidates:targets.includes(name)?[...new Set([...(s.publicChecks?.candidates||[]),...queue])].slice(0,24):[],log,industry,discovered:queue.size,added:s.items.length-count};
  s.publicChecks=diagnostics[name];
  s.status+=' · 公开'+(name==='Reddit'?' Atom':'页')+' '+results.join('/')+' · '+(name==='Reddit'?'':('发现链接 '+queue.size+' · '))+'新增原帖 '+(s.items.length-count);
 }));
 return links;
}
