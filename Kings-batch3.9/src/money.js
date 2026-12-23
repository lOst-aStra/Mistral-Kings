
// ================= Money (Batch 3): ads, hint/checkpoint limits, Remove ads. Appended after app.js by build.js =================
const ADTEST=true; // true = Google TEST ads. Set false only for the release build.
const UNITS=ADTEST?{inter:'ca-app-pub-3940256099942544/1033173712',hint:'ca-app-pub-3940256099942544/5224354917',cp:'ca-app-pub-3940256099942544/5224354917'}
:{inter:'ca-app-pub-7807245061346738/8811807359',hint:'ca-app-pub-7807245061346738/2646175055',cp:'ca-app-pub-7807245061346738/9470282903'};
const PRO_ID='remove_ads',PAD=plug('AdMob'),PIAP=plug('NativePurchases');
let MS=Object.assign({hints:3,day:'',used:0,runs:0,n:0,cpd:[]},ld('money'));delete MS.pro;   // the entitlement now lives in its own key, `ent`
let EN=Object.assign({v:0,ok:0,neg:0},ld('ent'));const isPro=()=>!!EN.v;
const msv=()=>sv('money',MS);MS.runs++;msv();
let adReady=0,adBusy=0,adAt=Date.now(),interOk=0,privacyBtn=0,price='';
const dayLeft=()=>{if(MS.day!=today()){MS.day=today();MS.used=0;msv()}return 20-MS.used};

// ---- consent (UMP) and loading ----
async function adSetup(){if(!PAD||isPro()||adReady)return;try{await PAD.initialize({initializeForTesting:ADTEST});
 let c;try{c=await PAD.requestConsentInfo();if(!c.canRequestAds&&c.isConsentFormAvailable)c=await PAD.showConsentForm();
 privacyBtn=c.privacyOptionsRequirementStatus=='REQUIRED';if(c.canRequestAds===false)return}catch(e){if(!ADTEST)return}
 adReady=1;loadInter()}catch(e){}}
async function loadInter(){interOk=0;if(!adReady||isPro())return;try{await PAD.prepareInterstitial({adId:UNITS.inter});interOk=1}catch(e){}}
// resolves when the ad closes (or fails); true = reward earned / ad shown
function adRun(show,done,fail,reward){return new Promise(async res=>{const hs=[];let got=!reward,end=0;
 const fin=v=>{if(end)return;end=1;hs.forEach(h=>h&&h.remove&&h.remove());res(v)};
 try{if(reward)hs.push(await PAD.addListener(reward,()=>{got=true}));
 hs.push(await PAD.addListener(done,()=>setTimeout(()=>fin(got),300)),await PAD.addListener(fail,()=>fin(false)));await show()}catch(e){fin(false)}})}

// ---- full-screen ad: after a solve or a quit, when 3 solves OR 3 minutes have passed. Never in the first session ----
async function inter(next){if(adBusy)return;
 if(!isPro()&&MS.runs>1&&interOk&&(MS.n>=3||Date.now()-adAt>=18e4)){adBusy=1;
  if(await adRun(()=>PAD.showInterstitial(),'interstitialAdDismissed','interstitialAdFailedToShow')){MS.n=0;adAt=Date.now();msv()}
  adBusy=0;loadInter()}
 next&&next()}

// ---- rewarded ad ----
async function watch(unit,grant){if(adBusy)return;adBusy=1;mo('<h2>Loading ad…</h2><p>The clock is stopped.</p>',[]);let ok=false;
 try{await adSetup();if(adReady){await PAD.prepareRewardVideoAd({adId:unit});
  ok=await adRun(()=>PAD.showRewardVideoAd(),'onRewardedVideoAdDismissed','onRewardedVideoAdFailedToShow','onRewardedVideoAdReward')}}catch(e){}
 adBusy=0;clo();ok?grant():toast('No reward. Check your connection and try again.')}
const offer=(title,text,unit,grant)=>mo('<h2>'+title+'</h2><p>'+text+'</p>',[['Watch ad',()=>watch(unit,grant),1],['Remove ads',shop],['Cancel']]);

// ---- hints (limits apply only in the installed app) ----
const bkey=()=>code()+'|'+S.kg.join('')+S.md.join(''),hintBtn=$('#hi'),freeHint=hintBtn.onclick;
let paidKey='';
const hintShow=()=>{paidKey=bkey();freeHint()};
hintBtn.onclick=()=>{if(!S||S.done)return;if(!NAT||paidKey==bkey())return freeHint();
 if(isPro()){if(dayLeft()<1)return toast('Today’s 20 hints are used. 20 more tomorrow.');MS.used++;msv();return hintShow()}
 if(MS.hints>0){MS.hints--;msv();return hintShow()}
 const at=bkey();offer('Need a hint?','Watch a short ad to get 1 hint.',UNITS.hint,()=>{
  if(S&&!S.done&&scr=='game'&&bkey()==at)hintShow();else{MS.hints++;msv();toast('1 hint saved for later')}})};

// ---- checkpoints: first save in each puzzle is free ----
const cpSave=m=>{S.cp=cpSnap();if(!MS.cpd.includes(code())){MS.cpd=[...MS.cpd,code()].slice(-30);msv()}snd('hint');vib(15);paint();sav();toast(m)};
$('#cpb').onclick=()=>{if(!S||S.done)return;const free=!NAT||isPro(),used=MS.cpd.includes(code()),p=S;
 const more=m=>free?cpSave(m):offer('New checkpoint','Your free checkpoint for this puzzle is used. Watch a short ad to save another.',UNITS.cp,()=>{if(S===p&&!S.done){cpSave(m)}});
 if(!S.cp)return used?more('Checkpoint saved'):cpSave('Checkpoint saved. Tap it again to go back.');
 mo('<h2>Checkpoint</h2><p>Going back counts as one Undo step, so nothing is lost.</p>',[['Go back to checkpoint',cpBack,1],[free?'Replace it with now':'Replace it (watch ad)',()=>more('Checkpoint replaced')],['Cancel']])};

// ---- hooks into existing screens ----
const paint0=paint;paint=function(){paint0();$('#hi span').textContent=!NAT?'Hint':isPro()?'Hint ('+Math.max(0,dayLeft())+')':MS.hints?'Hint ('+MS.hints+')':'Hint (ad)'};
const win0=winScreen;winScreen=function(nb){if(!S.demo&&!S.mcnt){S.mcnt=1;MS.n++;MS.cpd=MS.cpd.filter(c=>c!=code());msv()}win0(nb)};
['#wnx','#wrp','#bw'].forEach(id=>{const b=$(id),f=b.onclick;b.onclick=()=>S&&S.demo?f():inter(f)});   // an ad can only follow leaving the win screen, never the board
pause=function(){if(S&&S.done)return;mo('<h2>Paused</h2><p>Take your time. The clock is stopped.</p>',[['Resume',0,1],['Settings',()=>settingsScreen('game')],
 ['Quit to home',()=>mo('<h2>Quit to home?</h2><p>Your progress is saved.</p>',[['Quit',()=>{const played=S&&S.go;home();played&&inter()},1],['Stay']])]])};
$('#mn').onclick=()=>pause();

// ---- Remove ads. Google Play is the source of truth: the phone only keeps the last answer (key `ent`). See entitlement.js for the rules. ----
const ENTM=ENT.make({plug:PIAP,load:()=>EN,save:e=>{EN=e;sv('ent',EN)},now:()=>Date.now(),onChange:e=>setPro()});
function setPro(){homeBuy.style.display=NAT&&!isPro()?'':'none';if(scr=='settings')rows($('#sbody'));if(scr=='game'&&S)paint()}
const note=(t,m)=>mo('<h2>'+t+'</h2><p>'+m+'</p>',[['OK',0,1]]);
async function buy(){mo('<h2>Remove ads</h2><p>Waiting for Google Play…</p>',[]);const o=await ENTM.buy();clo();note(o.why=='owned'?'Thank you':'Remove ads',o.msg)}
async function restore(){mo('<h2>Restore purchases</h2><p>Checking with Google Play…</p>',[]);const o=await ENTM.restore();clo();note('Restore purchases',o.msg)}
async function shop(){if(!price&&PIAP)try{const{products}=await PIAP.getProducts({productIdentifiers:[PRO_ID],productType:'inapp'});price=products[0]?.priceString||''}catch(e){}
 mo('<h2>Remove ads</h2><p>One-time purchase, not a subscription.</p><p><b>No ads at all</b><br><b>Unlimited checkpoints</b><br><b>20 free hints every day</b><br><small>Unused hints do not carry over.</small></p>',
 [[price?'Buy for '+price:'Buy',buy,1],['Restore purchases',restore],['Not now']])}
const homeBuy=E('button','b sm','Remove ads');homeBuy.onclick=shop;$('#home .acts').append(homeBuy);homeBuy.style.display=NAT&&!isPro()?'':'none';
// Settings > Purchases: Remove ads and Restore side by side
purDraw=function(){const c=document.getElementById('pur');if(!c)return;c.innerHTML='';if(!NAT)return;const add=(t,f,w)=>{const b=E('button','b tile'+(w?' w2':''),t);b.onclick=f;c.append(b)};
 c.append(E('div','lbl','Purchases'));if(isPro())c.append(E('div','li','<span>Ads removed</span><b>20 hints a day</b>'));else add('Remove ads',shop);
 add('Restore purchases',restore,isPro());if(privacyBtn&&!isPro())add('Ad privacy choices',()=>PAD.showPrivacyOptionsForm().catch(()=>toast('Not available right now')),1)};

// start, and every time the app comes back to the front: ask Google Play (this also acknowledges any paid-but-unacknowledged purchase)
if(NAT){setTimeout(async()=>{await ENTM.check();adSetup()},1200);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!adBusy)ENTM.check()})}
