# Our own base colour for the smart mesh, in place of Tripo's painted one: every triangle takes one flat colour from a
# small palette (hood red, hair, dark brown, skin, sole, brass, lens): Tripo's texels vote on the mesh's vertices, each
# loose part (a lock of hair, a goggle rim) takes its leading class whole, and the votes are smoothed over the surface so
# edges between colours run clean. The light does the shading; nothing is pixel noise. The goggles keep Tripo's own
# painting, which is clean there. The palette colours are the means of Tripo's texels in each class. Same UVs, so the decals still fit.
# Usage: python -I paint.py <in.glb> <out.glb> [smoothing passes=3]
import sys,os,io,json,struct,numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
src,out=sys.argv[1:3]; NP=int(sys.argv[3]) if len(sys.argv)>3 else 3
# class seeds (k-means of the smart mesh's texture); a class's colour is the mean of its texels
SEEDS={'red':[(233,19,16),(208,27,18),(160,38,17)],'hair':[(118,46,14)],'dark':[(82,33,12)],'skin':[(244,189,128)],
       'sole':[(226,159,103)],'brass':[(166,92,51),(206,121,67)],'lens':[(204,165,137),(165,135,108)]}
NAMES=list(SEEDS); KEEP=[list(SEEDS).index('brass'),list(SEEDS).index('lens')]; CEN=np.array([c for k in NAMES for c in SEEDS[k]],float); CID=np.array([i for i,k in enumerate(NAMES) for _ in SEEDS[k]])
b=open(src,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; base=28+n
j,acc=gltf.load(src); pr=j['meshes'][0]['primitives'][0]
P=acc(pr['attributes']['POSITION']).astype(float); UV=acc(pr['attributes']['TEXCOORD_0']).astype(float); I=acc(pr['indices']).reshape(-1,3).astype(int)
mat=j['materials'][pr.get('material',0)]; img=j['images'][j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv=j['bufferViews'][img['bufferView']]; o=base+bv.get('byteOffset',0)
T=np.asarray(Image.open(io.BytesIO(b[o:o+bv['byteLength']])).convert('RGB')).astype(float); H,W=T.shape[:2]
tex=lambda uv: T[np.clip((uv[...,1]*H).astype(int),0,H-1),np.clip((uv[...,0]*W).astype(int),0,W-1)]
# votes: samples spread over each triangle, credited to its corners (welded vertices, so UV seams do not split them)
_,inv=np.unique(np.round(P/1e-6).astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel(); Tw=inv[I]; nw=inv.max()+1
G=np.array([(a,c,1-a-c) for a in np.linspace(0,1,6) for c in np.linspace(0,1,6) if a+c<=1+1e-9])
V=np.zeros((nw,len(NAMES))); S=np.zeros((len(NAMES),3)); Sn=np.zeros(len(NAMES))
for g in G:
  col=tex((UV[I]*g[None,:,None]).sum(1)); cl=CID[np.linalg.norm(col[:,None]-CEN[None],axis=2).argmin(1)]
  np.add.at(S,cl,col); np.add.at(Sn,cl,1)
  for c in range(3): np.add.at(V,(Tw[:,c],cl),g[c])
PAL=S/np.maximum(Sn,1)[:,None]
V/=np.maximum(V.sum(1,keepdims=True),1e-9)
# a small loose part (a lock of hair, a goggle rim, a button) is one colour: the class most of it votes for, if one leads clearly
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
Eg=np.concatenate([Tw[:,[0,1]],Tw[:,[1,2]]]); _,lab=connected_components(coo_matrix((np.ones(len(Eg)),(Eg[:,0],Eg[:,1])),shape=(nw,nw)),directed=False)
for c in np.unique(lab):
  m=lab==c; tot=V[m].sum(0); k=tot.argmax()
  if m.sum()<600 and tot[k]>.9*tot.sum(): V[m]=np.eye(len(NAMES))[k]   # big parts (hood with fringe, body) mix colours
# the rest: votes smoothed over the surface, so edges between colours run clean
E=np.concatenate([Tw[:,[0,1]],Tw[:,[1,2]],Tw[:,[2,0]]]); E=np.unique(np.sort(E,1),axis=0); E=E[E[:,0]!=E[:,1]]
deg=np.bincount(E.ravel(),minlength=nw).astype(float)
for _ in range(NP):
  S2=V.copy(); np.add.at(S2,E[:,0],V[E[:,1]]); np.add.at(S2,E[:,1],V[E[:,0]]); V=S2/(1+deg)[:,None]
# paint: per texel the corner-interpolated votes pick the class, flat colour, a texel of blend at the edge
out_img=np.zeros((H,W,3)); done=np.zeros((H,W),bool)
for t in range(len(I)):
  q=UV[I[t]]*[W,H]; x0,y0=np.floor(q.min(0)).astype(int); x1,y1=np.ceil(q.max(0)).astype(int)
  xs,ys=np.meshgrid(np.arange(max(x0,0),min(x1+1,W)),np.arange(max(y0,0),min(y1+1,H)))
  p=np.stack([xs.ravel()+.5,ys.ravel()+.5],1); a,bb,c=q
  den=(bb[1]-c[1])*(a[0]-c[0])+(c[0]-bb[0])*(a[1]-c[1])
  if abs(den)<1e-12: continue
  l0=((bb[1]-c[1])*(p[:,0]-c[0])+(c[0]-bb[0])*(p[:,1]-c[1]))/den; l1=((c[1]-a[1])*(p[:,0]-c[0])+(a[0]-c[0])*(p[:,1]-c[1]))/den
  l=np.stack([l0,l1,1-l0-l1],1); ins=(l>-.05).all(1); l=l[ins]; p=p[ins].astype(int)
  if not len(p): continue
  v=l@V[Tw[t]]; o2=np.argsort(v,1); k1,k2=o2[:,-1],o2[:,-2]; r=np.arange(len(p))
  m=np.clip((v[r,k1]-v[r,k2])/.06,0,1)*.5+.5
  out_img[p[:,1],p[:,0]]=PAL[k1]*m[:,None]+PAL[k2]*(1-m[:,None]); done[p[:,1],p[:,0]]=True
  g_=np.isin(k1,KEEP); out_img[p[g_,1],p[g_,0]]=T[p[g_,1],p[g_,0]]   # the goggles keep Tripo's painting (lens shine)
cls=V.argmax(1)
idx=nd.distance_transform_edt(~done,return_distances=False,return_indices=True); out_img=out_img[idx[0],idx[1]]
buf=io.BytesIO(); Image.fromarray(np.clip(out_img,0,255).astype(np.uint8)).save(buf,'PNG',optimize=True); raw=buf.getvalue()
# the new image replaces the old one's bytes: the binary chunk is rebuilt with it at the end
bn=struct.unpack('<I',b[base-8:base-4])[0]; binc=bytearray(b[base:base+bn]); binc+=b'\0'*(-len(binc)%4); off=len(binc); binc+=raw; binc+=b'\0'*(-len(binc)%4)
j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(raw)}); img['bufferView']=len(j['bufferViews'])-1; img['mimeType']='image/png'
j['buffers'][0]['byteLength']=len(binc)
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(binc))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(binc))+b'BIN\0'+bytes(binc))
print({k:(int((cls==i).sum()),PAL[i].astype(int).tolist()) for i,k in enumerate(NAMES)})
