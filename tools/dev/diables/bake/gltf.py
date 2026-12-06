# Minimal GLB reader and writer: accessors as numpy, node world matrices, and a save that rebuilds one primitive.
import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
  b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n])
  o=20+n; bl=struct.unpack('<I',b[o:o+4])[0]; bin_=b[o+8:o+8+bl]
  def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; off=v.get('byteOffset',0)+a.get('byteOffset',0)
    dt=np.dtype(CT[a['componentType']]); c=NC[a['type']]; st=v.get('byteStride',0)
    if st and st!=dt.itemsize*c:
      raw=np.frombuffer(bin_,np.uint8,a['count']*st,off).reshape(a['count'],st)[:,:dt.itemsize*c]
      return np.ascontiguousarray(raw).view(dt).reshape(a['count'],c)
    return np.frombuffer(bin_,dt,a['count']*c,off).reshape(a['count'],c) if c>1 else np.frombuffer(bin_,dt,a['count'],off)
  return j,acc
def local(n):
  if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
  t=np.array(n.get('translation',[0,0,0])); r=n.get('rotation',[0,0,0,1]); s=np.array(n.get('scale',[1,1,1]))
  x,y,z,w=r; R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
  M=np.eye(4); M[:3,:3]=R*s; M[:3,3]=t; return M
def worlds(j):
  W={}; par={c:i for i,n in enumerate(j['nodes']) for c in n.get('children',[])}
  def w(i):
    if i not in W: W[i]=(w(par[i]) if i in par else np.eye(4))@local(j['nodes'][i])
    return W[i]
  for i in range(len(j['nodes'])): w(i)
  return W
def save(b,j,pr,A,I,out):
  """Writes the GLB read from bytes b with primitive pr's attributes A and triangles I replaced: their arrays get fresh
  buffer views and every other view is copied as it was."""
  base=28+struct.unpack('<I',b[12:16])[0]; binc=bytearray(); views=[]
  def put(arr,target=None):
    nonlocal binc
    binc+=b'\0'*(-len(binc)%4); off=len(binc); raw=np.ascontiguousarray(arr).tobytes(); binc+=raw
    v={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
    if target: v['target']=target
    views.append(v); return len(views)-1
  used={j['accessors'][x].get('bufferView') for x in pr['attributes'].values()}|{j['accessors'][pr['indices']].get('bufferView')}
  remap={}
  for vi,v in enumerate(j['bufferViews']):
    if vi in used: continue
    o=base+v.get('byteOffset',0); remap[vi]=put(np.frombuffer(b[o:o+v['byteLength']],np.uint8))
  for a in j['accessors']:
    if a.get('bufferView') in remap: a['bufferView']=remap[a['bufferView']]
  for im in j.get('images',[]): im['bufferView']=remap[im['bufferView']]
  for k,x in pr['attributes'].items():
    a=j['accessors'][x]; a.pop('byteOffset',None); a['bufferView']=put(A[k],34962); a['count']=len(A[k])
    if k=='POSITION': a['min']=A[k].min(0).tolist(); a['max']=A[k].max(0).tolist()
  a=j['accessors'][pr['indices']]; a.pop('byteOffset',None); a['componentType']=5125; a['bufferView']=put(I.astype(np.uint32).ravel(),34963); a['count']=I.size
  a.pop('min',None); a.pop('max',None)
  binc+=b'\0'*(-len(binc)%4); j['bufferViews']=views; j['buffers']=[{'byteLength':len(binc)}]
  js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
  open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(binc))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(binc))+b'BIN\0'+bytes(binc))
