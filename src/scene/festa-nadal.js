// «Nit de plaça i llumets»: the Christmas stage requested by any song with `"stage": "nadal"` (never a song- or figure-id
// check). Neutral night with warm ground light via plazaNight(), one row of multicolour LEDs along the façades,
// lit confetti, and GPU-cheap falling snow from the start (stronger in the last carol and finale). Built once,
// hidden when inactive so precompile() and warmDraw() cover it under the boot cover.
import * as THREE from 'three';
import { scene, plaza, qualityLevel, glc, sun, hemi, LIGHT } from './stage.js';
import { seeded } from './models/colla.js';
import { plazaNight, nightLook } from '../figures/common/night.js';
import { dracGlow } from '../figures/drac/drac-objects.js';
import { bouGlow } from '../figures/bou/bou-objects.js';
import { mulaGlow } from '../figures/mulassa/mula-objects.js';
import { campanar, campanarGlow } from '../figures/campanar/campanar-objects.js';
import { PHOTO } from '../game/photo-control.js';
import { confettiGlow } from './confetti.js';
import { song, BEAT } from '../game/figure-song.js';
import { beatAtTime } from '../core/beat-grid.js';
import { smooth01 } from '../core/math.js';
import { G } from '../game/state.js';
import { CALM } from '../core/env.js';

const NADAL_NIGHT = nightLook('#19171e', '#0b0a10', '#58515a', '#574538', 0.86);
// Christmas-tree LEDs: small, saturated, mixed colours (no warm-yellow-only string)
const NADAL_LED_COLS = ['#ff2a3c', '#2cff6a', '#3a7bff', '#ffc21a', '#ff3fd2', '#dff4ff'].map(c => new THREE.Color(c));
const nadalTmpCol = new THREE.Color(), nadalTmpM4 = new THREE.Matrix4();

// ---- 1. Instanced LED string along the façades (1 draw call; nothing crossing the open square)
const NADAL_BULB_META = []; // { phase }
function buildNadalBulbs() {
  const pos = [];
  const pushBulb = (x, y, z, phase) => { pos.push([x, y, z]); NADAL_BULB_META.push({ phase }); };
  const spanGarland = (ax, az, bx, bz, yTop, sag, step, segLen) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / step);
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = ((t * L) % segLen) / segLen;
      const y = yTop - Math.sin(u * Math.PI) * sag;
      pushBulb(ax + (bx - ax) * t, y, az + (bz - az) * t, i * 0.73);
    }
  };
  // Between floors: a full floor lower puts the lights behind the note lane on phones.
  const E = plaza.inner - 0.15;
  for (const [ax, az, bx, bz] of [[-E, -E, E, -E], [E, -E, E, E], [E, E, -E, E], [-E, E, -E, -E]]) spanGarland(ax, az, bx, bz, 5.8, 0.4, 0.42, 4.4);
  // The square LED and its soft edge share one camera-facing quad. No light spills onto the balconies.
  const led = 0.117, size = 4 * led;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vOffset; varying vec3 vLed;
      void main() {
        vec4 centre = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        centre.xy += position.xy;
        gl_Position = projectionMatrix * centre;
        vOffset = (uv - 0.5) * 2.;
        vLed = instanceColor;
      }`,
    fragmentShader: `varying vec2 vOffset; varying vec3 vLed;
      void main() {
        float core = 1. - smoothstep(0.19, 0.31, max(abs(vOffset.x), abs(vOffset.y)));
        float halo = 1. - smoothstep(0., 1., length(vOffset));
        gl_FragColor = vec4(vLed, mix(0.36 * halo * halo, 1., core));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size), material, pos.length);
  for (let i = 0; i < pos.length; i++) {
    mesh.setMatrixAt(i, nadalTmpM4.makeTranslation(pos[i][0], pos[i][1], pos[i][2]));
    mesh.setColorAt(i, NADAL_LED_COLS[i % NADAL_LED_COLS.length]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = false;
  scene.add(mesh);
  return mesh;
}
const nadalBulbs = buildNadalBulbs();

// ---- 2. GPU-cheap falling snow (1 draw call, zero per-frame CPU work, capped point size, faded near camera)
const NADAL_SNOW_COUNT = CALM.matches ? 0 : [0, 187, 374, 612][Math.max(0, Math.min(3, qualityLevel + 1))];
const nadalSnowUniforms = { uFall: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 0 }, uDensity: { value: 0.55 }, uScale: { value: 400 } };
function buildNadalSnow() {
  if (!NADAL_SNOW_COUNT) return null;
  const r = seeded(2512), seeds = new Float32Array(NADAL_SNOW_COUNT * 4);
  for (let i = 0; i < NADAL_SNOW_COUNT; i++) {
    seeds.set([(r() - 0.5) * 30, r() * 14, (r() - 0.5) * 30, r()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NADAL_SNOW_COUNT * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: nadalSnowUniforms,
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aSeed; uniform float uFall, uTime, uDensity, uScale; varying float vFade;
      void main(){
        float y = mod(aSeed.y - uFall * (0.75 + 0.5 * aSeed.w), 14.0);
        float ph = aSeed.w * 6.28318;
        vec3 p = vec3(aSeed.x + sin(uTime * 0.7 + ph) * 0.55, y, aSeed.z + cos(uTime * 0.55 + ph * 1.3) * 0.55);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 1.25 * clamp(uScale * (0.10 + 0.06 * aSeed.w) / max(1.0, -mv.z), 2.5, 9.5);
        float on = 1.0 - smoothstep(uDensity - 0.08, uDensity + 0.08, aSeed.w);
        vFade = on * smoothstep(2.5, 5.5, -mv.z) * smoothstep(0.0, 0.9, y) * (1.0 - smoothstep(12.2, 14.0, y));
      }`,
    fragmentShader: `uniform float uAlpha; varying float vFade;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float a = (1.0 - d * d) * vFade * uAlpha;
        gl_FragColor = vec4(0.95, 0.97, 1.0, a);
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.visible = false; pts.frustumCulled = false; pts.renderOrder = 2;
  scene.add(pts);
  return pts;
}
const nadalSnow = buildNadalSnow();

// ---- Per-frame update (called once a frame from main.js after animFinaleLights)
let nadalN = 0, nadalBeat = 0, nadalSnowFall = 0, nadalSnowTime = 0;
export function nadalFrame(dt, now) {
  const isNadal = song.stage === 'nadal';
  const active = isNadal && (G.state === 'play' || G.state === 'results' || (G.state === 'select' && !PHOTO.on)) && !G.practice;
  const was = nadalN;
  nadalN = active ? Math.min(1, was + (1 - was) * (1 - Math.exp(-Math.max(0, dt) / 0.25))) : 0;
  if (!nadalN && !was) return;

  const on = nadalN > 0.01;
  nadalBulbs.visible = on;
  if (nadalSnow) nadalSnow.visible = on;
  campanar?.setNight(on);

  // The song's beat, carried on by itself on the results (the song's clock has stopped: the lights would jump)
  nadalBeat = G.state === 'results' ? nadalBeat + dt / BEAT : now;
  const beat = nadalBeat, sinceFinale = G.state === 'select' ? -1 : beat - beatAtTime(song.beats, song.finale);
  const fin = smooth01(sinceFinale / 4); // the finale comes in over a bar

  // A steady winter night to the end. The finale's own lights (fx.js animFinaleLights) pulse the hemisphere on every beat;
  // here it is nearly all the light there is, so that flashed the whole plaça (+64% in one frame)
  plazaNight(nadalN, NADAL_NIGHT);
  if (on) { hemi.intensity = 1.6; sun.color.set(LIGHT.sun); }
  mulaGlow.value = bouGlow.value = dracGlow.value = campanarGlow.value = 0.62 * nadalN;
  confettiGlow.value = 0.9 * nadalN; // paper reads lit at night

  // Twinkling llumets; in the finale the colours run along the string, each melting into the next (never a step)
  const run = CALM.matches ? 0 : Math.max(0, sinceFinale) * 0.5, whole = Math.floor(run), part = smooth01(run - whole), cols = NADAL_LED_COLS.length;
  for (let i = 0; i < NADAL_BULB_META.length; i++) {
    const m = NADAL_BULB_META[i];
    nadalTmpCol.copy(NADAL_LED_COLS[(i + whole) % cols]).lerp(NADAL_LED_COLS[(i + whole + 1) % cols], part).multiplyScalar(0.7 + 0.3 * Math.sin(beat * 2.1 + m.phase));
    nadalBulbs.setColorAt(i, nadalTmpCol);
  }
  nadalBulbs.instanceColor.needsUpdate = true;

  // Snow from the very start: gentle early, stronger in the last carol (Allà dalt, beat >= 150) and finale
  if (nadalSnow) {
    const lastCarol = song.arrangement?.at(-1)?.[0] ?? 150;
    const ramp = Math.max(0, Math.min(1, (beat - lastCarol) / 8));
    const finBoost = 0.2 * fin;
    const speed = 1.15 + ramp * 0.65 + finBoost * 0.5;
    nadalSnowFall += dt * speed;
    nadalSnowTime += dt;
    nadalSnowUniforms.uFall.value = nadalSnowFall;
    nadalSnowUniforms.uTime.value = nadalSnowTime;
    nadalSnowUniforms.uDensity.value = 0.48 + ramp * 0.40 + finBoost * 0.60;
    nadalSnowUniforms.uAlpha.value = nadalN * (0.62 + ramp * 0.28 + finBoost * 0.10);
    nadalSnowUniforms.uScale.value = glc.height * 0.9;
  }
}
