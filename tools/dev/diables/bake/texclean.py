# Tripo's base colour is torn at every edge between colours (face and hair, hood and neck, buttons, boots), and its red
# is blotchy with baked light. This repaints it from the mesh: each welded vertex gets the colour class its texels
# vote for (red, brown, light, brass), the votes are smoothed over the surface so the edges run clean, and each class is
# painted with its own smoothed colour. The goggles' brass keeps its original texels (rings and lens). Same UVs, so the
# decals still fit. Tripo's normal map was baked for the lumpy surface before smooth.py and draws its old torn edges back
# in, so the material loses it.
# Usage: python -I texclean.py <in.glb> <out.glb> [vote smoothing passes=3] [colour smoothing passes=40]
import sys,os,io,struct,json,numpy as np
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
src,out=sys.argv[1:3]; VP=int(sys.argv[3]) if len(sys.argv)>3 else 3; CP=int(sys.argv[4]) if len(sys.argv)>4 else 40
# class centres sampled from the texture (k-means); a class's colour field only takes samples this close to it
CLASS={'red':[(240,13,7),(206,24,9),(149,34,9)],'brown':[(103,41,9),(70,30,12)],'light':[(250,182,122),(240,166,101)],'brass':[(171,98,48),(206,126,76)]}
NAMES=list(CLASS); CEN=np.array([c for n in NAMES for c in CLASS[n]],float); CID=np.array([k for k,n in enumerate(NAMES) for _ in CLASS[n]])
NEAR=45; BRASS=NAMES.index('brass')
b=bytearray(open(src,'rb').read()); j,acc=gltf.load(src); n=struct.unpack('<I',b[12:16])[0]; base=28+n
pr=j['meshes'][0]['primitives'][0]; P=acc(pr['attributes']['POSITION']).astype(float)
UV=acc(pr['attributes']['TEXCOORD_0']).astype(float); I=acc(pr['indices']).reshape(-1,3).astype(int)
img=j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv=j['bufferViews'][img['bufferView']]; o=base+bv.get('byteOffset',0)
T=np.asarray(Image.open(io.BytesIO(bytes(b[o:o+bv['byteLength']]))).convert('RGB')).astype(float); H,W=T.shape[:2]
_,inv=np.unique(np.round(P/1e-6).astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel(); nw=inv.max()+1
E=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]); E=inv[E]; E=np.unique(np.sort(E,1),axis=0); E=E[E[:,0]!=E[:,1]]
deg=np.bincount(E.ravel(),minlength=nw).astype(float)
def smooth(F):   # one pass: each welded vertex takes the mean of itself and its neighbours
  S=F.copy(); np.add.at(S,E[:,0],F[E[:,1]]); np.add.at(S,E[:,1],F[E[:,0]]); return S/(1+deg)[:,None]
# votes: samples spread over each triangle, credited to its corners by their barycentric weight
G=np.array([(a,c,1-a-c) for a in np.linspace(0,1,7) for c in np.linspace(0,1,7) if a+c<=1+1e-9])
tex=lambda uv: T[np.clip((uv[...,1]*H).astype(int),0,H-1),np.clip((uv[...,0]*W).astype(int),0,W-1)]
V=np.zeros((nw,len(NAMES))); C=np.zeros((nw,len(NAMES),3)); Cw=np.zeros((nw,len(NAMES)))
for g in G:
  uv=(UV[I]*g[None,:,None]).sum(1); col=tex(uv)
  d=np.linalg.norm(col[:,None]-CEN[None],axis=2); k=d.argmin(1); cl=CID[k]; near=d.min(1)<NEAR
  for c in range(3):
    w=g[c]; vi=inv[I[:,c]]
    np.add.at(V,(vi,cl),w); np.add.at(Cw,(vi[near],cl[near]),w); np.add.at(C,(vi[near],cl[near]),col[near]*w)
V/=np.maximum(V.sum(1,keepdims=True),1e-9)
for _ in range(VP): V=smooth(V)
# each class's colour: its near samples' mean, spread and smoothed over the surface (weights carried along)
Cn=C.reshape(nw,-1); Cw2=Cw.copy()
for _ in range(CP): Cn=smooth(Cn); Cw2=smooth(Cw2)
Cn=Cn.reshape(nw,len(NAMES),3)/np.maximum(Cw2,1e-9)[...,None]
fallback=(CEN[[list(CID).index(k) for k in range(len(NAMES))]])
Cn=np.where(Cw2[...,None]>1e-6,Cn,fallback[None])
# paint: per texel, the corner-interpolated votes pick the class (blended over the last few % so edges stay smooth)
out_img=T.copy(); done=np.zeros((H,W),bool)
for t in range(len(I)):
  q=UV[I[t]]*[W,H]; x0,y0=np.floor(q.min(0)).astype(int); x1,y1=np.ceil(q.max(0)).astype(int)
  xs,ys=np.meshgrid(np.arange(max(x0,0),min(x1+1,W)),np.arange(max(y0,0),min(y1+1,H)))
  p=np.stack([xs.ravel()+.5,ys.ravel()+.5],1); a,bb,c=q
  den=(bb[1]-c[1])*(a[0]-c[0])+(c[0]-bb[0])*(a[1]-c[1])
  if abs(den)<1e-12: continue
  l0=((bb[1]-c[1])*(p[:,0]-c[0])+(c[0]-bb[0])*(p[:,1]-c[1]))/den; l1=((c[1]-a[1])*(p[:,0]-c[0])+(a[0]-c[0])*(p[:,1]-c[1]))/den; l=np.stack([l0,l1,1-l0-l1],1)
  inside=(l>-.02).all(1); l=l[inside]; p=p[inside].astype(int)
  if not len(p): continue
  w=inv[I[t]]; v=l@V[w]; col=np.einsum('pk,kcd->pcd',l,Cn[w])
  s=np.sort(v,1); top=v.argmax(1); k2=np.argsort(v,1)[:,-2]; m=np.clip((s[:,-1]-s[:,-2])/.08,0,1)*.5+.5
  c1=col[np.arange(len(p)),top]; c2=col[np.arange(len(p)),k2]; px=c1*m[:,None]+c2*(1-m[:,None])
  keep=top==BRASS
  px[keep]=T[p[keep,1],p[keep,0]]
  out_img[p[:,1],p[:,0]]=px; done[p[:,1],p[:,0]]=True
# texels outside every triangle take their nearest painted texel, so mipmaps do not bleed the old colours in
from scipy import ndimage as nd
idx=nd.distance_transform_edt(~done,return_distances=False,return_indices=True); out_img=out_img[idx[0],idx[1]]
buf=io.BytesIO(); Image.fromarray(np.clip(out_img,0,255).astype(np.uint8)).save(buf,'JPEG',quality=92); raw=buf.getvalue()
# the new image goes at the end of the binary chunk; its buffer view points there
bn=struct.unpack('<I',b[base-8:base-4])[0]; binc=bytes(b[base:base+bn]); 
off=len(binc); binc+=raw; binc+=b'\0'*(-len(binc)%4)
j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(raw)}); img['bufferView']=len(j['bufferViews'])-1; img['mimeType']='image/jpeg'
j['buffers'][0]['byteLength']=len(binc); j['materials'][0].pop('normalTexture',None)
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
outb=b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(binc))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(binc))+b'BIN\0'+binc
open(out,'wb').write(outb)
cls=V.argmax(1); print({nm:int((cls==k).sum()) for k,nm in enumerate(NAMES)}, f'{len(outb)/1e6:.1f} MB')
Image.fromarray(np.clip(out_img,0,255).astype(np.uint8)).save(os.path.splitext(out)[0]+'_basecolor.jpg',quality=85)
