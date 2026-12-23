// Daily date rules with fake clocks
const {load,ok,eq,done}=require('./lib');const {DTS}=load(['dates.js'],['DTS']);
const k=(y,m,d)=>y+'-'+m+'-'+d;
// keys / arithmetic
eq(DTS.dkey(new Date(2026,11,19,23,59,59)),'2026-12-19','dkey');eq(DTS.add('2026-12-31',1),'2027-1-1','year rollover');eq(DTS.add('2028-3-1',-1),'2028-2-29','leap day');eq(DTS.diff('2026-12-19','2026-12-20'),1,'diff');
// calendar states
eq(DTS.state('2026-12-19','2026-12-19',false),'today','today');eq(DTS.state('2026-12-20','2026-12-19',false),'future','future locked');eq(DTS.state('2026-12-18','2026-12-19',true),'past-solved','past solved = tick');eq(DTS.state('2026-12-18','2026-12-19',false),'past-missed','past missed = dim');
// midnight: 23:59:59 -> 00:00:01
const a=new Date(2026,11,19,23,59,59),b=new Date(a.getTime()+2000);eq([DTS.dkey(a),DTS.dkey(b)],['2026-12-19','2026-12-20'],'midnight changes the day');
// stale in-progress daily
ok(DTS.stale({dy:'2026-12-18'},'2026-12-19'),'yesterday daily is stale');ok(!DTS.stale({dy:'2026-12-19'},'2026-12-19'),"today's daily is not stale");ok(!DTS.stale({dy:null},'2026-12-19'),'ordinary game is never stale');ok(!DTS.stale(null,'2026-12-19'),'no game');ok(!DTS.stale({dy:'2026-12-21'},'2026-12-19'),'future-dated save is not closed by the stale rule');
// finishing after midnight counts for its START day
let daily={};DTS.record(daily,'2026-12-19',3500,0);ok(daily['2026-12-19']&&!daily['2026-12-20'],'finished at 00:10 still counts for the day it was started');
DTS.record(daily,'2026-12-19',5000,1);eq(daily['2026-12-19'].t,3500,'a slower replay keeps the best time');DTS.record(daily,'2026-12-19',2000,0);eq(daily['2026-12-19'].t,2000,'a faster replay improves it');
// streak
let sk=null;sk=DTS.skHit(sk,'2026-12-18');eq(sk.c,1,'first day');sk=DTS.skHit(sk,'2026-12-18');eq(sk.c,1,'same day twice');sk=DTS.skHit(sk,'2026-12-19');eq(sk.c,2,'next day');sk=DTS.skHit(sk,'2026-12-22');eq(sk.c,1,'gap resets');eq(sk.b,2,'best kept');
eq(DTS.skNow(sk,'2026-12-22').c,1,'streak alive today');eq(DTS.skNow(sk,'2026-12-23').c,1,'alive the day after');eq(DTS.skNow(sk,'2026-12-25').c,0,'dead after a missed day');
// clock guard
let g=DTS.guard({},'2026-12-19');eq(g.rolled,false,'first launch');eq(g.s.mx,'2026-12-19','mx remembered');
g=DTS.guard(g.s,'2026-12-20');eq(g.s.mx,'2026-12-20','normal next day');
let r=DTS.guard(g.s,'2026-12-19');eq(r.rolled,false,'1 day back tolerated (travel)');eq(r.s.mx,'2026-12-20','mx not lowered');
r=DTS.guard(g.s,'2026-12-10');eq(r.rolled,true,'10 days back = rollback detected');eq(r.s.mx,'2026-12-20','mx stays');
r=DTS.guard(g.s,'2026-12-18');eq(r.rolled,false,'2 days back tolerated');r=DTS.guard(g.s,'2026-12-17');eq(r.rolled,true,'3 days back detected');
// forward jumps: a week is accepted at once; a year-ahead mistake is NOT remembered on one launch, so fixing the clock restores normal play
r=DTS.guard(g.s,'2026-12-27');eq(r.s.mx,'2026-12-27','7-day jump accepted');
r=DTS.guard(g.s,'2040-1-1');eq(r.s.mx,'2026-12-20','huge jump not remembered immediately');eq(r.rolled,false,'huge jump itself is not a rollback');
const back=DTS.guard(r.s,'2026-12-21');eq(back.rolled,false,'clock fixed the same day: nothing is locked');eq(back.s.mx,'2026-12-21','and play continues');
// a real long break: first launch parks the day, the next day confirms it
let t1=DTS.guard(g.s,'2027-2-1');eq(t1.s.mx,'2026-12-20','back from a long break: parked');eq(t1.s.cd,'2027-2-1','candidate stored');let t2=DTS.guard(t1.s,'2027-2-2');eq(t2.s.mx,'2027-2-2','confirmed on the second day');
// a rollback after being away: user opened day 1, then sets the clock back a month
r=DTS.guard({mx:'2026-12-19',cd:''},'2026-11-19');eq(r.rolled,true,'a month back is a rollback');
// the streak does not get reset by a rollback: app skips skHit when rolled (rule checked in UI); here the pure pieces are consistent
sk={c:5,b:5,l:'2026-12-19'};eq(DTS.skNow(sk,'2026-12-19').c,5,'streak value untouched');
// calendar of 5 years: every day maps to a daily
const P=JSON.parse(require('fs').readFileSync(__dirname+'/../src/packs.json','utf8')).dy;ok(P.p.length>=2200,'about 5 years appended ('+P.p.length+')');eq(P.e,'2026-12-10','epoch unchanged');
done('daily');
