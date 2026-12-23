// ===== DTS: calendar-day rules for the daily puzzle and the day streak. Pure: every function gets its dates as arguments. =====
const DTS=(()=>{
const dkey=d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(),parse=k=>k.split('-').map(Number),
 ok=k=>typeof k==='string'&&/^\d{4}-\d{1,2}-\d{1,2}$/.test(k)&&(p=>p[1]>=1&&p[1]<=12&&p[2]>=1&&p[2]<=31)(parse(k)),
 utc=k=>{const[y,m,d]=parse(k);return Date.UTC(y,m-1,d)},diff=(a,b)=>Math.round((utc(b)-utc(a))/864e5),   // days from a to b
 add=(k,n)=>{const[y,m,d]=parse(k),t=new Date(y,m-1,d+n);return dkey(t)},cmp=(a,b)=>diff(b,a);                       // cmp>0: a is later
// Soft clock guard. s={mx:'highest day seen on this phone',cd:'a big forward jump waiting for a second day'}.
// Forward moves up to 7 days are remembered at once; bigger ones only after they are seen on two different days, so one wrong
// date setting cannot lock the daily puzzle for years. Going back up to 2 days is tolerated (travel, time zones).
function guard(s,t){s=Object.assign({mx:'',cd:''},s);if(!s.mx)return{rolled:false,s:{mx:t,cd:''}};
 const d=diff(s.mx,t);
 if(d>=0){if(d<=7)return{rolled:false,s:{mx:t,cd:''}};
  if(s.cd&&diff(s.cd,t)>=1&&diff(s.cd,t)<=7)return{rolled:false,s:{mx:t,cd:''}};
  return{rolled:false,s:{mx:s.mx,cd:s.cd&&diff(s.cd,t)>=0?s.cd:t}}}
 return{rolled:-d>2,s}}
// what a day looks like in the calendar
const state=(k,t,solved)=>{const c=diff(t,k);return c>0?'future':c<0?(solved?'past-solved':'past-missed'):'today'};
// a saved game that belongs to a day that is over (only used while nobody is playing it)
const stale=(g,t)=>!!(g&&g.dy&&ok(g.dy)&&diff(g.dy,t)>0);
// a solve counts for the day the puzzle was STARTED (g.dy), even if it was finished after midnight
function record(daily,dy,t,hu){const o=daily[dy];if(!o||t<o.t)daily[dy]={t,hu:hu||0};return daily}
// streak: consecutive local days with at least one solved puzzle. sk={c,b,l}
const skNow=(sk,t)=>{sk=sk||{c:0,b:0,l:''};return{c:sk.l==t||sk.l==add(t,-1)?sk.c:0,b:sk.b}};
function skHit(sk,t){sk=sk||{c:0,b:0,l:''};if(sk.l!=t){sk.c=sk.l==add(t,-1)?sk.c+1:1;sk.l=t}sk.b=Math.max(sk.b,sk.c);return sk}
return{dkey,parse,ok,diff,add,cmp,guard,state,stale,record,skNow,skHit}})();
