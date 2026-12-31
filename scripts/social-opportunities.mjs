import {demand,demandPanel} from './social-demand.mjs';
import {readFileSync} from 'node:fs';
const cfg=path=>JSON.parse(readFileSync(new URL('../config/'+path+'.json',import.meta.url),'utf8'));
const directory=cfg('social-directory');
export const sources={
 CanadaBuys:'https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv',
 NYC:'https://data.cityofnewyork.us/resource/dg92-zbpx.json?$where=section_name%3D%27Procurement%27&$order=start_date%20DESC&$limit=300',
 FTS:'https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages?stages=tender&limit=100',
 ...Object.fromEntries(['Türkiye','Lebanon','Jordan','Egypt'].map(c=>['WB '+c,'https://search.worldbank.org/api/v2/procnotices?format=json&rows=65&qterm='+encodeURIComponent(c)]))
};
export function csv(t){
 const rows=[];let row=[],v='',quoted=false;
 for(let i=0;i<t.length;i++){
  const c=t[i];
  if(c==='"'){if(quoted&&t[i+1]==='"'){v+='"';i++}else quoted=!quoted}
  else if(!quoted&&(c===','||c==='\n')){row.push(v.trim());v='';if(c==='\n'){rows.push(row);row=[]}}
  else v+=c;
 }
 if(quoted)throw Error('CSV 不完整');
 if(v||row.length)rows.push([...row,v.trim()]);
 const header=rows.shift();
 if(!header?.includes('title-titre-eng'))throw Error('字段异常');
 return rows.filter(r=>r.length===header.length).map(r=>Object.fromEntries(header.map((h,i)=>[h,r[i]])));
}
const products=[
 ['脚手架',/\b(?:scaffolds?|scaffolding|ringlock|cuplock|scaffold towers?|échafaudage|gerüstbau)\b|سقالات/i],
 ['模板',/\b(?:formwork|falsework|shuttering|coffrage|schalung|form ties?|shoring towers?)\b|شدات خرسانية/i],
 ['工程配件',/\b(?:guardrails?|anchor bolts?|scaffold couplers?|base jacks?|tie rods?|wall ties?|formwork clamps?|rebar couplers?)\b/i],
 ['关联工程',/\b(?:concrete construction|concrete\/asphalt|bridge rehabilitation|railway development|residential development|bridge replacement|structural concrete|bridge reconstruction|concrete repairs?|viaduct|tunnel construction)\b/i]
];
export function classify(text){
 if(/software scaffolding|scaffolding protein|cell scaffold|tissue engineering|training scaffold/i.test(text))return [];
 return products.flatMap(([p,re])=>text.match(re)?[{product:p,hit:text.match(re)[0]}]:[]);
}
const clean=s=>String(s||'').replace(/<[^>]*>|&\w+;/g,' ').replace(/\s+/g,' ').trim();
function bank(r,src){
 const t=clean(r.notice_text),title=clean(r.bid_description);
 if(!/^OP\d+$/.test(r.id)||!/^Published$/i.test(r.notice_status)||!/Invitation for Bids|Request for Bids|Request for Proposals/i.test(r.notice_type)||!/(construction|rehabilitation|infrastructure works)/i.test(title))return;
 const m=t.match(/on or before\s+(\d\d)\.(\d\d)\.(20\d\d)\s+(\d\d:\d\d)/i);
 if(!m||!new RegExp(src.slice(3),'i').test([title,r.project_name].join(' ')))return;
 const buyer=t.match(/Employer\s*:\s*(.{3,150}?)\s+Project\s*:/i)?.[1];
 return {id:r.id,title,buyer:buyer||r.project_name,due:m[3]+'-'+m[2]+'-'+m[1]+'T'+m[4],type:r.notice_type,region:'中东',place:src.slice(3),url:'https://projects.worldbank.org/en/projects-operations/procurement-detail/'+r.id};
}
export function parse(src,raw){
 const data=src==='CanadaBuys'?csv(raw):JSON.parse(raw);
 const arr=data.releases||data.procnotices||data;
 if(!Array.isArray(arr)||!arr.length)throw Error('未取得公告列表');
 const rows=[];
 for(const r of arr){
  let o,desc='';
  if(src==='CanadaBuys'){
   if(r['tenderStatus-appelOffresStatut-eng']!=='Open')continue;
   desc=r['tenderDescription-descriptionAppelOffres-eng'];
   o={id:r['referenceNumber-numeroReference'],title:r['title-titre-eng'],buyer:r['contractingEntityName-nomEntitContractante-eng'],place:'加拿大',region:'北美',due:r['tenderClosingDate-appelOffresDateCloture'],type:r['noticeType-avisType-eng'],url:r['noticeURL-URLavis-eng']};
  }else if(src==='NYC'){
   if(r.type_of_notice_description!=='Solicitation'||!r.due_date||!r.request_id)continue;
   desc=r.additional_description_1;
   o={id:r.pin||r.request_id,title:r.short_title,buyer:r.agency_name,region:'北美',place:'美国 · 纽约',due:r.due_date,type:'Solicitation',url:'https://a856-cityrecord.nyc.gov/RequestDetail/'+encodeURIComponent(r.request_id)};
  }else if(src==='FTS'){
   if(r.tender?.status!=='active'||!r.tag?.includes('tender'))continue;
   desc=r.tender.description;
   o={id:r.ocid||r.id,title:r.tender.title,buyer:r.buyer?.name,region:'欧洲',place:'英国',type:'Tender',due:r.tender.tenderPeriod?.endDate,url:'https://www.find-tender.service.gov.uk/Notice/'+r.id};
  }else o=bank(r,src);
  if(src==='CanadaBuys'&&o.id&&(!o.url||o.id==='WS4052927717-Doc4053526199'))o.url='https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/'+encodeURIComponent(o.id.toLowerCase());
  if(!o?.title||!o.id||!o.due||!/^https:\/\/[^@\s]+$/i.test(o.url)||!/^\d{4}-\d{2}-\d{2}/.test(o.due)||!Number.isFinite(Date.parse(o.due)))continue;
  if(/advance procurement notice|cancelled|withdrawn|notice of award|contract award notice/i.test(o.title))continue;
  const hits=classify(clean(o.title+' '+(desc||'')));
  if(!hits.length)continue;
  const {product,hit}=hits[0];
  rows.push({...o,src,title:clean(o.title).slice(0,240),buyer:clean(o.buyer),product,hit,
   stage:/rental/i.test(o.title)&&/supply arrangement/i.test(o.type)?'租赁供应资格':/RFSA|supply arrangement|qualification/i.test(o.title+' '+o.type)?'资格征集':/rental|hire/i.test(o.title)?'租赁范围':product==='关联工程'?'工程跟踪':'核查清单'});
 }
 return {raw:arr.length,rows};
}
export function current(rows,now){
 const day=new Date(now).toISOString().slice(0,10);
 return [...new Map(rows.filter(r=>r.due.slice(0,10)>day).map(r=>[r.src+'|'+r.id,r])).values()]
 .sort((a,b)=>products.findIndex(x=>x[0]===a.product)-products.findIndex(x=>x[0]===b.product)||a.due.localeCompare(b.due));
}
export async function collect(now,request=fetch){
 const cache=cfg('social-bid-snapshot');
 const results=await Promise.all(Object.entries(sources).map(async([src,url])=>{
  try{
   const r=await request(url,{signal:AbortSignal.timeout(24000),redirect:'error'});
   if(!r.ok)throw Error('HTTP '+r.status);
   const x=parse(src,await r.text());
   return {src,raw:x.raw,status:'实时读取',at:new Date().toISOString(),rows:current(x.rows,now)};
  }catch(e){
   const recent=now>=Date.parse(cache.at)&&now-Date.parse(cache.at)<48*3600000;
   return {src,raw:null,status:(e.message?.startsWith('HTTP ')?e.message:'读取失败')+(recent?' · 采用历史样本':' · 缺口'),at:recent?cache.at:null,rows:recent?current(cache.rows.filter(r=>r.src===src),now):[]};
  }
 }));
 const rows=current(results.flatMap(x=>x.rows),now);
 return {rows,checks:results.map(({rows,...x})=>({...x,count:rows.length}))};
}
export function insights(d,bids){
 const all=[...d.records,...d.manual||[]].filter(x=>x.intel?.eligible);
 const leads=all.map(demand).filter(Boolean).sort((a,b)=>b.priority-a.priority||Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
 const peers=[];
 for(const [name,re,angle] of [
  ['PERI',/^(peri|pericorporate|peri deutschland)$/i,'大型工程案例。比较台车净空、断面变化和周转工序，用现场图说明适用条件。'],
  ['Whites Scaffolding',/^whitesscaffolding$/i,'现场施工与团队叙事。对照安装前后画面，补充租期、运输和退场成本。'],
  ['Stellar Scaffolding',/^stellarscaffolding$/i,'团队与经营话题。用项目交付过程回应人员安排和交期问题。'],
  ['BuildFormworkCo',/^buildformworkco$/i,'工厂直供内容。按周转次数拆分单次使用成本，并标出计算假设。'],
  ['Qinjian',/^qinjian\.scaffoldi$/i,'盘扣系统展示。补充配件清单、接口尺寸与批次文件。']
 ]){
  const items=all.filter(x=>re.test(x.author||''));
  for(const platform of new Set(items.map(x=>x.platform))){
   const list=items.filter(x=>x.platform===platform).sort((a,b)=>(b.metrics?.view_count??-1)-(a.metrics?.view_count??-1));
   const x=list[0];peers.push({name,platform,angle,count:list.length,title:x.title,url:x.url,views:x.metrics?.view_count??null});
  }
 }
 const comments=directory.comments.filter(x=>Date.parse(x.date)>=Date.parse(d.window.start)&&Date.parse(x.date)<=Date.parse(d.generatedAt));
 return {...bids,orgs:directory.orgs,checked:directory.checked,leads,peers,comments};
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(url,label)=>/^https:\/\//.test(url)?'<a target="_blank" rel="noreferrer" href="'+esc(url)+'">'+esc(label)+' ↗</a>':esc(label);
const next={'脚手架':'核对租赁或专业分包资格、交付区域及当地服务能力，再决定是否联系当地承包商。','模板':'确认模板类型、清单面积、周转计划和退场时间。','工程配件':'核对护栏或连接件用途、图纸、适用规格与安装责任。','关联工程':'先查工程量清单和总包名单。公告尚未确认具体材料需求。'};
export function renderBoard(d){
 const {rows,checks,orgs,checked,leads,peers,comments}=d.opportunities;
 const direct=rows.filter(r=>r.product!=='关联工程');
 const buyers=[...new Map(rows.filter(x=>x.buyer).map(x=>[x.buyer,{region:x.region,name:x.buyer,url:x.url,role:'公告采购方',links:[]}])).values()];
 const orgList=buyers.concat(orgs);
 const boxes=(arr,render)=>arr.map((r,i)=>'<article data-region="'+esc(r.region)+'" data-product="'+esc(r.product)+'" data-type="'+esc(r.stage||r.role||r.platform||r.topic)+'">'+render(r,i)+'</article>').join('');
 const pane=(id,title,html)=>'<section id="'+id+'"><h2>'+title+' <span></span></h2><div class="grid">'+html+'</div></section>';
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>工程采购商机 · ${d.day}</title><style>
 *{box-sizing:border-box}body{margin:0;background:#f1f4f3;color:#173539;font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif}main{max-width:1240px;margin:auto;padding:24px}header{padding:clamp(20px,4vw,48px);border-radius:18px;background:linear-gradient(115deg,#072e37,#105755);color:white}header a{color:#d2f7de}header small{letter-spacing:1px;color:#a8dcca}h1{font-size:clamp(27px,4vw,46px);letter-spacing:1px;margin:14px 0 4px}h2{font-size:21px;margin:26px 0 12px}h2 span{font-size:14px;color:#607675}h3{font-size:17px;line-height:1.4;margin:10px 0}p{margin:7px 0}a{color:#016968;text-decoration:none;font-weight:650}a:hover{text-decoration:underline}strong{display:block;font-size:32px;color:#d2f7b7;font-variant-numeric:tabular-nums}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:22px;border-top:1px solid #ffffff44;padding-top:15px}.kpis div{font-size:13px}nav,.filter{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin:16px 0}button,select,input{padding:10px 13px;border-radius:8px;border:1px solid #c4d4d0;background:white;font:inherit;color:inherit;max-width:100%}button{cursor:pointer}button[aria-pressed=true]{color:white;background:#0a5754}input{flex:1;min-width:160px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,338px),1fr));gap:14px}article,details{background:white;border:1px solid #d8e3df;border-radius:13px;padding:18px;overflow-wrap:anywhere}article{border-top:3px solid #7eaaa6}article[data-product="脚手架"],article[data-product="模板"],article[data-product="工程配件"]{border-top-color:#d28c36}small,footer{color:#526c70}em{font-style:normal;background:#edf5ee;color:#205f56;border-radius:5px;padding:4px 7px;font-size:13px}time{font-weight:650;color:#8b4b12}details{margin:18px 0}summary{cursor:pointer;font-weight:bold}footer{margin:20px 0}article a{display:inline-block;margin-right:9px}nav{border-bottom:1px solid #cedbd8;padding-bottom:14px}#status{font-weight:bold}.empty{padding:20px;background:white} [hidden]{display:none!important}@media(max-width:620px){main{padding:12px}.kpis{grid-template-columns:repeat(2,1fr)}.filter>*{flex:1 1 42%}input{flex-basis:100%!important}button{font-size:14px}}
 </style><main><header><small>工程市场观察　 /　 ${d.day}　 ${d.kind==='daily'?'日报':'周报'}　 北京时间 ${new Date(Date.parse(d.generatedAt)+28800000).toISOString().slice(11,16)}</small>
 <h1>工程采购商机</h1><div>脚手架 · 模板 · 工程配件　 /　 <a href="./index.html">返回趋势看板 →</a></div>
 <div class="kpis">${[[direct.length,'公告明确提及产品'],[rows.length-direct.length,'关联工程'],[buyers.length,'公告采购方'],[leads.length,'社媒与行业线索']].map(([n,t])=>'<div><strong>'+n+'</strong>'+t+'</div>').join('')}</div></header>
 ${demandPanel(leads)}
 <nav>${[['bids','采购公告',rows],['directory','机构账号库',orgList],['leads','需求线索',leads],['peers','竞品观察',peers],['voices','公开评论',comments]].map(([id,t,a])=>'<button data-tab="'+id+'">'+t+' '+a.length+'</button>').join('')}</nav>
 <div class="filter"><input type="search" id="q" aria-label="搜索" placeholder="搜索机构、产品、原文或编号"><select id="region" aria-label="地区"></select><select id="product" aria-label="产品"></select><select id="type" aria-label="类型"></select><button id="reset">重置筛选</button></div>
 <div id="status" aria-live="polite"></div><p id="empty" class="empty" hidden>当前没有匹配记录。可重置筛选或查看来源状态。</p>
 ${pane('bids','公告与关联工程',boxes(rows,r=>`<em>${esc(r.product)} · ${esc(r.stage)}</em><p><small>${esc(r.place)}　/　${esc(r.src)} · ${esc(checks.find(x=>x.src===r.src)?.status)}</small></p><h3>${link(r.url,r.title)}</h3>${esc(r.buyer)}<p><time>截止　${esc(r.due.replace('T',' ').replace('.000',''))}</time></p><small>${esc(r.id)} · ${esc(r.type)}<br>原文匹配　${esc(r.hit)}</small><p>${next[r.product]}</p>`))}
 ${pane('directory','公告采购方及企业官网索引',boxes(orgList,r=>`<em>${esc(r.region)} · ${esc(r.role)}</em><h3>${link(r.url,r.name)}</h3>${r.portal?link(r.portal,'采购或分包入口'):''}<p>${r.links.map(x=>link(x,new URL(x).hostname.split('.').at(-2)+' / '+x.split('/').at(-1))).join(' ')}</p><small>${r.role==='公告采购方'?'来源为当前公告，点击机构回看采购项目':'官网关联入口 · '+esc(r.checked||checked)+' 核对 · 所属区域仅供检索'}</small>`))}
 ${pane('leads','需求反馈与前期调研',boxes(leads,r=>`<em>${esc(r.stage)} · ${esc(r.src)}</em><h3>${link(r.url,r.title)}</h3><small>${esc(r.region)} · ${esc(r.evidence)}</small><p>${esc(r.product)}　${esc(r.qty)}　${esc(r.deadline)}</p><small>${esc(r.publishedAt?.slice(0,10))} UTC · 待核 ${esc(r.missing?.join("、"))}</small><p>${esc(r.action)}</p>`))}
 ${pane('peers','竞品与同行 · 每账号每平台一条代表帖',boxes(peers,r=>`<em>${esc(r.platform)}　${r.count} 帖</em><h3>${esc(r.name)}</h3>${link(r.url,r.title)}<p>${r.views!=null?'样本内最高累计播放 '+Number(r.views).toLocaleString('zh-CN'):'无播放值时按收录顺序展示'}</p><small>选题建议</small><p>${esc(r.angle)}</p>`))}
 ${pane('voices','公开评论 · 人工核查样本',boxes(comments,r=>`<em>${esc(r.topic)}</em><h3>${link(r.url,'Reddit · '+r.date.slice(0,10))}</h3><p>${esc(r.summary)}</p><small>跟进建议</small><p>${esc(r.next)}</p>`))}
 <details><summary>采集状态及覆盖范围 · ${checks.filter(x=>x.raw).length} / ${checks.length} 个查询实时返回</summary>
 ${checks.map(x=>'<p>'+link(sources[x.src],x.src)+'　'+esc(x.status)+'　读取 '+(x.raw??'—')+' 条 · 入选 '+x.count+' 条　'+esc(x.at||'')+'</p>').join('')}
 <p>加拿大公开清单、纽约市采购记录、英国招标公告及世界银行部分国家项目。土耳其按本看板中东区域统计。沙特 Etimad、巴林门户未接通。缺失或受限不代表没有采购。</p></details>
 <footer>公告为生成时快照，日报与周报共用。当日及过期截止日按 UTC 日期剔除。时间保留来源标记，无时区时请查原文。资格征集不保证订单，投标前核查更正、资格和交付地。机构索引不代表有采购意向。评论为公开样本，不计作订单。<br>运行编号 ${esc(d.runId)}</footer>
 </main><script>
 const el=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],fields=['region','product','type'];let active;
 function apply(){
 const cards=all('#'+active+' article');let n=0;
 for(const a of cards){a.hidden=!(fields.every(k=>!el(k).value||el(k).value===a.dataset[k])&&a.textContent.toLowerCase().includes(el('q').value.toLowerCase().trim()));if(!a.hidden)n++}
 el('status').textContent='显示 '+n+' / '+cards.length+' 条';el('empty').hidden=!!n;
 }
 function tab(id){
 active=id;el('q').value='';
 for(const b of all('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===id));
 for(const s of all('section'))s.hidden=s.id!==id;
 const cards=all('#'+id+' article');
 for(const k of fields){
 const s=el(k),choices=[...new Set(cards.map(a=>a.dataset[k]).filter(Boolean))];
 if(k==='product'&&id==='bids')for(const v of ['脚手架','模板','工程配件'])if(!choices.includes(v))choices.push(v);
 s.replaceChildren();s.hidden=!choices.length;
 for(const name of ['',...choices]){const op=document.createElement('option');op.textContent=name||({region:'全部地区',product:'全部产品',type:'全部类型'})[k];op.value=name;s.appendChild(op)}
 s.selectedIndex=0;
 }
 apply();
 }
 for(const b of all('[data-tab]'))b.onclick=()=>tab(b.dataset.tab);
 for(const e of all('input,select'))e.oninput=apply;
 el('reset').onclick=()=>tab(active);tab('bids');
 </script></html>`;
}
