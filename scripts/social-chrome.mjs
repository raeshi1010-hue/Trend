import {renderBoard,insights} from './social-opportunities.mjs';
import {intel} from './social-intel.mjs';
import {audit,measure} from './social-ranking.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {plan} from './social-rotation.mjs';
import {normalize} from './social-discovery.mjs';
import {renderDelivery,windowFor} from './social-delivery.mjs';
const DAY=86400000;
const key=(u,p)=>{
 const x=normalize(u,p);
 if(!x)return u;
 if(p==='Instagram')return p+x.split('/').at(-2);
 if(p==='Reddit')return p+x.split('/comments/')[1].split('/')[0];
 if(p==='TikTok')return p+x.split('/video/')[1];
 return x;
};
export function merge(base,batches,now=Date.now()){
 const w=windowFor(now,base.kind);
 if(!['daily','weekly'].includes(base.kind)||base.day!==w.day||windowFor(Date.parse(base.generatedAt),'daily').day!==w.day||Date.parse(base.generatedAt)>now+300000)throw Error('Cloud snapshot date mismatch');
 const seen=new Set([...base.records,...base.manual||[]].map(r=>key(r.url,r.platform)));
 const accepted=[],log=[],rejected=[];
 for(const b of batches){
  const at=Date.parse(b.observedAt);
  if(!Number.isFinite(at)||at>now+300000||at<(base.kind==='daily'?Date.parse(w.day+'T00:00:00+08:00'):w.start))continue;
  for(const a of b.checks||[])log.push({platform:a.platform,status:a.status,observedAt:b.observedAt});
  for(const r of b.items||[]){
   const p=r.platform,url=normalize(r.url,p),published=Date.parse(r.publishedAt);
   const dateOnly=/^\d{4}-\d{2}-\d{2}$/.test(r.publishedAt);
   const validTime=dateOnly||/T.*(?:Z|[+-]\d\d:\d\d)$/.test(r.publishedAt);
   if(!url||!r.title?.trim()||!validTime||!Number.isFinite(published)||published<w.start||published>at||seen.has(key(url,p))){
    rejected.push({platform:p,reason:!url?'链接无效':seen.has(key(url,p))?'已收录':'标题或日期不符合窗口'});continue;
   }
   const x=intel(r);
   if(x.reject){rejected.push({platform:p,reason:x.reject});continue}
   seen.add(key(url,p));
   const metrics=Object.fromEntries(Object.entries(r.metrics||{}).filter(([k,v])=>/^(views|comments|likes|shares|score|view_count|like_count|comment_count|repost_count)$/.test(k)&&Number.isFinite(v)&&(v>=0||k==='score')));
   accepted.push({intel:x,audioId:x.audioId,marketBasis:x.verified?r.marketBasis:null,url,platform:p,title:r.title.slice(0,360),author:r.author||null,metrics,market:x.verified?r.market:'市场未确认',discoveryRegion:['北美','欧洲','中东'].includes(r.discoveryRegion)?r.discoveryRegion:null,discoveryQuery:r.discoveryQuery,description:r.description,hashtags:r.hashtags||[],bgm:r.bgm||null,suggestion:r.suggestion||'核对该项目的材料规格、使用场景与施工限制。',publishedAt:r.publishedAt,observedAt:b.observedAt,info:'首发 '+r.publishedAt+' · Chrome 核查 '+b.observedAt,sourceKind:'本地 Chrome'});
  }
 }
 return {...base,manual:[...accepted,...base.manual||[]],chrome:{accepted:accepted.length,log,rejected},note:base.note+' 本地 Chrome 新增 '+accepted.length+' 条，云端平台表保持原始统计。日期无时区的记录沿用页面日期，地区仅作线索。'+log.map(x=>x.platform+' '+x.status).join(' / ')};
}
async function main(){
 const [mode,root,source]=process.argv.slice(2),now=Date.now(),day=windowFor(now,'daily').day;
 if(mode==='plan'){console.log(JSON.stringify({day,targets:plan(day)},null,2));return}
 if(!['daily','weekly'].includes(mode)||!root)throw Error('Expected plan or daily|weekly root [cloud.json]');
 const base=source?JSON.parse((await fs.readFile(source,'utf8')).replace(/^\uFEFF/,'')):await fetch('https://raeshi1010-hue.github.io/Trend/'+day+'/'+mode+'/data.json',{redirect:'error',signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error('Pages '+r.status);return r.json()});
 if(base.kind!==mode)throw Error('Cloud report type mismatch');
 const batches=[];
 for(let i=0;i<(mode==='weekly'?7:1);i++){
  const d=windowFor(now-i*DAY,'daily').day;
  try{
   const b=JSON.parse((await fs.readFile(path.join(root,d,'chrome.json'),'utf8')).replace(/^\uFEFF/,''));
   if(windowFor(Date.parse(b.observedAt),'daily').day!==d)throw Error('Batch date mismatch');
   batches.push(b);
  }catch(e){if(e.code!=='ENOENT')throw e}
 }
 const out=merge(base,batches,now),dir=path.join(root,day);
 const history=[];
 for(let i=1;i<=8;i++){
  const date=windowFor(now-i*DAY,'daily').day;
  try{const prev=JSON.parse(await fs.readFile(path.join(root,date,date+'-daily-chrome.json'),'utf8'));history.push(...(prev.manual||[]))}catch(e){if(e.code!=='ENOENT')throw e}
 }
 for(const r of out.manual)if(!r.analysis)r.analysis=measure(r,history,now);
 if(out.chrome.accepted&&base.opportunities)out.opportunities=insights(out,{checks:base.opportunities.checks,rows:base.opportunities.rows});
 const html=out.chrome.accepted?renderDelivery(out):renderDelivery(base);
 out.summary={...base.summary,total:out.records.length+out.manual.length};
 const checks=audit(out,html);
 await fs.mkdir(dir,{recursive:true});
 const prefix=path.join(dir,day+'-'+mode+'-chrome');
 await fs.writeFile(prefix+'.json',JSON.stringify(out,null,2));
 if(out.opportunities){
  const bundle=path.join(dir,mode);
  await fs.mkdir(bundle,{recursive:true});
  await fs.writeFile(path.join(bundle,'index.html'),html);
  await fs.writeFile(path.join(bundle,'opportunities.html'),renderBoard(out));
  await fs.writeFile(path.join(dir,day+'-'+mode+'-opportunities.html'),renderBoard(out).replace('href="./index.html"','href="./'+day+'-'+mode+'-chrome.html"'));
 }
 await fs.writeFile(prefix+'.html',html);
 await fs.writeFile(prefix+'-acceptance.json',JSON.stringify({...checks,added:out.chrome.accepted,cloudRun:base.runId},null,2));
 console.log(JSON.stringify({prefix,cloud:base.records.length,cloudSupplement:base.manual?.length,chrome:out.chrome.accepted,rejected:out.chrome.rejected.length,checks:out.chrome.log.length,total:base.records.length+out.manual.length}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();