# Browser smoke test (Chromium, headless). Checks what a Node test cannot: that the built page starts without errors, that
# Settings fits in landscape without scrolling, that the win sequence plays and cleans up, that the share PNG carries a QR
# that OpenCV decodes to the exact full-board code, that backup/restore and Remove-ads restore work through mocked native plugins,
# and that a schema-4 phone migrates. It does NOT test real Android, real Play Billing, real ads, haptics or the share sheet.
# Needs: pip install playwright opencv-python-headless numpy ; a Chromium for Playwright ; dist/index.html (node build.js --no-fonts is fine).
import sys,os,json,base64,threading,http.server,socketserver,functools
try:
    from playwright.sync_api import sync_playwright
    import cv2
except Exception as e:
    print('browser-smoke: missing dependency ('+str(e)+')'); sys.exit(2)
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); DIST=os.path.join(ROOT,'dist')
if not os.path.exists(os.path.join(DIST,'index.html')): print('browser-smoke: dist/index.html missing (run node build.js first)'); sys.exit(2)
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=DIST)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=socketserver.TCPServer(('127.0.0.1',0),lambda *a,**k:Q(*a,directory=DIST,**k)); PORT=srv.server_address[1]; threading.Thread(target=srv.serve_forever,daemon=True).start()
URL='http://127.0.0.1:%d/index.html'%PORT
fails=[];n=[0]
def ok(c,m):
    n[0]+=1
    if not c: fails.append(m); print('  FAIL: '+m)
MOCK="""window.__calls=[];window.__files={};window.__purch=[];
window.Capacitor={isNativePlatform:()=>true,Plugins:{NativePurchases:{isBillingSupported:async()=>({isBillingSupported:true}),getPurchases:async()=>({purchases:window.__purch}),restorePurchases:async()=>{},purchaseProduct:async()=>{},getProducts:async()=>({products:[]}),acknowledgePurchase:async a=>{__calls.push(['ack',a])}},
Haptics:{impact:async()=>{},notification:async()=>{},vibrate:async()=>{}},Filesystem:{writeFile:async o=>{__files[o.path]=o},getUri:async o=>({uri:'file:///cache/'+o.path})},Share:{share:async o=>{__calls.push(['share',o.url||o.text])}}}};"""
def sess(p,w,h,state=None,mock=False):
    b=p.chromium.launch();ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True);pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'sw.js' not in m.text and '404' not in m.text else None)
    if state: pg.add_init_script("if(!localStorage.getItem('__i')){localStorage.setItem('__i','1');var S=%s;for(var k in S)localStorage.setItem(k,typeof S[k]=='string'?S[k]:JSON.stringify(S[k]))}"%json.dumps(state))
    if mock: pg.add_init_script(MOCK)
    return b,pg,errs
WIN="(()=>{const sol=dfs(S.N,S.reg,-1,-1,null);S.kg=Array(S.N*S.N).fill(0);sol.forEach((c,y)=>S.kg[y*S.N+c]=1);S.go=1;S.t=252000;gchg()})()"
BASE={'htp_seen':'1','set':{'th':'sys','err':1,'auto':1,'hap':1,'snd':0,'side':'r','tm':0,'cb':1}}
with sync_playwright() as p:
    # 1. start, patterns, win sequence, cleanup (portrait)
    b,pg,errs=sess(p,360,800,BASE,True);pg.goto(URL);pg.wait_for_timeout(1800)
    pg.evaluate("nextPuzzle(8,'M')");pg.wait_for_timeout(1500)
    ok(pg.evaluate("document.querySelectorAll('#bd svg.pat path.rg').length")==8,'colour layer has one path per region')
    ok(pg.evaluate("document.querySelector('#bd svg.pat').getAttribute('viewBox')").split()[2]==str(pg.evaluate("document.querySelector('#bd').clientWidth")),'colour layer is drawn in whole board pixels')
    pg.evaluate(WIN);pg.wait_for_timeout(3400)
    ok(pg.evaluate("document.querySelector('#win').classList.contains('up')"),'completion card is up after the sequence')
    ok(pg.evaluate("document.querySelector('#bd').className.includes('vic')&&document.querySelectorAll('#bd .c.kr').length==S.N"),'every crown got its gold ring')
    ok(pg.evaluate("!document.querySelector('canvas.mt')&&!document.querySelector('.sheen')&&VR==null"),'motes canvas and sheen are gone after the sequence')
    pg.click('#bw');pg.wait_for_timeout(500)
    ok(pg.evaluate("!document.querySelector('#bd').className.includes('vic')&&!document.querySelector('#win').classList.contains('up')"),'leaving the win screen removes every win class')
    # skip: tap during the sequence jumps to the end state with nothing left running
    pg.evaluate("nextPuzzle(6,'E')");pg.wait_for_timeout(1500);pg.evaluate(WIN);pg.wait_for_timeout(700);pg.mouse.click(180,200);pg.wait_for_timeout(500)
    ok(pg.evaluate("document.querySelector('#win').classList.contains('up')&&VR==null"),'a tap skips straight to the card and cancels the timers')
    ok(not errs,'no page errors in portrait run: %s'%errs[:2]);b.close()
    # 2. landscape settings, purchases visible, no scrolling
    b,pg,errs=sess(p,800,360,BASE,True);pg.goto(URL);pg.wait_for_timeout(1800);pg.evaluate("settingsScreen('home')");pg.wait_for_timeout(600)
    ok(pg.evaluate("(()=>{const s=document.querySelector('#settings');return s.scrollHeight<=s.clientHeight+1})()"),'landscape Settings does not scroll')
    ok(pg.evaluate("[...document.querySelectorAll('#sbody .sec')].every(e=>e.getBoundingClientRect().bottom<=innerHeight)"),'all three Settings columns end inside the screen')
    txt=pg.evaluate("document.getElementById('pur').innerText");ok('Remove ads' in txt and 'Restore purchases' in txt,'Remove ads and Restore are both in Settings')
    pg.evaluate("window.__purch=[{productIdentifier:'remove_ads',purchaseState:'1',isAcknowledged:False if False else false,purchaseToken:'T'}]".replace('False if False else ',''))
    pg.get_by_text('Restore purchases').click();pg.wait_for_timeout(900)
    ok(json.loads(pg.evaluate("localStorage.getItem('ent')"))['v']==1,'restore grants the entitlement');ok(pg.evaluate("__calls.some(c=>c[0]=='ack')"),'unacknowledged purchase gets acknowledged')
    pg.get_by_text('OK').click()
    # backup round trip
    pg.evaluate("(()=>{ZS.n=5;sv('stats',ZS)})()");pg.get_by_text('Back up').click();pg.wait_for_timeout(600)
    name=list(pg.evaluate("Object.keys(__files)"))[0];txt=pg.evaluate("(n)=>__files[n].data",name);d=json.loads(txt)['data']
    ok('stats' in d and 'ent' not in d and 'money' not in d,'backup holds progress but never the purchase');open(os.path.join(DIST,'bk-test.json'),'w').write(txt)
    pg.evaluate("(()=>{ZS.n=99;sv('stats',ZS)})()");pg.set_input_files('#bkf',os.path.join(DIST,'bk-test.json'));pg.wait_for_timeout(600)
    ok('Restore this backup' in pg.evaluate("document.querySelector('#ov').innerText"),'restore shows a summary first');pg.get_by_role('button',name='Restore',exact=True).click();pg.wait_for_timeout(1800)
    ok(json.loads(pg.evaluate("localStorage.getItem('stats')"))['n']==5,'restore replaced the stats');ok(json.loads(pg.evaluate("localStorage.getItem('ent')"))['v']==1,'restore left the purchase alone')
    os.remove(os.path.join(DIST,'bk-test.json'));ok(not errs,'no page errors in landscape run: %s'%errs[:2]);b.close()
    # 3. share picture + QR
    b,pg,errs=sess(p,360,800,BASE,True);pg.goto(URL);pg.wait_for_timeout(1800);pg.evaluate("nextPuzzle(10,'H')");pg.wait_for_timeout(2500);pg.evaluate(WIN);pg.wait_for_timeout(3300)
    pg.click('#wsh');pg.wait_for_timeout(2500);name=list(pg.evaluate("Object.keys(__files)"))[0];open('/tmp/_share.png','wb').write(base64.b64decode(pg.evaluate("(n)=>__files[n].data",name)))
    im=cv2.imread('/tmp/_share.png');ok(im is not None and im.shape[:2]==(1350,1080),'share picture is 1080x1350')
    want=pg.evaluate("QRP.pack({N:S.N,D:S.D,seed:S.seed,reg:S.reg,pm:S.pm})");got,_,_=cv2.QRCodeDetector().detectAndDecode(im);ok(got==want,'OpenCV decodes the picture\'s QR to the full-board code')
    ok(pg.evaluate("__calls.some(c=>c[0]=='share'&&String(c[1]).endsWith('.png'))"),'the picture is handed to the share sheet');os.remove('/tmp/_share.png');ok(not errs,'no page errors in share run: %s'%errs[:2]);b.close()
    # 4. schema-4 phone migrates, saved game resumes
    P=json.load(open(os.path.join(ROOT,'src','packs.json')));sd,r,pm=P['pk']['6-M'][3].split(':')
    game={'N':6,'D':'M','seed':sd,'reg':[int(c,16) for c in r],'pm':[int(c,16) for c in pm],'kg':[1 if i==2 else 0 for i in range(36)],'md':[0]*36,'h':[],'t':41000,'go':1,'hu':0,'cp':None,'pk':{'k':'6-M','i':3},'dy':None}
    b,pg,errs=sess(p,360,800,{'schema':'4','htp_seen':'1','stats':{'n':7,'b':{},'tt':1,'tc':7,'nh':5,'sk':{'c':0,'b':0,'l':''}},'prog':{'6-M':{'n':3}},'game':game,'money':{'hints':2,'pro':1,'runs':4,'n':2,'cpd':[],'day':'','used':0},'other_key':'keep'});pg.goto(URL);pg.wait_for_timeout(1800)
    g=lambda k:pg.evaluate("k=>localStorage.getItem(k)",k)
    ok(g('schema')=='5' and json.loads(g('ent'))['v']==1 and g('other_key')=='keep','schema 5, entitlement migrated from money.pro, unknown key kept');ok(len(json.loads(g('seen'))['6'])==48,'ledger rebuilt from pack progress')
    pg.click('#co');pg.wait_for_timeout(700);ok(pg.evaluate("S.kg.reduce((a,b)=>a+b,0)")==1,'saved game resumes with its king');ok(not errs,'no page errors in migration run: %s'%errs[:2]);b.close()
print('%s browser-smoke  (%d checks%s)'%('FAILED' if fails else 'PASS  ',n[0],', %d failed'%len(fails) if fails else ''));sys.exit(1 if fails else 0)
