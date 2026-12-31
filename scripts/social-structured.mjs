import {linksFrom,targets,blocked,history} from './social-recheck.mjs';
import {parseForum} from './social-adapters.mjs';
import {publicText} from './social-public-http.mjs';
const clean=s=>String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,'').trim();
const tag=(s,t)=>clean(s.match(new RegExp('<'+t+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+t+'>','i'))?.[1]);
export function structuredItems(body,source){
 const origin=new URL(source.url),items=[],seen=new Set();
 const add=p=>{try{const u=new URL(p.url,origin);if(u.protocol!=='https:'||u.hostname.replace(/^www\./,'')!==origin.hostname.replace(/^www\./,'')||u.username||u.password||!p.title||seen.has(u.href)||u.pathname==='/')return;seen.add(u.href);items.push({...p,url:u.href,market:'市场未确认',tags:null,bgm:null,coverage:'行业公开内容',sourceKind:'public_structured_sample',detail:{status:'公开结构化候选；首帖、市场和热度仍待核验'}});}catch{}};
 for(const m of body.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi))add({title:tag(m[1],'title'),url:tag(m[1],'link'),author:tag(m[1],'dc:creator')||null,publishedAt:tag(m[1],'pubDate')||null,metrics:{}});
 const walk=v=>{if(Array.isArray(v)){v.forEach(walk);return;}if(!v||typeof v!=='object')return;
  const types=[v['@type']].flat();if(types.some(t=>['DiscussionForumPosting','SocialMediaPosting','NewsArticle','Article','BlogPosting'].includes(t))){const author=typeof v.author==='string'?v.author:v.author?.name||v.author?.[0]?.name||null;add({title:clean(v.headline||v.name),url:typeof v.url==='string'?v.url:typeof v.mainEntityOfPage==='string'?v.mainEntityOfPage:v.mainEntityOfPage?.['@id'],author,publishedAt:v.datePublished||null,metrics:{}});}
  for(const [k,x]of Object.entries(v))if(k!=='author'&&x&&typeof x==='object')walk(x);
 };
 for(const m of body.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi))try{walk(JSON.parse(m[1]));}catch{}
 return items.slice(0,20);
}
export async function structuredSource(source,options={}){
 if(targets.includes(source.name)&&Date.parse(history()[source.name]?.retryAfter)>Date.now())return {...source,items:[],status:'暂停重试',publicChecks:{cooldown:true},coverage:'行业公开内容'};
 const read=await publicText(source.url,options);
 if(!read.ok)return {...source,status:'公开来源受阻：'+read.kind,items:[],accessAttempts:read.attempts,coverage:'行业公开内容'};
 if(targets.includes(source.name)){
  const limited=blocked(read);
  const candidates=limited?[]:linksFrom(read.body,source.name,true);
  return {...source,items:[],status:limited?'access_restricted':'公开页面候选 '+candidates.length,publicChecks:{blocked:limited,candidates},observedAt:read.observedAt,accessAttempts:read.attempts,coverage:'行业公开内容'};
 }
 let items=structuredItems(read.body,source);
 if(source.name==='Houzz'||source.name==='Screwfix Community'){
  const houzz=source.name==='Houzz';
  const urls=houzz?[...new Set([...read.body.matchAll(/href=["'](\/discussions\/\d+\/[\w%-]+)/gi)].map(m=>'https://www.houzz.com'+m[1]))].sort((a,b)=>Number(b.split('/')[4])-Number(a.split('/')[4])):
   items.map(x=>x.url).filter(u=>/^https:\/\/community\.screwfix\.com\/threads\/[\w%-]+\.\d+\/$/.test(u));
  const verified=[];
  for(const url of urls.slice(0,houzz?5:8)){
   const page=await publicText(url,{...options,timeoutMs:5000});
   read.attempts.push(...page.attempts);
   if(!page.ok){if(['rate_limited','access_restricted','certificate_error'].includes(page.kind))break;continue}
   const body=page.body;
   const title=houzz?clean(body.match(/<h1[^>]+itemProp="headline"[^>]*>(.*?)<\/h1>/i)?.[1]):items.find(x=>x.url===url)?.title;
   const meta=houzz?{
    author:clean(body.match(/itemProp="author"[^>]*>[\s\S]{0,900}?itemProp="name">([^<]+)/i)?.[1])||null,
    publishedAt:body.match(/class="hz-question__date--created">\s*<meta itemProp="dateCreated" content="([^"]+)"/i)?.[1],metrics:{}
   }:parseForum(body);
   if(!title||!Number.isFinite(Date.parse(meta.publishedAt)))continue;
   verified.push({url,title,...meta,sourceKind:'公开论坛首帖',market:'市场未确认',tags:null,bgm:null,verification:{publishedAt:true,author:!!meta.author}});
  }
  items=verified;
 }
 return {...source,observedAt:read.observedAt,status:items.length?'公开结构化候选（非热榜）':'页面可达，未取得可核验结构化帖子',items,accessAttempts:read.attempts,coverage:'行业公开内容'};
}
