# Cuts the eyes, mouth and blush out of the approved front view: each pixel's alpha is how far it is from the
# skin, and its colour is unmixed from the skin so the decal over the model's skin gives back the original.
import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
src,out=sys.argv[1],sys.argv[2]
a=np.asarray(Image.open(f'{src}/front.png').convert('RGB')).astype(float)
SKIN=np.array([253,195,156.])
Y,X=np.mgrid[:a.shape[0],:a.shape[1]]
def ellipses(es,soft):  # 1 inside, fading to 0 over `soft` of the radius; hair sits outside them
  k=np.zeros(a.shape[:2])
  for cx,cy,rx,ry in es: k=np.maximum(k,np.clip((1-np.hypot((X-cx)/rx,(Y-cy)/ry))/soft,0,1))
  return k
D=np.linalg.norm(a-SKIN,axis=2)
def attached(region,core):  # only the blobs that touch the feature's core: the hair is a blob of its own
  lab,_=nd.label((D>40)&(region>0)); ids=np.unique(lab[(core>0)&(lab>0)])
  return nd.binary_dilation(np.isin(lab,ids),iterations=2)*region
def layer(region,lo,hi,fade=1.,maxd=1e9):
  d=D; al=np.clip((d-lo)/(hi-lo),0,1)*(region>0)*(d<maxd)
  c=SKIN+(a-SKIN)/np.maximum(al,1e-3)[...,None]
  rgba=np.zeros(a.shape[:2]+(4,),np.uint8); rgba[...,:3]=np.clip(c,0,255); rgba[...,3]=(al*region*fade*255).astype(np.uint8)
  return rgba
EYES=ellipses([(565,415,44,45),(693,415,44,45)],.08)
EYES=attached(EYES,ellipses([(565,415,25,25),(693,415,25,25)],1))
# the hair meets the outer lashes: cut above the line (522,405)-(552,370), mirrored for the other eye (x -> 1258-x)
MX=np.where(X<629,X,1258-X)          # both eyes in the left eye's frame
EYES*=~((MX<528+(405-Y)*30/35)|(MX<527))  # and nothing beyond the outermost lash tip
MOUTH=ellipses([(629,487,42,16)],.1)
CHEEKS=ellipses([(549,478,34,22),(709,478,34,22)],.9)
# an eye is dark (lashes, iris) or white (sclera, highlight); the hair's shadow on the skin stays orange
R,B=a[...,0],a[...,2]
EYEINK=np.clip((190-R)/40,0,1)+np.clip((B-175)/25,0,1)
Image.fromarray(layer(EYES*np.clip(EYEINK,0,1),40,80)).save(f'{out}/eyes.png')
Image.fromarray(layer(MOUTH,30,80)).save(f'{out}/mouth.png')
Image.fromarray(layer(CHEEKS,6,30,.85,45)).save(f'{out}/blush.png')
