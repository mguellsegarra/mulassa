# Spot retouch of a Tripo texture: inside a few boxes on the mesh, every texel takes the nearest of a few flat colours, so
# the noise there (the v5 diable's sponge soles, the seam under the goggle strap, the blotches under the chin) goes flat
# and the rest of Tripo's painting stays as it is. Each colour is the median of the box's own texels of that class, so it
# matches what surrounds it.
# Usage: python -I retouch.py <in.glb> <out.glb>
import sys,os,io,json,struct,numpy as np
from scipy import ndimage as nd
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
src,out=sys.argv[1:3]
C={'red':(240,15,5),'brown':(132,50,6),'skin':(248,180,122),'sole':(237,160,95),'smear':(215,115,45)}   # smear: orange painted on the strap, repainted brown
# box (x0,x1,y0,y1,z0,z1) on the mesh, metres, the colours allowed in it ('a>b': found as a, painted as b) and, if given,
# the most a triangle's normal may face forward (z)
BOXES=[((-.25,.25,.76,.95,-.2,-.02),['red','brown']),        # goggle strap at the back and its seam
       ((-.25,.25,-.01,.09,-.2,.2),['red','brown','sole']),  # shoes and soles
       ((-.16,.16,.55,.70,-.05,.17),['red','brown','skin']), # under the chin
       ((-.05,.05,.09,.32,-.1,.05),['red']),                 # inner legs, painted skin by Tripo (z<.05 keeps the buttons out)
       ((-.12,.12,.60,.75,.06,.2),['skin','brown','red']),   # face: two skin bands of baked light
       ((-.25,.25,-.01,.065,-.2,.2),['brown','sole']),       # shoes below the trouser hem (y .07): no red blush on the toes
       ((-.19,-.10,.76,.84,-.02,.11),['brown','red','smear>brown']), # strap where the dropped keeper was painted (body only: the buckle stays)
       ((-.14,-.088,.56,.72,-.05,.125),['brown','red','skin>brown']),  # the cheek's edge behind the side lock: seen at 3/4 as a strip
       ((.088,.14,.56,.72,-.05,.125),['brown','red','skin>brown'])]    # of skin between hair and hood (the front sees up to |x| .085)
b=open(src,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; base=28+n
j,acc=gltf.load(src); pr=j['meshes'][0]['primitives'][0]
P=acc(pr['attributes']['POSITION']).astype(float); UV=acc(pr['attributes']['TEXCOORD_0']).astype(float); I=acc(pr['indices']).reshape(-1,3).astype(int)
mat=j['materials'][pr.get('material',0)]; img=j['images'][j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv=j['bufferViews'][img['bufferView']]; o=base+bv.get('byteOffset',0)
T=np.asarray(Image.open(io.BytesIO(b[o:o+bv['byteLength']])).convert('RGB')).astype(float); H,W=T.shape[:2]; out_img=T.copy()
Ce=P[I].mean(1)
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
_,inv=np.unique(np.round(P/1e-6).astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel(); Tw=inv[I]; nw=inv.max()+1
_,lab=connected_components(coo_matrix((np.ones(2*len(I)),(np.r_[Tw[:,0],Tw[:,1]],np.r_[Tw[:,1],Tw[:,2]])),shape=(nw,nw)),directed=False)
body=lab[Tw[:,0]]==np.bincount(lab[Tw[:,0]]).argmax()   # loose parts (goggle buckles) are never retouched
def texels(t):   # texel coords inside triangle t's UV footprint
  q=UV[I[t]]*[W,H]; x0,y0=np.floor(q.min(0)).astype(int); x1,y1=np.ceil(q.max(0)).astype(int)
  xs,ys=np.meshgrid(np.arange(max(x0,0),min(x1+1,W)),np.arange(max(y0,0),min(y1+1,H))); p=np.stack([xs.ravel()+.5,ys.ravel()+.5],1); a,bb,c=q
  den=(bb[1]-c[1])*(a[0]-c[0])+(c[0]-bb[0])*(a[1]-c[1])
  if abs(den)<1e-12: return np.zeros((0,2),int)
  l0=((bb[1]-c[1])*(p[:,0]-c[0])+(c[0]-bb[0])*(p[:,1]-c[1]))/den; l1=((c[1]-a[1])*(p[:,0]-c[0])+(a[0]-c[0])*(p[:,1]-c[1]))/den
  return p[(l0>-.02)&(l1>-.02)&(1-l0-l1>-.02)].astype(int)
Nf=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); Nf/=np.linalg.norm(Nf,axis=1,keepdims=True)+1e-12
for (x0,x1,y0,y1,z0,z1),names,*nz in BOXES:
  ts=np.where((Ce[:,0]>x0)&(Ce[:,0]<x1)&(Ce[:,1]>y0)&(Ce[:,1]<y1)&(Ce[:,2]>z0)&(Ce[:,2]<z1)&body&(Nf[:,2]<(nz[0] if nz else 2)))[0]
  paint=[k.split('>')[-1] for k in names]; names=[k.split('>')[0] for k in names]
  p=np.unique(np.concatenate([texels(t) for t in ts]),axis=0); col=T[p[:,1],p[:,0]]
  seeds=np.array([C[k] for k in names],float); cl=np.linalg.norm(col[:,None]-seeds[None],axis=2).argmin(1)
  pal=np.array([np.median(col[cl==k],0) if (cl==k).any() else seeds[k] for k in range(len(names))])
  pal=np.array([pal[names.index(q)] for q in paint])   # 'a>b' takes b's colour
  # labels by majority over 11 texels, then a 1-texel soft edge: nearest-colour alone leaves stair-steps where Tripo's edge was blurry
  K=len(names); ind=np.zeros((K,H,W)); ind[cl,p[:,1],p[:,0]]=1; m=np.zeros((H,W)); m[p[:,1],p[:,0]]=1
  ind=np.stack([nd.uniform_filter(a,11) for a in ind]); lab=ind.argmax(0); one=np.stack([(lab==k)*m for k in range(K)])
  w=np.stack([nd.gaussian_filter(a,1) for a in one]); ws=w.sum(0)
  sm=np.tensordot(w.transpose(1,2,0),pal,axes=([2],[0]))/np.maximum(ws,1e-6)[...,None]
  out_img[p[:,1],p[:,0]]=sm[p[:,1],p[:,0]]
  print(len(ts),'triangles,',len(p),'texels:',{k:(int((cl==i).sum()),pal[i].astype(int).tolist()) for i,k in enumerate(names)})
buf=io.BytesIO(); Image.fromarray(out_img.astype(np.uint8)).save(buf,'PNG',optimize=True); raw=buf.getvalue()
bn=struct.unpack('<I',b[base-8:base-4])[0]; binc=bytearray(b[base:base+bn]); binc+=b'\0'*(-len(binc)%4); off=len(binc); binc+=raw; binc+=b'\0'*(-len(binc)%4)
j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(raw)}); img['bufferView']=len(j['bufferViews'])-1; img['mimeType']='image/png'
j['buffers'][0]['byteLength']=len(binc)
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(binc))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(binc))+b'BIN\0'+bytes(binc))
