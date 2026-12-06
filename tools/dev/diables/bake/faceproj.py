# Puts the face (decals/face.svg, drawn over the original front view and rendered by facepng.mjs) on a faceless Tripo body:
# the drawing is scaled so the original face's width fits the body's, its chin on the body's chin, and every front-facing
# skin triangle under it gets UVs in that image. Also places the nose, a small sphere on the face for the page to add.
# Usage: python -I faceproj.py <rigged.glb> <decals dir> <out.json>
import sys,os,io,json,struct,numpy as np
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gltf
glb,ddir,out=sys.argv[1:4]
# in the original front view's pixels: face width 484-753, chin at 577, the features' centre line 629, nose centre 455,
# nose radius 15; the face images cover the box from (500,350), 260 x 170.6 px
OW,OCHIN,OCX,ONOSE,ONR=753-484,577,629,455,15; BX,BY,BW,BH=500,350,260,170.6
b=open(glb,'rb').read(); j,acc=gltf.load(glb); W=gltf.worlds(j); mi=[i for i,n in enumerate(j['nodes']) if 'mesh' in n][0]; M=W[mi]
pr=j['meshes'][0]['primitives'][0]; P=acc(pr['attributes']['POSITION'])@M[:3,:3].T+M[:3,3]; I=acc(pr['indices']).reshape(-1,3).astype(int)
bv=j['bufferViews'][j['images'][0]['bufferView']]; o=28+struct.unpack('<I',b[12:16])[0]+bv.get('byteOffset',0)
tex=np.asarray(Image.open(io.BytesIO(b[o:o+bv['byteLength']])).convert('RGB')).astype(int); th,tw,_=tex.shape
uvc=acc(pr['attributes']['TEXCOORD_0'])[I].mean(1); col=tex[np.clip((uvc[:,1]*th).astype(int),0,th-1),np.clip((uvc[:,0]*tw).astype(int),0,tw-1)]
Nf=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); Nf/=np.linalg.norm(Nf,axis=1,keepdims=True)+1e-12; C=P[I].mean(1)
face=(col[:,0]>200)&(col[:,1]>140)&(col[:,1]<200)&(Nf[:,2]>.1)&(C[:,1]>.5)&(C[:,2]>.05)   # skin, facing front, on the head
q=P[I[face]].reshape(-1,3); chin=q[:,1].min(); s=(q[:,0].max()-q[:,0].min())/OW   # metres per original pixel
assert 150<face.sum()<600, f'{face.sum()} face triangles: check the skin test'
px=np.stack([OCX+P[:,0]/s, OCHIN-(P[:,1]-chin)/s],1)
# the body's face is bigger than the drawing's around the features (higher fringe, wider cheeks): draw them FEAT times
# larger round the nose, so they fill it as in the original
FEAT=1.2; px=[OCX,ONOSE]+(px-[OCX,ONOSE])/FEAT
layers={}
for f in ('eyes','brows','mouth','blush'):
  A=np.asarray(Image.open(f'{ddir}/face_{f}.png').convert('RGBA'))[...,3]; ids=[]; uvs=[]; AH,AW=A.shape
  q=(px-[BX,BY])/[BW,BH]   # 0-1 across the image box
  for t in np.nonzero(face)[0]:
    p=q[I[t]]*[AW,AH]; x0,y0=np.floor(p.min(0)).astype(int); x1,y1=np.ceil(p.max(0)).astype(int)
    if x1<0 or y1<0 or x0>=AW or y0>=AH or A[max(y0,0):y1+1,max(x0,0):x1+1].max()==0: continue
    ids.append(int(t)); uvs+=[round(float(z),5) for v in q[I[t]] for z in (v[0],1-v[1])]
  layers[f]={'view':'front','image':f'face_{f}.png','tris':ids,'uv':uvs}; print(f,len(ids),'triangles')
# the nose: on the centre line at the drawing's nose height, sunk to a third of its radius in the face
ny=chin+(OCHIN-ONOSE)*s; near=face&(abs(C[:,0])<.015)&(abs(C[:,1]-ny)<.015); r=ONR*s*FEAT
nose=[0.,round(float(ny),4),round(float(C[near,2].max()+r/3),4)]
print('scale m/px',round(s,6),'chin',round(float(chin),4),'nose',nose,'radius',round(r,4))
eyeLine=round(1-(423-BY)/BH,4)   # the eyes' centre line in the eyes image (v), for the blink
json.dump({'source':'v5 rig: decals/face.svg scaled to the faceless body','nose':nose,'noseRadius':round(r,4),'eyeLine':eyeLine,'layers':layers},open(out,'w'))
