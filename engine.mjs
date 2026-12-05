const int=(v,min,max,label)=>{if(!Number.isSafeInteger(v)||v<min||v>max)throw Error(label+` must be an integer from ${min} to ${max}`);return v;};
function id(v,label){if(typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,40}$/.test(v))throw Error('Invalid '+label);return v;}
export function evaluate(input){
 if(!input||!Array.isArray(input.products)||!Array.isArray(input.cohorts))throw Error('Provide products and cohorts');
 const days=int(input.days,1,180,'days'),dailyCapacity=int(input.dailyCapacity,0,100000,'dailyCapacity'),budget=int(input.budgetCents,0,1e12,'budgetCents');
 if(typeof input.startDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)||!Number.isFinite(Date.parse(input.startDate))||new Date(input.startDate).toISOString().slice(0,10)!==input.startDate)throw Error('startDate must be a valid ISO date');
 if(input.products.length<1||input.products.length>30||input.cohorts.length<1||input.cohorts.length>100)throw Error('Use 1–30 products and 1–100 cohorts');
 const products=new Map(),stock=Object.create(null),consumed=Object.create(null),received=Object.create(null);
 for(const p of input.products){id(p.id,'product id');if(products.has(p.id))throw Error('Duplicate product '+p.id);int(p.initial,0,1e8,'initial stock');int(p.unitCostCents,0,1e6,'unitCostCents');products.set(p.id,p);stock[p.id]=p.initial;consumed[p.id]=0;received[p.id]=0;}
 const receipts=input.receipts??[];if(!Array.isArray(receipts)||receipts.length>5000)throw Error('At most 5000 receipts');
 for(const r of receipts){int(r.day,0,days-1,'receipt day');if(!products.has(r.product))throw Error('Unknown receipt product');int(r.quantity,1,1e8,'receipt quantity');}
 const ids=new Set(),orders=[],skipped=[];
 for(const c of input.cohorts){id(c.id,'cohort id');if(ids.has(c.id))throw Error('Duplicate cohort '+c.id);ids.add(c.id);int(c.households,1,10000,'households');int(c.startDay,0,days-1,'startDay');int(c.everyDays,1,180,'everyDays');int(c.windowDays,0,30,'windowDays');int(c.deliveryFeeCents,0,1e6,'deliveryFeeCents');const end=c.endDay??days-1;int(end,c.startDay,days-1,'endDay');const cancel=c.cancelDay??days;int(cancel,0,days,'cancelDay');
 const pauses=c.pauses??[];if(!Array.isArray(pauses)||pauses.length>30)throw Error('At most 30 pauses');for(const p of pauses){if(!Array.isArray(p)||p.length!==2)throw Error('Pause must be [startDay,endDay]');int(p[0],0,days-1,'pause start');int(p[1],p[0],days-1,'pause end');}
 if(!Array.isArray(c.weekdays)||!c.weekdays.length||new Set(c.weekdays).size!==c.weekdays.length||c.weekdays.some(v=>!Number.isInteger(v)||v<0||v>6))throw Error('weekdays must be unique integers 0 (Sunday) through 6');
 if(!c.kit||typeof c.kit!=='object'||Array.isArray(c.kit)||!Object.keys(c.kit).length)throw Error('kit must name product quantities');let cost=c.deliveryFeeCents;for(const [sku,q]of Object.entries(c.kit)){if(!products.has(sku))throw Error('Unknown kit product '+sku);int(q,1,1000,'kit quantity');cost+=q*products.get(sku).unitCostCents;}
 for(let due=c.startDay;due<=end;due+=c.everyDays){if(due>=cancel){skipped.push({cohort:c.id,day:due,reason:'cancelled subscription'});continue;}if(pauses.some(([a,b])=>due>=a&&due<=b)){skipped.push({cohort:c.id,day:due,reason:'paused subscription'});continue;}orders.push({id:c.id+'-'+due,cohort:c.id,due,deadline:due+c.windowDays,households:c.households,remaining:c.households,fulfilled:0,expired:0,cancelled:0,kit:c.kit,weekdays:c.weekdays,cancelDay:cancel,costPerHouseholdCents:cost});}
 }
 if(orders.length>18000)throw Error('Too many generated orders');
 const totalDemandCost=orders.reduce((s,o)=>s+o.households*o.costPerHouseholdCents,0);if(!Number.isSafeInteger(totalDemandCost)||totalDemandCost>9e15)throw Error('Total demand cost exceeds exact integer accounting limit');orders.sort((a,b)=>a.deadline-b.deadline||a.due-b.due||a.id.localeCompare(b.id));
 let spent=0,fulfilled=0,expired=0,cancelled=0;const ledger=[];
 for(let day=0;day<days;day++){
 const date=new Date(Date.parse(input.startDate)+day*86400000).toISOString().slice(0,10);const weekday=new Date(date).getUTCDay();let capacity=dailyCapacity;const deliveries=[],events=[];let daySpend=0;
 for(const r of receipts.filter(r=>r.day===day)){stock[r.product]+=r.quantity;received[r.product]+=r.quantity;events.push({type:'receipt',product:r.product,quantity:r.quantity});}
 for(const o of orders){if(o.due>day||!o.remaining)continue;if(day>=o.cancelDay){o.cancelled+=o.remaining;cancelled+=o.remaining;events.push({type:'cancelled',order:o.id,households:o.remaining});o.remaining=0;continue;}
 if(!o.weekdays.includes(weekday)){events.push({type:'waiting',order:o.id,reason:'outside allowed weekdays'});}else{
 const stockLimit=Math.min(...Object.entries(o.kit).map(([sku,q])=>Math.floor(stock[sku]/q)));const budgetLimit=o.costPerHouseholdCents===0?o.remaining:Math.floor((budget-spent)/o.costPerHouseholdCents);const qty=Math.min(o.remaining,capacity,stockLimit,budgetLimit);
 if(qty){for(const [sku,q]of Object.entries(o.kit)){stock[sku]-=qty*q;consumed[sku]+=qty*q;}const cost=qty*o.costPerHouseholdCents;spent+=cost;daySpend+=cost;capacity-=qty;o.remaining-=qty;o.fulfilled+=qty;fulfilled+=qty;deliveries.push({order:o.id,cohort:o.cohort,households:qty,costCents:cost,lateByDays:day-o.due});}
 if(o.remaining){const reasons=[];if(capacity===0)reasons.push('daily capacity');if(stockLimit<o.remaining+qty)reasons.push('kit inventory');if(budgetLimit<o.remaining+qty)reasons.push('remaining budget');events.push({type:'waiting',order:o.id,reason:reasons.join(', ')||'allocation limit'});}
 }
 if(day>=o.deadline&&o.remaining){o.expired+=o.remaining;expired+=o.remaining;events.push({type:'expired',order:o.id,households:o.remaining});o.remaining=0;}
 }
 ledger.push({day,date,deliveries,events,spendCents:daySpend,totalSpendCents:spent,remainingBudgetCents:budget-spent,inventory:{...stock},backlog:orders.filter(o=>o.due<=day).reduce((s,o)=>s+o.remaining,0),fulfilled:deliveries.reduce((s,d)=>s+d.households,0)});
 }
 const requested=orders.reduce((s,o)=>s+o.households,0),pending=orders.reduce((s,o)=>s+o.remaining,0);const demandCost=orders.reduce((s,o)=>s+o.households*o.costPerHouseholdCents,0);
 return {model:'cadenceplan-v1',summary:{requested,fulfilled,expired,cancelled,pending,spentCents:spent,budgetCents:budget,demandCostCents:demandCost,budgetShortfallCents:Math.max(0,demandCost-budget)},inventory:[...products.values()].map(p=>({product:p.id,opening:p.initial,received:received[p.id],consumed:consumed[p.id],closing:stock[p.id]})),orders,skipped,days:ledger,limitations:['Deterministic earliest-deadline allocation is a policy, not an optimal routing or fairness solver.','One household kit is indivisible; a cohort can be partially served. Delivery fees and consumed stock are charged in integer cents; receipt purchase costs are not charged again.','A paused nominal due date is skipped. A cancellation suppresses future due dates and cancels pending orders on that day. Orders outside the simulated horizon remain pending.']};
}
