import {identity,targets} from './social-recheck.mjs';
import {collect as collectBids,insights,renderBoard} from './social-opportunities.mjs';
import {intel,screen,panels} from './social-intel.mjs';
import {followup} from './social-followup.mjs';
import {analyze,audit,category,names,unrelated} from './social-ranking.mjs';
import {normalize} from './social-discovery.mjs';
import {browserSupplement,renderBrowserSupplement} from './social-browser-supplement.mjs';
import {beijingTime,mentionedPlaces} from './social-display.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const DAY=86400000;
export const platforms=['TikTok','YouTube','Instagram','Facebook','LinkedIn','Reddit','X'];
const allowedSources=new Set([...platforms,'X','Houzz','Screwfix Community','DIYnot','ContractorTalk','SkyscraperCity','Pinterest','ArchDaily','Behance','The Construction Index']);
const markets=['欧洲','北美','中东'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function windowFor(now,kind){
 const shifted=new Date(now+8*3600000),day=shifted.toISOString().slice(0,10);
 const midnight=Date.parse(day+'T00:00:00+08:00');
 return {day,start:kind==='weekly'?midnight-((shifted.getUTCDay()+6)%7)*DAY:now-7*DAY,end:now,hotStart:kind==='weekly'?midnight-((shifted.getUTCDay()+6)%7)*DAY:now-DAY};
}
function safeUrl(value){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password)return null;u.hash='';return u.href;}catch{return null;}}
export function buildDelivery(pilot,extra,{now=Date.now(),kind='daily'}={}){
 const window=windowFor(now,kind),sources=new Map();
 for(const s of [...(pilot.attempts||[]),...(extra.results||[])])if(!sources.has(s.name))sources.set(s.name,{...s,observedAt:s.observedAt||extra.observedAt});
 const records=[],excluded=[],seen=new Set(),coverage=[];
 for(const source of sources.values()){
  if(!allowedSources.has(source.name)){
   for(const item of source.items||[])excluded.push({platform:source.name,url:safeUrl(item.url),reason:'不在用户指定的国外来源范围内'});
   continue;
  }
  let kept=0;
  const observed=Date.parse(source.observedAt),fresh=Number.isFinite(observed)&&observed>=now-DAY&&observed<=now+300000;
  for(const item of source.items||[]){
   const url=safeUrl(item.url),published=Date.parse(item.publishedAt);
   const reason=unrelated(item)?'明显无关或纯联系方式':!fresh?'采集结果过期或时间无效':!url||!item.title?.trim()?'缺少标题或有效原帖链接':!Number.isFinite(published)?'首发时间未取得':published>now?'首发时间在未来':published<window.start?'不在本期首发窗口':seen.has(url)?'重复原帖':null;
   if(reason){excluded.push({platform:source.name,url,reason});continue;}
   seen.add(url);kept++;
   const metrics=Object.fromEntries(Object.entries(item.metrics||{}).filter(([,v])=>typeof v==='number'&&Number.isFinite(v)&&v>=0));
   // Region assignment requires explicit verified evidence; language and channel location are insufficient.
   const market=markets.includes(item.market)&&item.marketVerification==='verified'&&item.marketBasis?item.market:'市场未确认';
   records.push({firstVerified:!!item.verification?.publishedAt,platform:source.name,title:item.title,url,author:item.author||null,publishedAt:new Date(published).toISOString(),observedAt:source.observedAt,market,marketBasis:market==='市场未确认'?null:item.marketBasis,metrics,hashtags:item.hashtags||[],projectCountry:item.projectCountry||null,audioId:item.audioId||null,locationNote:item.locationNote||null,tags:item.tags??null,bgm:item.bgm??null,sourceKind:item.sourceKind||'disclosed_sample',discoveryRegion:item.discoveryRegion||null,discoveryQuery:item.discoveryQuery||null,block:'行业线索',withinHotWindow:published>=window.hotStart,note:'本次样本不代表地区热榜；累计互动不代表增长',suggestion:'创作建议：围绕原帖主题制作材料选择或施工问题讲解；发布前核对技术参数，不推断采购意向。'});
  }
  coverage.push({publicChecks:source.publicChecks||null,platform:source.name,status:source.status,observedAt:source.observedAt,stale:!fresh,raw:(source.items||[]).length,accepted:kept,queries:source.queries||null,detailError:source.detailError||null});
 }
 const matrix=markets.flatMap(market=>platforms.map(platform=>({market,platform,industryCount:records.filter(r=>r.market===market&&r.platform===platform).length,hotCount:0,status:'地区趋势与热度证据尚未完成验证'})));
 return {schemaVersion:1,kind,generatedAt:new Date(now).toISOString(),day:window.day,window:{start:new Date(window.start).toISOString(),end:new Date(now).toISOString(),hotStart:new Date(window.hotStart).toISOString()},runId:pilot.runtime?.runId||null,commit:pilot.runtime?.commit||null,complete:false,records,coverage,matrix,excluded,note:'自动生成的候选交付，覆盖不足时也交付缺口；周报为本周窗口内的当次样本，非全周累计；未验证地区、热点、BGM及跨期增量。'};
}

const topics=[
 [/scaffold|formwork|shoring|سقال/i,'脚手架与模板','工程施工','用现场全景和节点特写对照，列出搭设验收时需向工程师确认的问题'],
 [/roof|waterproof|leak|عزل مائي/i,'屋面与防水','工程施工','从渗水位置倒推可能路径，展示材料交接处的检查清单'],
 [/cement|quarry|aggregate|lumber|pigment|additive/i,'原料与供应','上游资源','对照规格书梳理粒径、批次和交付条件'],
 [/supplier|wholesale|warehouse|logistic|distributor/i,'采购与物流','流通渠道','按到场成本拆解包装、运输和库存周转'],
 [/regulat|council|policy|contract award|recycl|tender|board formed/i,'招标与监管','监管配套','提取招标节点、资质要求和材料供应商的准备清单'],
 [/insulat|thermal|cladding|facade|glazing|عزل/i,'保温与围护','技术服务','画出围护结构剖面，标注保温连续性与热桥检查点'],
 [/house|home|diy|kitchen|garage|renovat|bathroom/i,'住宅改造','终端业主','用业主问答比较改造预算、维护周期与返工风险'],
 [/concrete|precast|rebar|slab|خرسان/i,'混凝土与预制','工程施工','拆解浇筑前后工序，配一张质量记录表'],
 [/floor|tile|epoxy/i,'地坪与铺贴','工程施工','用近景说明基层状态如何影响饰面选型'],
 [/architect|design|bim|laboratory/i,'设计与检测','技术服务','整理一张从设计要求到材料检测报告的对照表'],
 [/build|construction|site|tower|project|بناء/i,'项目现场','工程施工','按工序展示材料进场、使用和验收的衔接']
];
function classify(r){
 const [,topic,group,idea]=topics.find(([re])=>re.test(r.title))||[null,'待核验','待分类','先核对原文与建材的关系，再决定是否选题'];
 return {...r,topic,group,suggestion:r.info?r.suggestion:idea};
}
export function consolidate(data,history){
 const old=new Map(),rows=new Map();
 for(const d of history){
  for(const r of d.records){
   if((r.platform==='DIYnot'&&r.sourceKind==='RSS / Atom'&&!r.firstVerified)||!safeUrl(r.url)||!allowedSources.has(r.platform))continue;
   if(d.day<data.day)old.set(r.url,r);
   if((d.day===data.day||data.kind==='weekly')&&Date.parse(r.publishedAt)>=Date.parse(data.window.start)&&Date.parse(r.publishedAt)<=Date.parse(data.window.end))rows.set(r.url,r);
  }
 }
 for(const r of data.records)rows.set(r.url,r);
 data.records=[...rows.values()].map(r=>{
  const prev=old.get(r.url),hours=(Date.parse(r.observedAt)-Date.parse(prev?.observedAt))/3600000;
  const key=['viewCount','views','view_count','replies'].find(k=>Number.isFinite(r.metrics[k])&&Number.isFinite(prev?.metrics[k]));
  const change=key&&hours>=20&&hours<=28?{key,hours:+hours.toFixed(1),delta:r.metrics[key]-prev.metrics[key]}:prev?null:r.change||null;
  return classify({...r,change,withinHotWindow:Date.parse(r.publishedAt)>=Date.parse(data.window.hotStart)});
 }).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
 for(const c of data.coverage)c.total=data.records.filter(r=>r.platform===c.platform).length;
 for(const m of data.matrix)m.industryCount=data.records.filter(r=>r.platform===m.platform&&r.market===m.market).length;
 data.historyDays=history.map(d=>d.day);
 data.note='按首发时间筛选并按原帖链接去重。日报保留当天已入选记录，周报合并已恢复的本周日报。检索地区仅作线索。互动为累计值，增长按同一原帖匹配 24、72、168 小时快照。';
 return data;
}
const labels={viewCount:'播放',views:'浏览',replies:'回复',likeCount:'赞',commentCount:'评论',view_count:'播放',like_count:'赞',comment_count:'评论',repost_count:'转发',score:'得分',likes:'赞',comments:'评论',shares:'分享',reactions:'回应'};
const options=values=>[...new Set(values)].filter(Boolean).map(x=>'<option>'+esc(x)+'</option>').join('');
function card(r){
 const x=r.intel||intel(r);
 const date=v=>new Date(Date.parse(v)+28800000).toISOString().slice(0,16).replace('T',' ');
 const tags=[...(r.hashtags||[]),...(r.title.match(/#[\p{L}\p{N}_]+/gu)||[])];
 const metrics=Object.entries(r.metrics||{}).map(([k,v])=>esc(labels[k]||k)+' '+esc(v.toLocaleString('zh-CN'))).join('　');
 return `<article data-platform="${esc(r.platform)}" data-keyword="${esc([r.author,x.basis,x.audio,x.opportunity,r.description].join(' '))}" data-analysis="${esc(JSON.stringify(r.analysis||{category:category(r),growth:{}}))}" data-category="${esc(category(r))}" data-region="${esc(x.region)}" data-confidence="${esc(x.confidence)}" data-stage="${esc(x.stage)}" data-intel="${esc(JSON.stringify(x))}" data-group="${esc(r.group)}" data-topic="${esc(r.topic)}" data-period="${r.info?'人工补充':r.withinHotWindow?'本期新帖':'窗口内其他'}" data-growth="${(r.analysis?.growth?.[24]?.delta??r.change?.delta)>0?'增长':''}">
 <small>${esc(r.platform)}${r.info?' · 本地补采':r.sourceKind==='浏览器发现 · 自动核验'?' · 浏览器发现 · 自动核验':''}　/　${esc(category(r))}　·　${esc(r.group)}</small>
 <h3><a href="${esc(safeUrl(r.url))}" target="_blank" rel="noreferrer">${esc(r.title)} ↗</a></h3>
 <div>${esc(r.author||'作者未提供')} · ${r.info?esc(r.info):'首发 '+date(r.publishedAt)+' · 采集 '+date(r.observedAt)}</div>
 <div>${esc(x.confidence)} ${esc(x.region)} · ${esc(x.basis)} · 检索 ${esc([r.discoveryRegion,r.discoveryQuery].filter(Boolean).join(' / ')||'未限定')} ${esc(r.locationNote||'')}</div>
 <p>${esc(r.description||'')} ${metrics||(r.info?'':'互动未公开或未取得')} ${r.change?' · '+esc(labels[r.change.key])+'变化 '+esc(r.change.delta)+'（'+esc(r.change.hours)+'h）'+(r.change.asOf?' · 截至 '+date(r.change.asOf):''):''}</p>
 <div>标签 ${esc([...new Set(tags)].join(' ')||'未取得')} · BGM ${esc(r.bgm||'未取得')}</div>
 ${r.tags?.length?'<details><summary>来源关键词</summary>'+esc([r.tags].flat().join(' · '))+'</details>':''}
 <p>${x.eligible?'采购分析 · '+esc(x.stage)+' '+esc(x.evidence)+'　'+esc(x.next)+' · 产品方向 '+esc(x.opportunity):'行业或地点待核，未纳入细分类目榜单'}</p>
 ${x.script.length?'<details><summary>英文创作脚本 · '+(x.custom?'场景定制':'类目参考')+' · 22 秒</summary>'+x.script.map(s=>'<p lang="en">'+esc(s)+'</p>').join('')+'</details>':''}
 <footer>选题建议　${esc(r.suggestion)}</footer></article>`;
}
export function renderDelivery(d){
 const weekly=d.kind==='weekly',auto=d.records.map(classify),extra=(d.manual||[]).map(classify),rows=auto.concat(extra);

 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${d.day} 建材趋势${weekly?'周':'日'}报</title><style>
 *{box-sizing:border-box}body{margin:auto;background:#f3f4ef;color:#193537;font:15px/1.65 system-ui;max-width:1380px;padding:clamp(12px,3vw,44px)}header{background:#103e40;color:white;padding:28px;border-radius:16px}header small{color:#a5e6c7;letter-spacing:2px}h1,h3{line-height:1.35;margin:12px 0}b{color:#ffe09a;font-size:25px}a{color:inherit;text-decoration:none}a:hover,summary:hover{text-decoration:underline}summary,button{cursor:pointer}nav{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0}select,input,button{max-width:100%;background:white;border:1px solid #bfcbc8;border-radius:7px;font:inherit;padding:7px;color:inherit}button{background:#155852;color:white}button:disabled{opacity:.45}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(470px,100%),1fr));gap:14px}article,main{padding:20px;background:white;border-radius:12px;overflow-wrap:anywhere;border:1px solid #dbe3de}article div,details{color:#506063;font-size:14px}small,footer{color:#106858;font-weight:600}footer{margin-top:14px;background:#edf7ef;padding:10px}main{margin:16px 0;overflow:auto}table{border-collapse:collapse;width:100%;min-width:670px;text-align:left}td,th{padding:7px;border-bottom:1px solid #dbe3de}aside{margin:15px 0} [hidden]{display:none!important}@media print{article[hidden]{display:block!important}nav{display:none}article{break-inside:avoid}}.analysis{padding:20px;background:white;border:1px solid #dbe3de;border-radius:12px;margin:12px 0}.bar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap}h2{font-size:20px;margin:0}#leaders,#breakdown{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,315px),1fr));gap:14px;margin:15px 0}#leaders>div{padding:12px;background:#f3f7f5;border-radius:8px;overflow-wrap:anywhere}#leaders>div>div{border-top:1px solid #d9e7de;padding:8px 0}strong{float:right;color:#00694e;padding-left:9px}#breakdown{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:7px}#breakdown button{background:linear-gradient(to right,#bce5d3 var(--pct),#f0f5f1 var(--pct));color:#17433a;text-align:left;border:none}#breakdown button:hover{outline:2px solid #21755d}#method{color:#43635c}nav select{flex:auto}nav input{flex:2 1 200px}.intel{overflow-wrap:anywhere}.intel details,article details{padding:9px 0;border-top:1px solid #ccd8dd}.intel summary,article summary{cursor:pointer;font-weight:600}.intel a,article summary{color:#00655f}.intel details div,.charts div{line-height:1.75}.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(255px,100%),1fr));gap:20px}.intel h2{margin-top:18px}header{background:linear-gradient(120deg,#072e37,#105755)}.bid8{display:block;background:#d2f7b7;color:#0b4245;border-radius:10px;padding:14px 18px;margin:16px 0;font-weight:700;text-decoration:none}.bid8:hover{background:#bef39b}article{overflow-wrap:anywhere}section{align-items:start}nav{flex-wrap:wrap}nav select{max-width:100%}</style>
 <header><small>MATERIALS　/　${d.day}　·　北京时间 ${new Date(Date.parse(d.generatedAt)+28800000).toISOString().slice(11,16)}</small>
 <h1>建材细分类目趋势 · ${weekly?'周报':'日报'}</h1>
 <b>${auto.length}</b> 脚本核验　 <b>${auto.filter(r=>r.withinHotWindow).length}</b> ${weekly?'本周':'近 24 小时'}首发　 <b>${extra.length}</b> 本地补采　 <b>${d.coverage.filter(c=>c.accepted).length}</b> / ${d.coverage.length} 本轮有入选的平台<br>北京时间今日行业首发 ${d.coverage.reduce((n,c)=>n+(c.today||0),0)} 条（含补采） · ${d.coverage.map(c=>esc(c.platform)+" "+(c.today||0)).join(" / ")}</header>
 ${d.opportunities?'<a class="bid8" href="./opportunities.html" onclick="if(location.pathname.endsWith(\x26quot;-chrome.html\x26quot;))this.href=location.pathname.split(\x26quot;/\x26quot;).pop().replace(\x26quot;-chrome.html\x26quot;,\x26quot;-opportunities.html\x26quot;)">采购商机看板　→　'+d.opportunities.rows.length+' 条公告与关联工程　 /　机构账号库　 /　竞品与评论</a>':''}
 <aside>共 ${rows.length} 条 · 含本地补采 · 本期样本排名不代表平台热榜　<button id="save" onclick="const a=document.createElement('a');a.href=location.protocol==='file:'?location.href:'${d.day}-${d.kind}.html';a.download='${d.day}-${d.kind}.html';a.click()">下载独立 HTML</button></aside>
 <main><details><summary>采集明细与缺口 · 部分覆盖</summary><p>${esc(d.note)} 平台表仅计脚本采集，排名与类目包含补充。时间均为北京时间，人工记录沿用原页面日期。历史日报 ${esc(d.historyDays?.join('、')||'未合并')}</p>
 <table><tr><th>平台</th><th>原始</th><th>本轮入选</th><th>合并后</th><th>采集状态</th></tr>${d.coverage.map(c=>`<tr><td>${esc(c.platform)}</td><td>${c.raw}</td><td>${c.accepted}</td><td>${c.merged??c.total??c.accepted}</td><td> ${esc(c.status)} ${c.publicChecks?'<details><summary>公开来源请求明细</summary>'+[...(c.publicChecks.log||[]),...(c.publicChecks.direct||[]),...(c.publicChecks.profiles||[])].map(x=>esc(x.url||x.link||x.account)+' · '+esc(x.http||x.result||x.status||x.error||('候选 '+(x.count??0)))).join('<br>')+'</details>':''} ${esc([...new Set(d.excluded.filter(x=>x.platform===c.platform).map(x=>x.reason))].join('、'))}</td></tr>`).join('')}</table></details>${(d.historyChecks||[]).map(x=>'<p>浏览器核验 · 未入选　<a href="'+esc(safeUrl(x.url))+'">'+esc(x.platform)+' ↗</a>　'+esc(x.info)+'</p>').join('')}${(d.probes||[]).map(i=>'<p>仅验证采集能力 · 未入选　<a href="'+esc(safeUrl(i.url))+'">TikTok 原帖 ↗</a>　'+esc(i.publishedAt||'日期未知')+'　音轨 '+esc(i.bgm||'未取得')+'　'+Object.entries(i.metrics||{}).map(([k,v])=>esc(labels[k]||k)+' '+esc(v)).join('　')+'（公开单帖，非 CSI）</p>').join('')}</main>
 <nav>${Object.entries({platform:['全部平台',...allowedSources],category:['全部细分类目',...names,'其他与待核验'],region:['原帖地区线索',...markets,'多地区','市场未确认'],confidence:['地点依据','项目地点已核验','正文地名线索','拍摄地点线索','多地区提及','缺少依据'],stage:['采购需求',...new Set(rows.map(r=>(r.intel||intel(r)).stage))],group:['全部客群',...topics.map(x=>x[2]),'待分类'],topic:['全部主题',...rows.map(r=>r.topic)],period:['全部记录','本期新帖','人工补充','窗口内其他'],growth:['所有互动','增长']}).map(([id,items])=>`<select aria-label="${items[0]}" id="${id}">${options(items)}</select>`).join('')}<input type=search placeholder="搜索标题、作者、标签" id=q><button id=reset>重置</button></nav>
 <div class="analysis"><div class="bar"><h2>热点排名</h2><select id="rankMode" aria-label="排名依据"><option value="24">24 小时增长</option><option value="72">3 天增长</option><option value="168">7 天增长</option><option value="value">累计互动</option></select></div>
 <p id="method"></p><div id="leaders"></div>
 <details><summary>计算方法与覆盖范围</summary>按同平台、同指标分别取前五。增长取同一原帖两次观察值之差，间隔允许偏差 4 小时，比较终点须在报告前 24 小时内，最新快照无法匹配时标注较早的比较终点。无基线不参与增长排名。累计值仅展示有指标的样本。分类根据原标题与标签初筛，地区为发现线索。跨平台同一选题保留各自原帖。</details></div>
 <div class="analysis"><div class="bar"><h2>细分类目</h2><span id="scope"></span></div><div id="breakdown"></div></div>
 <div class="analysis intel"><h2>细分类目 TOP10</h2>
 <p>先按原帖数列出前十类。展开查看每类同平台、同指标累计前十，缺少互动数据的帖子只计入样本量。核验地点以原帖明确的项目位置或项目地址为据，其他地名仅代表内容提及，检索词、标签和账号均不证明项目所在地。</p><div id="top"></div>
 <div class="charts"><div><h2>热门标签</h2><div id="tagChart"></div></div><div><h2>热门 BGM</h2><div id="musicChart"></div></div></div>
 <p>热榜限至少两条原帖出现的标签或同平台音轨，单帖配乐单列，每帖只计一次，链接指向示例。音轨同名可能对应不同录音。</p>
 <h2>采购需求分析与产品机会</h2><p>按标题和摘要识别线索，逐条回看原文确认。费用咨询和维修痛点单列。展开下方原帖内的英文创作脚本查看分镜。</p><div id="leads"></div></div>
 <p id=count></p><section>${rows.map(card).join('')}</section><nav><button id=more>再看 20 条</button></nav>
 <template id="tracked">${(d.tracked||[]).map(classify).map(card).join('').replaceAll('<article ','<div ').replaceAll('</article>','</div>')}</template>
 <script>
 const panels=${panels.toString()};
 const tracked=[...document.getElementById('tracked').content.querySelectorAll('div[data-platform]')];
 const selects=[...document.querySelectorAll('nav select')],cards=[...document.querySelectorAll('article')],el=id=>document.getElementById(id);
 let limit=20;
 function node(parent,tag,label){
  const n=document.createElement(tag);n.textContent=label;parent.appendChild(n);return n;
 }
 function rank(list,past){
  const field=el('rankMode').value||'24',isTotal=field==='value',groups=new Map(),counts=new Map();
  let paired=0,rising=0;
  for(const c of isTotal?list:[...list,...past]){
   const a=JSON.parse(c.dataset.analysis),v=isTotal?a.value:a.growth[field]?.delta;
   if(!past.includes(c))counts.set(a.category,1+(counts.get(a.category)||0));
   if(!Number.isFinite(v))continue;
   paired++;
   if(!isTotal&&v<=0)continue;
   rising++;
   const key=c.dataset.platform+' · '+a.unit;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push({c,v,h:a.growth[field]?.hours,asOf:a.growth[field]?.asOf});
  }
  el('method').textContent=isTotal?'有指标 '+paired+' 条 · 累计值受发布时间影响，不能说明近期增长':'可比 '+paired+' 条 · 增长 '+rising+' 条 · 缺少可比快照 '+(list.length+past.length-paired)+' 条 · 另查历史 '+past.length+' 条（包含在可比与缺口中）';
  const out=el('leaders');out.replaceChildren();
  if(!groups.size)node(out,'p',!paired&&!isTotal?'暂无可比快照。可切换至累计互动查看已有指标。':'当前筛选范围暂无入榜记录。');
  for(const [k,items] of groups){
   const box=node(out,'div','');node(box,'h3',k);
   for(const [i,{c,v,h,asOf}] of items.sort((a,b)=>b.v-a.v).slice(0,5).entries()){
    const a=c.querySelector('h3 a'),line=node(box,'div','');
    node(line,'strong',(isTotal?'':'+')+v.toLocaleString('zh-CN'));
    const link=node(line,'a',(i+1)+'. '+a.textContent+(past.includes(c)?' [历史]':''));link.href=a.href;link.target='_blank';link.rel='noreferrer';
    if(!isTotal)node(line,'small',' · '+h+'h'+(asOf?' · 截至 '+new Date(Date.parse(asOf)+28800000).toISOString().slice(5,16).replace('T',' '):''));
   }
  }
  el('scope').textContent=list.length+' 条 · '+counts.size+' 类';
  const bar=el('breakdown');bar.replaceChildren();
  for(const [k,n] of [...counts].sort((a,b)=>b[1]-a[1])){
   const button=node(bar,'button',k+'  '+n);
   button.style.setProperty('--pct',100*n/list.length+'%');
   button.onclick=()=>{const s=el('category');s.selectedIndex=s.value===k?0:[...s.options].findIndex(o=>o.textContent===k);limit=20;show()};
  }
 }
 function show(){
  const match=c=>selects.every(s=>!s.selectedIndex||s.value===c.dataset[s.id])&&(c.querySelector('h3').textContent+' '+JSON.parse(c.dataset.intel).tags.join(' ')+' '+c.dataset.keyword).toLowerCase().includes(el('q').value.trim().toLowerCase());const list=cards.filter(match);
  const page=new Set(list.slice(0,limit));for(const c of cards)c.hidden=!page.has(c);
  rank(list,tracked.filter(match));panels(list,node,el);const n=list.length;
  el('count').textContent=n?'显示 '+page.size+' / '+n+' 条 · 原帖与本地补采':'没有匹配记录，请查看采集明细或重置筛选';el('more').hidden=n<=limit
 }
 for(const s of [...selects,el('q'),el('rankMode')])s.oninput=()=>{limit=20;show()};
 el('reset').onclick=()=>{selects.forEach(s=>s.selectedIndex=0);el('rankMode').selectedIndex=0;el('q').value='';limit=20;show()};
 el('more').onclick=()=>{limit+=20;show()};show()</script></html>`;
}
export async function generate(root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')){
 const out=path.join(root,'docs/social'),pilot=JSON.parse(await fs.readFile(path.join(out,'enriched.json'),'utf8')),extra=JSON.parse(await fs.readFile(path.join(out,'public-acceptance.json'),'utf8'));
 const now=Date.now(),files=[];
 const bids=await collectBids(now);
 const history=[],manual=JSON.parse(await fs.readFile(path.join(root,'config/social-observations.json'),'utf8'));
 for(let i=8;i>=0;i--){
  const day=windowFor(now-i*DAY,'daily').day;
  try{
   const past=JSON.parse(await fs.readFile(path.join(out,'delivery',day,'daily/data.json'),'utf8'));
   if(past.day===day&&past.kind==='daily')history.push(past);
  }catch{}
 }
 const seed=JSON.parse(await fs.readFile(path.join(root,'config/social-baseline.json'),'utf8'));
 if(!history.some(b=>b.day===seed.day)&&now-Date.parse(seed.day+'T00:00:00+08:00')<9*DAY&&seed.day<windowFor(now,'daily').day)history.unshift(seed);
 const locations=JSON.parse(await fs.readFile(path.join(root,'config/social-project-locations.json'),'utf8'));
 const published=JSON.parse(await fs.readFile(path.join(root,'config/social-chrome-public.json'),'utf8'));
 const saved=JSON.parse(await fs.readFile(path.join(root,'config/social-checkpoints.json'),'utf8'));
 const today=history.find(d=>d.day===windowFor(now,'daily').day);
 if(today&&today.day==='2026-12-23')today.checkpoints=[...today.checkpoints||[],...saved];
 const check=await followup(history.map(d=>{
  const current=new Map(d.records.map(r=>[r.url,r]));
  return {...d,records:[...d.records,...(d.checkpoints||[]).filter(x=>current.has(x.url)).map(x=>({...current.get(x.url),...x}))]};
 }),now,process.env.YOUTUBE_API_KEY);
 for(const kind of ['daily','weekly']){
  const data=buildDelivery(pilot,extra,{kind,now});
  const known=new Set(data.records.map(r=>r.url));
  const candidates=check.rows.filter(r=>!known.has(r.url));
  data.tracked=candidates.filter(r=>Date.parse(r.publishedAt)<Date.parse(data.window.start));
  data.records.push(...candidates.filter(r=>Date.parse(r.publishedAt)>=Date.parse(data.window.start)));
  consolidate(data,history);
  const bad=data.records.filter(unrelated);
  data.records=data.records.filter(r=>!unrelated(r));
  for(const r of bad)data.excluded.push({platform:r.platform,url:r.url,reason:'明显无关或纯联系方式'});
  for(const c of data.coverage)c.total=data.records.filter(r=>r.platform===c.platform).length;
  for(const m of data.matrix)m.industryCount=data.records.filter(r=>r.market===m.market&&r.platform===m.platform).length;
  data.note+=' '+check.state+'。窗口外历史原帖仅参与增长排名。';
  data.probes=pilot.attempts.filter(s=>s.name==='TikTok').flatMap(s=>s.items.filter(i=>safeUrl(i.url)&&data.excluded.some(x=>x.url===i.url)).map(i=>({title:i.title,url:i.url,bgm:i.bgm,metrics:i.metrics,publishedAt:i.publishedAt})));
  data.manual=manual.filter(x=>x.day===data.day&&normalize(x.url,x.platform)&&!data.records.some(r=>r.url===x.url));
  const postKey=r=>targets.includes(r.platform)?identity(r.platform,r.url)||r.url:normalize(r.url,r.platform)||r.url;
  const ids=new Set();
  data.records=data.records.filter(r=>{const k=postKey(r);if(ids.has(k))return false;ids.add(k);return true});
  data.manual=data.manual.filter(r=>!ids.has(postKey(r)));
  const seenPosts=new Set([...data.records,...data.manual].map(postKey));
  for(const r of [...published,...history.flatMap(b=>b.manual||[])]){
   if(!r.publishedAt||!Number.isFinite(Date.parse(r.publishedAt)))continue;
   if(!normalize(r.url,r.platform)||Date.parse(r.observedAt)>now||Date.parse(r.publishedAt)<Date.parse(data.window.start)||Date.parse(r.publishedAt)>now)continue;
   if(!Number.isFinite(Date.parse(r.observedAt))||Date.parse(r.observedAt)<Date.parse(r.publishedAt)||!r.title?.trim()||seenPosts.has(postKey(r)))continue;
   seenPosts.add(postKey(r));
   data.manual.push({...r,url:normalize(r.url,r.platform),withinHotWindow:Date.parse(r.publishedAt)>=Date.parse(data.window.hotStart),info:r.info||('首发 '+r.publishedAt+' · '+(r.sourceKind||'本地补采')+' '+r.observedAt)});
  }
  for(const r of [...data.records,...data.manual,...data.tracked||[]]){
   if(r.platform==='ArchDaily')r.projectCountry??=locations[r.url]||null;
   if(r.url==='https://www.theconstructionindex.co.uk/news/view/mhclg-seeks-tenders-for-grenfell-memorial'){
    r.description='英国 MHCLG · 前期市场调研，施工交付和采购路径尚未确定。报道提到 1 月 15 日咨询截止，正式公告待核。';
   }
  }
  screen(data);
  analyze(data,history);
  for(const c of data.coverage){
   const all=[...data.records,...data.manual].filter(r=>r.platform===c.platform);
   c.supplemental=all.length-c.total;
   c.merged=all.length;
   c.today=all.filter(r=>r.intel?.eligible&&Date.parse(r.publishedAt)>=Date.parse(data.day+'T00:00:00+08:00')).length;
  }
  data.analysisVersion=8;
  data.opportunities=insights(data,bids);
  if(data.day==='2026-12-23')data.historyChecks=[{platform:'Instagram',url:'https://www.instagram.com/thebraceyourselfpod/reel/DghoZx9vmo5/',info:'12月4日 · 3 次赞 · 原创音频 · #scaffolding #scafflife · 超出本期'}];
  data.browserSupplement=browserSupplement(data);
  const relative=`delivery/${data.day}/${kind}`,dir=path.join(out,relative);
  await fs.mkdir(dir,{recursive:true});
  const reportHtml=renderDelivery(data);
  const acceptance=audit(data,reportHtml);
  const board=renderBoard(data);
  acceptance.procurement={notices:bids.rows.length,live:bids.checks.filter(x=>x.raw).length,accounts:data.opportunities.orgs.length};
  const payload={'opportunities.html':board,'acceptance.json':JSON.stringify(acceptance,null,2),'index.html':reportHtml,[data.day+'-'+kind+'.html']:reportHtml,'data.json':JSON.stringify(data,null,2)};
  for(const [name,content] of Object.entries(payload))await fs.writeFile(path.join(dir,name),content);
  const manifest={generatedAt:data.generatedAt,runId:data.runId,kind,files:Object.entries(payload).map(([name,content])=>({name,sha256:createHash('sha256').update(content).digest('hex')}))};
  await fs.writeFile(path.join(dir,'manifest.json'),JSON.stringify(manifest,null,2));
  // Each date/type has separate files; no previous report is relabeled as current.
  files.push({kind,path:`${relative}/index.html`,accepted:data.summary.total,excluded:data.excluded.length});
 }
 await fs.writeFile(path.join(out,'delivery/index.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>自动交付入口</title><h1>本次自动交付</h1><p><a href="current-delivery.zip">下载本期网页与数据ZIP</a></p><p>实际生成 ${new Date(now).toISOString()}；当前仅部分覆盖。</p>${files.map(f=>`<p><a href="${f.path.replace('delivery/','')}">${f.kind==='daily'?'日报':'周报'}：${f.accepted}条（含补充）</a> · <a href="${f.path.replace('delivery/','').replace('index.html',f.path.split('/')[1]+'-'+f.kind+'.html')}" download>下载独立 HTML</a> · <a href="${f.path.replace('delivery/','').replace('index.html','opportunities.html')}">采购商机</a></p>`).join('')}</html>`);
 const summary='\n## 自动交付\n'+files.map(f=>`- ${f.kind}: ${f.accepted}条有效候选，剔除${f.excluded}条；${f.path}`).join('\n')+'\n覆盖缺口详见数据matrix和coverage，不代表全平台已接通。\n';
 if(process.env.GITHUB_STEP_SUMMARY)await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,summary);
 console.log(summary);
 return files;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await generate();
