# Cuts the dark-brown prints out of the approved originals into RGBA masks, one per view.
import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
src,out=sys.argv[1],sys.argv[2]
INK=np.array([52,30,24])  # the prints' dark brown, sampled from the originals
def load(v): return np.asarray(Image.open(f'{src}/{v}.png').convert('RGB')).astype(float)
def dark(a):
  # soft membership: 1 inside the print, 0 on the red cloth; red cloth has R~215, prints R<100
  r,g,b=a[...,0],a[...,1],a[...,2]
  # red in shadow also gets dark, but stays red: G/R ~0.2 there, 0.45-0.75 on the prints
  m=np.clip((150-r)/60,0,1)*np.clip((g/np.maximum(r,1)-.3)/.1,0,1)*(g<90)*(b<80)
  return m
def keep(m,box):  # zero outside [x0,x1)x[y0,y1)
  k=np.zeros_like(m); x0,x1,y0,y1=box; k[y0:y1,x0:x1]=m[y0:y1,x0:x1]; return k
def drop_round(m,minA,maxA,xs,any_shape=False):  # buttons: small round blobs whose centre is in the column xs
  lab,n=nd.label(m>.5); out=m.copy()
  for i,sl in enumerate(nd.find_objects(lab),1):
    h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start; area=(lab[sl]==i).sum()
    cx=(sl[1].start+sl[1].stop)/2
    if xs[0]<cx<xs[1] and minA<area<maxA and (any_shape or (.7<h/w<1.4 and area/(h*w)>.6)): out[sl][lab[sl]==i]=0
  return out
def clean(m,minA=40):
  lab,n=nd.label(m>.3); sizes=nd.sum(np.ones_like(m),lab,range(1,n+1))
  bad=np.isin(lab,1+np.nonzero(sizes<minA)[0]); m=m.copy(); m[bad]=0; return m
def mirror_into(m,cx,box):  # copy the mirror of the other half into box
  x0,x1,y0,y1=box; f=m[:,::-1]; sh=int(round(2*cx-(m.shape[1]-1)))
  f=np.roll(f,sh,axis=1); m=m.copy(); m[y0:y1,x0:x1]=f[y0:y1,x0:x1]; return m
res={}
a=load('front'); m=keep(dark(a),(0,1254,572,1042)); m=drop_round(m,150,2500,(600,656))
m=mirror_into(m,626,(748,1254,572,800))     # the ponytail hides her left sleeve: mirror her right one
m[:590,740:]=0                              # a lock of hair at the shoulder
res['front']=clean(m)
a=load('back'); m=keep(dark(a),(0,1254,585,1042))   # above 585 is the shadow under the hood
m=mirror_into(m,626,(0,626,560,1042))       # the ponytail hides the left half of the back
res['back']=clean(m)
# side views: the buttons sit on the front edge, the ponytail hangs behind (left: x>650, right: x<605)
SIDE={'left':((425,482),(0,650)),'right':((742,800),(605,1254))}  # seen edge-on the buttons are thin ovals
for v,(btn,(x0,x1)) in SIDE.items():
  a=load(v); m=keep(dark(a),(x0,x1,572,1042)); m=drop_round(m,30,2500,btn,True); res[v]=clean(m)
for v,m in res.items():
  rgba=np.zeros(m.shape+(4,),np.uint8); rgba[...,:3]=INK; rgba[...,3]=(np.clip(m,0,1)*255).astype(np.uint8)
  Image.fromarray(rgba).save(f'{out}/{v}.png')
  prev=Image.new('RGB',m.shape[::-1],(215,40,30)); prev.paste(Image.fromarray(rgba),(0,0),Image.fromarray(rgba))
  prev.save(f'{out}/{v}_prev.png')
