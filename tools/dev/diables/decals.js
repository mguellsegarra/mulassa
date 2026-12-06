// The face (decals/face.svg) projected onto the body by bake/faceproj.py, which chose the triangles and their UVs. Each layer copies the body's own triangles, lifted a hair along the normal, with the body's skin indices
// and weights, so it bends with her; no UV painting on the body itself.
import * as THREE from 'three';

const LIFT = 0.0006; // metres along the normal: above the cloth, below anything you would see as a gap

export async function addDecals(body, url) {
  const data = await (await fetch(url)).json();
  const base = new URL('.', new URL(url, location.href));
  const loader = new THREE.TextureLoader();
  const g = body.geometry, idx = g.index.array;
  const pos = g.attributes.position, nrm = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const layers = {};
  for (const [name, layer] of Object.entries(data.layers)) {
    const n = layer.tris.length * 3;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(layer.uv);
    const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
    layer.tris.forEach((t, k) => {
      for (let c = 0; c < 3; c++) {
        const v = idx[t * 3 + c], o = k * 3 + c;
        for (let a = 0; a < 3; a++) {
          N[o * 3 + a] = nrm.getComponent(v, a);
          P[o * 3 + a] = pos.getComponent(v, a) + N[o * 3 + a] * LIFT;
        }
        for (let a = 0; a < 4; a++) { SI[o * 4 + a] = si.getComponent(v, a); SW[o * 4 + a] = sw.getComponent(v, a); }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
    const map = loader.load(new URL(layer.image, new URL('decals/', base)).href);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .85, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = 'decal_' + name;
    mesh.frustumCulled = false;
    mesh.renderOrder = name === 'blush' ? 1 : 2;
    body.parent.add(mesh);
    mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion); mesh.scale.copy(body.scale);
    mesh.bind(body.skeleton, body.bindMatrix);
    layers[name] = mesh;
  }
  // the nose: a small skin sphere on her face (faceproj.py placed it), carried by the head bone
  const head = body.skeleton.bones.find(b => /Head$/.test(b.name));
  const nose = new THREE.Mesh(new THREE.SphereGeometry(data.noseRadius, 24, 16), new THREE.MeshStandardMaterial({ color: '#f2a77f', roughness: .8 }));
  // data.nose is in the model's own frame: call this before the model is moved
  head.updateWorldMatrix(true, false);
  nose.position.copy(head.worldToLocal(new THREE.Vector3(...data.nose)));
  head.add(nose);
  return { layers, nose, eyeLine: data.eyeLine };
}

// Blink by squashing the eyes' texture round the eyes' centre line (eyeLine: its v in the eyes image, from faceproj.py):
// open = 1 is the drawing as it is, 0 shuts it to the lash line.
export function eyeLids(eyes, eyeLine) {
  const map = eyes.material.map;
  map.center.set(.5, eyeLine);
  return open => { map.repeat.y = 1 / Math.max(open, .06); };
}
