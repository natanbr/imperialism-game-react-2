"""FR-1664: a cut-out rig for the pack's civilians: cut a part, close the hole behind it, turn it, draw an arm between two joints."""
import math, os
import numpy as np
from PIL import Image, ImageDraw
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','assets')+os.sep
B=os.path.join(ROOT,'ink-and-wash','workers')+os.sep
S=4; INK=(38,32,30,255)
rng=np.random.default_rng(3)
def load(n): return Image.open(B+n+'.png').convert('RGBA').resize((256*S,256*S),Image.LANCZOS)
def sc(pts): return [(x*S,y*S) for x,y in pts]
def mask(poly):
    m=Image.new('L',(256*S,256*S));ImageDraw.Draw(m).polygon(sc(poly),fill=255);return m
def cut(im,*polys):
    m=Image.new('L',im.size)
    for p in polys: ImageDraw.Draw(m).polygon(sc(p),fill=255)
    out=Image.new('RGBA',im.size);out.paste(im,(0,0),m);return out
def erase(im,*polys):
    a=np.array(im)
    for p in polys: a[np.array(mask(p))>0]=0
    return Image.fromarray(a)
def grain(im,amt=7):
    a=np.array(im).astype(float);h,w=a.shape[:2]
    n=np.array(Image.fromarray((rng.random((h//6+1,w//6+1))*255).astype('uint8')).resize((w,h),Image.BILINEAR)).astype(float)/255-.5
    a[...,:3]+=(n*2*amt)[...,None];return Image.fromarray(a.clip(0,255).astype('uint8'))
def patch(im,poly,col,edge=None,under=False):
    """fill a repaired piece of cloth, grain on it, ink along `edge`"""
    l=Image.new('RGBA',im.size);d=ImageDraw.Draw(l);d.polygon(sc(poly),fill=col+(255,));l=grain(l)
    a=np.array(l);a[np.array(mask(poly))==0]=0;l=Image.fromarray(a)
    if edge:
        for e in (edge if isinstance(edge[0],list) else [edge]): line(l,e,2.6,INK)
    if under: l.alpha_composite(im);return l
    im=im.copy();im.alpha_composite(l);return im
def line(im,pts,w,col):
    d=ImageDraw.Draw(im);p=sc(pts);d.line(p,fill=col,width=round(w*S),joint='curve')
    for x,y in (p[0],p[-1]): r=w*S/2;d.ellipse((x-r,y-r,x+r,y+r),fill=col)
def rot(im,deg,c,move=(0,0)):
    """clockwise on screen by deg about c"""
    return im.rotate(-deg,Image.BICUBIC,center=(c[0]*S,c[1]*S),translate=(move[0]*S,move[1]*S))
def rp(p,deg,c):
    t=math.radians(deg);x,y=p[0]-c[0],p[1]-c[1];return (c[0]+x*math.cos(t)-y*math.sin(t),c[1]+x*math.sin(t)+y*math.cos(t))
def elbow(a,h,l1,l2,bend):
    dx,dy=h[0]-a[0],h[1]-a[1];d=math.hypot(dx,dy);d2=min(d,l1+l2-.5);x=(l1*l1-l2*l2+d2*d2)/(2*d2);y=math.sqrt(max(l1*l1-x*x,0))
    ux,uy=dx/d,dy/d;return (a[0]+ux*x-uy*y*bend,a[1]+uy*x+ux*y*bend)
def new(): return Image.new('RGBA',(256*S,256*S))
