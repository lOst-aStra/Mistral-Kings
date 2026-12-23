// ===== PAT: colour patterns. ONE definition feeds the board's svg layer, the hint swatches and the share picture. =====
// Every shape is in tile units (0..1). Diagonals carry wrap-around copies so the tile joins itself without gaps.
const PATD=[null,
{w:.15,l:[[0,0,1,1],[-.5,.5,.5,1.5],[.5,-.5,1.5,.5]]},
{w:.15,l:[[0,1,1,0],[-.5,.5,.5,-.5],[.5,1.5,1.5,.5]]},
{w:.17,l:[[0,.5,1,.5]]},
{w:.17,l:[[.5,0,.5,1]]},
{w:.13,l:[[0,0,1,1],[-.5,.5,.5,1.5],[.5,-.5,1.5,.5],[0,1,1,0],[-.5,.5,.5,-.5],[.5,1.5,1.5,.5]]},
{w:.14,l:[[0,.5,1,.5],[.5,0,.5,1]]},
{w:.34,l:[[0,0,1,1],[-.5,.5,.5,1.5],[.5,-.5,1.5,.5]]},
{r:[[0,0,1,.5]]},
{r:[[0,0,.5,.5],[.5,.5,.5,.5]]},
{r:[[0,0,.5,1]]},
{w:.34,l:[[0,1,1,0],[-.5,.5,.5,-.5],[.5,1.5,1.5,.5]]}];
// tile edge in whole pixels (even, so half-tile bars land on whole pixels too)
const patT=cs=>Math.max(6,Math.min(16,Math.round(cs/3.4/2)*2));
const patW=(d,T)=>Math.max(1.5,d.w*T);
// <pattern> for an svg that lives in board pixels (patternUnits userSpaceOnUse: the tiles start at the board's top-left corner for every cell)
function patSvg(p,T,id){const d=PATD[p];if(!d)return'';let s='<pattern id="'+id+'" width='+T+' height='+T+' patternUnits=userSpaceOnUse>';
 if(d.l)s+=d.l.map(a=>'<line x1='+a[0]*T+' y1='+a[1]*T+' x2='+a[2]*T+' y2='+a[3]*T+' stroke-width='+patW(d,T)+' />').join('');
 if(d.r)s+=d.r.map(a=>'<rect x='+a[0]*T+' y='+a[1]*T+' width='+a[2]*T+' height='+a[3]*T+' />').join('');return s+'</pattern>'}
// a canvas tile (used by the share picture): mk(w,h) makes a canvas
function patTile(mk,p,T,col){const c=mk(T,T),x=c.getContext('2d'),d=PATD[p];x.fillStyle=x.strokeStyle=col;
 if(d.l){x.lineWidth=patW(d,T);d.l.forEach(a=>{x.beginPath();x.moveTo(a[0]*T,a[1]*T);x.lineTo(a[2]*T,a[3]*T);x.stroke()})}
 if(d.r)d.r.forEach(a=>x.fillRect(a[0]*T,a[1]*T,a[2]*T,a[3]*T));return c}
// a CSS background for the little colour swatches inside hint texts
function patUri(p,T,col){const d=PATD[p];if(!d)return'none';let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+T+'" height="'+T+'" viewBox="0 0 '+T+' '+T+'">';
 if(d.l)s+=d.l.map(a=>'<line x1="'+a[0]*T+'" y1="'+a[1]*T+'" x2="'+a[2]*T+'" y2="'+a[3]*T+'" stroke="'+col+'" stroke-width="'+patW(d,T)+'"/>').join('');
 if(d.r)s+=d.r.map(a=>'<rect x="'+a[0]*T+'" y="'+a[1]*T+'" width="'+a[2]*T+'" height="'+a[3]*T+'" fill="'+col+'"/>').join('');
 return'url("data:image/svg+xml,'+encodeURIComponent(s+'</svg>')+'")'}
