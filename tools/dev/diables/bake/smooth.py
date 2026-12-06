# Tripo's surface is lumpy (dents on the hood, wavy strap edges, ripples on the jacket). Taubin smoothing (a shrink step
# then an inflate step, so the volume holds) on the welded mesh, leaving the hands and the face as they are. Only
# POSITION and NORMAL change: same vertices and triangles, so the weights and the decal triangle ids still apply.
# Usage: python -I smooth.py <in.glb> <out.glb> [iterations]
import sys,os,struct,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
LAM, MU = .5, -.53
src,out=sys.argv[1:3]; IT=int(sys.argv[3]) if len(sys.argv)>3 else 12
b=bytearray(open(src,'rb').read()); j,acc=gltf.load(src); W=gltf.worlds(j)
mi=[i for i,n in enumerate(j['nodes']) if 'mesh' in n][0]; M=W[mi]; joints=j['skins'][0]['joints']
pr=j['meshes'][0]['primitives'][0]
P=acc(pr['attributes']['POSITION']).astype(float); I=acc(pr['indices']).reshape(-1,3).astype(int)
Jn=acc(pr['attributes']['JOINTS_0']).astype(int); Wt=acc(pr['attributes']['WEIGHTS_0'])
Pw=P@M[:3,:3].T+M[:3,3]
# weld the copies split at UV seams, so smoothing moves them together and opens no cracks
_,wid,inv=np.unique(np.round(P/1e-6).astype(np.int64),axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
nw=inv.max()+1; X=np.zeros((nw,3)); X[inv]=P
E=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]); E=inv[E]; E=np.unique(np.sort(E,1),axis=0); E=E[E[:,0]!=E[:,1]]
deg=np.bincount(E.ravel(),minlength=nw).astype(float)
# what stays put: the hands (fingers, by their bones) and the face (in front of the head, below the fringe)
name=lambda k: j['nodes'][joints[k]]['name'].split(':')[-1]
hand=np.array([k for k in range(len(joints)) if 'Hand' in name(k)])
dom=Jn[np.arange(len(Jn)),Wt.argmax(1)]
keep=np.isin(dom,hand)|((Pw[:,2]>.03)&(Pw[:,1]>.5)&(Pw[:,1]<.66)&(np.abs(Pw[:,0])<.12))
free=np.ones(nw); free[inv[keep]]=0
def step(f):
  S=np.zeros((nw,3)); np.add.at(S,E[:,0],X[E[:,1]]); np.add.at(S,E[:,1],X[E[:,0]])
  L=S/np.maximum(deg,1)[:,None]-X; return X+f*L*free[:,None]
for _ in range(IT): X=step(LAM); X=step(MU)
P2=X[inv]
# normals: area-weighted over the welded mesh
Nw=np.zeros((nw,3)); t=X[inv[I]]; fn=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
for c in range(3): np.add.at(Nw,inv[I[:,c]],fn)
N2=(Nw/np.maximum(np.linalg.norm(Nw,axis=1,keepdims=True),1e-12))[inv]
base=28+struct.unpack('<I',b[12:16])[0]
def put(key,arr):
  a=j['accessors'][pr['attributes'][key]]; v=j['bufferViews'][a['bufferView']]; o=base+v.get('byteOffset',0)+a.get('byteOffset',0)
  raw=arr.astype(np.float32).tobytes(); b[o:o+len(raw)]=raw
  if key=='POSITION':   # the accessor's bounds must still hold
    a['min']=arr.min(0).tolist(); a['max']=arr.max(0).tolist()
put('POSITION',P2); put('NORMAL',N2)
# new JSON chunk (the bounds changed), padded to 4 bytes, then the untouched binary chunk
n=struct.unpack('<I',b[12:16])[0]; js=__import__('json').dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
b=b[:12]+struct.pack('<I',len(js))+b[16:20]+js+b[20+n:]; b[8:12]=struct.pack('<I',len(b))
open(out,'wb').write(b)
d=np.linalg.norm(P2-P,axis=1); print(f'{IT} passes, {int(keep.sum())} vertices kept; moved mean {d.mean()*1000:.2f} mm, max {d.max()*1000:.1f} mm')
