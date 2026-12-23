import {jsonRequest} from './social-adapters.mjs';
import {unrelated} from './social-ranking.mjs';
export async function followup(history,now,apiKey,request=fetch){
 if(!apiKey)return {state:'本轮未配置视频复查',rows:[]};
 const ids=new Map();
 for(const batch of history)for(const r of batch.records){
  const hours=(now-Date.parse(r.observedAt))/36e5;
  const id=r.url?.match(/^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})$/)?.[1];
  if(!id||r.platform!=='YouTube'||unrelated(r)||![24,72,168].some(h=>Math.abs(hours-h)<=4))continue;
  ids.set(id,r);
 }
 const rows=[],keys=[...ids.keys()].slice(0,750);
 for(let i=0;i<keys.length;i+=50){
  try{
   const u='https://www.googleapis.com/youtube/v3/videos?'+new URLSearchParams({part:'statistics',id:keys.slice(i,i+50).join(','),key:apiKey});
   const data=await jsonRequest(u,{},request);
   for(const v of data.items||[]){
    const r=ids.get(v.id),metrics={};
    for(const k of ['viewCount','likeCount','commentCount'])if(/^\d+$/.test(v.statistics?.[k]))metrics[k]=Number(v.statistics[k]);
    if(r&&Number.isFinite(metrics.viewCount))rows.push({...r,metrics,observedAt:new Date(now).toISOString(),change:null,sourceKind:'历史原帖复查'});
   }
  }catch{return {state:'视频复查部分失败',rows}}
 }
 return {state:'视频复查 '+rows.length+' / '+keys.length,rows};
}
