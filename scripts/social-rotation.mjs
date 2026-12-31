import {readFileSync} from 'node:fs';
export const config=JSON.parse(readFileSync(new URL('../config/social-chrome.json',import.meta.url),'utf8'));
const hosts={LinkedIn:'linkedin.com/company/',Instagram:'instagram.com/',Facebook:'facebook.com/',TikTok:'tiktok.com/@',Reddit:'reddit.com/r/'};
export const pages=Object.fromEntries(Object.entries(config.accounts).map(([name,list])=>[name,list.map(a=>{
 if(!/^[\w.-]+$/.test(a))throw Error('Invalid profile');
 return 'https://www.'+hosts[name]+a+(name==='Reddit'?'/new/.rss':name==='TikTok'?'':'/');
})]));
export function plan(day){
 const n=Date.parse(day+'T00:00:00Z')/86400000;
 if(!Number.isInteger(n)||new Date(n*86400000).toISOString().slice(0,10)!==day)throw Error('Invalid day');
 const groups=Object.keys(config.topics);
 return Object.entries(pages).map(([platform,urls],i)=>{
  const group=groups[1+(n+i)%5],primary=config.topics[groups[0]],other=config.topics[group];
  const profiles=[0,1,2,3].map(j=>urls[(n*4+i+j)%urls.length].replace(/\.rss$/,''));
  return {platform,profiles,buyerQuery:config.buyerQueries[(n+i)%config.buyerQueries.length],queries:[primary[(n+i)%primary.length],other[(n+i)%other.length]],group,tag:config.tags[(n+i)%config.tags.length]};
 });
}