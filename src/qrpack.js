// ===== QRP: the share code. K1|N|D|seed|packed board|checksum. The FULL board travels in the code, so no random generator is needed to open it. =====
// packed = 4 bits per value (N*N region numbers, then the N colour numbers), base64url. checksum = CRC-32 of everything before it.
const QRP=(()=>{const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function b64(by){let s='';for(let i=0;i<by.length;i+=3){const a=by[i],b=by[i+1],c=by[i+2],n=a<<16|(b||0)<<8|(c||0);s+=A[n>>18&63]+A[n>>12&63]+(i+1<by.length?A[n>>6&63]:'')+(i+2<by.length?A[n&63]:'')}return s}
function unb64(s){if(!/^[A-Za-z0-9_-]*$/.test(s)||s.length%4===1)return null;const o=[];for(let i=0;i<s.length;i+=4){let n=0,k=0;for(let j=0;j<4;j++){const c=s[i+j];n=n<<6|(c==null?0:A.indexOf(c));if(c!=null)k++}o.push(n>>16&255);if(k>2)o.push(n>>8&255);if(k>3)o.push(n&255)}return o}
const crcT=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^c>>>1:c>>>1;t[n]=c>>>0}return t})();
const crc=s=>{let c=~0;for(let i=0;i<s.length;i++)c=crcT[(c^s.charCodeAt(i))&255]^c>>>8;return(~c)>>>0},
 sum=s=>{const v=crc(s);return b64([v>>>24,v>>16&255,v>>8&255,v&255])};
function pack(b){const N=b.N,v=[...b.reg,...b.pm],by=[];for(let i=0;i<v.length;i+=2)by.push(v[i]<<4|(v[i+1]||0));
 const body='K1|'+N+'|'+b.D+'|'+b.seed+'|'+b64(by);return body+'|'+sum(body)}
// first K1 code inside any pasted text (the share message may carry other words around it)
const extract=t=>{const m=/K1\|[0-9]{1,2}\|[EMHX]\|[0-9A-Za-z]{1,14}\|[A-Za-z0-9_-]+\|[A-Za-z0-9_-]{6}/.exec(String(t||''));return m?m[0]:null};
// returns {N,D,seed,reg,pm} or null. Does NOT check the puzzle itself: call LDG.verifyBoard on the result.
function parse(code){const m=/^K1\|(\d{1,2})\|([EMHX])\|([0-9A-Za-z]{1,14})\|([A-Za-z0-9_-]+)\|([A-Za-z0-9_-]{6})$/.exec(code||'');if(!m)return null;
 const N=+m[1];if(N<5||N>12)return null;const body=code.slice(0,code.lastIndexOf('|'));if(sum(body)!==m[5])return null;
 const by=unb64(m[4]),need=N*N+N;if(!by||by.length!==Math.ceil(need/2))return null;const v=[];for(const x of by){v.push(x>>4,x&15)}
 if(need%2&&v[need]!==0)return null;v.length=need;const reg=v.slice(0,N*N),pm=v.slice(N*N);
 return{N,D:m[2],seed:m[3],reg,pm}}
// QR modules for a payload: smallest version at error-correction level M
function matrix(payload){const q=QRLIB(0,'M');q.addData(payload,'Byte');q.make();const n=q.getModuleCount(),m=[];for(let r=0;r<n;r++){const row=[];for(let c=0;c<n;c++)row.push(q.isDark(r,c)?1:0);m.push(row)}return{n,m}}
return{pack,parse,extract,matrix,sum,crc,b64,unb64}})();
