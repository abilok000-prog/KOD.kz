"""KOD KZ garment mockups: builds silhouettes + fabric shading layers procedurally.

Output: public/garments/<view>.webp  (black/white alpha overlay laid on top of the flat colour + print)
        lib/garments.json            (silhouette paths, viewBox 1200x1200)
Run:    python3 tools/make_garments.py   (needs numpy, scipy, pillow)
"""
import json, re, sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom
from scipy.spatial import cKDTree

S = 1200
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")

def flatten(path):
    toks = re.findall(r"[MCLZ]|-?\d+\.?\d*", path); subs=[]; cur=[]; i=0; cmd=None
    def num(n):
        nonlocal i
        v=[float(t) for t in toks[i:i+n]]; i+=n; return v
    while i<len(toks):
        if toks[i] in "MCLZ": cmd=toks[i]; i+=1
        if cmd=="Z":
            subs.append(cur); cur=[]; continue
        if cmd=="M": cur=[tuple(num(2))]; cmd="L"
        elif cmd=="L": cur.append(tuple(num(2)))
        elif cmd=="C":
            p0=np.array(cur[-1]); a=np.array(num(6)).reshape(3,2)
            for t in np.linspace(0,1,41)[1:]:
                cur.append(tuple((1-t)**3*p0+3*(1-t)**2*t*a[0]+3*(1-t)*t*t*a[1]+t**3*a[2]))
    if cur: subs.append(cur)
    return subs

def mask(path, ss=2):
    im=np.zeros((S*ss,S*ss),bool)
    for sub in flatten(path):
        m=Image.new("1",(S*ss,S*ss)); ImageDraw.Draw(m).polygon([(x*ss,y*ss) for x,y in sub],fill=1)
        im^=np.array(m)
    return im.reshape(S,ss,S,ss).mean((1,3))

def mirror(segs):
    """segs: left half as [(x,y)] start + [("L",p)|("C",a,b,p)], from top centre to bottom centre."""
    fx=lambda p:(1200-p[0],p[1]); f=lambda p:f"{p[0]:g} {p[1]:g}"
    pts=[segs[0]]; d=f"M{f(segs[0])}"
    for s in segs[1:]:
        d+=s[0]+" ".join(f(p) for p in s[1:]); pts.append(s)
    ends=[segs[0]]+[s[-1] for s in segs[1:]]
    for k in range(len(segs)-1,0,-1):
        s=segs[k]; prev=ends[k-1]
        d+= "L"+f(fx(prev)) if s[0]=="L" else "C"+" ".join(f(fx(p)) for p in (s[2],s[1],prev))
    return d+"Z"

yy,xx=np.mgrid[0:S,0:S].astype(float)
Q=4; gy,gx=np.mgrid[0:S//Q,0:S//Q]*Q+Q/2; GRID=np.c_[gx.ravel(),gy.ravel()]

def ridge(pts,w0,w1,amp,profile="both"):
    """soft fold along a quadratic curve; width w0->w1, fades at `profile` ends"""
    p=[np.array(q,float) for q in pts]; t=np.linspace(0,1,160)[:,None]
    c=(1-t)**2*p[0]+2*(1-t)*t*p[1]+t*t*p[2] if len(p)==3 else (1-t)*p[0]+t*p[1]
    d,i=cKDTree(c).query(GRID); u=i/159; w=w0+(w1-w0)*u
    e=np.sin(np.pi*np.clip(u,0,1))**.7 if profile=="both" else (1-u)**.8
    return zoom((amp*e*np.exp(-d*d/(2*w*w))).reshape(S//Q,S//Q),Q,order=1)

def both(pts,*a,**k): return ridge(pts,*a,**k)+ridge([(1200-x+k.get("_",0),y) for x,y in pts],*a,**k)

def line(pts,w,amp):
    """narrow seam / groove, full resolution"""
    P=[]
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
        n=int(max(abs(x1-x0),abs(y1-y0)))+1; P+=list(zip(np.linspace(x0,x1,n),np.linspace(y0,y1,n)))
    P=np.array(P); x0,y0=np.maximum(P.min(0)-6*w-2,0).astype(int); x1,y1=np.minimum(P.max(0)+6*w+2,S).astype(int)
    sy,sx=np.mgrid[y0:y1,x0:x1]; d,_=cKDTree(P).query(np.c_[sx.ravel(),sy.ravel()])
    o=np.zeros((S,S)); o[y0:y1,x0:x1]=(amp*np.exp(-d*d/(2*w*w))).reshape(sy.shape); return o

def curve(path): return flatten(path)[0]
def flip(pts): return [(1200-x,y) for x,y in pts]
def seam(pts,w=1.6,amp=-2.2,sym=True): return line(pts,w,amp)+(line(flip(pts),w,amp) if sym else 0)

rng=np.random.default_rng(7)
def organic(amp,sx,sy): 
    n=gaussian_filter(rng.standard_normal((S//Q,S//Q)),(sy/Q,sx/Q)); n/=n.std(); return zoom(n*amp,Q,order=1)

def render(name,sil,H,dark=None,edge=26,puff=20,light=(-.42,-.62,1.0),grain=.004):
    m=mask(sil); inside=m>.5; d=distance_transform_edt(inside)
    H=H+puff*(1-np.exp(-d/edge)); H=gaussian_filter(H,1.1)
    dy,dx=np.gradient(H); L=np.array(light)/np.linalg.norm(light)
    n=np.sqrt(dx*dx+dy*dy+1); lam=(-dx*L[0]-dy*L[1]+L[2])/n; s=(lam-L[2])
    s=np.where(s>0,s*.62,s*1.05)
    s-= .20*np.exp(-d/9)+.10*np.exp(-d/60)              # contact darkening at the edge
    s+= .05*(1-yy/S)-.03                                # light falls off to the hem
    if dark is not None: s-=dark
    s+=rng.standard_normal((S,S))*grain
    s=gaussian_filter(s,.6); a=np.clip(np.abs(s)-.006,0,.86)*(m>0)
    rgba=np.zeros((S,S,4),np.uint8); rgba[...,:3]=(s>0)[...,None]*255; rgba[...,3]=(a*255*np.clip(m*1.0,0,1)).astype(np.uint8)
    Image.fromarray(rgba).save(f"{ROOT}/public/garments/{name}.webp",quality=60,alpha_quality=95,method=6)
    return m

out={}
# ---------------------------------------------------------------- T-shirt
tee_l=[(600,128),("C",(560,128),(520,122),(490,108)),("C",(440,134),(385,146),(335,166)),
 ("C",(262,196),(215,250),(180,315)),("L",(78,488)),("C",(72,500),(74,508),(84,514)),("L",(214,590)),
 ("C",(226,596),(234,594),(240,584)),("L",(292,492)),("C",(300,680),(290,880),(284,1068)),
 ("C",(284,1084),(290,1090),(304,1092)),("C",(400,1100),(500,1103),(600,1103))]
tee=mirror(tee_l)
sleeve=curve("M338 166C300 270 288 380 292 492")
def tee_folds():
    H=both([(296,470),(360,560),(470,600)],10,34,13,"one")+both([(296,440),(370,470),(450,440)],9,28,10,"one")
    H+=both([(300,520),(330,690),(390,840)],12,36,11,"one")+both([(285,430),(235,400),(200,330)],8,26,9,"one")
    H+=both([(270,470),(205,470),(150,430)],8,24,9,"one")
    H+=ridge([(400,720),(430,900),(400,1080)],26,34,8)+ridge([(700,650),(760,860),(735,1090)],24,40,9)
    H+=ridge([(560,800),(600,950),(575,1090)],22,34,6)+ridge([(820,800),(800,950),(850,1090)],18,28,7)
    H+=ridge([(330,900),(500,960),(640,930)],20,30,5)
    H+=both([(480,170),(430,260),(440,360)],12,30,6,"one")
    H+=organic(3.4,46,120)+organic(.5,14,30)
    H+=seam(sleeve,2.2,-4)+seam([(x+5,y) for x,y in sleeve],2.5,2)
    H+=seam(curve("M96 462L254 556"),1.2,-1.6)+seam(curve("M286 1070C400 1078 500 1081 600 1081"),1.2,-1.8)
    return H
fc="M490 108C500 190 540 236 600 236C660 236 700 190 710 108"      # front collar opening
fo="M458 124C472 222 528 268 600 268C672 268 728 222 742 124"      # collar outer seam
H=tee_folds(); H+=line(curve(fc),2,-5)+line(curve(fo),1.6,-3)+line(curve("M474 116C486 206 534 252 600 252C666 252 714 206 726 116"),7,4)
neck=mask("M490 108C500 190 540 236 600 236C660 236 700 190 710 108C680 122 640 128 600 128Z")
back_rib=line(curve("M492 134C530 152 670 152 708 134"),1.6,.16)
render("tee-front",tee,H*(1-neck),neck*(.34+.18*np.clip((236-yy)/110,0,1))+neck*back_rib)
H=tee_folds()[:, ::-1]; H+=line(curve("M462 122C520 160 680 160 738 122"),1.6,-3)+line(curve("M476 114C530 146 670 146 724 114"),7,4)
H+=ridge([(420,210),(600,250),(780,210)],16,16,4)
render("tee-back",tee,H)
out["tee"]=tee

# ---------------------------------------------------------------- Hoodie
hood_l=[(600,40),("C",(520,40),(462,84),(448,150)),("C",(440,190),(436,214),(424,232)),("C",(380,252),(342,262),(312,280)),
 ("C",(250,316),(222,400),(200,500)),("L",(104,934)),("L",(92,1012)),("C",(90,1026),(94,1032),(104,1035)),("L",(196,1056)),
 ("C",(208,1059),(214,1054),(217,1044)),("L",(236,960)),("L",(312,620)),("C",(318,740),(312,880),(306,1010)),
 ("L",(314,1096)),("C",(315,1108),(322,1112),(334,1113)),("C",(420,1119),(510,1121),(600,1121))]
hood=mirror(hood_l)
rag=curve("M326 274C318 400 306 520 312 620")
def rib(m,period,ang=0): return m*1.5*np.sin(2*np.pi*(xx*np.cos(ang)+yy*np.sin(ang))/period)
def hoodie_folds():
    H=both([(314,600),(400,660),(500,650)],12,36,13,"one")+both([(314,640),(350,800),(400,930)],12,36,12,"one")
    H+=both([(300,560),(260,500),(262,400)],10,28,11,"one")+both([(290,640),(230,620),(190,640)],10,24,12,"one")
    H+=both([(262,760),(205,740),(160,770)],14,26,12)+both([(232,860),(185,835),(130,870)],14,24,12)+both([(220,930),(170,905),(118,940)],12,20,11)
    H+=ridge([(420,960),(440,1000),(410,1045)],18,30,7)+ridge([(760,950),(740,1000),(775,1045)],18,30,8)+ridge([(590,985),(610,1010),(600,1045)],18,28,6)
    H+=ridge([(700,420),(740,560),(700,700)],26,40,7)+ridge([(470,460),(440,560),(480,700)],24,36,6)
    H+=organic(3.4,46,90)+organic(.6,16,28)
    H+=seam(rag,2.4,-5)+seam([(x+7,y) for x,y in rag],2.8,2.5)
    hem=mask("M306 1034C420 1046 780 1046 894 1034L886 1121L314 1121Z"); H+=rib(hem,9)
    H+=line(curve("M306 1034C420 1046 780 1046 894 1034"),2.2,-5)
    for a,p in((.22,"M100 950L236 978L214 1062L88 1036Z"),(-.22,"M1100 950L964 978L986 1062L1112 1036Z")): H+=rib(mask(p),8,a)
    H+=seam(curve("M101 950L235 978"),2.2,-5)
    return H
H=hoodie_folds()
opening="M600 92C545 92 512 130 506 190C502 250 540 300 600 330C660 300 698 250 694 190C688 130 655 92 600 92Z"
hoodshape="M600 40C520 40 462 84 448 150C440 190 436 214 424 232C470 300 540 345 600 356C660 345 730 300 776 232C764 214 760 190 752 150C738 84 680 40 600 40Z"
o=mask(opening); hs=mask(hoodshape)
dh=distance_transform_edt(hs>.5); H=H*(1-hs)+hs*(16*(1-np.exp(-dh/18))+organic(1.6,16,26))
H+=line(curve(opening),3,-7)+line(curve("M600 74C532 74 494 122 488 186C484 262 530 318 600 350C670 318 716 262 712 186C706 122 668 74 600 74"),1.4,-2.2)
H+=both([(462,150),(470,220),(520,300)],10,18,6)
H+=line(curve("M424 232C470 300 540 345 600 356C660 345 730 300 776 232"),3,-7)
pocket=curve("M420 756L780 756C800 830 834 880 850 906L850 1036M350 1036L350 906C366 880 400 830 420 756")
pk="M420 752L780 752C800 830 834 880 850 906L850 1036L350 1036L350 906C366 880 400 830 420 752Z"
pm=mask(pk); H+=gaussian_filter(pm,3)*5
H+=line(curve("M420 754L780 754"),1.8,-4)+line(curve("M420 754C400 830 366 880 350 906L350 1036"),2.4,-6)+line(flip(curve("M420 754C400 830 366 880 350 906L350 1036")),2.4,-6)
H+=line(flip(curve("M432 766C414 836 380 886 364 910")),1.2,-2)+line(curve("M432 766C414 836 380 886 364 910"),1.2,-2)
cords=[curve("M548 322C540 380 552 430 544 506"),curve("M652 322C662 390 648 440 660 526")]
dk=o*(.50+.22*np.clip((300-yy)/200,0,1))
for c in cords: H+=line(c,4.2,11); dk=dk+line([(x+7,y+4) for x,y in c],4,.22)
for c in cords: H+=line(c[-6:],5.5,8)
render("hoodie-front",hood,H*(1-o)+o*organic(1.5,20,40),dk)
H=hoodie_folds()[:, ::-1]
hb="M600 40C520 40 462 84 448 150C440 190 436 214 424 232C440 300 520 326 600 326C680 326 760 300 776 232C764 214 760 190 752 150C738 84 680 40 600 40Z"
hs=mask(hb); dh=distance_transform_edt(hs>.5); H=H*(1-hs)+hs*(22*(1-np.exp(-dh/26))+organic(2,20,34))
H+=line(curve("M600 42C604 130 596 230 600 326"),1.8,-4)+both([(470,170),(500,260),(580,296)],14,24,8)
H+=line(curve("M424 232C440 300 520 326 600 326C680 326 760 300 776 232"),3,-8)
render("hoodie-back",hood,H,gaussian_filter(np.roll(hs,14,0),9)*(1-hs)*.30)
out["hoodie"]=hood

# ---------------------------------------------------------------- Tote
bag="M338 474C336 462 342 456 354 456L430 454C430 250 470 74 600 74C730 74 770 250 770 454L846 456C858 456 864 462 862 474C872 680 876 880 878 1066C878 1086 870 1096 850 1097C700 1105 500 1105 350 1097C330 1096 322 1086 322 1066C324 880 328 680 338 474Z"
hole="M472 453C472 262 504 116 600 116C696 116 728 262 728 453C640 450 560 450 472 453Z"
tote=bag+hole
def tote_folds():
    body=np.clip((yy-450)/20,0,1)
    H=ridge([(452,470),(420,700),(380,900)],12,46,12,"one")+ridge([(748,470),(790,680),(800,900)],12,46,12,"one")
    H+=ridge([(460,470),(560,640),(700,760)],12,40,8,"one")+ridge([(740,470),(640,620),(560,700)],12,38,7,"one")
    H+=ridge([(350,1070),(480,980),(620,1000)],14,40,9,"one")+ridge([(850,1070),(740,1010),(650,1030)],14,36,8,"one")
    H+=ridge([(560,720),(590,900),(540,1060)],26,40,6)+organic(3.0,60,100)+organic(.35,14,20)
    H=H*body
    top="M340 492C500 486 700 486 860 492"
    H+=line(curve(top),1.3,-2.6)+line(curve("M338 458C500 451 700 451 862 458"),2,-3)
    for x in(430,728):
        for q in(((x,456),(x,506)),((x+42,456),(x+42,506)),((x,506),(x+42,506)),((x+4,498),(x+38,462)),((x+4,462),(x+38,498))): H+=line(q,1.1,-2)
    H+=line(curve("M436 454C436 254 476 82 600 82C724 82 764 254 764 454"),1,-1.6)+line(curve("M466 454C466 260 500 110 600 110C700 110 734 260 734 454"),1,-1.6)
    return H
weave=.018*np.sin(2*np.pi*xx/3)*np.sin(2*np.pi*yy/3)
for v in("front","back"):
    H=tote_folds(); H=H if v=="front" else H[:, ::-1]
    render("tote-"+v,tote,H,weave,edge=16,puff=12,grain=.006)
out["tote"]=tote
json.dump(out,open(f"{ROOT}/lib/garments.json","w"),indent=1)

if "--sheet" in sys.argv:
    cols=[(22,22,26),(244,244,246),(91,33,230)]; sheet=Image.new("RGB",(6*400,3*400),(225,225,230))
    for r,c in enumerate(cols):
        for k,v in enumerate(["tee-front","tee-back","hoodie-front","hoodie-back","tote-front","tote-back"]):
            m=mask(out[v.split("-")[0]]); im=Image.new("RGB",(S,S),(225,225,230)); im.paste(Image.new("RGB",(S,S),c),(0,0),Image.fromarray((m*255).astype("uint8")))
            ov=Image.open(f"{ROOT}/public/garments/{v}.webp"); im.paste(ov.convert("RGB"),(0,0),ov.getchannel("A")); sheet.paste(im.resize((400,400),Image.LANCZOS),(k*400,r*400))
    sheet.save(sys.argv[-1])
