import {structuredDate,identity,probe,targets} from './social-recheck.mjs';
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
  if(key)fields[key]=tag.match(/content=(["'])([\s\S]*?)\1/i)?.[2];
 }
 const canonical=platform==='Pinterest'?fields['og:url']?.replace(/^https:\/\/[a-z]{2}\.pinterest\.com\//,'https://www.pinterest.com/'):fields['og:url'];
 const structured=structuredDate(html,platform,url);
 if(canonical?identity(platform,canonical)!==identity(platform,url):!structured)return;
 const title=structured?.title||fields['og:description']||fields['og:title'];
 const time=structured?.time||(platform==='Pinterest'?pinDate(html,url.split('/')[4]):fields['article:published_time']||fields.datePublished||fields['video:release_date']);
 if(typeof title!=='string'||!title||/log in|sign in|captcha/i.test(title)||!time||!/(Z|[+-]\d\d:?\d\d)$/.test(time)||!Number.isFinite(Date.parse(time)))return;
 return {title:title.slice(0,400),url,publishedAt:new Date(time).toISOString(),sourceKind:'公开原帖元数据',metrics:{}};
}


export async function supplement(sources,read=publicText,old={}){
 const inputs=[...sources.values()].flatMap(s=>s.items.flatMap(i=>i.socialLinks||[]));
 await Promise.all(targets.map(async p=>{
  const source=sources.get(p);if(!source)return;
  const a=source.publicChecks?.candidates||[];
  await probe(source,p,[...a,...inputs],old[p],read,directPost);
 }));
}
