// ===== BKP: backup file export / validate / safe restore. Pure: works on a localStorage-like object (getItem/setItem/removeItem). =====
// Backed up: set sel stats prog daily game seen.  NEVER in a backup and never written by a restore: ent money dmax bak_* mseed.
const BKP=(()=>{
const KEYS=['set','sel','stats','prog','daily','game','seen'],MAXB=2*1024*1024,SCHEMA=5,DK=['E','M','H','X'];
const isInt=(v,a,b)=>typeof v==='number'&&Number.isInteger(v)&&v>=a&&v<=b,isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),
 num=(v,a,b)=>typeof v==='number'&&isFinite(v)&&v>=a&&v<=b,bit=v=>v===0||v===1?v:v===true?1:v===false?0:null,
 ndk=k=>typeof k==='string'&&/^(\d+)-([EMHX])$/.test(k)&&isInt(+k.split('-')[0],5,12);
const bad=(o,d=0)=>{if(d>8)return true;if(o&&typeof o==='object')for(const k of Object.keys(o)){if(k==='__proto__'||k==='constructor'||k==='prototype')return true;if(bad(o[k],d+1))return true}return false};
const E=(code,msg)=>({err:code,msg});
// ---- one validator per key; each returns a clean copy or throws a short reason ----
const V={
set(o){if(!isObj(o))throw'settings';const r={th:'sys',err:1,auto:1,hap:1,snd:1,side:'r',tm:0,cb:0};
 if(o.th!=null){if(!['sys','light','dark'].includes(o.th))throw'theme';r.th=o.th}if(o.side!=null){if(!['r','l'].includes(o.side))throw'board side';r.side=o.side}
 for(const k of['err','auto','hap','snd','tm','cb'])if(o[k]!=null){const b=bit(o[k]);if(b===null)throw'setting '+k;r[k]=b}return r},
sel(o){if(!isObj(o))throw'selection';const r={N:6,D:'E'};if(o.N!=null){if(!isInt(o.N,5,12))throw'size';r.N=o.N}if(o.D!=null){if(!DK.includes(o.D))throw'level';r.D=o.D}return r},
stats(o){if(!isObj(o))throw'stats';const r={n:0,b:{},tt:0,tc:0,nh:0,sk:{c:0,b:0,l:''}};
 for(const k of['n','tc','nh'])if(o[k]!=null){if(!isInt(o[k],0,1e9))throw'stats '+k;r[k]=o[k]}if(o.tt!=null){if(!num(o.tt,0,1e13))throw'stats tt';r.tt=o.tt}
 if(o.b!=null){if(!isObj(o.b))throw'best times';for(const k of Object.keys(o.b)){if(!ndk(k)||!isInt(o.b[k],0,1e8))throw'best time';r.b[k]=o.b[k]}}
 if(o.sk!=null){const s=o.sk;if(!isObj(s)||!isInt(s.c,0,1e5)||!isInt(s.b,0,1e5)||!(s.l===''||DTS.ok(s.l)))throw'streak';r.sk={c:s.c,b:s.b,l:s.l}}return r},
prog(o){if(!isObj(o))throw'progress';const r={};for(const k of Object.keys(o)){if(!ndk(k)||!isObj(o[k])||!isInt(o[k].n,0,1e6))throw'progress';r[k]={n:o[k].n}}return r},
daily(o){if(!isObj(o))throw'daily';const ks=Object.keys(o);if(ks.length>20000)throw'daily';const r={};for(const k of ks){const v=o[k];if(!DTS.ok(k)||!isObj(v)||!isInt(v.t,0,1e8)||!isInt(v.hu==null?0:v.hu,0,1e5))throw'daily';r[k]={t:v.t,hu:v.hu||0}}return r},
seen(o){if(!isObj(o))throw'seen';const r={};for(const k of Object.keys(o)){if(!isInt(+k,5,12)||typeof o[k]!=='string'||o[k].length>16*6000||!/^(?:[0-9a-f]{16})*$/.test(o[k]))throw'seen';r[k]=o[k]}return r},
game(g){if(g===null)return null;if(!isObj(g))throw'game';const N=g.N;if(!isInt(N,5,12)||!DK.includes(g.D))throw'game size';const A=Array.isArray;
 if(typeof g.seed!=='string'||!/^[0-9A-Za-z]{1,14}$/.test(g.seed))throw'game seed';
 if(!A(g.reg)||g.reg.length!==N*N||!g.reg.every(v=>isInt(v,0,N-1)))throw'game regions';if(!A(g.pm)||g.pm.length!==N||!g.pm.every(v=>isInt(v,0,11)))throw'game colours';
 if(!LDG.verifyBoard({N,reg:g.reg,pm:g.pm}))throw'game board is not a valid puzzle';
 if(!A(g.kg)||g.kg.length!==N*N||!g.kg.every(v=>v===0||v===1)||!A(g.md)||g.md.length!==N*N||!g.md.every(v=>v===0||v===1))throw'game marks';
 const st=s=>typeof s==='string'&&s.length===N*N&&/^[01]+$/.test(s);
 if(!A(g.h)||g.h.length>300||!g.h.every(e=>A(e)&&e.length===2&&st(e[0])&&st(e[1])))throw'game history';
 if(g.cp!=null&&!(A(g.cp)&&g.cp.length===2&&st(g.cp[0])&&st(g.cp[1])))throw'game checkpoint';
 if(!num(g.t==null?0:g.t,0,1e8)||!isInt(g.hu==null?0:g.hu,0,1e5))throw'game time';
 if(g.pk!=null&&!(isObj(g.pk)&&ndk(g.pk.k)&&isInt(g.pk.i,0,1e6)))throw'game pack';if(g.dy!=null&&!DTS.ok(g.dy))throw'game day';
 return{N,D:g.D,seed:g.seed,reg:g.reg.slice(),pm:g.pm.slice(),kg:g.kg.slice(),md:g.md.slice(),h:g.h.map(e=>[e[0],e[1]]),t:Math.round(g.t||0),go:g.go?1:0,hu:g.hu||0,cp:g.cp||null,pk:g.pk?{k:g.pk.k,i:g.pk.i}:null,dy:g.dy||null,...(g.sh?{sh:1}:{})}}};
// ---- export ----
function exportFile(ls,app,now){const data={};for(const k of KEYS){const raw=ls.getItem(k);if(raw==null)continue;let v;try{v=JSON.parse(raw)}catch(e){continue}if(v!==null)data[k]=v}
 return JSON.stringify({format:'kings-backup',v:1,schema:SCHEMA,app,created:new Date(now).toISOString(),data,sha256:SHA.hash(JSON.stringify(data))})}
// ---- validate: returns {ok,data,summary} or {err,msg}. Nothing is written. ----
function parse(text){if(typeof text!=='string')return E('type','This is not a Kings backup.');if(text.length>MAXB)return E('big','This file is too large to be a Kings backup (limit 2 MB).');
 let o;try{o=JSON.parse(text)}catch(e){return E('json','This file is not a readable Kings backup (it may be cut off or damaged).')}
 if(!isObj(o)||o.format!=='kings-backup')return E('format','This is not a Kings backup file.');
 if(bad(o))return E('unsafe','This file contains names that are not allowed, so it was not opened.');
 if(!isInt(o.v,1,1e6)||!isInt(o.schema,1,1e6))return E('format','This is not a Kings backup file.');
 if(o.v>1||o.schema>SCHEMA)return E('newer','This backup was made by a newer version of Kings. Update the app, then try again.');
 if(o.schema<4)return E('old','This backup is too old to be restored.');
 if(!isObj(o.data)||typeof o.sha256!=='string')return E('format','This is not a Kings backup file.');
 if(SHA.hash(JSON.stringify(o.data))!==o.sha256)return E('sum','This backup is damaged (its checksum does not match), so nothing was changed.');
 for(const k of Object.keys(o.data))if(!KEYS.includes(k))return E('keys','This backup contains data this app does not know, so nothing was changed.');
 const data={};try{for(const k of KEYS)if(k in o.data)data[k]=V[k](o.data[k])}catch(e){return E('data','Part of this backup is not valid ('+(typeof e==='string'?e:'unreadable')+'), so nothing was changed.')}
 const st=data.stats||{};
 return{ok:1,data,migrated:o.schema<SCHEMA,summary:{solved:st.n||0,best:Object.keys(st.b||{}).length,days:Object.keys(data.daily||{}).length,game:!!data.game,created:o.created,app:o.app}}}
// ---- restore: REPLACE the seven keys. snapshot -> flag -> write -> clear flag. A crash in between is rolled back at the next start. ----
function apply(ls,data,hooks){hooks=hooks||{};const snap={};for(const k of KEYS)snap[k]=ls.getItem(k);
 ls.setItem('bak_imp',JSON.stringify({t:hooks.now||0,snap}));ls.setItem('imp','1');
 const d=Object.assign({},data);if(!('seen' in d)&&hooks.seen)d.seen=hooks.seen(d.prog||{});
 let n=0;for(const k of KEYS){if(k in d)ls.setItem(k,JSON.stringify(d[k]));else ls.removeItem(k);if(hooks.after)hooks.after(++n,k)}
 ls.setItem('schema','5');ls.removeItem('imp');return true}
// ---- startup: if a restore was interrupted, put the old data back ----
function recover(ls){if(ls.getItem('imp')==null)return false;let b=null;try{b=JSON.parse(ls.getItem('bak_imp'))}catch(e){}
 if(b&&b.snap)for(const k of KEYS){const v=b.snap[k];if(v==null)ls.removeItem(k);else ls.setItem(k,v)}ls.removeItem('imp');return true}
const fileName=d=>'kings-backup-'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'.json';
return{KEYS,MAXB,exportFile,parse,apply,recover,fileName}})();
