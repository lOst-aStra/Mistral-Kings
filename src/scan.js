
// ================= scan a shared QR code: camera or saved picture. Appended after money.js by build.js =================
// A found code goes into the seed box and Start puzzle is pressed, so it loads exactly like a pasted code.
const SCAN=(()=>{
const vid=$('#qv'),msg=$('#qm'),box=$('#qbox'),cv=document.createElement('canvas');
let stream=null,gen=0,timer=0,had=0,resume=0,reading=0,det=null;
const NOPERM='Camera permission is off. Use Import image, or allow the camera for Kings in Android Settings.';
const say=m=>{msg.textContent=m};
const can=()=>!!(PKN||window.BarcodeDetector);
async function read(){   // the picture now on the canvas -> QR text or null
 if(PKN){const r=await PKN.decodeQr({image:cv.toDataURL('image/jpeg',.92).split(',')[1]});return(r&&r.text)||null}
 det=det||new window.BarcodeDetector({formats:['qr_code']});const a=await det.detect(cv);return a[0]?a[0].rawValue:null}
function stop(){gen++;clearTimeout(timer);if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}vid.srcObject=null;box.classList.remove('live')}
async function start(){
 stop();const g=gen;
 if(!can()||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){say('The camera scanner works in the installed app. You can paste a code into the seed box.');return}
 say('Starting the camera…');
 try{
  if(PKN){const p=await PKN.requestCamera();if(g!==gen)return;if(!p.granted){had=0;say(NOPERM);return}}
  const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
  if(g!==gen){s.getTracks().forEach(t=>t.stop());return}
  if(document.hidden){s.getTracks().forEach(t=>t.stop());resume=1;return}
  stream=s;vid.srcObject=s;await vid.play();if(g!==gen)return;
  had=1;box.classList.add('live');say('Point the camera at a Kings QR code.');look(g)}
 catch(e){if(g!==gen)return;stop();say(e&&e.name=='NotAllowedError'?NOPERM:'The camera is not available. Use Import image instead.')}}
function look(g){timer=setTimeout(async()=>{if(g!==gen)return;
 const W=vid.videoWidth,H=vid.videoHeight;
 if(W&&H&&!reading){const s=Math.min(W,H),o=Math.min(s,900);cv.width=cv.height=o;cv.getContext('2d').drawImage(vid,(W-s)/2,(H-s)/2,s,s,0,0,o,o);
  let t=null;try{t=await read()}catch(e){}
  if(g!==gen)return;if(t&&use(t))return}
 look(g)},220)}
function use(t){const c=QRP.extract(t);if(!c){say('That QR code is not a Kings puzzle.');return false}
 close();hap('soft');$('#sd').value=c;$('#go').click();return true}
function open(){had=0;resume=0;show('scan');start()}
function close(){stop();if(scr=='scan')show('setup')}

// ---- import a picture: the whole image first, then enlarged parts (the QR on a shared card sits low on the right) ----
const load=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no()};i.src=u});
const PARTS=[[0,0,1,1],[.45,.6,.55,.4],[0,.5,.6,.5],[.4,.5,.6,.5],[0,0,.6,.5],[.4,0,.6,.5],[.2,.2,.6,.6]];
async function fromPicture(f){const i=await load(f),W=i.naturalWidth,H=i.naturalHeight;let other=null;
 for(const[x,y,w,h]of PARTS){const sw=W*w,sh=H*h,k=Math.min(2,1600/Math.max(sw,sh));cv.width=Math.max(1,Math.round(sw*k));cv.height=Math.max(1,Math.round(sh*k));
  const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);c.drawImage(i,W*x,H*y,sw,sh,0,0,cv.width,cv.height);
  const t=await read();if(t){if(QRP.extract(t))return t;other=t}}
 return other}
$('#qrf').onchange=async e=>{const f=e.target.files&&e.target.files[0];if(!f||reading||scr!='scan')return;
 if(!can()){say('Reading a picture works in the installed app.');return}
 reading=1;stop();say('Reading the picture…');let t=null,m='No QR code found in that picture. Try a sharper or closer one.';
 try{t=await fromPicture(f)}catch(x){m='That picture could not be read.'}
 reading=0;if(scr!='scan')return;
 if(t){if(use(t))return;m='That QR code is not a Kings puzzle.'}
 if(had){await start();if(stream&&scr=='scan')say(m)}else say(m)};
$('#qim').onclick=()=>{$('#qrf').value='';$('#qrf').click()};
$('#qro').onclick=open;$('#qb').onclick=close;
// the camera is released whenever the app or this screen is left
document.addEventListener('visibilitychange',()=>{if(scr!='scan')return;if(document.hidden){if(stream){resume=1;stop()}}else if(resume){resume=0;start()}});
addEventListener('pagehide',stop);
return{open,close,stop}})();
const show0=show;show=function(n){if(n!='scan')SCAN.stop();show0(n)};
