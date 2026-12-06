# Drops each loose piece of a Tripo mesh that has no mirror twin on the other side (x -> -x), such as the v5 diable's
# goggle-strap keeper, which came out on her left only. Twins and the body (its own mirror) stay.
# Usage: python -I nosolo.py <in.glb> <out.glb> [tolerance m=.006]
import sys,os,struct,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
src,out=sys.argv[1:3]; TOL=float(sys.argv[3]) if len(sys.argv)>3 else .006
b=open(src,'rb').read()
j,acc=gltf.load(src); W=gltf.worlds(j); mi=[i for i,n in enumerate(j['nodes']) if 'mesh' in n][0]; M=W[mi]
pr=j['meshes'][0]['primitives'][0]; A={k:acc(v).copy() for k,v in pr['attributes'].items()}; I=acc(pr['indices']).reshape(-1,3).astype(np.int64)
P=A['POSITION'].astype(float)@M[:3,:3].T+M[:3,3]
_,inv=np.unique(np.round(P/1e-6).astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel(); T=inv[I]; n=inv.max()+1
E=np.concatenate([T[:,[0,1]],T[:,[1,2]]]); _,lab=connected_components(coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n)),directed=False)
Q=np.zeros((n,3)); Q[inv]=P; tree=cKDTree(Q)
solo=[]
for c in np.unique(lab[T[:,0]]):
  m=lab==c; d,_=tree.query(Q[m]*[-1,1,1])
  if np.median(d)>TOL: solo.append(c); print(f'dropped a {int(m.sum())}-vertex piece at {Q[m].mean(0).round(3)} (no twin: median {np.median(d)*1000:.1f} mm)')
assert len(solo)<3, 'more than two lone pieces: check the tolerance'   # a wrong tolerance would strip real parts
I=I[~np.isin(lab[T[:,0]],solo)]
used=np.unique(I); remap=np.full(len(P),-1); remap[used]=np.arange(len(used))
A={k:v[used] for k,v in A.items()}; I=remap[I]
gltf.save(b,j,pr,A,I,out); print(len(I),'triangles left')
