// ===== VIC: the win sequence (about 2.6 s). The plan is plain data; the controller runs it through injected hooks and timers so it can be tested and always cleaned up. =====
const VIC=(()=>{const TOTAL=2600,CAP=30;
// kings = [{r:region, i:cell}] one per region. Times in ms.
function plan(kings){const ev=[],n=Math.max(1,kings.length),ord=kings.slice().sort((a,b)=>a.i-b.i);
 ev.push({t:0,k:'lock'},{t:0,k:'haptic',a:'soft'},{t:150,k:'chime'},{t:200,k:'dots'});
 ord.forEach((x,j)=>{const t=200+Math.round(j*(1000-300)/Math.max(1,n-1));ev.push({t,k:'pulse',a:x.r},{t,k:'ring',a:x.i})});
 ev.push({t:1000,k:'sheen'},{t:1000,k:'desat'},{t:1200,k:'lift'},{t:1200,k:'haptic',a:'medium'},{t:1300,k:'motes',a:Math.min(CAP,n*2)},
  {t:1800,k:'shrink'},{t:1950,k:'card'},{t:2200,k:'roll'},{t:2600,k:'end'});
 return ev.sort((a,b)=>a.t-b.t)}
// motes: <= CAP gold specks that rise from the crowns. Pure numbers; the canvas just draws them.
function motes(cells,count,rand){count=Math.min(CAP,count);const o=[];for(let j=0;j<count;j++){const c=cells[j%cells.length];o.push({x:c.x+(rand()-.5)*c.w*.5,y:c.y+(rand()-.5)*c.w*.3,vx:(rand()-.5)*26,vy:-(18+rand()*34),life:700+rand()*600,r:1.2+rand()*1.8})}return o}
// env: {set(fn,ms)->id, clear(id), raf(fn)->id, caf(id)}; fx: {lock,haptic,chime,dots,pulse,ring,sheen,desat,lift,motes,shrink,card,roll,end,final}
function run(kings,fx,env){const ev=plan(kings),ids=[],o={live:true,skip(){if(!o.live)return;o.cancel();fx.final&&fx.final();o.live=false},cancel(){ids.forEach(i=>env.clear(i));ids.length=0;o.raf!=null&&env.caf&&env.caf(o.raf);o.raf=null;o.live=false}};
 let left=ev.length;ev.forEach(e=>{const id=env.set(()=>{const j=ids.indexOf(id);if(j>=0)ids.splice(j,1);if(!o.live)return;try{fx[e.k]&&fx[e.k](e.a)}catch(x){}if(e.k=='end'){o.live=false;fx.final&&fx.final()}},e.t);ids.push(id)});
 return o}
return{TOTAL,CAP,plan,motes,run}})();
