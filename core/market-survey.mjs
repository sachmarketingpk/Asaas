// Market survey records are observations, never bookings or inventory offers.
export const surveySocieties=['Central Park','Palm City','Bismillah Housing Phase 2','Bahria Nasheman','Safari Garden','Al Haram Garden','LDA City','Grand Avenues'];
export const surveyCategories=['Residential plot','Commercial plot','House','Apartment','Land','Commercial building'];
export const surveySizes=['3 marla','5 marla','7 marla','8 marla','10 marla','1 kanal','2 kanal','Other'];
export const surveyTerms=['Cash sale','Installment sale','Monthly rent'];
export const surveySources=['Dealer interview','Owner interview','Listing','Society office','Document / direct observation','Other'];
export const surveyDealChecks=['Not recorded','Reported','Evidence checked'];
export const surveyLegal=['Unknown','Approval reported','Approval document checked','Concern identified'];
export const surveyPossession=['Unknown','Available','Partial','Not available'];
export const surveyDemand=['Unknown','Low','Moderate','High'];
export const surveyWeights={activityScore:25,demandScore:20,affordabilityScore:15,commissionScore:15,developmentScore:10,legalScore:10,rentalScore:5};
export const surveyFields={name:'Survey reference',project:'Society / project',block:'Block / location',category:'Property type',size:'Size',terms:'Transaction type',due:'Survey date',
  priceMin:'Asking price from (PKR)',priceMax:'Asking price to (PKR)',dealPrice:'Last deal price (PKR)',dealDate:'Last deal date',dealCheck:'Deal evidence status',dealEvidence:'Deal evidence / reference',
  reportedDeals:'Deals reported in last 30 days',demand:'Customer demand',possession:'Possession',legal:'Approval status',legalEvidence:'Approval document / reference',
  dealer:'Linked dealer',sourceName:'Source / contact name',phone:'Source phone',surveySource:'Information source',rate:'Commission %',
  activityScore:'Actual buying/selling (0–25)',demandScore:'Demand (0–20)',affordabilityScore:'Affordability (0–15)',commissionScore:'Commission (0–15)',
  developmentScore:'Development/possession (0–10)',legalScore:'Legal status (0–10)',rentalScore:'Rental demand (0–5)',notes:'Observations / urgent sale / development'};
const surveyDateValid=value=>{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
};
const surveyBlank=value=>value===undefined||value===null||String(value).trim()==='';
export function validateMarketSurvey(v,now) {
  const current=new Date(now+5*3600000).toISOString().slice(0,10);
  if(!v.project?.trim()||!v.block?.trim()||!v.size?.trim()||!surveyCategories.includes(v.category)||!surveyTerms.includes(v.terms)) throw new Error('Enter society, block, property size, type and transaction type');
  if(!surveyDateValid(v.due)||v.due>current) throw new Error('Choose a valid survey date, not in the future');
  if(!surveySources.includes(v.surveySource)||(!v.sourceName?.trim()&&!v.dealer)) throw new Error('Enter a source type and contact name or select a dealer');
  for(const k of ['priceMin','priceMax','dealPrice']) if(!surveyBlank(v[k])&&(!/^\d+(\.\d{1,2})?$/.test(v[k])||!Number.isSafeInteger(Math.round(Number(v[k])*100))||Number(v[k])<=0)) throw new Error('Enter positive PKR prices (or leave unknown prices blank)');
  if(!surveyBlank(v.priceMin)&&!surveyBlank(v.priceMax)&&Number(v.priceMin)>Number(v.priceMax)) throw new Error('Minimum asking price cannot exceed maximum asking price');
  if(!surveyDealChecks.includes(v.dealCheck)) throw new Error('Choose a deal evidence status');
  if(v.dealCheck==='Not recorded'&&(!surveyBlank(v.dealPrice)||!surveyBlank(v.dealDate)||!surveyBlank(v.dealEvidence))) throw new Error('Set deal status to Reported or Evidence checked, or clear deal fields');
  if(v.dealCheck!=='Not recorded'&&(surveyBlank(v.dealPrice)||!surveyDateValid(v.dealDate)||v.dealDate>v.due)) throw new Error('Enter the deal price and a valid deal date on or before the survey date');
  if(v.dealCheck==='Evidence checked'&&!v.dealEvidence?.trim()) throw new Error('Enter the checked deal evidence reference');
  if(!surveyBlank(v.reportedDeals)&&(!/^\d+$/.test(v.reportedDeals)||!Number.isSafeInteger(Number(v.reportedDeals)))) throw new Error('Reported deals must be a nonnegative whole number');
  if(!surveyDemand.includes(v.demand)||!surveyPossession.includes(v.possession)||!surveyLegal.includes(v.legal)) throw new Error('Choose demand, possession and approval status');
  if(v.legal==='Approval document checked'&&!v.legalEvidence?.trim()) throw new Error('Enter the approval document reference');
  for(const [key,max] of Object.entries(surveyWeights)) if(!surveyBlank(v[key])&&(!/^\d+$/.test(v[key])||Number(v[key])>max)) throw new Error('Invalid '+surveyFields[key]+' score');
}
export const surveyScore=v=>Object.keys(surveyWeights).every(key=>!surveyBlank(v[key]))?Object.keys(surveyWeights).reduce((n,key)=>n+Number(v[key]),0):null;
export const surveyNormalize=value=>String(value??'').trim().toLowerCase().replace(/\s+/g,' ');
export const surveySizeKey=value=>surveyNormalize(value).replace(/\s+/g,'');
export const surveyBlockKey=value=>surveyNormalize(value).replace(/^block[\s:-]+/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const surveySegmentKey=v=>JSON.stringify([surveyNormalize(v.project),surveyBlockKey(v.block),surveyNormalize(v.category),surveySizeKey(v.size),surveyNormalize(v.terms)]);
const groupKey=surveySegmentKey;
const tokens=value=>surveyNormalize(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const phraseMatch=(value,query)=>!tokens(query)||(' '+tokens(value)+' ').includes(' '+tokens(query)+' ');
const blockMatches=(value,query)=>!surveyBlockKey(query)||phraseMatch(surveyBlockKey(value),surveyBlockKey(query));
export const surveyInventoryCategory=value=>{
  const key=surveyNormalize(value);
  return ['residential plot','residential plots','plot','plots'].includes(key)?'Residential plot':
    ['commercial plot','commercial plots'].includes(key)?'Commercial plot':
    surveyCategories.find(v=>surveyNormalize(v)===key)||'';
};
export function surveyInventoryMatches(rows,v,now=Date.now()){
  return rows.filter(({values:item,deletedAt,plotHold})=>!deletedAt&&item.status==='Available'&&
    !(plotHold&&plotHold.expiresAt>now)&&surveyInventoryCategory(item.category)==='Residential plot'&&
    surveyNormalize(item.project)===surveyNormalize(v.project)&&surveySizeKey(item.size)===surveySizeKey(v.size)&&blockMatches(item.location,v.block));
}
const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
const numericValues=(rows,key)=>rows.map(row=>row.values[key]).filter(v=>!surveyBlank(v)).map(Number);
const bounds=(rows,key,fn)=>{const nums=numericValues(rows,key);return nums.length?fn(...nums):null;};
export function surveyFilter(rows,{project='',category='',size='',terms='',from='',to='',query=''}={}) {
  const q=surveyNormalize(query);
  return rows.filter(row=>!row.deletedAt).filter(({values:v})=>
    (!project||surveyNormalize(v.project)===surveyNormalize(project))&&(!category||v.category===category)&&
    (!size||surveySizeKey(v.size)===surveySizeKey(size))&&(!terms||v.terms===terms)&&(!from||v.due>=from)&&(!to||v.due<=to)&&
    (!q||[v.project,v.block,v.name,v.sourceName,v.phone,v.notes].some(x=>surveyNormalize(x).includes(q))))
    .sort((a,b)=>b.values.due.localeCompare(a.values.due)||(b.updatedAt??0)-(a.updatedAt??0));
}
export function surveyComparison(rows) {
  const groups=new Map();
  for(const row of rows){const id=groupKey(row.values);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(row);}
  return [...groups.values()].map(group=>{
    const dates=[...new Set(group.map(r=>r.values.due))].sort().reverse();
    const latest=group.filter(r=>r.values.due===dates[0]);const earlier=group.filter(r=>r.values.due===dates[1]);
    const midpoint=rows=>mean(rows.filter(({values:v})=>!surveyBlank(v.priceMin)&&!surveyBlank(v.priceMax)).map(({values:v})=>(Number(v.priceMin)+Number(v.priceMax))/2));
    const current=midpoint(latest),prior=midpoint(earlier);
    const checked=group.filter(r=>r.values.dealCheck==='Evidence checked'&&r.values.dealPrice).sort((a,b)=>b.values.dealDate.localeCompare(a.values.dealDate)||(b.updatedAt??0)-(a.updatedAt??0))[0];
    return {values:latest[0].values,latest:dates[0],previous:dates[1],count:latest.length,sources:group.length,
      min:bounds(latest,'priceMin',Math.min),max:bounds(latest,'priceMax',Math.max),current,prior,trend:current!==null&&prior>0?(current/prior-1)*100:null,checked};
  }).sort((a,b)=>a.values.project.localeCompare(b.values.project)||a.values.block.localeCompare(b.values.block)||a.values.size.localeCompare(b.values.size));
}
export function surveyRank(rows) {
  const groups=new Map();
  for(const row of rows){const key=surveyNormalize(row.values.project);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
  return [...groups.values()].map(group=>{
    const latest=group.map(r=>r.values.due).sort().at(-1);
    const latestRows=group.filter(r=>r.values.due===latest);
    const scores=latestRows.map(r=>surveyScore(r.values)).filter(s=>s!==null);
    return {project:group[0].values.project,latest,count:scores.length,score:mean(scores),observations:latestRows.length};
  }).sort((a,b)=>(b.score??-1)-(a.score??-1)||a.project.localeCompare(b.project));
}
export function surveyBuyerMatches(rows,preferences) {
  const {budget,size,society,block}=preferences;
  const max=String(budget??'').trim(); if(!max||!Number.isFinite(Number(max))||Number(max)<=0) return [];

  return surveyComparison(rows.filter(({values:v,deletedAt})=>!deletedAt&&v.category==='Residential plot'&&v.terms==='Cash sale'&&
    (!size||surveySizeKey(v.size)===surveySizeKey(size))&&phraseMatch(v.project,society)&&blockMatches(v.block,block)))
    .filter(r=>r.min!==null&&r.min<=Number(max)).sort((a,b)=>a.min-b.min);
}
