"""
FR-1664: the civilians at work, six frames each, cut from the pack's own standing pictures (the pack is not changed).
Elbows are found from shoulder and hand and always hang below them; the fists are the farmer's own. Look at every frame
close up before changing a pose. Needs numpy, Pillow and opencv. Run: python3 scripts/worker-sprites/men.py
Writes public/assets/map-atlases/work-<civilian>.webp, a strip of six 160 px frames.
"""
from rig import *

def tone(im,box):
    a=np.array(im.crop([v*S for v in box])).reshape(-1,4);a=a[(a[:,3]>250)&(a[:,:3].sum(1)>200)];return tuple(int(v) for v in np.median(a[:,:3],0))
def outlined(im,w=1.5):
    import cv2
    a=np.array(im);m=cv2.dilate((a[...,3]>120).astype('uint8'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(w*S)*2+1,)*2))
    o=np.zeros_like(a);o[m>0]=INK;o=Image.fromarray(o);o.alpha_composite(im);return o
def farmfist():
    im=load('farmer')
    P=[(156,95),(157,91.5),(161,90.5),(168,91.5),(170.5,97),(170,105),(166,109),(159,109),(156,103)]
    return outlined(cut(im,P))
FIST=farmfist();FC=(163,99.5)
def hand(o,p,ang,k=1.0):
    """the farmer's own fist, closed round a handle lying at `ang`"""
    f=FIST
    o.alpha_composite(rot(f,ang+88,FC,(p[0]-FC[0],p[1]-FC[1])))
def seg(L,a,b,w1,w2,col,g):
    d=ImageDraw.Draw(L);t=math.atan2(b[1]-a[1],b[0]-a[0]);n=(-math.sin(t),math.cos(t))
    A,B=w1/2+g,w2/2+g
    d.polygon(sc([(a[0]+n[0]*A,a[1]+n[1]*A),(b[0]+n[0]*B,b[1]+n[1]*B),(b[0]-n[0]*B,b[1]-n[1]*B),(a[0]-n[0]*A,a[1]-n[1]*A)]),fill=col)
def dot(L,p,r,col): ImageDraw.Draw(L).ellipse([(p[0]-r)*S,(p[1]-r)*S,(p[0]+r)*S,(p[1]+r)*S],fill=col)
def limb2(o,a,e,h,col,long,dim=1.0,blend=None):
    """shoulder a, elbow e, wrist h; a rolled sleeve ends below the elbow, a long one at the wrist"""
    c=tuple(int(v*dim) for v in col);sk=tuple(int(v*dim) for v in (230,177,126))
    D=lambda q,f:tuple(int(v*f) for v in q)+(255,)
    L=new()
    lw=(24,18,17,13) if long else (23,19,13,10)
    # forearm
    F=new()
    fc=c if long else sk
    seg(F,e,h,lw[2],lw[3],INK,1.8);dot(F,e,lw[2]/2+1.8,INK)
    seg(F,e,h,lw[2],lw[3],D(fc,.8),0);dot(F,e,lw[2]/2,D(fc,.8))
    m=lambda p,q:(p[0]+q[0],p[1]+q[1])
    seg(F,m(e,(-.4,-1.4)),m(h,(-.4,-1.2)),lw[2]-3,lw[3]-3,D(fc,1),0)
    U=new()
    seg(U,a,e,lw[0],lw[1],INK,1.8);dot(U,a,lw[0]/2+1.8,INK);dot(U,e,lw[1]/2+1.8,INK)
    seg(U,a,e,lw[0],lw[1],D(c,.8),0);dot(U,a,lw[0]/2,D(c,.8));dot(U,e,lw[1]/2,D(c,.8))
    seg(U,m(a,(1,-1)),m(e,(1.2,-1)),lw[0]-4,lw[1]-5,D(c,1),0);dot(U,m(a,(1,-1)),lw[0]/2-1.6,D(c,1));dot(U,m(e,(1.2,-1)),lw[1]/2-2.5,D(c,1))
    if long:
        L.alpha_composite(U)
        # one sleeve: no ink across the elbow
        G=new();seg(G,e,h,lw[2],lw[3],INK,1.8);dot(G,h,lw[3]/2+1.8,INK);seg(G,e,h,lw[2],lw[3],D(c,.8),0);dot(G,h,lw[3]/2,D(c,.8));dot(G,e,lw[2]/2,D(c,.8))
        seg(G,m(e,(0,-1.2)),m(h,(0,-1.2)),lw[2]-4,lw[3]-4,D(c,1),0);dot(G,m(e,(0,-1.2)),lw[2]/2-2,D(c,1));dot(G,m(h,(0,-1.2)),lw[3]/2-2,D(c,1))
        L.alpha_composite(G)
        t=math.atan2(e[1]-a[1],e[0]-a[0]);u=math.atan2(h[1]-e[1],h[0]-e[0])
        line(L,[m(e,(3*math.cos(u),3*math.sin(u)-5)),m(e,(-2,0))],1.3,D(c,.45))
    else:
        L.alpha_composite(F);L.alpha_composite(U)
        # the rolled cuff: a band across the forearm where the sleeve ends
        u=math.atan2(h[1]-e[1],h[0]-e[0]);at=lambda k,v:(e[0]+k*math.cos(u)-v*math.sin(u),e[1]+k*math.sin(u)+v*math.cos(u))
        q=[at(5,-9),at(12.5,-8.4),at(12.5,8.4),at(5,9)]
        K=new();ImageDraw.Draw(K).polygon(sc(q),fill=D(c,.82));ImageDraw.Draw(K).polygon(sc([at(5.5,-8.6),at(12.2,-8),at(12.2,4),at(5.5,4)]),fill=D(c,1))
        L.alpha_composite(outlined(K,1.6))
    if blend:
        # the sleeve runs into the coat at the top of the shoulder
        dot(L,m(a,blend),lw[0]/2-2.2,D(c,1))
    o.alpha_composite(grain(L,5))
def reach(o,sh,p,l1,l2,col,long,dim=1.0,blend=None):
    d=math.hypot(p[0]-sh[0],p[1]-sh[1])
    e=max((elbow(sh,p,l1,l2,1),elbow(sh,p,l1,l2,-1)),key=lambda q:q[1]);u=math.atan2(p[1]-e[1],p[0]-e[0])
    limb2(o,sh,e,(p[0]-7*math.cos(u),p[1]-7*math.sin(u)),col,long,dim,blend)
def clean(im):
    import cv2
    a=np.array(im);n,l,st,_=cv2.connectedComponentsWithStats((a[...,3]>60).astype('uint8'))
    k=1+np.argmax(st[1:,4]);m=(l==k).astype('uint8')
    # hairs left by the cutting are thinner than any drawn line
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))
    a[cv2.dilate(m,np.ones((5,5)))==0]=0;return Image.fromarray(a)
def halves(b,y):
    b=clean(b);return cut(b,[(0,0),(256,0),(256,y),(0,y)]),cut(b,[(0,y-6),(256,y-6),(256,256),(0,256)])
def handle(p,q):
    t=new();line(t,[p,q],8,INK);line(t,[p,q],5.2,(140,96,64,255));return t
def two(up,lo,tool,grip,base,hip,S1,S2,A,long,l=(32,33),blend=None):
    def pose(lean,near,ang,gap=30):
        c,s=math.cos(math.radians(ang)),math.sin(math.radians(ang))
        o=new();f=(near[0]+gap*c,near[1]+gap*s);s1,s2=rp(S1,lean,hip),rp(S2,lean,hip)
        reach(o,s2,f,l[0],l[1],A,long,.86)
        o.alpha_composite(lo);o.alpha_composite(rot(up,lean,hip))
        o.alpha_composite(rot(tool,ang-base,grip,(near[0]-grip[0],near[1]-grip[1])))
        hand(o,f,ang);reach(o,s1,near,l[0],l[1],A,long,1,blend);hand(o,near,ang);return o
    return pose
def miner():
    im=load('miner');SH=(166,150,132);PA=(110,101,92)
    tool=cut(im,[(68,151),(170,139),(176,110),(166,112),(166,110),(176,110),(190,140),(188,162),(178,188),(172,186),(174,152),(166,150),(70,163)])
    # the handle where his hands lay on it
    t=new();line(t,[(74,157),(168,146)],8.4,INK);line(t,[(74,157),(168,146)],5.4,(133,88,58,255));line(t,[(75,155.6),(168,144.6)],1.6,(165,116,80,255))
    head=cut(im,[(164,108),(176,108),(192,140),(188,165),(178,190),(171,188),(173,152),(164,153)]);t.alpha_composite(head);tool=t
    b=erase(im,[(66,148),(82,146),(84,166),(66,168)],[(146,100),(200,100),(200,192),(152,192),(150,166),(146,150)],[(72,60),(104,62),(109,78),(110,98),(105,118),(101,122),(101,138),(107,144),(108,158),(94,162),(70,170)])
    b=erase(b,[(100,144),(150,139),(150,157),(122,160),(100,164)],[(143,117),(165,117),(165,152),(146,152)])
    PA=tone(im,(106,128,136,140))
    b=patch(b,[(107,66),(99,74),(97,96),(98,122),(112,122),(112,68)],SH,[(107,64),(99,74),(97,96),(98,122)],under=True)
    b=patch(b,[(99,121),(145,121),(147,163),(124,162),(112,167),(89,168),(93,146)],PA,[[(99,121),(94,146),(89,163)],[(145,121),(145.5,140),(147,160)]],under=True)
    b=patch(b,[(141,70),(146,84),(147,121),(138,121),(138,74)],SH,[(141,70),(146,84),(147,121)],under=True)
    b=patch(b,[(98,113),(108,113),(108,122),(98,122)],(104,72,48),[[(98,113),(98,122)],[(98,113),(108,113)],[(98,122),(108,122)]],under=True)
    line(b,[(126,142),(123,152),(120,163)],1.4,(62,54,50,255))
    hip=(122,124)
    up,lo=halves(b,124)
    p=two(up,lo,tool,(92,155),-6.7,hip,(104,80),(136,80),(170,153,134),False,blend=(3,-1))
    return [p(-6,(124,106),-62),p(-5,(125,107),-54),p(4,(134,112),-12),p(13,(140,122),34),p(13,(140,122),36),p(4,(130,113),-20)]
def forester():
    im=load('forester');C=(106,109,75)
    head=cut(im,[(152,64),(160,61),(172,64),(189,69),(187,84),(177,96),(164,84),(163,81),(153,80)])
    t=handle((146,172),(160,74));t.alpha_composite(head)
    b=erase(im,[(148,60),(192,60),(192,140),(154,139),(150,124),(147,100)],[(100,60),(84,72),(70,104),(78,122),(90,132),(94,146),(114,146),(114,126),(108,121),(98,108),(105,92),(107,74)])
    b=patch(b,[(102,62),(94,74),(91,100),(90,128),(94,147),(116,147),(122,100),(116,66)],C,[(102,62),(94,74),(91,100),(90,128),(94,147)],under=True)
    b=patch(b,[(144,72),(147,100),(151,140),(140,146),(138,80)],C,[(145,74),(147,100),(152,143)],under=True)
    BAG=[(60,116),(88,120),(91,134),(94,146),(98,160),(60,166)]
    bag=clean(cut(b,BAG));line(bag,[(78.5,122.5),(84,127),(91,133.5)],2.4,INK);up,lo=halves(erase(b,BAG),148);bag.alpha_composite(lo);lo=bag;p=two(up,lo,t,(147.5,161),-82,(122,146),(104,78),(138,80),(108,110,76),True,blend=(3,-1))
    return [p(-6,(130,108),-62),p(-5,(131,109),-55),p(3,(136,108),-34),p(9,(143,112),4),p(9,(143,112),6),p(1,(131,109),-46)]
def farmer():
    im=load('farmer');V=(124,126,86)
    t=handle((100,100),(222,100))
    for off,w,c in ((0,7.5,INK),(0,4.6,(132,96,66,255))): line(t,[(214,84),(222,116)],w,c)
    b=erase(im,[(139,40),(200,38),(200,80),(139,72)],[(134,66),(142,72),(200,40),(200,223),(166,223),(163,221),(158,216.5),(154,214.5),(149,211),(143,150),(140,126),(137,120)],[(96,66),(80,76),(60,100),(62,114),(90,134),(98,140),(110,134),(110,118),(100,112),(97,98),(105,92),(107,80),(102,68)])
    BT=[(120,206),(172,206),(172,240),(120,240)];boot=cut(load('forester'),BT);b=erase(b,BT);b.alpha_composite(rot(boot,0,(0,0),(-2.5,0)))
    b=patch(b,[(100,64),(95,74),(94,96),(97,122),(118,124),(118,70)],V,[(100,64),(95,74),(94,96),(97,122)],under=True)
    b=patch(b,[(97,119),(116,122),(116,142),(90,146)],tone(im,(104,136,122,150)),[[(97,120),(92,136),(89,148)],[(97,120.5),(107,123),(117,125)]],under=True)
    b=patch(b,[(130,64),(136,74),(138,122),(126,120)],V,[(131,66),(136,76),(138,122)],under=True)
    up,lo=halves(b,124)
    tine=[]
    p=two(up,lo,t,(104,100),0,(116,126),(102,80),(131,80),(233,211,178),False)
    def q(lean,near,ang,lift=0):
        # tines hang from the bar whatever the handle's angle
        o=p(lean,near,ang,31);th=math.radians(ang);cx,cy=near[0]+118*math.cos(th),near[1]+118*math.sin(th)
        a=rp((-4,-16),ang,(0,0));z=rp((4,16),ang,(0,0))
        for k in range(5):
            f=k/4;x=cx+a[0]+(z[0]-a[0])*f;y=cy+a[1]+(z[1]-a[1])*f
            line(o,[(x,y+2),(x-3,y+12)],4.4,INK);line(o,[(x,y+2),(x-3,y+11)],2,(120,88,62,255))
        return o
    return [q(9,(134,116),46),q(6,(127,116),48),q(2,(119,115),52),q(0,(115,114),54),q(2,(119,108),47),q(7,(130,110),41)]
def prospector():
    im=load('prospector')
    P=[(115,104),(131,91),(132,78),(143,72),(140,40),(170,14),(225,30),(225,92),(180,98),(156,98),(150,116),(140,122),(133,114),(124,119),(116,114)]
    tool=cut(im,P);b=erase(im,P)
    b=erase(b,[(133.5,106),(152,106),(152,131),(136.5,131)])
    b=patch(b,[(108,86),(126,86),(127,100),(130,115.5),(108,115.5)],tone(im,(112,92,120,102)),[[(112,115.5),(130,115.5)]],under=True)
    b=patch(b,[(110,114),(131,114),(131,123),(110,123)],tone(im,(107,119,113,124)),None,under=True)
    b=patch(b,[(124,82),(128,90),(130.5,104),(134,120),(136,131),(131,131),(126,104)],tone(im,(66,84,84,104)),[[(127,88),(130.5,104),(134,120),(136,131)]],under=True)
    def pose(lean,ang):
        up,lo=halves(b,122);o=new();h=(116,124);o.alpha_composite(lo);o.alpha_composite(rot(up,lean,h))
        o.alpha_composite(rot(rot(tool,ang,(142,112)),lean,h));return o
    return [pose(0,0),pose(1,8),pose(3,18),pose(5,28),pose(5,29),pose(2,13)]
def shift(im,dx,dy): return rot(im,0,(0,0),(dx,dy))
def rancher():
    im=load('rancher');R=tone(im,(92,84,108,100))
    P=[(150,70),(158,72),(176,96),(176,160),(155,160),(156,132),(154,112),(150,94)]
    b=clean(erase(im,P))
    b=patch(b,[(144,72),(150,78),(153,100),(155,124),(149,124),(146,100)],R,[(150,76),(153,100),(155.5,124)],under=True)
    b=patch(b,[(140,118),(153,118),(155,136),(158,163),(142,163)],tone(im,(140,130,152,160)),[[(153.5,120),(155.5,138),(158.5,162)]],under=True)
    def ring(k,front):
        # the loop turns flat over his hat: a tilted ellipse, and the knot runs round it
        L=new();c=(186,27);tilt=math.radians((-9,-3,5,9,3,-5)[k])
        pt=lambda t:(c[0]+35*math.cos(t)*math.cos(tilt)-8*math.sin(t)*math.sin(tilt),c[1]+35*math.cos(t)*math.sin(tilt)+8*math.sin(t)*math.cos(tilt))
        a0=0 if front else math.pi;pts=[pt(a0+math.pi*i/24) for i in range(25)]
        line(L,pts,5.4,INK);line(L,pts,2.8,(222,190,128,255))
        t=math.radians(60*k+20)
        if (math.sin(t)>=0)==front: q=pt(t);dot(L,q,4.2,INK);dot(L,q,2.6,(188,150,92,255))
        return L,pt(t)
    def pose(k):
        o=new();h=((172,62),(174,60),(177,60),(178,62),(176,64),(173,64))[k]
        back,q1=ring(k,False);front,q2=ring(k,True);q=q1
        o.alpha_composite(back)
        for w,c in ((5.4,INK),(2.8,(222,190,128,255))): line(o,[h,((h[0]+q[0])/2+3,(h[1]+q[1])/2+3),q],w,c)
        o.alpha_composite(front)
        reach(o,(150,82),h,28,29,R,True,.88);hand(o,h,-70);o.alpha_composite(b);return o
    return [pose(k) for k in range(6)]
def driller():
    im=load('driller')
    F=[(130.5,87),(139,90),(147,83),(158,81),(170,87),(170,96),(164,99.5),(150,101),(145,115.5),(130.5,115.5)]
    C=[(149,98),(163,98),(163.5,112),(166,113),(166,145),(160,148),(149,148),(142,145),(142,113),(149,112)]
    A=[(145,145),(166,145),(166,212.5),(145,212.5)]
    f=cut(im,F);c=erase(cut(im,C),F);aug=erase(cut(im,A),C);b=erase(im,F,C,A);x=154.9
    flip=aug.transpose(Image.FLIP_LEFT_RIGHT).transform(im.size,Image.AFFINE,(1,0,(256-2*x)*S,0,1,0),Image.BICUBIC)
    def pose(deg,turn):
        o=new();up=-24*math.sin(math.radians(deg))
        line(o,[(x,140),(x,215)],6,INK);line(o,[(x,140),(x,215)],3,(112,104,98,255))
        line(o,[(158,99),(168,98.5)],7,INK);line(o,[(158,99),(168,98.5)],4,(120,112,106,255))
        o.alpha_composite(b)
        o.alpha_composite(shift(flip if turn else aug,0,up));o.alpha_composite(shift(c,0,up));o.alpha_composite(rot(f,-deg,(131,104)));return o
    return [pose(0,0),pose(3,1),pose(7,0),pose(10,1),pose(6,0),pose(2,1)]
def engineer():
    im=load('engineer')
    T=[(142,60),(166,54),(172,54),(200,60),(200,76),(177,76),(165,76),(142,74)]
    H=[(76,14),(128,14),(130,62),(116,63),(108,61),(100,57),(76,54)]
    t=cut(im,T);h=cut(im,H);b=erase(im,T,H)
    def pose(tilt,nod):
        o=new();o.alpha_composite(rot(h,nod,(104,56)));o.alpha_composite(b);o.alpha_composite(rot(t,tilt,(170,66)));return o
    return [pose(0,0),pose(-4,2),pose(-9,5),pose(-9,6),pose(-4,4),pose(4,1)]
MEN=('miner','forester','farmer','prospector','rancher','driller','engineer')
if __name__=='__main__':
    F=160
    for n in MEN:
        W=Image.new('RGBA',(F*6,F))
        for i,f in enumerate(globals()[n]()): W.paste(f.resize((F,F),Image.LANCZOS),(i*F,0))
        a=np.array(W);a[a[...,3]<6]=0
        Image.fromarray(a).save(os.path.join(ROOT,'map-atlases','work-%s.webp'%n),quality=88,method=6)
