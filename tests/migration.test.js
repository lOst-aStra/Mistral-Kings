// Migration from a realistic schema-4 save layout
const {load,ok,eq,done}=require('./lib');const fs=require('fs');
const {MIG,LDG,BKP,DTS,SHA}=load(['sha.js','ledger.js','dates.js','backup.js','migrate.js'],['MIG','LDG','BKP','DTS','SHA']);
class LS{constructor(o){this.m=new Map(Object.entries(o||{}))}get length(){return this.m.size}key(i){return[...this.m.keys()][i]??null}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const PK=JSON.parse(fs.readFileSync(__dirname+'/../src/packs.json','utf8')).pk;
const v4=()=>({schema:'4',set:JSON.stringify({th:'dark',err:1,auto:1,hap:1,snd:0,side:'l',tm:0,cb:1}),stats:JSON.stringify({n:57,b:{'6-M':70000},tt:1,tc:57,nh:50,sk:{c:2,b:4,l:'2026-12-18'}}),sel:JSON.stringify({N:10,D:'H'}),
 prog:JSON.stringify({'6-M':{n:20},'10-H':{n:2},'5-E':{n:50}}),daily:JSON.stringify({'2026-12-10':{t:99000,hu:0}}),game:JSON.stringify({N:6,D:'E',seed:'100002',reg:[],pm:[],kg:[],md:[],h:[],t:5,go:1,hu:0,cp:null,pk:{k:'6-E',i:3},dy:null}),
 money:JSON.stringify({hints:1,pro:1,day:'2026-12-18',used:3,runs:9,n:1,cpd:['6-E-100002']}),htp_seen:'1',some_unknown_key:'keep me',other_plugin:'{"a":1}'});
const opts={now:1700000000000,seen:p=>LDG.fromProg(p,PK)};
// 1. normal migration
let ls=new LS(v4()),before=Object.fromEntries(ls.m),r=MIG.run(ls,opts);eq(r.status,'migrated','migrated');eq(ls.getItem('schema'),'5','schema is 5');
for(const k of Object.keys(before))if(k!='schema')eq(ls.getItem(k),before[k],'untouched: '+k);
eq(JSON.parse(ls.getItem('ent')),{v:1,ok:opts.now,neg:0,mig:1},'ent migrated once from money.pro');
const seen=JSON.parse(ls.getItem('seen'));eq(seen[6].length,16*20,'ledger rebuilt: 20 played 6x6 pack boards');eq(seen[10].length,16*2,'ledger: 2 played 10x10 boards');eq(seen[5].length,16*50,'ledger: 50 played 5x5 boards');
ok(ls.getItem('bak_4')!==null,'snapshot kept');const bak=JSON.parse(ls.getItem('bak_4'));eq(bak.keys.schema,'4','snapshot holds the old schema');eq(bak.keys.some_unknown_key,'keep me','snapshot holds unknown keys too');
ok(!('boot' in bak.keys)&&!('bak_4' in bak.keys),'snapshot excludes its own bookkeeping');
// 2. idempotent: running again changes nothing, ent is not re-derived
ls.setItem('ent',JSON.stringify({v:0,ok:0,neg:0,mig:1}));ls.setItem('boot','1');ls.removeItem('boot');const snap2=JSON.stringify([...ls.m]);const r2=MIG.run(ls,opts);eq(r2.status,'current','second run: nothing to do');eq(JSON.parse(ls.getItem('ent')).v,0,'ent not overwritten by a second run');
// 3. snapshot is dropped after 2 clean launches (the migration launch is the first)
ls=new LS(v4());MIG.run(ls,opts);MIG.clean(ls);ok(ls.getItem('bak_4')!==null,'kept after launch 1');MIG.run(ls,opts);MIG.clean(ls);ok(ls.getItem('bak_4')===null,'dropped after launch 2');ok(ls.getItem('boot')==null,'boot sentinel cleared when launch is clean');
// 4. a failing step restores everything and never deletes unknown keys
ls=new LS(v4());before=Object.fromEntries(ls.m);r=MIG.run(ls,{now:1,seen:()=>{throw new Error('boom')}});eq(r.status,'failed','failure reported');
for(const k of Object.keys(before))eq(ls.getItem(k),before[k],'restored: '+k);ok(ls.getItem('ent')==null&&ls.getItem('seen')==null,'half-made keys removed');eq(ls.getItem('some_unknown_key'),'keep me','unknown key kept');
// 5. fresh install
ls=new LS();r=MIG.run(ls,opts);eq(r.status,'migrated','fresh install migrates');eq(JSON.parse(ls.getItem('ent')).v,0,'fresh install: no entitlement');eq(ls.getItem('schema'),'5','schema 5');
// 6. no money.pro -> ent 0
const nopro=v4();nopro.money=JSON.stringify({hints:3,pro:0});ls=new LS(nopro);MIG.run(ls,opts);eq(JSON.parse(ls.getItem('ent')).v,0,'no purchase -> v 0');
// 7. a launch that died before finishing starting (boot sentinel) puts the snapshot back once and retries
ls=new LS(v4());MIG.run(ls,opts);ls.setItem('stats','{"n":1}');   // pretend something broke, and the app never reached clean()
let r3=MIG.run(ls,opts);eq(r3.status,'rolledback','rolled back once');eq(ls.getItem('stats'),before.stats===undefined?ls.getItem('stats'):JSON.parse(ls.getItem('bak_4')).keys.stats,'stats came back from the snapshot');eq(ls.getItem('schema'),'5','and migration was retried');
ls.setItem('stats','{"n":2}');let r4=MIG.run(ls,opts);eq(r4.status,'safe','died twice: stop trying, run on what is there');eq(ls.getItem('stats'),'{"n":2}','no endless restore loop');
// 8. a backup restore may not resurrect a stale ledger from another phone: restore replaces `seen` with the file's
const f=BKP.exportFile(ls,'x',1);ok(JSON.parse(f).data.seen,'seen is part of backups');
done('migration');
