// ===== MIG: schema 4 -> 5 migration. Pure: works on a localStorage-like object. Never deletes keys it does not know. =====
const MIG=(()=>{const SCHEMA=5,own=ls=>{const o={};for(let i=0;i<ls.length;i++){const k=ls.key(i);if(k!=null&&!/^bak_|^imp$|^boot$/.test(k))o[k]=ls.getItem(k)}return o};
const jp=(ls,k)=>{try{return JSON.parse(ls.getItem(k))}catch(e){return null}};
// restore every key that was in the snapshot; remove keys this migration created (ent, seen, mseed); leave everything else alone
function restore(ls,snap,made){for(const k of Object.keys(snap))ls.setItem(k,snap[k]);for(const k of made||[])if(!(k in snap))ls.removeItem(k)}
// opts: {now, seen(prog)->ledger json}. Returns {status:'current'|'migrated'|'failed'|'rolledback', ...}
function run(ls,opts){const now=opts.now||0;let cur=jp(ls,'schema')||0,r={status:'current',from:cur};
 const sent=ls.getItem('boot'),b0=jp(ls,'bak_4');
 // a previous launch died before the app finished starting: put the snapshot back once, then try again
 if(sent!=null&&b0&&b0.keys&&!b0.restored){restore(ls,b0.keys,['ent','seen','mseed']);b0.restored=1;ls.setItem('bak_4',JSON.stringify(b0));cur=jp(ls,'schema')||0;r.status='rolledback'}
 else if(sent!=null&&b0&&b0.restored){ls.removeItem('boot');return{status:'safe',from:cur}}   // died twice: stop trying, run on whatever is there
 ls.setItem('boot','1');
 if(cur<SCHEMA){const snap=own(ls);if(!(b0&&b0.restored))ls.setItem('bak_4',JSON.stringify({t:now,from:cur,keys:snap,clean:0}));
  try{ // each step can run twice without harm
   if(ls.getItem('ent')==null){const m=jp(ls,'money');ls.setItem('ent',JSON.stringify({v:m&&m.pro?1:0,ok:m&&m.pro?now:0,neg:0,mig:1}))}
   if(ls.getItem('seen')==null)ls.setItem('seen',JSON.stringify(opts.seen(jp(ls,'prog')||{})));
   ls.setItem('schema',String(SCHEMA));r.status=r.status=='rolledback'?'rolledback':'migrated'}
  catch(e){restore(ls,snap,['ent','seen']);ls.setItem('schema',String(cur));r={status:'failed',from:cur,error:String(e)}}}
 return r}
// called when the app has started cleanly: clears the sentinel, drops the snapshots after 2 clean launches
function clean(ls){ls.removeItem('boot');ls.removeItem('bak_imp');const b=jp(ls,'bak_4');if(b){b.clean=(b.clean||0)+1;if(b.clean>=2&&jp(ls,'schema')==SCHEMA)ls.removeItem('bak_4');else ls.setItem('bak_4',JSON.stringify(b))}}
return{SCHEMA,run,clean,own}})();
