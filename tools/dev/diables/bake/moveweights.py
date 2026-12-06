# Moves skin weight between bones above a height: Tripo's auto rig ties parts to the wrong bones, e.g. the jacket's lower
# edge to the thighs (a raised leg drags the hem into a bulge) or the hood and hair to the neck while the face follows the
# head (a turned head opens a strip of skin between them). Above the height every weight on the `from` bones moves to the
# `to` bone; below it the move fades out over a few centimetres. Bones are matched by name (Mixamo rig).
# Usage: python -I moveweights.py <in.glb> <out.glb> <y m> <fade m> <to bone> <from bone,from bone...>
#   jacket hem: ... .285 .04 Hips LeftUpLeg,RightUpLeg      hood and hair: ... <y> <fade> Head Neck
import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
src,out=sys.argv[1:3]; Y0,FADE=float(sys.argv[3]),float(sys.argv[4]); TO,FROM=sys.argv[5],sys.argv[6].split(',')
b=open(src,'rb').read(); j,acc=gltf.load(src); W=gltf.worlds(j); mi=[i for i,n in enumerate(j['nodes']) if 'mesh' in n][0]
pr=j['meshes'][0]['primitives'][0]; A={k:acc(v).copy() for k,v in pr['attributes'].items()}; I=acc(pr['indices']).reshape(-1,3)
names=[j['nodes'][i]['name'].split(':')[-1] for i in j['skins'][j['nodes'][mi]['skin']]['joints']]
to=names.index(TO); frm=[names.index(k) for k in FROM]
y=(A['POSITION']@W[mi][:3,:3].T+W[mi][:3,3])[:,1]
f=np.clip((y-(Y0-FADE))/FADE,0,1)[:,None]                     # 0 below the fade, 1 from the height up
Jn,Wt=A['JOINTS_0'],A['WEIGHTS_0']; mv=np.isin(Jn,frm)*Wt*f
Wt=Wt-mv; moved=mv.sum(1)
has=(Jn==to)&(Wt>0); slot=np.where(has.any(1),has.argmax(1),-1)
free=np.where(slot<0,(Wt==0).argmax(1),slot)                  # a freed slot takes the bone when it had none
assert ((Wt[np.arange(len(Wt)),free]==0)|(slot>=0))[moved>0].all(), f'no free slot for {TO}'
Jn[np.arange(len(Jn)),free]=np.where(moved>0,to,Jn[np.arange(len(Jn)),free]); Wt[np.arange(len(Wt)),free]+=moved
assert np.allclose(Wt.sum(1),A['WEIGHTS_0'].sum(1),atol=1e-5)
A['JOINTS_0'],A['WEIGHTS_0']=Jn,Wt.astype(A['WEIGHTS_0'].dtype)   # f is float64: keep the accessor's type
gltf.save(b,j,pr,A,I,out); print(int((moved>1e-4).sum()),'vertices moved some weight from',FROM,'to',TO)
