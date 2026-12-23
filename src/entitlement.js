// ===== ENT: "Remove ads" entitlement. Google Play is the source of truth; the phone only caches the answer. Pure + injected plugin. =====
// Rules: grant ONLY for productId remove_ads in the purchased state (never while pending). Never revoke because of an error, being offline or
// an empty list after an error. Revoke only after two SUCCESSFUL checks that both list no purchase, at least 24 h apart.
const ENT=(()=>{const ID='remove_ads',DAY=864e5,
 st=p=>String(p&&p.purchaseState),own=p=>!!p&&p.productIdentifier===ID&&(st(p)==='1'||st(p)==='PURCHASED'),pend=p=>!!p&&p.productIdentifier===ID&&(st(p)==='2'||st(p)==='PENDING');
// ent = {v:1|0, ok:last confirmed time, neg:time of the first negative check (0 = none)}
function evaluate(ent,res,now){ent=Object.assign({v:0,ok:0,neg:0},ent);
 if(!res||!res.ok||!Array.isArray(res.purchases))return{ent,why:'error'};
 if(res.purchases.some(own)){ent.v=1;ent.ok=now;ent.neg=0;return{ent,why:'owned'}}
 const pd=res.purchases.some(pend);
 if(!ent.v){ent.neg=0;return{ent,why:pd?'pending':'none'}}
 if(pd)return{ent,why:'pending'};
 if(!ent.neg||ent.neg>now){ent.neg=now;return{ent,why:'wait1'}}
 if(now-ent.neg>=DAY){ent.v=0;ent.neg=0;return{ent,why:'revoked'}}
 return{ent,why:'wait2'}}
const MSG={owned:'Purchase restored. Ads are removed.',pending:'Your purchase is pending. Ads go away as soon as Google confirms the payment.',none:'No purchase found for this Google account. If you paid, check that you are signed in to the same Google account in the Play Store.',
 error:'Cannot reach Google Play right now. Nothing was changed. Try again later.',wait1:'Google Play did not list your purchase this time. Your ads stay off and we will check again later.',wait2:'Google Play did not list your purchase this time. Your ads stay off and we will check again later.',revoked:'Google Play no longer lists this purchase, so ads are back on. If this is wrong, tap Restore purchases.'};
function make(env){const P=env.plug,tok=p=>p.purchaseToken||p.transactionId;
 async function query(){if(!P)return{ok:false};try{if(P.isBillingSupported){const s=await P.isBillingSupported();if(s&&s.isBillingSupported===false)return{ok:false}}
  const r=await P.getPurchases({productType:'inapp'});return r&&Array.isArray(r.purchases)?{ok:true,purchases:r.purchases}:{ok:false}}catch(e){return{ok:false}}}
 // Google refunds purchases that are not acknowledged within 3 days: acknowledge any paid remove_ads purchase that is not yet acknowledged
 async function ack(list){let n=0;for(const p of list)if(own(p)&&p.isAcknowledged===false&&tok(p)){const a={purchaseToken:tok(p),transactionId:tok(p)};
  try{await P.acknowledgePurchase(a);n++}catch(e){try{if(P.finishTransaction){await P.finishTransaction(a);n++}}catch(e2){}}}return n}
 async function check(){const res=await query(),old=env.load(),out=evaluate(old,res,env.now());out.acked=res.ok?await ack(res.purchases):0;
  if(JSON.stringify(out.ent)!==JSON.stringify(old)){env.save(out.ent)}if(!!out.ent.v!==!!(old&&old.v)&&env.onChange)env.onChange(out.ent);return out}
 async function restore(){if(P&&P.restorePurchases)try{await P.restorePurchases()}catch(e){}const o=await check();o.msg=MSG[o.why];return o}
 async function buy(){let cancelled=false;try{await P.purchaseProduct({productIdentifier:ID,productType:'inapp'})}catch(e){cancelled=true}const o=await check();
  o.msg=o.why=='owned'?'Thank you. Ads are removed.':o.why=='pending'?MSG.pending:cancelled?'Purchase not completed. If you paid, tap Restore purchases.':MSG[o.why];return o}
 return{check,restore,buy,query}}
return{ID,DAY,evaluate,make,MSG,own,pend}})();
