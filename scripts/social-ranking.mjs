export const unrelated=r=>/unfreeze my account|car\s*tint|auto\s*tint|^#?whatsapp\s*\+?\d+|gaming setup|minecraft|fortnite/i.test(r.title);
const categories=[
 [/basement.{0,35}(leak|waterproof)|leak in basement|地下室渗水/i,'地下室防水'],
 [/garage.{0,30}ceiling|ceiling to finish|吊顶选材/i,'吊顶与保温'],
 [/altona tunnel|thulba|隧道|高架桥/i,'桥隧与基建'],
 [/scaf+old|脚手架|gerüst|échafaud|سقال/i,'脚手架'],
 [/h20\s*(timber|beam)|木梁/i,'H20 木梁模板'],
 [/alumin(?:ium|um).*formwork|铝模/i,'铝模板'],
 [/plastic.*formwork|ppformwork|塑料模板/i,'塑料模板'],
 [/table\s*formwork|flytable/i,'台模'],
 [/film.faced|plywood/i,'建筑覆膜板'],
 [/formwork|shuttering|schalung|schalungs|gerüst|coffrage|شدات/i,'其他模板'],
 [/starterbars|rebar|lapsplice/i,'钢材与钢筋'],
 [/roofslab|earthworks|excavation|drywall|hollowblock/i,'基础与砌体'],
 [/soakaway|septic|drainage|plumbing/i,'给排水'],
 [/steel|storage terminal construction|rebar|eisen flechte|metal framing|حديد|stahl/i,'钢材与钢筋'],
 [/roof|waterproof|leak|damp|mould|dachy|عزل مائي/i,'屋面防水'],
 [/cold extension|insulat|thermal|عزل/i,'保温材料'],
 [/facade|façade|cladding|window|glazing|\bdoor|أبواب|curtain wall/i,'门窗幕墙'],
 [/floor|epoxy|tile/i,'地坪与铺贴'],
 [/precast|prefab/i,'预制构件'],
 [/aggregate|quarry|cement|admixture|pigment/i,'砂石与原料'],
 [/concrete|خرسان|béton|beton/i,'现浇混凝土'],
 [/timber|lumber|joist|carpentry/i,'木材与木结构'],
 [/bridge|tunnel|railway|highway|network rail|train station|airport|viaduct|electromovilidad/i,'桥隧与基建'],
 [/wall cavity|lintel|brick|masonry|blockwork|tiebeams|foundation|\bicf\b|фунд|stairs|staircase railing/i,'基础与砌体'],
 [/gypsum|plaster|sandwichpanel|coatings|marble|#wpc|texturas/i,'装饰板材与涂料'],
 [/excavator|crane|loader|caterpillar|pallet racking|robotics|sand cart/i,'工程机械与仓储'],
 [/tender|quote|cost uk|preliminaries|contract|business partner|procurement/i,'采购与造价'],
 [/residen|house|housing|hotel|casa |loft conver|museum|architect|pavilion|tower|mixed use/i,'建筑与住宅设计'],
 [/building construction|construction site|ongoing project|demolition|jobsite|المباني/i,'施工项目']
];
export const names=categories.map(x=>x[1]);
export function category(r){
 const t=r.title+' '+(r.description||'')+' '+(r.hashtags||[]).join(' ');
 return categories.find(([re])=>re.test(t))?.[1]||({'ArchDaily':'建筑与住宅设计','The Construction Index':'行业动态','SkyscraperCity':'施工项目'}[r.platform])||'其他与待核验';
}
names.push('行业动态');
const metrics={viewCount:'播放',view_count:'播放',views:'浏览',replies:'回复',comments:'评论',likes:'赞',score:'得分'};
export function measure(r,history,end){
 const k=Object.keys(metrics).find(k=>Number.isFinite(r.metrics?.[k]));
 const out={category:category(r),unit:metrics[k],value:r.metrics?.[k],growth:{}};
 const t=Date.parse(r.observedAt);
 if(!k||!(t<=end+300000&&t>=end-86400000))return out;
 for(const h of [24,72,168]){
  let best;
  for(const p of history){
   const hours=(t-Date.parse(p.observedAt))/36e5;
   if(p.url!==r.url||p.platform!==r.platform||!Number.isFinite(p.metrics?.[k])||!(Math.abs(hours-h)<=4))continue;
   if(!best||Math.abs(hours-h)<Math.abs(best.hours-h))best={hours,delta:r.metrics[k]-p.metrics[k],baseline:p.observedAt};
  }
  if(best)out.growth[h]={...best,hours:+best.hours.toFixed(1)};
 }
 return out;
}
export function analyze(d,history=[]){
 const index=new Map();
 for(const b of history)for(const r of [...b.records,...b.manual||[],...b.checkpoints||[]]){
  if(!index.has(r.url))index.set(r.url,[]);
  index.get(r.url).push(r);
 }
 const rows=[...d.records,...d.manual||[]];
 const end=Date.parse(d.generatedAt);
 const observations=[];
 for(const r of rows){
  const list=index.get(r.url)||[];
  r.analysis=measure(r,list,end);
  for(const snapshot of list.filter(x=>x.platform===r.platform&&Date.parse(x.observedAt)>=end-86400000&&Date.parse(x.observedAt)<Date.parse(r.observedAt)).sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt))){
   const prior=measure(snapshot,list,end);
   if(prior.unit!==r.analysis.unit)continue;
   for(const [h,g] of Object.entries(prior.growth))r.analysis.growth[h]??={...g,asOf:snapshot.observedAt};
  }
  if(!r.info)r.change=r.analysis.growth[24]?{...r.analysis.growth[24],key:Object.keys(metrics).find(k=>Number.isFinite(r.metrics?.[k]))}:null;
 }
 if(d.kind==='daily'){
  for(const b of history.filter(b=>b.day===d.day))for(const x of [...b.checkpoints||[],...b.records]){
   if(!unrelated(x)&&x.observedAt&&Object.keys(x.metrics||{}).length)observations.push({url:x.url,platform:x.platform,metrics:x.metrics,observedAt:x.observedAt});
  }
  d.checkpoints=[...new Map(observations.map(x=>[x.url+x.observedAt,x])).values()];
 }
 for(const r of d.tracked||[])r.analysis=measure(r,index.get(r.url)||[],Date.parse(d.generatedAt));
 d.analysisVersion=7;
 d.summary={total:rows.length,windows:{},categories:{}};
 for(const h of [24,72,168]){
  const pairs=[...rows,...d.tracked||[]].filter(x=>x.analysis.growth[h]);
  d.summary.windows[h]={comparable:pairs.length,rising:pairs.filter(x=>x.analysis.growth[h].delta>0).length};
 }
 for(const {analysis:a} of rows)d.summary.categories[a.category]=(d.summary.categories[a.category]||0)+1;
 return d;
}
export function audit(d,html){
 const rows=[...d.records,...d.manual||[]];
 const issues=[];
 if(d.day!==new Date(Date.parse(d.generatedAt)+28800000).toISOString().slice(0,10))issues.push('报告日期异常');
 if(new Set(rows.map(r=>r.url)).size!==rows.length)issues.push('原帖重复');
 if(rows.some(r=>!/^https:\/\//.test(r.url)||!r.title))issues.push('标题或链接缺失');
 if((html.match(/<article data-platform=/g)||[]).length!==rows.length||d.summary?.total!==rows.length)issues.push('网页与数据数量不一致');
 if(!html.includes('id="rankMode"')||!html.includes('id="category"'))issues.push('分析控件缺失');
 if(!rows.length)issues.push('空报告');
 if(issues.length)throw Error(issues.join(' / '));
 return {day:d.day,kind:d.kind,runId:d.runId,total:rows.length,missing:d.coverage.filter(c=>!rows.some(r=>r.platform===c.platform)).map(c=>c.platform),windows:d.summary.windows};
}