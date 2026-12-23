# decode QR matrices with OpenCV and compare with the payload (exit 0 ok, 1 mismatch, 2 OpenCV missing)
import json,sys
try:
    import cv2, numpy as np
except Exception:
    sys.exit(2)
cases=json.load(open(sys.argv[1])); bad=0
for c in cases:
    m=np.array(c['m'],dtype=np.uint8); n=m.shape[0]
    for scale in (4,6,10):
        img=np.pad(1-m,4,constant_values=1)*255   # 4-module quiet zone, dark=0
        img=np.kron(img,np.ones((scale,scale),dtype=np.uint8)).astype(np.uint8)
        txt,pts,_=cv2.QRCodeDetector().detectAndDecode(img)
        if txt!=c['code']:
            bad+=1; print('MISMATCH n=%d scale=%d got=%r'%(n,scale,txt[:40]))
print('OpenCV decoded %d/%d QR codes (3 scales each) exactly'%(len(cases)*3-bad,len(cases)*3))
sys.exit(1 if bad else 0)
