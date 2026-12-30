import {normalize} from './social-discovery.mjs';
import {publicText} from './social-public-http.mjs';
import {config} from './social-rotation.mjs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
const restricted=/captcha|429 Too Many|HTTP Error (401|403|429)|sign in to|login required/i;

export function recentLinks(stdout,account,now){
 const links=[];
 for(const line of stdout.split('\n')){
  let x;try{x=JSON.parse(line)}catch{continue}
  const url=normalize(x.url,'TikTok');
  if(!url?.startsWith('https://www.tiktok.com/@'+account+'/video/'))continue;
  if(Number.isFinite(x.timestamp)&&x.timestamp*1000<=now&&x.timestamp*1000>=now-86400000)links.push(url);
 }
 return [...new Set(links)];
}

export async function profileLinks(now=Date.now()){
 const pool=config.accounts.TikTok, start=Math.floor((now+28800000)/86400000)*4;
 const names=new Set(['scaffold.stories',...Array.from({length:4},(_,i)=>pool[(start+i)%pool.length])]);
 const urls=[],checks=[];
 for(const account of names){
  if(!/^[\w.]+$/.test(account))continue;
  try{
   const {stdout}=await run(process.env.VIDEO_PYTHON||'python',['-m','yt_dlp','--ignore-config','--simulate','--flat-playlist','--playlist-end','4','--retries','0','--extractor-retries','0','--socket-timeout','5','--print','%(.{url,timestamp})j','--','https://www.tiktok.com/@'+account],{timeout:10500});
   const links=recentLinks(stdout,account,now);
   checks.push({account,count:links.length});urls.push(...links);
  }catch(e){
   const blocked=restricted.test(e.stderr||e.message);
   checks.push({account,error:blocked?'restricted':'unavailable'});if(blocked)break;
  }
 }
 return {urls:[...new Set(urls)].slice(0,4),checks};
}

export function pinDate(html,id){
 let date=null;
 function walk(x,depth){
  if(depth>35||!x||typeof x!=='object'||date)return;
  if(x.id===id&&typeof x.created_at==='string'&&Number.isFinite(Date.parse(x.created_at)))date=new Date(x.created_at).toISOString();
  else for(const v of Object.values(x))walk(v,depth+1);
 }
 for(const m of html.matchAll(/<script[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{walk(JSON.parse(m[1]),0)}catch{}
 }
 return date;
}

export function directPost(platform,link,html){
 const url=normalize(link,platform);
 if(!url||!['Instagram','LinkedIn','X','Pinterest','Behance'].includes(platform))return;
 const fields={};
 for(const [tag] of html.matchAll(/<meta\s[^>]{1,5000}>/gi)){
  const key=tag.match(/(?:property|name|itemprop)=["']([^"']+)["']/i)?.[1];
  if(key)fields[key]=tag.match(/content=(["'])(.*?)\1/i)?.[2];
 }
 const canonical=platform==='Pinterest'?fields['og:url']?.replace(/^https:\/\/[a-z]{2}\.pinterest\.com\//,'https://www.pinterest.com/'):fields['og:url'];
 if(normalize(canonical,platform)!==url)return;
 const title=fields['og:title']||fields['og:description'];
 const time=platform==='Pinterest'?pinDate(html,url.split('/')[4]):fields['article:published_time']||fields.datePublished||fields['video:release_date'];
 if(!title||/log in|sign in|captcha/i.test(title)||!time||!/(Z|[+-]\d\d:?\d\d)$/.test(time)||!Number.isFinite(Date.parse(time)))return;
 return {title:title.slice(0,400),url,publishedAt:new Date(time).toISOString(),sourceKind:'公开原帖元数据',metrics:{}};
}

export async function supplement(sources,read=publicText){
 const inputs=[...sources.values()].flatMap(s=>s.items.flatMap(i=>i.socialLinks||[]));
 for(const platform of ['Instagram','LinkedIn','X','Pinterest','Behance']){
  const source=sources.get(platform);
  if(!source||/access_restricted|rate_limited|certificate_error/.test(source.status)||source.publicChecks?.log?.some(c=>[401,403,429,999].includes(c.http)))continue;
  const links=[...new Set(inputs.map(u=>normalize(u,platform)).filter(Boolean))].slice(0,3);
  const checks=[];
  for(const link of links){
   if(source.items.some(i=>normalize(i.url,platform)===link))continue;
   const r=await read(link,{timeoutMs:4000});
   if(!r.ok){checks.push({link,status:r.kind});break}
   const post=directPost(platform,link,r.body);
   checks.push({link,status:post?'dated':'unverified'});
   if(post)source.items.push(post);
  }
  source.publicChecks={...source.publicChecks,direct:checks};
 }
}
