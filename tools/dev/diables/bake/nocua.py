# Tripo's H2.5 diable has her ponytail fused into the body mesh. This cuts it off: from its tip (the vertex furthest
# behind her, between the shoulders) it floods over the mesh through hair-brown texels only, so it stops at the hood's red
# and the jacket's red and dark flames; those triangles go, so do the bits left floating, and MeshLab closes the holes
# (on the hood and on the back where it lay) with refined, smoothed patches in the hood's red. The rest does not move.
# For the unrigged H2.5 only: vertices are renumbered, so skin data would not survive.
# Usage: uv run --python 3.12 --with pymeshlab --with numpy --with pillow --with scipy python -I nocua.py <in.glb> <out.glb>
import sys,os,io,json,struct,numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import breadth_first_order
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
src,out=sys.argv[1:3]
b=open(src,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; base=28+n
j,acc=gltf.load(src); W=gltf.worlds(j); mi=[i for i,nd in enumerate(j['nodes']) if 'mesh' in nd][0]; M=W[mi]
pr=j['meshes'][0]['primitives'][0]; A={k:acc(v).copy() for k,v in pr['attributes'].items()}; I=acc(pr['indices']).reshape(-1,3).astype(np.int64)
P=A['POSITION'].astype(float)@M[:3,:3].T+M[:3,3]; UV=A['TEXCOORD_0']
mat=j['materials'][pr.get('material',0)]; img=j['images'][j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv=j['bufferViews'][img['bufferView']]; o=base+bv.get('byteOffset',0)
T=np.asarray(Image.open(io.BytesIO(b[o:o+bv['byteLength']])).convert('RGB')).astype(int); H,Wd=T.shape[:2]
c=T[np.clip((UV[:,1]*H).astype(int),0,H-1),np.clip((UV[:,0]*Wd).astype(int),0,Wd-1)]
red=(c[:,0]>150)&(c[:,1]<80)                   # hood and jacket
dark=c.sum(1)<150                              # the flames' near-black brown
hair=~red&~dark
_,inv=np.unique(np.round(P/1e-6).astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel(); nw=inv.max()+1; Tw=inv[I]
hw=np.zeros(nw,bool); np.logical_or.at(hw,inv,hair)
Q=np.zeros((nw,3)); Q[inv]=P
E=np.concatenate([Tw[:,[0,1]],Tw[:,[1,2]],Tw[:,[2,0]]]); E=E[hw[E[:,0]]&hw[E[:,1]]]
g=coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(nw,nw)); g=g+g.T
back=(np.abs(Q[:,0])<.12)&(Q[:,1]>.35)&(Q[:,1]<.6)&hw
seed=np.nonzero(back)[0][Q[back,2].argmin()]
cua=np.zeros(nw,bool); cua[breadth_first_order(g,seed,directed=False,return_predecessors=False)]=True
print('seed',Q[seed].round(3),'ponytail vertices',int(cua.sum()),'bbox',Q[cua].min(0).round(3),Q[cua].max(0).round(3))
# a margin of two rings around it, and the ponytail's round socket on the hood, go too: the patch then runs smooth
Ea=np.concatenate([Tw[:,[0,1]],Tw[:,[1,2]],Tw[:,[2,0]]])
for _ in range(2): g2=cua.copy(); g2[Ea[cua[Ea[:,0]],1]]=True; cua=g2
SOCK=np.array([.039,.631,-.087]); cua|=(np.linalg.norm(Q-SOCK,axis=1)<.045)&(Q[:,2]<-.06)
cut=cua[Tw].any(1); I=I[~cut]; print('triangles cut',int(cut.sum()))
# only the body's piece stays: the cut leaves bits of the ponytail between its dark streaks
from scipy.sparse.csgraph import connected_components
F=Tw[~cut]; Ik=I; Eg=np.concatenate([F[:,[0,1]],F[:,[1,2]]])
_,lab=connected_components(coo_matrix((np.ones(len(Eg)),(Eg[:,0],Eg[:,1])),shape=(nw,nw)),directed=False)
big=np.bincount(lab[F[:,0]]).argmax(); keep=lab[F[:,0]]==big; F=F[keep]; Ik=Ik[keep]; print('floating triangles dropped',int((~keep).sum()))
import pymeshlab as ml
Ql=np.zeros((nw,3)); Ql[inv]=A['POSITION']
ms=ml.MeshSet(); ms.add_mesh(ml.Mesh(Ql,F.astype(np.int32),f_scalar_array=np.arange(1,len(F)+1,dtype=float)))
ms.meshing_remove_unreferenced_vertices(); ms.meshing_repair_non_manifold_edges(); ms.meshing_repair_non_manifold_vertices()
ms.meshing_close_holes(maxholesize=2000,newfaceselected=True,refinehole=True)
ms.apply_coord_laplacian_smoothing(stepsmoothnum=12,selected=True); ms.compute_normal_per_vertex()
m=ms.current_mesh(); V=m.vertex_matrix(); Fo=m.face_matrix(); N=m.vertex_normal_matrix(); src_f=m.face_scalar_array().astype(int)-1
# a corner of a kept triangle keeps its own UV (the nearest of its old triangle's corners); a new one takes plain hood red
red_t=(T[...,0]>200)&(T[...,1]<40)&(T[...,2]<40)
from scipy import ndimage as nd
y,x=np.unravel_index(nd.distance_transform_edt(red_t).argmax(),red_t.shape); RED_UV=np.array([(x+.5)/Wd,(y+.5)/H])
old=(src_f>=0)&(src_f<len(F)); Wuv=np.tile(RED_UV,(len(Fo),3,1)).astype(float)
so=src_f[old]; op=A['POSITION'][Ik[so]]; d=np.linalg.norm(V[Fo[old]][:,:,None]-op[:,None],axis=3)
Wuv[old]=UV[Ik[so]][np.arange(len(so))[:,None],d.argmin(2)]
print('new triangles',int((~old).sum()),'of',len(Fo))
# back to glTF vertices: one per (position, UV) pair
key=np.concatenate([Fo.reshape(-1,1).astype(float),np.round(Wuv.reshape(-1,2),6)],1)
u,ix=np.unique(key,axis=0,return_inverse=True); ix=ix.ravel(); vi=u[:,0].astype(int)
A={'POSITION':V[vi].astype(np.float32),'NORMAL':(N[vi]/np.linalg.norm(N[vi],axis=1)[:,None]).astype(np.float32),'TEXCOORD_0':u[:,1:].astype(np.float32)}
gltf.save(b,j,pr,A,ix.reshape(-1,3),out)
