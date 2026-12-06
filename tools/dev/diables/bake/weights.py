# Tripo's auto-rig gives the jacket (from its hem up to the waist) 20-70 % of its weight from the thighs, so every step
# bends her jacket and bottom with the leg. This moves that leg weight onto the hips bone for every vertex at or above
# the hem, keeping a little at the hem itself so it follows the thigh instead of letting it poke through; the trousers
# below keep theirs. Only WEIGHTS_0/JOINTS_0 change, so triangle ids (the decals) hold.
# Usage: python -I weights.py <Tripo's rigged export> diable_noia.glb [hem height]
import sys,os,struct,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
HEM = float(sys.argv[3]) if len(sys.argv)>3 else .283   # metres, world: the jacket's hem (H3.5 mesh .283; the smart mesh's .29)
KEEP, BAND = .4, .04   # share of the leg weight kept at the hem, fading to none this far above it
path,out=sys.argv[1:3]; b=bytearray(open(path,'rb').read())
j,acc=gltf.load(path); W=gltf.worlds(j)
mi=[i for i,n in enumerate(j['nodes']) if 'mesh' in n][0]; M=W[mi]; joints=j['skins'][0]['joints']
pr=j['meshes'][0]['primitives'][0]
P=acc(pr['attributes']['POSITION']).astype(float)@M[:3,:3].T+M[:3,3]
J=acc(pr['attributes']['JOINTS_0']).astype(int).copy(); Wt=acc(pr['attributes']['WEIGHTS_0']).astype(np.float32).copy()
name=lambda k: j['nodes'][joints[k]]['name'].split(':')[-1]
legs=np.array([k for k in range(len(joints)) if any(s in name(k) for s in ('UpLeg','Leg','Foot','Toe'))])
hips=[k for k in range(len(joints)) if name(k)=='Hips'][0]
sel=np.nonzero(P[:,1]>=HEM)[0]; moved=0
for i in sel:
  isleg=np.isin(J[i],legs)&(Wt[i]>0)
  if not isleg.any(): continue
  keep=KEEP*max(0.,1-(P[i,1]-HEM)/BAND); w=Wt[i][isleg].sum()*(1-keep); moved+=1
  Wt[i][isleg]*=keep
  # Hips' own slot, else an empty one, else the weakest influence (renormalised away below)
  h=np.nonzero((J[i]==hips)&~isleg)[0]; e=np.nonzero(Wt[i]==0)[0]
  slot=h[0] if len(h) else e[0] if len(e) else np.argmin(Wt[i])
  if not len(h): Wt[i][slot]=0
  J[i][slot]=hips; Wt[i][slot]+=w
Wt/=Wt.sum(1,keepdims=True)
n=struct.unpack('<I',b[12:16])[0]; base=28+n
def put(key,arr):
  a=j['accessors'][pr['attributes'][key]]; v=j['bufferViews'][a['bufferView']]; o=base+v.get('byteOffset',0)+a.get('byteOffset',0)
  raw=arr.tobytes(); b[o:o+len(raw)]=raw
put('JOINTS_0',J.astype(acc(pr['attributes']['JOINTS_0']).dtype));   # the export's own width (uint8 or uint16)
put("WEIGHTS_0",Wt.astype(np.float32))
open(out,'wb').write(b)
print(f'{moved} vertices above y {HEM} moved their leg weight to Hips')
