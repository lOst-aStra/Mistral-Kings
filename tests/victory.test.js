// Victory timeline: event order, timing windows, particle cap, cleanup on skip and on natural end
const {load,ok,eq,done,rng}=require('./lib');const {VIC}=load(['victory.js'],['VIC']);
for(const N of [5,8,12]){const kings=Array.from({length:N},(_,j)=>({r:j,i:j*N+((j*3)%N)})),ev=VIC.plan(kings),by=k=>ev.filter(e=>e.k==k);
 ok(ev.every((e,i)=>!i||ev[i-1].t<=e.t),N+': events are in time order');eq(by('lock')[0].t,0,'lock at 0');eq(by('haptic')[0].t,0,'soft haptic at 0');
 eq(by('pulse').length,N,'one colour pulse per region');eq(by('ring').length,N,'one gold ring per crown');
 ok(by('pulse').every(e=>e.t>=200&&e.t<=1200),'regions resolve between 0.2 s and 1.2 s');ok(new Set(by('pulse').map(e=>e.t)).size===N||N<3,'...one by one');
 const first=by('pulse')[0].t,last=by('pulse')[N-1].t;ok(first===200&&last<=1000,'first at 0.2 s, last by 1.0 s');
 eq(by('sheen')[0].t,1000,'sheen starts at 1.0 s');eq(by('desat')[0].t,1000,'desaturate with the sheen');eq(by('lift')[0].t,1200,'crowns lift at 1.2 s');
 ok(by('motes')[0].a<=VIC.CAP&&by('motes')[0].a<=2*N,'mote count capped: '+by('motes')[0].a);eq(by('shrink')[0].t,1800,'board shrinks at 1.8 s');ok(by('card')[0].t>=1800&&by('card')[0].t<=2000,'card rises as the board shrinks');eq(by('end')[0].t,2600,'ends at 2.6 s');
 const order=['lock','pulse','sheen','lift','motes','shrink','card','roll','end'].map(k=>ev.findIndex(e=>e.k==k));ok(order.every((v,i)=>!i||order[i-1]<=v),N+': phases run in the specified order');}
// motes never exceed the cap, whatever is asked
const R=rng(5),cells=[{x:10,y:10,w:30}];for(const n of [0,5,30,31,500])ok(VIC.motes(cells,n,R).length<=30,'motes('+n+') <= 30');
// fake scheduler: natural run
function env(){const q=[];let id=0;return{q,set:(f,ms)=>{const i=++id;q.push({i,f,ms});return i},clear:i=>{const j=q.findIndex(x=>x.i==i);if(j>=0)q.splice(j,1)},raf:f=>0,caf:()=>{},runAll(){q.sort((a,b)=>a.ms-b.ms);while(q.length){const x=q.shift();x.f()}}}}
const kings=Array.from({length:8},(_,j)=>({r:j,i:j*8+j}));
let e=env(),log=[],fin=0;const fx=new Proxy({},{get:(_,k)=>k=='final'?()=>{fin++;log.push('final')}:a=>log.push(k)});
VIC.run(kings,fx,e);ok(e.q.length>=20,'timers scheduled ('+e.q.length+')');e.runAll();ok(log[log.length-2]=='end'&&log[log.length-1]=='final','natural end calls end then final');eq(fin,1,'final exactly once');eq(e.q.length,0,'no timers left after a natural run');
// skip in the middle: everything cancelled, final once, nothing fires afterwards
e=env();log=[];fin=0;const o=VIC.run(kings,fx,e);const part=e.q.slice().sort((a,b)=>a.ms-b.ms).slice(0,6);part.forEach(x=>{e.clear(x.i);x.f()});o.skip();eq(e.q.length,0,'skip cancels every pending timer');eq(fin,1,'skip calls final once');const n0=log.length;o.skip();eq(log.length,n0,'a second skip does nothing');
// a stale timer that fires after skip must do nothing
e=env();log=[];fin=0;const o2=VIC.run(kings,fx,e);const stale=e.q.slice();o2.skip();stale.forEach(x=>x.f());ok(!log.some(k=>['pulse','sheen','card','end'].includes(k)),'late timers after skip do nothing');
// cancel (leaving the screen) clears timers without calling final
e=env();log=[];fin=0;const o3=VIC.run(kings,fx,e);o3.cancel();eq(e.q.length,0,'cancel clears timers');eq(fin,0,'cancel does not run the end state');
// a throwing effect cannot stop the sequence
e=env();let ended=0;VIC.run(kings,{pulse(){throw new Error('x')},end(){ended=1},final(){}},e);e.runAll();ok(ended,'a failing effect does not stop the timeline');
done('victory');
