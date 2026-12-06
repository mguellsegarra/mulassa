# Rewrites a GLB keeping only the bufferViews something still points at: swapping an image (retouch.py, swapimg) leaves
# the old one's bytes in the binary chunk.
# Usage: python -I repack.py <in.glb> <out.glb>
import sys,json,struct
src,out=sys.argv[1:3]
b=open(src,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); base=28+n
used=sorted({a['bufferView'] for a in j.get('accessors',[]) if 'bufferView' in a}|{i['bufferView'] for i in j.get('images',[]) if 'bufferView' in i})
binc=bytearray(); new={}
for k in used:
  v=j['bufferViews'][k]; o=base+v.get('byteOffset',0); binc+=b'\0'*(-len(binc)%8); new[k]=len(new)
  v['byteOffset']=len(binc); binc+=b[o:o+v['byteLength']]
binc+=b'\0'*(-len(binc)%4)
j['bufferViews']=[j['bufferViews'][k] for k in used]
for a in j.get('accessors',[])+j.get('images',[]):
  if 'bufferView' in a: a['bufferView']=new[a['bufferView']]
j['buffers'][0]['byteLength']=len(binc)
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
open(out,'wb').write(b'glTF'+struct.pack('<II',2,28+len(js)+len(binc))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(binc))+b'BIN\0'+bytes(binc))
print(len(b),'->',28+len(js)+len(binc),'bytes,',len(used),'bufferViews')
