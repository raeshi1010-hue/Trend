import {category,unrelated} from './social-ranking.mjs';

const focus=[
 [/basement.*quote/i,'地下室防水膜、排水板与集水泵','A homeowner has a $6,000 quote for roughly 40 feet of trenching. What does it cover?','Mark the drain, pump and trench on a sketch. Ask whether the membrane and reinstatement are included.','Which exclusions would you check before comparing the second quote?'],
 [/bathroom window repair/i,'窗框密封胶及基材处理','Is the failing seal around the glass or where the frame meets the wall?','Show the peeling seal and the timber separately. Document the substrate before asking for a compatible sealant.','Would your quote cover preparation as well as resealing?'],
 [/ceiling to finish this garage/i,'低粉尘吊顶板、保温层和配件','Want an insulated garage without a cloud of sanding dust?','Compare a finished panel and a taped joint. Put panel weight, joint work and local fire requirements on screen.','Which finish would you want to see installed first?'],
 [/thulba/i,'桥面下行式模板台车','Why move a formwork carriage below a bridge instead of above it?','Trace the Thulba deck in a side view. Highlight working space on top and the path of the carriage underneath.','What clearance would you check on the next span?'],
 [/altona/i,'隧道模板台车与可调断面组件','What changes when the tunnel profile changes?','Overlay two Altona tunnel sections and mark the parts a formwork supplier would need to adapt.','Which measurements belong in the brief before pricing?'],
 [/montréal/i,'楼板模板和周转配送','What happens when slab deliveries meet a tight city street?','Place the Old Montréal site beside a delivery schedule. Mark unloading space and the return route for panels.','Could the next pour use the same delivery slot?'],
 [/grenfell memorial/i,'前期施工咨询与总包协作','What is the difference between a market consultation and an invitation to bid?','Highlight the delivery model and the consultation date. The procurement route remains undecided.','Which official notice would confirm that bidding has opened?'],
 [/miniaturescaffolding/i,'脚手架节点展示模型','Can a miniature scaffold explain a full-size joint?','Zoom in on one model connection. Compare its shape to a product drawing, without inferring any load rating.','Which detail deserves a full-scale close-up?'],
 [/electric lift|升降平台/i,'升降设备与维保','What information is missing from a lift demonstration?','Freeze the product shot and compare platform dimensions, service access and the manufacturer’s documented limits.','What should a supplier include in the equipment file?'],
 [/rebar.*(tie|tying)|tying.*rebar/i,'钢筋绑扎工具和耗材','How much time does a tying tool actually save?','Time the same number of ties by each method. Include reloading and show the wire used.','Which cost would change your choice of tool?']
];
const regions={
 '欧洲':'United Kingdom|UK|Germany|Spain|Portugal|France|Italy|Norway|Sweden|Iceland|Finland|Denmark|Poland|Netherlands|Austria|Switzerland|Greece|Belgium|Czech Republic|Czechia|Slovakia|Croatia|Hungary|Slovenia|Serbia|Montenegro|Ireland|Romania|Bulgaria|Estonia|Latvia|Lithuania|Luxembourg|Cyprus|Ukraine|Malta',
 '北美':'Mexico|United States|United States of America|USA|Canada',
 '中东':'United Arab Emirates|United Arab Emirates|KSA|Sharjah|Ajman|Ras Al Khaimah|Dammam|Al Khobar|Makkah|Mecca|Medina Saudi Arabia|NEOM|Muscat|Manama|Beirut|Lebanon|Amman|Saudi Arabia|Qatar|Bahrain|Oman|Kuwait|Jordan|Lebanon|Israel|Turkey|Türkiye|Egypt|Iran|Iraq|Palestine|Syria|Yemen',
 '其他地区':'China|India|Vietnam|Viet Nam|Thailand|Indonesia|Japan|South Korea|Taiwan|Brazil|Colombia|Chile|Argentina|Ecuador|Peru|Australia|New Zealand|Bangladesh|Costa Rica|Paraguay|Uruguay|Pakistan|Malaysia|Venezuela|South Africa|Philippines|Sri Lanka|Morocco|Singapore'
};
export function projectRegion(country){
 return Object.keys(regions).find(k=>regions[k].split('|').includes(country));
}
const context=[
 [/preliminary market engagement|前期市场调研/i,'前期调研','确认采购路径和正式公告，暂不按在招处理'],
 [/已获报价|mitigation quote|received (?:a |two )?quotes?|quoted me/i,'已有报价待比较','确认包含项、工程量、保修与第二份报价'],
 [/recommend a ceiling|选材咨询|which (?:material|sealant|insulation) should i/i,'选材咨询','询问基层、尺寸、项目地点与当地规范'],
 [/window repair|mould issue|sealant failure|paint and damp/i,'维修痛点','核实受损范围及现有材料'],
 [/seeks tenders|invitation to bid|appel d.offres|招标邀请|ausschreibung|طرح مناقصة/i,'招标询价待核','核验发布主体、资格与截止日'],
 [/أبحث عن (?:مورد|مقاول)|suche (?:einen )?lieferanten|cherche un fournisseur|supplier wanted|need (?:a )?supplier/i,'寻源待核','请核实材质、交付城市、数量和采购时点']
];

const places=[
 ['北美',/\b(USA|US(?= Built)|Amerika Serikat|Montréal|Montreal|Ottawa|Quebec|Seattle|Arizona|Los Angeles|Boston|San Diego|Houston|Dallas|Colorado|Michigan|Georgia USA|Pennsylvania|Chicago|New Jersey|Vancouver|Miami|Atlanta|Illinois|Nevada|Edmonton|Winnipeg|United States|California|So Cal|Texas|Florida|Chicago|New York|Canada|Canadian|Ontario|Toronto|Vancouver|Calgary|Quebec|Mexico)\b|美国|加拿大|США|कनाडा/i],
 ['欧洲',/\b(Hamburg|Birmingham UK|Westminster|Romford|Heathrow|Euston|Grenfell Memorial|Thulba|Leeds|Glasgow|Liverpool|Dublin|Munich|Barcelona|Lisbon|Frankfurt|Stockholm|Amsterdam|Copenhagen|Rome|Vienna|Brussels|Milan|Madrid|München|UK(?!\s*\d+\s*cm)|United Kingdom|Britain|England|Scotland|Wales|London|Oxford(?:shire)?|Manchester|Ireland|Germany|Berlin|Deutschland|France|Paris|Spain|Madrid|Italy|Poland|Netherlands|Sweden|Norway|Denmark|Belgium|Austria|Switzerland|Portugal|Finland|Romania)\b|英国|德国|汉堡|Великобритании/i],
 ['中东',/\b(Saudi Arabia|Riyadh|Jeddah|Dubai|UAE|Abu Dhabi|Qatar|Doha|Oman|Bahrain|Kuwait|Jordan|Egypt|Cairo|Türkiye|Turkey)\b|السعودية|الرياض|دبي|الإمارات|قطر|جدة|الدمام|الشارقة|أبوظبي|أبو ظبي|الكويت|الدوحة|مكة|عُمان|البحرين|الخبر|🇸🇦/i],
 ['其他地区',/\b(Islamabad|Lahore|Karachi|Mumbai|Dhaka|Harare|Amaravati|Andhra Pradesh|Philippines|India|Pakistan|Indonesia|Thailand|China|Brazil|Australia|Nigeria|Vietnam|Bangladesh|Kenya|Nepal|Malaysia|Singapore|Japan|South Africa)\b|అమరావతి/i]
];
const signals=[
 [/contract awarded|awarded|wins? (?:a |the )?contract|acquisition|并购|招标结束|no longer looking|tender closed/i,'成交或并购','追踪后续分包公告，勿按在招处理'],
 [/factory direct|buy direct|wholesale|contact us|for sale|free quote|we supply|manufacturer|get a quote/i,'供应推广','核对供方规格，不计作买方'],
 [/invites? bids|request for quotation|\brfq\b|invitation to tender|seeking bids|招标公告|طلب عروض أسعار/i,'招标询价待核','核对招标原文、截止日、交付地和资格'],
 [/looking for (?:a |an )?(?:\w+ ){0,3}(supplier|contractor|installer|roofer)|need (?:a )?quote|where (?:can|do) I buy|求购|寻找供应商|أبحث عن مورد/i,'寻源待核','核对买方身份、数量、规格及到货时间'],
 [/费用范围|how much (?:should|would|will|does)|is (?:this|my) (?:price|quote)|fair price|ballpark|cost estimate|多少钱/i,'费用咨询','区分材料、人工与运输，先确认工程量和现场条件'],
 [/leaking|water damage|how (?:do|can) I (?:fix|repair)|漏水|渗漏/i,'维修痛点','核实故障位置与既有材料，仅作选题']
];
const shots={
 'H20 木梁模板':['H20 timber beams','beam schedule','lengths, end protection and return conditions'],
 '台模':['table formwork','floor cycle plan','lifting time and the number of table moves'],
 '塑料模板':['plastic formwork','panel sample','panel reuse and replacement costs'],
 '铝模板':['aluminium formwork','corner detail','custom panels and accessory counts'],
 '建筑覆膜板':['film-faced plywood','panel edge','sheet thickness and coating specification'],
 '脚手架':['scaffold hire','access drawings','hire duration and dismantling fees'],
 '屋面防水':['roof repairs','flashing detail','removal and reinstatement allowances'],
 '钢材与钢筋':['reinforcement','bar schedule','grade and delivery weight'],
 '给排水':['drainage','drainage plan','pipe sizes and connection allowances'],
 '基础与砌体':['structural work','wall section','material grades and fixing details'],
 '门窗幕墙':['facades','window schedule','frame finishes and glazing options'],
 '地坪与铺贴':['floor finishes','sample board','surface preparation and coverage'],
 '现浇混凝土':['ready-mix','delivery ticket','specified mix and pumping charges'],
 '桥隧与基建':['infrastructure','project map','access restrictions and delivery windows'],
 '预制构件':['precast panels','panel schedule','haulage and lifting allowances'],
 '保温材料':['insulation','wall section','thickness and tested performance'],
 '木材与木结构':['timber','cutting list','grades and waste allowances'],
 '工程机械与仓储':['equipment hire','equipment sheet','operating hours and transport charges'],
 '建筑与住宅设计':['building design','floor plan','usable area and finish specifications']
};
export function intel(r){
 const t=[r.title,r.description].join(' '),plain=t.replace(/#[\p{L}\p{N}_]+/gu,'');
 const found=places.flatMap(([region,re])=>{
  const match=(r.locationNote||'').match(re)||plain.match(re);
  return match?[{region,name:match[0]}]:[];
 });
 const verified=r.marketBasis&&['北美','欧洲','中东'].includes(r.market);
 const region=verified?r.market:found.length===1?found[0].region:found.length?'多地区':'市场未确认';
 const basis=verified?r.marketBasis:found.map(x=>x.name).join(' / ')||'缺少明确地名';
 const group=category(r);
 const reject=unrelated(r)||/USA vs CANADA|world championship|dropping a glass|bottles vs concrete|turning old bottle|car crashes|why this jet|why should i hire you|football|steelers|dance floor|gaming|Constructing .* flag|high.paying .*jobs|compares the holidays|la volan|businesses i.d buy|travel vlog|job vacancies|which trade earns/i.test(plain)?'跨行业或招聘':region==='其他地区'?'明确提及其他地区':null;
 const tags=[...new Set(([...(r.hashtags||[]),r.title].join(' ').match(/#[\p{L}\p{N}_]+/gu)||[]).map(x=>x.toLowerCase()))];
 const eligible=!/\buk\s*\d+\s*cm|#renosteel/i.test(t)&&!reject&&group!=='其他与待核验'&&!(!found.length&&places[3][1].test(tags.join(' ')));
 const [pattern,stage='无明确信号',next='仅作内容参考']=eligible&&[...signals.slice(0,2),...context,...signals.slice(2)].find(([re])=>re.test(plain))||[];
 const evidence=pattern?plain.match(pattern)[0]:'';
 const [product,detail,terms]=shots[group]||(/模板|覆膜板/.test(group)?['formwork','panel layout','reuse assumptions and cleaning time']:['project costs','scope sheet','included quantities and exclusions']);
 const selection=focus.find(([re])=>re.test(t+' '+tags.join(' '))&&(!re.source.startsWith('basement')||/已获报价 \$6,000/.test(t)));
 const project=/altona/i.test(t)?'Altona Tunnel':/thulba/i.test(t)?'Thulba Viaduct':/grenfell memorial/i.test(t)?'Grenfell Memorial':/PHD Access/i.test(t)?'PHD Access':null;
 const opportunity=selection?.[1]||group;
 const sourceTitle=r.title.replace(/#[^ ]+/g,'').trim();
 const excerpt=sourceTitle.length>75?sourceTitle.slice(0,75).replace(/\s+\S*$/,'')+'…':sourceTitle||product;
 const script=eligible&&selection?selection.slice(2).map((line,i)=>['0–4s · ','4–15s · ','15–22s · '][i]+line):eligible&&/flashing/i.test(plain)?[
  '0–4s · Show a skylight detail. Does this roof quote include the flashing?',
  '4–15s · Highlight the chimney and skylight separately. Ask what comes off, what gets replaced, and whether the estimate includes restoring the roof surface.',
  '15–22s · Put both quotes side by side. Which one spells out the cost of hidden damage?'
 ]:eligible?[
  '0–4s · On screen: '+excerpt+ ' — What would you check before pricing '+product+'?',
  '4–15s · Zoom in on the '+detail+'. Before comparing prices, check '+terms+'. Mark anything missing in either offer.',
  '15–22s · Show both columns. Which line would you ask the supplier to clarify first?'
 ]:[];
 const audio=typeof r.bgm==='string'?r.bgm.trim():'';
 const audioId=typeof r.audioId==='string'&&/^\d{10,25}$/.test(r.audioId)?r.audioId:null;
 const confidence=verified?'项目地点已核验':region==='市场未确认'?'缺少依据':region==='多地区'?'多地区提及':r.locationNote&&places.some(([,re])=>re.test(r.locationNote))?'拍摄地点线索':'正文地名线索';
 return {confidence,project,opportunity,audioId,custom:!!selection||/flashing/i.test(plain),region,basis,verified:!!verified,reject,eligible,tags,stage,evidence,next,script,audio,original:/suara asli|原創音樂|原创音乐|sonido original|som original|original (sound|audio)|原[声聲]|son original|originalton|أصلي/i.test(audio)};
}
export function screen(d){
 for(const name of ['records','manual','tracked'])d[name]=(d[name]||[]).filter(r=>{
  if(r.platform==='ArchDaily'&&projectRegion(r.projectCountry)){
   if(projectRegion(r.projectCountry)==='其他地区'){
    d.excluded.push({platform:r.platform,url:r.url,reason:'项目明确位于目标市场外 · '+r.projectCountry});return false;
   }
   r.market=projectRegion(r.projectCountry);r.marketBasis='项目地址 · '+r.projectCountry;
  }
  r.intel=intel(r);
  if(!r.intel.reject)return true;
  d.excluded.push({platform:r.platform,url:r.url,reason:r.intel.reject});
  return false;
 });
 for(const c of d.coverage){
  const rows=d.records.filter(r=>r.platform===c.platform);
  c.total=rows.length;
  c.accepted=Math.min(c.accepted,rows.filter(r=>r.observedAt===c.observedAt).length);
 }
 for(const m of d.matrix)m.industryCount=[...d.records,...d.manual].filter(r=>r.platform===m.platform&&r.intel.verified&&r.market===m.market&&r.intel.eligible).length;
}

// Embedded in the standalone HTML. No dependencies or network requests.
export function panels(list,node,el){
 const rows=list.map(c=>({c,x:JSON.parse(c.dataset.intel),a:JSON.parse(c.dataset.analysis)})).filter(r=>r.x.eligible);
 const link=(p,c,title)=>{
  const src=c.querySelector('h3 a'),l=node(p,'a',title||src.textContent);
  l.href=src.href;l.target='_blank';l.rel='noreferrer';
 };
 const index=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v)};
 const sorted=m=>[...m].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
 const projects=new Map(),songs=new Map();
 const top=el('top'),leads=el('leads'),tags=new Map(),audio=new Map(),groups=new Map(),demand=new Map(),counts=new Map();
 top.replaceChildren();leads.replaceChildren();
 let originals=0;
 for(const {c,x,a} of rows){
  index(counts,a.category,c);
  if(Number.isFinite(a.value))index(groups,a.category+' · '+c.dataset.platform+' · '+a.unit,{c,v:a.value});
  for(const t of x.tags)index(tags,t,c);
  if(x.project)index(projects,x.project,c);
  if(x.original)originals++;
  else if(x.audio){
   const id=c.dataset.platform+' · '+(x.audioId?'ID '+x.audioId:x.audio.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' '));
   index(audio,id,c);songs.set(id,x.audio);
  }
  if(x.evidence)index(demand,x.stage,{c,x});
 }
 node(top,'p','行业候选 '+rows.length+' 条 · 待核 '+(list.length-rows.length)+' 条 · 单一目标地区线索或核验 '+rows.filter(r=>['欧洲','中东','北美'].includes(r.x.region)).length+' 条');
 const ten=sorted(counts).slice(0,10);
 node(top,'p',ten.map(([k,v],i)=>(i+1)+' '+k+' '+v.length+'帖').join('　')||'暂无行业候选');
 if(!groups.size)node(top,'p','暂无可排名的互动指标');
 for(const [k,arr] of sorted(groups)){
  const p=node(top,'details','');
  node(p,'summary',k+' · '+Math.min(10,arr.length)+' / '+arr.length);
  for(const [i,{c,v}] of arr.sort((a,b)=>b.v-a.v).slice(0,10).entries()){
   const line=node(p,'div',(i+1)+'　'+v.toLocaleString('zh-CN')+'　');link(line,c);
  }
 }
 for(const [id,map] of [['tagChart',tags],['musicChart',audio]]){
  const box=el(id);box.replaceChildren();
  const hot=sorted(map).filter(([,arr])=>arr.length>1).slice(0,10);
  if(!hot.length)node(box,'p','暂无重复出现的条目');
  for(const [k,arr] of hot)link(node(box,'div',arr.length+' 帖　'),arr[0],k+' ↗');
  if(id==='musicChart'){
   for(const [key,arr] of sorted(audio).filter(([,a])=>a.length===1).slice(0,10))link(node(box,'div','单帖 · '),arr[0],songs.get(key)+' ↗');
   node(box,'p',originals+' 帖标为原声，'+[...audio.values()].flat().length+' 帖有其他音轨名。原声不合并，单次音轨仅作选曲参考。优先按平台音轨 ID，缺失时用曲名及艺人。');
  }
 }
 const potential=['招标询价待核','寻源待核','已有报价待比较','费用咨询','选材咨询','维修痛点','前期调研'];
 const confirmed=rows.filter(r=>r.x.verified);
 node(leads,'p','核验地点 '+confirmed.length+' 帖 · '+['欧洲','北美','中东'].map(k=>k+' '+confirmed.filter(r=>r.x.region===k).length).join('　')+' · 场景定制脚本 '+rows.filter(r=>r.x.custom).length+' 条');
 if(projects.size){
  const details=node(leads,'details','');
  node(details,'summary','已识别同题项目与事件 · '+projects.size+' 组（不作为订单计数）');
  for(const [key,items] of projects){
   const line=node(details,'div',key+'　');
   for(const c of items)link(line,c,c.dataset.platform+' ↗　');
  }
 }
 node(leads,'p',[...potential,'供应推广','成交或并购'].map(k=>k+' '+(demand.get(k)?.length||0)).join('　'));
 for(const k of potential)for(const {c,x} of demand.get(k)||[]){
  const line=node(leads,'div',k+' · '+x.region+' · '+c.dataset.category+'　');link(line,c);
  node(line,'p','产品方向 · '+x.opportunity+'　命中「'+x.evidence+'」 · '+x.next);
 }
}
