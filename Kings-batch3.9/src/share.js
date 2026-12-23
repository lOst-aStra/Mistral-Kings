// ===== SHARE: the picture (PNG 1080x1350, always the cream look) =====
// drawCard(mk, spec): mk(w,h) makes a canvas. spec = {N,D,reg,pm,time:'04:12',code:'10-H-48213',payload:'K1|...',cb:boolean,pal:[12 colours]}
const SHC={W:1080,H:1350,BG:'#f5f1ed',INK:'#2d2d33',TXT:'#26262b',SUB:'#8a847c'};
function drawCard(mk,sp){const c=mk(SHC.W,SHC.H),x=c.getContext('2d'),N=sp.N,SER='Fraunces,Georgia,"Times New Roman",serif',SAN='Manrope,system-ui,-apple-system,"Segoe UI",sans-serif';
 const g=x.createRadialGradient(540,0,0,540,0,1000);g.addColorStop(0,'#fbf8f4');g.addColorStop(1,SHC.BG);x.fillStyle=g;x.fillRect(0,0,SHC.W,SHC.H);
 x.textAlign='center';x.textBaseline='alphabetic';
 // crown + title
 x.save();x.translate(540-30,34);x.scale(60/24,60/24);x.fillStyle=x.strokeStyle=SHC.TXT;x.lineJoin='round';x.lineWidth=2;const cr=new Path2D('M4 19h16l1.2-10-5 4L12 5 7.8 13l-5-4z');x.fill(cr);x.stroke(cr);x.restore();
 x.fillStyle=SHC.TXT;x.font='700 70px '+SER;x.fillText('Kings: Logic Puzzle',540,176);
 // board
 const B=700,bx=190,by=214,e=k=>Math.round(k*B/N),R=26;
 x.save();x.shadowColor='rgba(70,50,30,.18)';x.shadowBlur=38;x.shadowOffsetY=14;x.fillStyle='#fff';rr(x,bx-4,by-4,B+8,B+8,R+4);x.fill();x.restore();
 x.save();rr(x,bx,by,B,B,R);x.clip();x.translate(bx,by);
 for(let i=0;i<N*N;i++){x.fillStyle=sp.pal[sp.pm[sp.reg[i]]];x.fillRect(e(i%N),e(i/N|0),e(i%N+1)-e(i%N),e((i/N|0)+1)-e(i/N|0))}
 if(sp.cb){const T=patT(B/N),tiles={};for(let i=0;i<N*N;i++){const p=sp.pm[sp.reg[i]];if(!p)continue;tiles[p]=tiles[p]||x.createPattern(patTile(mk,p,T,'rgba(45,35,25,.30)'),'repeat');
  x.fillStyle=tiles[p];x.fillRect(e(i%N),e(i/N|0),e(i%N+1)-e(i%N),e((i/N|0)+1)-e(i/N|0))}}
 x.lineCap='butt';x.strokeStyle='rgba(0,0,0,.14)';x.lineWidth=2;
 for(let k=1;k<N;k++){x.beginPath();x.moveTo(e(k),0);x.lineTo(e(k),B);x.moveTo(0,e(k));x.lineTo(B,e(k));x.stroke()}
 x.strokeStyle=SHC.INK;x.lineWidth=6;x.beginPath();
 for(let i=0;i<N*N;i++){const cx=i%N,cy=i/N|0;if(cx<N-1&&sp.reg[i]!==sp.reg[i+1]){x.moveTo(e(cx+1),e(cy));x.lineTo(e(cx+1),e(cy+1))}if(cy<N-1&&sp.reg[i]!==sp.reg[i+N]){x.moveTo(e(cx),e(cy+1));x.lineTo(e(cx+1),e(cy+1))}}x.stroke();x.restore();
 x.strokeStyle=SHC.INK;x.lineWidth=8;rr(x,bx,by,B,B,R);x.stroke();
 // details line
 x.fillStyle=SHC.TXT;x.font='700 44px '+SAN;x.fillText(N+'\u00d7'+N+' \u00b7 '+({E:'Easy',M:'Medium',H:'Hard',X:'Hell'})[sp.D]+' \u00b7 time '+sp.time,540,by+B+78);
 // seed code + QR
 const q=QRP.matrix(sp.payload),m=Math.max(3,Math.min(8,Math.floor(330/(q.n+8)))),cs=(q.n+8)*m,qx=1080-90-cs,qy=1322-cs;
 x.save();x.shadowColor='rgba(70,50,30,.14)';x.shadowBlur=24;x.shadowOffsetY=8;x.fillStyle='#fff';rr(x,qx,qy,cs,cs,22);x.fill();x.restore();
 x.fillStyle=SHC.TXT;for(let r=0;r<q.n;r++)for(let k=0;k<q.n;k++)if(q.m[r][k])x.fillRect(qx+(k+4)*m,qy+(r+4)*m,m,m);
 x.textAlign='left';x.fillStyle=SHC.SUB;x.font='700 26px '+SAN;x.fillText('SEED CODE',90,qy+cs-132);
 x.fillStyle=SHC.TXT;x.font='600 56px '+SER;x.fillText(sp.code,90,qy+cs-66);
 x.fillStyle=SHC.SUB;x.font='500 27px '+SAN;x.fillText('Scan the QR or paste it in New puzzle',90,qy+cs-16);
 return c}
function rr(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
