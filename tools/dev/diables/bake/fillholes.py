# Tripo's smart mesh leaves the hood's back open where the ponytail was to sit (the socket and two holes beside it), and
# with no ponytail you see into her head. This caps each open loop on the back of the hood with a fan of new triangles:
# the loop's vertices are copied (same joints and weights, so the cap moves with the head) with a normal facing out and
# a UV on the hood's plain red, so the cap is the hood's colour.
# Two loose bits inside the socket go too.
# Usage: python -I fillholes.py <in.glb> <out.glb>
import sys,os,io,json,struct,numpy as np
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
src,out=sys.argv[1:3]
b=open(src,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; base=28+n
j,acc=gltf.load(src); W=gltf.worlds(j); mi=[i for i,nd in enumerate(j['nodes']) if 'mesh' in nd][0]; M=W[mi]
pr=j['meshes'][0]['primitives'][0]; A={k:acc(v).copy() for k,v in pr['attributes'].items()}; I=acc(pr['indices']).reshape(-1,3).astype(np.int64)
P=A['POSITION'].astype(float); Pw=P@M[:3,:3].T+M[:3,3]
_,inv=np.unique(np.round(P/1e-6).astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel()
# two loose bits inside the socket (bits of the ponytail's root) go: nothing holds them once it is gone
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
T=inv[I]; nw=inv.max()+1; Eg=np.concatenate([T[:,[0,1]],T[:,[1,2]]])
_,lab=connected_components(coo_matrix((np.ones(len(Eg)),(Eg[:,0],Eg[:,1])),shape=(nw,nw)),directed=False)
Qc=np.zeros((nw,3)); Qc[inv]=Pw; sz=np.bincount(lab)
loose=[c for c in range(len(sz)) if sz[c]<150 and Qc[lab==c][:,2].max()<-.08 and .58<Qc[lab==c][:,1].mean()<.66]
I=I[~np.isin(lab[T[:,0]],loose)]; print('dropped',len(loose),'loose bits')
T=inv[I]; E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); key=np.sort(E,1)
u,c=np.unique(key,axis=0,return_counts=True); border=u[c==1]
nxt={}; [nxt.setdefault(a,[]).append(bb) for a,bb in border]; [nxt.setdefault(bb,[]).append(a) for a,bb in border]
rep=np.zeros(inv.max()+1,int); rep[inv]=np.arange(len(inv))   # a source vertex for each welded one
Q=np.zeros((inv.max()+1,3)); Q[inv]=Pw
# the hood's back: behind the head's middle, at the socket's height (metres, world)
want=lambda p: p[:,2].mean()<-.05 and abs(p[:,0].mean())<.2 and .6<p[:,1].mean()<.7
seen=set(); loops=[]
for s in nxt:
  if s in seen or len(nxt[s])!=2: continue
  loop=[s]; seen.add(s); prev=None; x=s
  while True:
    cand=[y for y in nxt[x] if y!=prev and len(nxt[y])==2]
    if not cand: break
    prev,x=x,cand[0]
    if x==s: break
    if x in seen: loop=None; break
    loop.append(x); seen.add(x)
  if loop and x==s and len(loop)>=3 and want(Q[loop]): loops.append(loop)
# a texel of plain hood red, its UV: the most common red in the texture
mat=j['materials'][pr.get('material',0)]; img=j['images'][j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; bv=j['bufferViews'][img['bufferView']]; o=base+bv.get('byteOffset',0)
tex=np.asarray(Image.open(io.BytesIO(b[o:o+bv['byteLength']])).convert('RGB')).astype(int); th,tw,_=tex.shape
red=(tex[...,0]>200)&(tex[...,1]<40)&(tex[...,2]<40)
from scipy import ndimage as nd
dist=nd.distance_transform_edt(red); y,x=np.unravel_index(dist.argmax(),dist.shape); RED_UV=[(x+.5)/tw,(y+.5)/th]
headc=Pw[(Pw[:,1]>.6)].mean(0)
newA={k:[v] for k,v in A.items()}; newT=[I]; nv=len(P); Minv=np.linalg.inv(M[:3,:3])
for loop in loops:
  src_i=rep[loop]; p=Pw[src_i]; ctr=p.mean(0)
  nrm=np.cross(p-ctr,np.roll(p,-1,0)-ctr).sum(0); nrm/=np.linalg.norm(nrm)
  if nrm@(ctr-headc)<0: nrm=-nrm; src_i=src_i[::-1]   # wind and face away from the head
  for k,v in A.items():
    add=v[src_i].copy()
    if k=='NORMAL': add[:]=(Minv@nrm)/np.linalg.norm(Minv@nrm)
    if k=='TEXCOORD_0': add[:]=RED_UV
    newA[k].append(add)
  m=len(src_i); newT.append(np.array([[nv,nv+i,nv+i+1] for i in range(1,m-1)])); nv+=m
  print(f'capped a {m}-vertex hole at {ctr.round(3)}')
A={k:np.concatenate(v).astype(A[k].dtype) for k,v in newA.items()}; I=np.concatenate(newT)
gltf.save(b,j,pr,A,I,out)
print(len(loops),'holes capped;',len(I),'triangles')
