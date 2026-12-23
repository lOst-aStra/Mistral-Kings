// ===== SHA: SHA-256 in plain JavaScript (works without a secure context) =====
const SHA=(()=>{const P=[];for(let n=2;P.length<64;n++)if(P.every(p=>n%p))P.push(n);
const fr=x=>Math.floor((x-Math.floor(x))*4294967296),K=P.map(p=>fr(Math.cbrt(p))),H0=P.slice(0,8).map(p=>fr(Math.sqrt(p)));
const rr=(x,n)=>x>>>n|x<<32-n;
function hash(str){const b=typeof TextEncoder!='undefined'?new TextEncoder().encode(str):Uint8Array.from(unescape(encodeURIComponent(str)),c=>c.charCodeAt(0)),l=b.length,n=(l+9+63>>6)<<6,m=new Uint8Array(n);m.set(b);m[l]=128;
 const dv=new DataView(m.buffer);dv.setUint32(n-8,Math.floor(l*8/4294967296));dv.setUint32(n-4,l*8>>>0);const h=H0.slice(),w=new Uint32Array(64);
 for(let o=0;o<n;o+=64){for(let i=0;i<16;i++)w[i]=dv.getUint32(o+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],c=w[i-2];w[i]=(w[i-16]+(rr(a,7)^rr(a,18)^a>>>3)+w[i-7]+(rr(c,17)^rr(c,19)^c>>>10))>>>0}
  let[a,c,d,e,f,g,j,k]=h;
  for(let i=0;i<64;i++){const t1=(k+(rr(f,6)^rr(f,11)^rr(f,25))+(f&g^~f&j)+K[i]+w[i])>>>0,t2=((rr(a,2)^rr(a,13)^rr(a,22))+(a&c^a&d^c&d))>>>0;k=j;j=g;g=f;f=e+t1>>>0;e=d;d=c;c=a;a=t1+t2>>>0}
  [a,c,d,e,f,g,j,k].forEach((v,i)=>h[i]=h[i]+v>>>0)}
 return h.map(v=>v.toString(16).padStart(8,'0')).join('')}
return{hash}})();
