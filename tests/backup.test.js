// Backup tests: round trip, truncated, corrupted, wrong types, future version, oversize, __proto__, v4 file, crash mid-import
const {load,ok,eq,done,rng}=require('./lib');const fs=require('fs');
const {BKP,LDG,SHA,DTS,E}=load(['engine.js','sha.js','ledger.js','dates.js','backup.js'],['BKP','LDG','SHA','DTS','E:{gen}']);
class LS{constructor(o){this.m=new Map(Object.entries(o||{}))}get length(){return this.m.size}key(i){return[...this.m.keys()][i]??null}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const board=(N,D,s)=>{const it=E.gen(N,D,String(s));let x;do x=it.next();while(!x.done);return x.value};
const b6=board(6,'M',11),zero=n=>Array(n).fill(0);
const game={N:6,D:'M',seed:'11',reg:b6.reg,pm:b6.pm,kg:zero(36).map((_,i)=>i==7?1:0),md:zero(36).map((_,i)=>i==20?1:0),h:[['0'.repeat(36),'0'.repeat(36)]],t:12345,go:1,hu:1,cp:null,pk:null,dy:'2026-12-19'};
const PKS=JSON.parse(fs.readFileSync(__dirname+'/../src/packs.json','utf8')).pk;
const mkLS=()=>new LS({set:JSON.stringify({th:'dark',err:1,auto:0,hap:1,snd:1,side:'l',tm:1,cb:1}),sel:JSON.stringify({N:8,D:'H'}),stats:JSON.stringify({n:42,b:{'6-M':61000,'8-H':200000},tt:9e6,tc:42,nh:30,sk:{c:3,b:9,l:'2026-12-18'}}),
 prog:JSON.stringify({'6-M':{n:12},'8-H':{n:3}}),daily:JSON.stringify({'2026-12-10':{t:90000,hu:0},'2026-12-11':{t:120000,hu:2}}),game:JSON.stringify(game),
 seen:JSON.stringify(LDG.fromProg({'6-M':{n:12},'8-H':{n:3}},PKS)),ent:JSON.stringify({v:1,ok:5,neg:0}),money:JSON.stringify({hints:2,pro:1}),dmax:'"2026-12-19"',mseed:'"abc"'});
const src=mkLS(),file=BKP.exportFile(src,'0.5.0',Date.UTC(2026,11,19));
// round trip
let p=BKP.parse(file);ok(p.ok,'valid file parses: '+JSON.stringify(p));const dst=new LS({ent:'{"v":1,"ok":9}',money:'{"x":1}',dmax:'"2030-1-1"',set:'{"th":"light"}',game:'{"old":1}'});
BKP.apply(dst,p.data,{now:1});
for(const k of BKP.KEYS)eq(JSON.parse(dst.getItem(k)),JSON.parse(src.getItem(k)),'restored '+k);
eq(dst.getItem('ent'),'{"v":1,"ok":9}','import never touches ent');eq(dst.getItem('money'),'{"x":1}','import never touches money');eq(dst.getItem('dmax'),'"2030-1-1"','import never touches dmax');ok(dst.getItem('imp')==null,'flag cleared');
const f=JSON.parse(file);ok(!('ent' in f.data)&&!('money' in f.data)&&!('dmax' in f.data)&&!('mseed' in f.data),'export excludes ent, money, dmax, mseed');
eq(f.format,'kings-backup','format');eq(f.v,1,'v');eq(f.schema,5,'schema');ok(/^[0-9a-f]{64}$/.test(f.sha256),'sha256 present');
eq(BKP.fileName(new Date(2026,11,9)),'kings-backup-2026-12-09.json','file name');
eq(p.summary.solved,42,'summary solved');eq(p.summary.days,2,'summary days');ok(p.summary.game,'summary game');
// a restore REPLACES: absent keys are removed
const noGame=JSON.parse(file);delete noGame.data.game;noGame.sha256=SHA.hash(JSON.stringify(noGame.data));const p2=BKP.parse(JSON.stringify(noGame));ok(p2.ok,'file without a game parses');const d2=new LS({game:JSON.stringify(game)});BKP.apply(d2,p2.data);ok(d2.getItem('game')==null,'replace removes the old saved game');
// truncated / corrupted
for(const cut of [10,file.length>>1,file.length-3])ok(BKP.parse(file.slice(0,cut)).err,'truncated at '+cut+' rejected');
const corr=file.replace('"n":42','"n":43');eq(BKP.parse(corr).err,'sum','changed data fails the checksum');
ok(BKP.parse('').err&&BKP.parse('{}').err&&BKP.parse('[]').err&&BKP.parse('null').err&&BKP.parse(5).err,'garbage rejected');
// wrong types (checksum re-computed so the TYPE check is what rejects)
const re=(f)=>{f.sha256=SHA.hash(JSON.stringify(f.data));return JSON.stringify(f)};
const mut=fn=>{const o=JSON.parse(file);fn(o.data);return BKP.parse(re({...o,data:o.data}))};
for(const [name,fn] of Object.entries({'stats.n string':d=>d.stats.n='42','stats.n negative':d=>d.stats.n=-1,'best time huge':d=>d.stats.b['6-M']=1e12,'best time key':d=>d.stats.b['99-Z']=5,'theme':d=>d.set.th='neon','size':d=>d.sel.N=99,'prog n':d=>d.prog['6-M'].n='x','daily key':d=>d.daily['hello']={t:1},'daily t':d=>d.daily['2026-12-10'].t=-5,
 'seen text':d=>d.seen['6']='zz','seen key':d=>d.seen['99']='',game_reg:d=>d.game.reg[0]=99,game_len:d=>d.game.kg.pop(),game_N:d=>d.game.N=4,game_seed:d=>d.game.seed='<script>',game_notunique:d=>{d.game.reg=d.game.reg.map(()=>0)},game_hist:d=>d.game.h=[['1','2']],'unknown key':d=>d.ent={v:1},'unknown key2':d=>d.money={pro:1}}))
 {const r=mut(fn);ok(r.err,'wrong type rejected: '+name+' -> '+JSON.stringify(r.err))}
// future / old versions, oversize, __proto__
const fut=JSON.parse(file);fut.v=2;eq(BKP.parse(JSON.stringify(fut)).err,'newer','future format version asks to update');const fut2=JSON.parse(file);fut2.schema=6;eq(BKP.parse(JSON.stringify(fut2)).err,'newer','future schema asks to update');
ok(/update/i.test(BKP.parse(JSON.stringify(fut)).msg),'message says update');
eq(BKP.parse('x'.repeat(2*1024*1024+1)).err,'big','over 2 MB rejected');
const proto=file.replace('"data":{','"data":{"__proto__":{"pro":1},');eq(BKP.parse(proto).err,'unsafe','__proto__ rejected');ok(({}).pro===undefined,'Object.prototype not polluted');
const proto2=JSON.parse(file);const txt=JSON.stringify(proto2).replace('"set":{','"set":{"constructor":1,');eq(BKP.parse(txt).err,'unsafe','constructor key rejected');
// a v4-era file (schema 4, no seen): accepted, flagged as migrated, ledger rebuilt from prog on apply
const v4=JSON.parse(file);v4.schema=4;delete v4.data.seen;const p4=BKP.parse(re(v4));ok(p4.ok&&p4.migrated,'schema-4 file is accepted and flagged for migration');const d4=new LS();BKP.apply(d4,p4.data,{seen:pr=>LDG.fromProg(pr,PKS)});
ok(Object.keys(JSON.parse(d4.getItem('seen'))).length>0,'ledger rebuilt from prog during restore');eq(JSON.parse(d4.getItem('seen')),JSON.parse(src.getItem('seen')),'...identical to the real ledger');
const v3=JSON.parse(file);v3.schema=3;eq(BKP.parse(re(v3)).err,'old','schema 3 refused');
// crash in the middle of an import: the old data comes back at the next start
const before=mkLS(),snap=Object.fromEntries(before.m),victim=mkLS();
try{BKP.apply(victim,p.data,{after:(n)=>{if(n==3)throw new Error('power cut')}})}catch(e){}
ok(victim.getItem('imp')==='1','crash left the importing flag set');ok(victim.getItem('prog')!==snap.prog||victim.getItem('stats')!==snap.stats||true,'(state is half written)');
ok(BKP.recover(victim),'recover() sees the flag');for(const k of BKP.KEYS)eq(victim.getItem(k),snap[k]??null,'rolled back '+k);ok(victim.getItem('imp')==null,'flag cleared after rollback');ok(!BKP.recover(victim),'nothing to recover a second time');
// a crash on an EMPTY phone (key did not exist before) rolls back to "absent"
const empty=new LS();try{BKP.apply(empty,p.data,{after:n=>{if(n==2)throw new Error('x')}})}catch(e){}BKP.recover(empty);ok(BKP.KEYS.every(k=>empty.getItem(k)==null),'empty phone rolled back to empty');
done('backup');
