# Projects the approved original views onto the H3.5 body: each triangle takes the view that sees it most head-on
# (and unhidden), and gets its UVs in that image. Writes, per decal layer, the triangle ids and their UVs.
import sys,json,numpy as np
from PIL import Image
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
glb,masks,out=sys.argv[1:4]
j,acc=gltf.load(glb); W=gltf.worlds(j)
mi=[i for i,n in enumerate(j['nodes']) if 'mesh' in n][0]; M=W[mi]
pr=j['meshes'][0]['primitives'][0]
P=acc(pr['attributes']['POSITION']).astype(float); I=acc(pr['indices']).reshape(-1,3).astype(int)
Pw=P@M[:3,:3].T+M[:3,3]
N=1254
# Silhouettes of the v3 views (the images the mesh was made from), in pixels: x0,x1,y0,y1
SIL={'front':(338,914,127,1126),'back':(337,916,128,1126),'left':(423,763,126,1126),'right':None}
# view: (image-right axis, toward-camera axis) in world; image down is -Y
VIEW={'front':(np.array([1,0,0.]),np.array([0,0,1.])),'back':(np.array([-1,0,0.]),np.array([0,0,-1.])),
      'left':(np.array([0,0,-1.]),np.array([1,0,0.])),'right':(np.array([0,0,1.]),np.array([-1,0,0.]))}
def fit(v,sil):
  r,t=VIEW[v]; h=Pw@r; s=(Pw[:,1].max()-Pw[:,1].min())/(sil[3]-sil[2])
  # horizontal: match the silhouette's centre; vertical: soles on the bottom row
  ox=(sil[0]+sil[1])/2-(h.min()+h.max())/2/s; oy=sil[3]+Pw[:,1].min()/s
  return s,ox,oy
def right_sil():
  a=np.asarray(Image.open(sys.argv[4]+'/right.png').convert('RGB')).astype(int); m=a.min(2)<235; ys,xs=np.nonzero(m)
  return (xs.min(),xs.max(),ys.min(),ys.max())
SIL['right']=right_sil()
proj={}
for v in VIEW:
  s,ox,oy=fit(v,SIL[v]); r,t=VIEW[v]
  px=np.stack([ox+(Pw@r)/s, oy-Pw[:,1]/s],1); d=Pw@t
  proj[v]=(px,d)
  print(v,'scale m/px',round(s,6),'fits width',round(((Pw@r).max()-(Pw@r).min())/s),'px vs',SIL[v][1]-SIL[v][0])
# face normals
e1=Pw[I[:,1]]-Pw[I[:,0]]; e2=Pw[I[:,2]]-Pw[I[:,0]]; Nf=np.cross(e1,e2); Nf/=np.linalg.norm(Nf,axis=1,keepdims=True)+1e-12
def zbuffer(px,d):
  zb=np.full((N,N),-1e9)
  for tri in I:
    p=px[tri]; x0,y0=np.floor(p.min(0)).astype(int); x1,y1=np.ceil(p.max(0)).astype(int)
    x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,N-1),min(y1,N-1)
    if x1<x0 or y1<y0: continue
    ys,xs=np.mgrid[y0:y1+1,x0:x1+1]; q=np.stack([xs+.5,ys+.5],-1)
    a,b,c=p; den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    if abs(den)<1e-9: continue
    w0=((b[1]-c[1])*(q[...,0]-c[0])+(c[0]-b[0])*(q[...,1]-c[1]))/den
    w1=((c[1]-a[1])*(q[...,0]-c[0])+(a[0]-c[0])*(q[...,1]-c[1]))/den; w2=1-w0-w1
    ins=(w0>=-1e-4)&(w1>=-1e-4)&(w2>=-1e-4)
    if not ins.any(): continue
    z=w0*d[tri[0]]+w1*d[tri[1]]+w2*d[tri[2]]
    sub=zb[y0:y1+1,x0:x1+1]; upd=ins&(z>sub); sub[upd]=z[upd]
  return zb
score={}; ZB={}
for v in VIEW:
  px,d=proj[v]; zb=zbuffer(px,d); ZB[v]=zb
  c=px[I].mean(1); cz=d[I].mean(1); ci=np.clip(np.round(c-.5).astype(int),0,N-1)
  vis=cz>=zb[ci[:,1],ci[:,0]]-0.004
  sc=Nf@VIEW[v][1]; score[v]=np.where(vis&(sc>0.1),sc,-1)
  print(v,'visible tris',int((score[v]>0).sum()))
names=list(VIEW); S=np.stack([score[v] for v in names],1); best=S.argmax(1); best[S.max(1)<=0]=-1
def alpha(path): return np.asarray(Image.open(path).convert('RGBA'))[...,3]
layers={}
def add(name,view,img,sel):
  px,_=proj[view]; A=alpha(f'{masks}/{img}.png'); ids=[]; uvs=[]
  for t in np.nonzero(sel)[0]:
    p=px[I[t]]; x0,y0=np.clip(np.floor(p.min(0)).astype(int),0,N-1); x1,y1=np.clip(np.ceil(p.max(0)).astype(int),0,N-1)
    if A[y0:y1+1,x0:x1+1].max()==0: continue
    ids.append(int(t)); uvs+=[round(float(z),5) for q in p for z in (q[0]/N,1-q[1]/N)]
  layers[name]={'view':view,'image':img+'.png','tris':ids,'uv':uvs}
  print(name,len(ids),'tris')
# the gloves are plain red in every view: prints that land on them are the sleeve's flames spilling over
Jn=acc(pr['attributes']['JOINTS_0']).astype(int); Wv=acc(pr['attributes']['WEIGHTS_0']); joints=j['skins'][0]['joints']
dom=Jn[np.arange(len(Jn)),Wv.argmax(1)]; handj=[k for k in range(len(joints)) if 'Hand' in j['nodes'][joints[k]]['name']]
glove=np.isin(dom,handj)[I].any(1)
for k,v in enumerate(names): add('print_'+v,v,v,(best==k)&~glove)
fr=names.index('front')
# the face layers only on skin: the mesh's fringe sits further in than the drawing's, and must not wear its lashes
import io,struct; b=open(glb,'rb').read(); bv=j['bufferViews'][j['images'][0]['bufferView']]; o=28+struct.unpack('<I',b[12:16])[0]+bv.get('byteOffset',0)
tex=np.asarray(Image.open(io.BytesIO(b[o:o+bv['byteLength']])).convert('RGB')).astype(int); th,tw,_=tex.shape
uvc=acc(pr['attributes']['TEXCOORD_0'])[I].mean(1); col=tex[np.clip((uvc[:,1]*th).astype(int),0,th-1),np.clip((uvc[:,0]*tw).astype(int),0,tw-1)]
skin=col[:,0]>180
for f in ('eyes','mouth','blush'): add(f,'front',f,(score['front']>0)&skin)   # every skin triangle the front sees, grazing ones at the fringe's edge too
# the hood's socket for the ponytail: its centre in the back view (627,468 px, inner radius 33 px), on the rim's depth
s_,ox,oy=fit('back',SIL['back']); r,t=VIEW['back']; sx,sy,rad=627,468,33
rim=max(ZB['back'][sy,sx+rad+6],ZB['back'][sy,sx-rad-6])   # the rim, not the hole's floor
lat=(sx-ox)*s_; Y=(oy-sy)*s_
socket=(r*lat+np.array([0,Y,0])+t*rim).round(4).tolist()
print('socket world',socket,'radius m',round(rad*s_,4))
json.dump({'source':'H3.5 body, projected from the approved original views','socket':socket,'socketRadius':round(rad*s_,4),'layers':layers},open(out,'w'))
