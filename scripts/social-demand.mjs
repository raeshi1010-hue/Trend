import {readFileSync} from 'node:fs';
const counts=Object.entries(JSON.parse(readFileSync(new URL('../config/social-chrome.json',import.meta.url))).accounts).filter(([p])=>p!=='Reddit').map(([p,a])=>[p,a.length]);
const seller=/factory[- ]direct|we (?:supply|offer|manufacture|provide|sell)|our (?:products|services)|contact us|free quote|get a quote|for sale|wholesale|call us|dm (?:us|me)|نحن نوفر|للبيع|厂家直销/i;
const closed=/no longer (?:need|looking)|not (?:looking for|seeking)|already (?:found|purchased)|tender closed|contract awarded|awarded to|has been awarded|已中标|已截止|已采购|تمت الترسية/i;
const hiring=/job vacancy|we are hiring|hiring (?:a |an )?(?:scaffolder|worker)|vacancies|send (?:your )?cv|招聘|وظائف/i;
const buyer=/\b(?:we|i) (?:are |am )?(?:looking for|need|require|seeking|want to (?:buy|rent|hire))\b.{0,55}(?:supplier|contractor|subcontractor|quotation|scaffold|formwork|shoring|installer|quote|panels|props)|(?:request for quotations?|invitation to tender|invites? bids|where can i (?:buy|rent)|seeking (?:a )?supplier|please (?:quote|submit bids)|أبحث عن مورد|نحتاج إلى|مطلوب مورد|طلب عروض أسعار|求购|寻找供应商|询价采购|suche (?:einen )?lieferanten|demande de devis)/i;
export function demand(r){
 const s=[r.title,r.description].join(' ').replace(/https?:\/\/\S+|#[\p{L}\p{N}_]+/gu,' ');
 const x=r.intel||{},qty=s.match(/\b\d[\d,.]*\s*(?:m²|sqm|m2\b|sq ft|pcs\b|units\b|panels\b|sets\b|tonnes?\b|tons?\b|套|平方米|件)/i)?.[0];
 const deadline=s.match(/(?:deadline|delivery by|due by|closing date|截止|交货期)\s*[:：]?\s*(?:\d{4}-\d\d-\d\d|\d{1,2} [A-Za-z]{3,9} \d{4})/i)?.[0];
 const hit=s.match(buyer)?.[0],block=[closed,hiring,seller].find(p=>p.test(s));
 if(block||['供应推广','成交或并购'].includes(x.stage))return null;
 const direct=!!hit&&x.eligible&&!/example of|tutorial|how to (write|prepare)|template for|sample rfq|what is an? rfq/i.test(s);
 const context=/^(前期调研|已有报价待比较|费用咨询|选材咨询|维修痛点)$/.test(x.stage);
 if(!direct&&!context)return null;
 if(!direct&&x.stage==='维修痛点'&&!/^(Reddit|DIYnot|Screwfix Community|Houzz|ContractorTalk)$/.test(r.platform)&&!/(?:my |our |how (can|do) i)/i.test(s))return null;
 const missing=[!qty&&'数量',!deadline&&'期限',!x.verified&&'交付地','采购人身份','当前有效性'].filter(Boolean);
 return {title:r.title,url:r.url,region:x.region,product:x.opportunity,stage:direct?'明确寻源措辞 · 待核':x.stage,action:direct?'回看原文核对采购方和项目，核实期限后再评估。':x.next,evidence:direct?hit:x.evidence,src:r.platform,qty,deadline,missing,direct,priority:direct?(qty||deadline?2:1):0,publishedAt:r.publishedAt};
}
export function demandPanel(leads){
 const n=leads.filter(x=>x.direct).length;
 return '<div style="background:#fff;padding:16px 20px;border-radius:14px;margin:16px 0"><b>采购核查</b>　明确寻源措辞 '+n+' 条　·　带数量或期限 '+leads.filter(x=>x.priority===2).length+' 条　·　咨询及调研 '+(leads.length-n)+' 条<p>仅统计本期行业原帖。供应推广、招聘和已结束项目不计入寻源。采购方身份及有效性须回查原文，不能作为已确认订单。</p><b>账号轮查范围</b>　'+counts.map(([p,n])=>p+' '+n).join('　·　')+'<br>账号数按平台分别统计，同一机构可关联多个账号。企业官网入口见机构账号库。</div>';
}
