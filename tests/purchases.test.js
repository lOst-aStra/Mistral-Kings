// Purchases with a mocked Play Billing plugin: owned, empty, error, pending, one negative, two negatives, offline, unacknowledged
const {load,ok,eq,done}=require('./lib');const {ENT}=load(['entitlement.js'],['ENT']);
const HOUR=36e5,DAY=864e5;
function rig(script,start){let ent=start||null,now=1e12,calls={ack:[],fin:[],restore:0,buy:0},cur={};
 const plug={isBillingSupported:async()=>{if(cur.offline)return{isBillingSupported:false};return{isBillingSupported:true}},
  getPurchases:async()=>{if(cur.throw)throw new Error('billing');return{purchases:cur.list||[]}},restorePurchases:async()=>{calls.restore++},
  purchaseProduct:async()=>{calls.buy++;if(cur.cancel)throw new Error('cancelled')},acknowledgePurchase:async a=>{calls.ack.push(a);if(cur.ackFail)throw new Error('no')},finishTransaction:async a=>{calls.fin.push(a)}};
 const changes=[];const m=ENT.make({plug,load:()=>ent,save:e=>{ent=e},now:()=>now,onChange:e=>changes.push(!!e.v)});
 return{m,set:o=>{cur=o},adv:ms=>{now+=ms},ent:()=>ent,calls,changes}}
const P=(o)=>Object.assign({productIdentifier:'remove_ads',purchaseState:'1',isAcknowledged:true,purchaseToken:'tok1'},o);
(async()=>{
 // owned -> granted
 let r=rig();r.set({list:[P()]});let o=await r.m.check();eq(r.ent().v,1,'owned purchase grants');eq(o.why,'owned','why owned');eq(r.changes,[true],'onChange fired');
 // wrong product / wrong state never grant
 r=rig();r.set({list:[P({productIdentifier:'other'})]});await r.m.check();ok(!r.ent()||!r.ent().v,'other product does not grant');
 for(const stt of ['2','0','PENDING','3'])for(const s of [stt]){r=rig();r.set({list:[P({purchaseState:s})]});await r.m.check();ok(!r.ent()||!r.ent().v,'state '+s+' never grants')}
 r=rig();r.set({list:[P({purchaseState:'2'})]});o=await r.m.restore();eq(o.why,'pending','pending is reported');ok(/pending/i.test(o.msg),'pending message');
 // purchased state string forms
 r=rig();r.set({list:[P({purchaseState:'PURCHASED'})]});await r.m.check();eq(r.ent().v,1,'PURCHASED string accepted');
 // one negative never revokes
 r=rig(0,{v:1,ok:1,neg:0});r.set({list:[]});o=await r.m.check();eq(r.ent().v,1,'one empty answer does not revoke');eq(o.why,'wait1','first negative recorded');ok(r.ent().neg>0,'negative time stored');
 // second negative before 24 h does not revoke; at/after 24 h revokes
 r.adv(23*HOUR);o=await r.m.check();eq(r.ent().v,1,'second negative at 23 h does not revoke');eq(o.why,'wait2','wait2');
 r.adv(HOUR+1);o=await r.m.check();eq(r.ent().v,0,'second negative at 24 h revokes');eq(o.why,'revoked','revoked');eq(r.changes,[false],'onChange fired on revoke');
 // a positive between negatives resets the count
 r=rig(0,{v:1,ok:1,neg:0});r.set({list:[]});await r.m.check();r.adv(30*HOUR);r.set({list:[P()]});await r.m.check();eq(r.ent().neg,0,'positive clears the negative');r.set({list:[]});r.adv(30*HOUR);await r.m.check();eq(r.ent().v,1,'...so the next empty answer is only a first negative');
 // errors and offline never revoke, never count as a negative
 r=rig(0,{v:1,ok:1,neg:0});r.set({throw:1});o=await r.m.check();eq(r.ent().v,1,'error does not revoke');eq(o.why,'error','error reported');eq(r.ent().neg,0,'error is not a negative');
 r.set({offline:1,list:[]});r.adv(5*DAY);o=await r.m.check();eq(r.ent().v,1,'offline (billing unsupported) with an empty list does not revoke');eq(o.why,'error','offline = error');
 for(let i=0;i<5;i++){r.set({throw:1});r.adv(2*DAY);await r.m.check()}eq(r.ent().v,1,'many errors over many days never revoke');
 // clock going backwards cannot revoke early or crash
 r=rig(0,{v:1,ok:1,neg:0});r.set({list:[]});await r.m.check();r.adv(-3*DAY);await r.m.check();eq(r.ent().v,1,'clock rollback keeps the entitlement');
 // no plugin at all (browser)
 const none=ENT.make({plug:null,load:()=>({v:1}),save:()=>{},now:()=>1});o=await none.check();eq(o.why,'error','no plugin = error, no change');
 // unacknowledged purchase is acknowledged explicitly (Google refunds after 3 days)
 r=rig();r.set({list:[P({isAcknowledged:false,purchaseToken:'TT'})]});o=await r.m.check();eq(r.calls.ack.length,1,'unacknowledged purchase acknowledged');eq(r.calls.ack[0].purchaseToken,'TT','with its token');eq(r.ent().v,1,'...and granted');
 r=rig();r.set({list:[P()]});await r.m.check();eq(r.calls.ack.length,0,'already-acknowledged purchase is left alone');
 r=rig();r.set({list:[P({isAcknowledged:false,purchaseToken:'T2'})],ackFail:1});await r.m.check();eq(r.calls.fin.length,1,'falls back to finishTransaction if acknowledge fails');
 r=rig();r.set({list:[P({isAcknowledged:false,purchaseState:'2'})]});await r.m.check();eq(r.calls.ack.length,0,'pending purchases are never acknowledged');
 // restore messages
 r=rig();r.set({list:[P()]});o=await r.m.restore();eq(o.msg,ENT.MSG.owned,'restore owned message');eq(r.calls.restore,1,'restore called the plugin');
 r=rig();r.set({list:[]});o=await r.m.restore();ok(/No purchase found/.test(o.msg),'restore: nothing found');
 r=rig();r.set({throw:1});o=await r.m.restore();ok(/Cannot reach Google Play/.test(o.msg),'restore: error message');
 r=rig();r.set({cancel:1,list:[]});o=await r.m.buy();ok(/not completed/.test(o.msg)&&!r.ent().v,'cancelled purchase: no grant');
 r=rig();r.set({list:[P()]});o=await r.m.buy();ok(/Thank you/.test(o.msg)&&r.ent().v==1,'buy: granted after Google confirms');
 // restore never touches anything but the entitlement record
 r=rig();r.set({list:[P()]});const keys=[];await r.m.restore();ok(JSON.stringify(Object.keys(r.ent()).sort())==JSON.stringify(['neg','ok','v']),'entitlement record has only v/ok/neg');
 done('purchases')})();
