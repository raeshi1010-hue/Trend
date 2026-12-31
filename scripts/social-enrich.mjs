import {history} from './social-recheck.mjs';
import {profileLinks,supplement} from './social-public-links.mjs';
import {collect} from './social-discovery.mjs';
import fs from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {enrichForum} from './social-adapters.mjs';
import Parser from 'rss-parser';
import {publicText} from './social-public-http.mjs';
const run=promisify(execFile),dir='docs/social/';
const read=async name=>JSON.parse(await fs.readFile(dir+name+'.json','utf8'));
if(process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REF==='refs/heads/master'){
 const head=await fetch('https://api.github.com/repos/raeshi1010-hue/Trend/branches/master',{signal:AbortSignal.timeout(12000)});
 if(!head.ok||(await head.json()).commit.sha!==process.env.GITHUB_SHA)throw Error('Cannot confirm master HEAD. Refusing to overwrite live reports.');
}
const pilot=await read('pilot'),extra=await read('public-acceptance');
const sources=new Map([...extra.results,...pilot.attempts].map(x=>[x.name,x]));
const parser=new Parser();
await Promise.all(['ArchDaily','The Construction Index','DIYnot'].map(async name=>{
 const src=sources.get(name);
 if(!src||!src.url||/restricted|certificate|rate_limited/.test(src.status))return;
 try{
  const result=await publicText(src.url);
  if(!result.ok||/<!DOCTYPE/i.test(result.body))return;
  const feed=await parser.parseString(result.body);
  const seen=new Set(src.items.map(x=>x.url));
  for(const p of feed.items.slice(0,50)){
   if(!p.link||!p.title||!p.isoDate)continue;
   let u;try{u=new URL(p.link)}catch{continue}
   if(u.protocol!=='https:'||u.hostname.replace(/^www\./,'')!==new URL(src.url).hostname.replace(/^www\./,'')||seen.has(u.href))continue;
   seen.add(u.href);
   const item={url:u.href,title:p.title,author:p.creator||p.author||null,publishedAt:p.isoDate,sourceKind:'RSS / Atom',metrics:{}};
   if(name==='DIYnot'&&u.hostname!=='www.diynot.com')continue;
   src.items.push(name==='DIYnot'?await enrichForum(item):item);
  }
  src.status+=' · RSS 解析 '+feed.items.length+' 条（合并去重）';
 }catch{src.status+=' · RSS 扩展未返回可用数据'}
}));
// Only request recent project pages on the publisher's own host.
for(const item of (sources.get('ArchDaily')?.items||[]).filter(x=>/^https:\/\/www\.archdaily\.com\/\d+\/[\w-]+$/.test(x.url)&&Date.parse(x.publishedAt)>Date.now()-7*86400000).slice(0,12)){
 const page=await publicText(item.url,{timeoutMs:4000});
 if(!page.ok)break;
 const countries=[...new Set([...page.body.matchAll(/"addressCountry"\s*:\s*"([\p{L} .-]{2,55})"/gu)].map(m=>m[1]))];
 if(countries.length===1)item.projectCountry=countries[0];
}
const previous=history();
const discovered=await collect(sources,publicText,previous);
const t=sources.get('TikTok');
await supplement(sources,publicText,previous);
const blocked=t.publicChecks?.log?.some(c=>[401,403,429,999].includes(c.http)||['rate_limited','access_restricted','certificate_error'].includes(c.result));
const profiles=blocked?{urls:[],checks:[]}:await profileLinks();
t.publicChecks={...t.publicChecks,profiles:profiles.checks};
const initial=t.items.length;
const links=JSON.parse(await fs.readFile('config/social-videos.json','utf8'));
const videos=blocked||profiles.checks.some(c=>c.error==="restricted")?[]:[...new Set([...profiles.urls,...t.items.map(x=>x.url),...discovered.TikTok,...links])].filter(u=>/^https:\/\/www\.tiktok\.com\/@[\w.-]+\/video\/\d+\/?$/.test(u)).slice(0,14);
for(const url of videos){
 if(links.includes(url)&&Date.now()-Number(BigInt(url.split('/').filter(Boolean).at(-1))>>32n)*1000>8*86400000)continue;
 let embed={},v={};
 try{
  const res=await fetch('https://www.tiktok.com/oembed?url='+encodeURIComponent(url),{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(res.ok)embed=await res.json();
 }catch{}
 try{
  const {stdout}=await run(process.env.VIDEO_PYTHON||'python',['-m','yt_dlp','--ignore-config','--simulate','--no-playlist','--retries','0','--socket-timeout','8','-J','--',url],{timeout:22000,maxBuffer:6000000});
  v=JSON.parse(stdout);
 }catch{}
 const known=t.items.find(x=>x.url===url);
 t.status+=' · oEmbed '+(embed.author_name?'成功':'无署名')+' / yt-dlp '+(v.id?'成功':'无结果');
 const item=known||{url,title:embed.title||v.description||v.title,sourceKind:links.includes(url)?'浏览器发现 · 自动核验':'公开单帖',metrics:{},publishedAt:v.timestamp?new Date(v.timestamp*1000).toISOString():null};
 item.author ||= embed.author_name||v.uploader;
 item.audioId=typeof v.track_id==='string'&&/^\d{10,25}$/.test(String(v.track_id))?String(v.track_id):null;
 item.bgm=v.track?[v.track,v.artist].filter(Boolean).join(' · '):null;
 for(const k of ['view_count','like_count','comment_count','repost_count'])if(Number.isFinite(v[k]))item.metrics[k]=v[k];
 if(!known&&item.title){item.hashtags=item.title.match(/#[\p{L}\p{N}_]+/gu)||[];t.items.push(item)}
}
t.publicChecks.added=t.items.length-initial;
t.status=t.status.replace(/新增原帖 0/,'新增原帖 '+t.publicChecks.added+'（含浏览器提供的链接）');
await fs.writeFile(dir+'enriched.json',JSON.stringify({attempts:[...sources.values()].map(s=>({...s,observedAt:s.observedAt||extra.observedAt})),runtime:pilot.runtime}));