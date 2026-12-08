// Mulassa Pixel Fire — the diables' bodies: building them, the queue's hops, landings, the jump onto the belt, the linked
// pairs' rope and the pose each frame. game.js decides where they go (from the simulator); this moves and draws them.
import * as THREE from 'three';
import { REF } from './stage.js';
import { createBraser } from './braser.js';
import { smokeBall } from './hazardArt.js';
import { mechTex } from './hazardImg.js';

// A linked pair's rope hangs from one to the other while both stand in the queues or the waiting slots; its knots sit
// ROPE.knot in from each end and ROPE.top down the drawing, its ends ROPE.hand above their feet (on screen, in diables' units).
// shortcut: it joins the first two members only; a link of three or more needs a rope per neighbouring pair.
const ROPE = { knot: 0.06, top: 0.2, hand: 0.5, aspect: 156 / 512 };

export function createActors({ paving, particles, tween, ease, labels, camera, getState }) {
  const tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3();
  let links = [];
  const braser = createBraser();
  // Squash (+) or stretch (-) that rings out and settles; pose() reads a.sq
  const squash = (a, q) => tween(0.35, (k, raw) => (a.sq = q * (1 - raw) * Math.cos(raw * 8)), ease.lin);

  function make(d, c) {
    const { world, level, pal } = getState();
    // sq: a decaying squash (+) or stretch (-) the pose adds to the body
    const a = { ...d, ...paving.makeDiable(pal[d.color]), col: c, state: 'col', s: 0, lane: '', pending: 0, sq: 0 };
    a.g.scale.set(world.ds, world.ds * 0.6, world.ds);
    const label = paving.makeLabel(); labels.add(label); a.label = label; label.draw(a.ammo);
    // the count shrinks less than the diable, to stay readable
    const k = 0.85 * REF.count * Math.sqrt(REF.unit / REF.diable);
    label.sprite.scale.x *= k; label.sprite.scale.y *= k / 0.6;
    a.g.add(label.sprite); a.hit.userData.actor = a; level.add(a.g);
    // a hidden diable stands inside a smoke ball, colour and count unseen, until she reaches the head of her queue
    if (a.hooded) { a.fog = smokeBall(); a.g.add(a.fog); }
    return a;
  }

  // a level's queues are made: the rope bars between the members of each linked group
  function link(all, level) {
    links = [...new Set(all.map((a) => a.link).filter((k) => k != null))].map((k) => {
      const rope = new THREE.Sprite(new THREE.SpriteMaterial({ map: mechTex('rope'), depthTest: false, toneMapped: false }));
      rope.renderOrder = 6;
      level.add(rope);
      return { rope, members: all.filter((a) => a.link === k) };
    });
  }

  function placeInColumn(a, j, to, instant) {
    const { world, pal } = getState();
    a.g.visible = j < 5;
    const reveal = !instant && !j && a.hooded; // the smoke clears at the head of its queue, once she has got there
    if (!j && a.hooded) { a.hooded = false; if (!reveal) clearFog(a); }
    a.sp.setTint(pal[a.color]); a.label.draw(a.ammo, j > 0); a.sp.fade(j > 0); a.g.rotation.y = 0; // behind the head she fades with her count
    if (instant) { a.g.position.copy(to); return; }
    // the queue closes up from the head back, each diable a beat after the one in front, with a little hop and landing squash
    (j ? tween(0.05 * j, () => {}) : Promise.resolve()).then(() => {
      if (a.state !== 'col') return;
      const from = a.g.position.clone();
      return tween(0.25, (k, raw) => { a.g.position.lerpVectors(from, to, k); a.g.position.y = Math.sin(Math.PI * raw) * 0.3 * world.sc; }, ease.back);
    }).then(() => {
      if (a.state !== 'col') return;
      a.g.position.y = 0; squash(a, 0.7);
      if (!reveal) return;
      // the smoke blows away: the ball swells and fades as a grey puff drifts up, and she stretches out of it
      particles.smoke(tmpV.set(to.x, 0.9 * world.ds, to.z), 14); squash(a, -1.2); a.sp.lift();
      const fog = a.fog, s0 = fog.scale.clone();
      fog.material.transparent = true;
      a.fog = null; // pose() shows her from now on, under the fading ball
      tween(0.35, (k) => { fog.scale.copy(s0).multiplyScalar(1 + 0.6 * k); fog.material.opacity = 1 - k; }, ease.lin).then(() => clearFog({ fog }));
    });
  }
  const clearFog = (a) => { if (!a.fog) return; a.fog.removeFromParent(); a.fog.material.dispose(); a.fog = null; }; // the cloud's texture is shared

  function moveTo(a, to, dur) {
    const { world } = getState(), from = a.g.position.clone(), landing = a.state === 'toWait'; // a diable coming off the belt, not one shuffling along
    return tween(dur, (k, raw) => {
      a.g.position.lerpVectors(from, to, k);
      a.g.position.y = Math.sin(Math.PI * raw) * 0.5 * world.sc;
    }).then(() => { if (landing) { particles.ring(tmpV.set(to.x, 0.1, to.z), 12, world.ds * 1.4); squash(a, 1); } });
  }

  // the jump from the queue onto the belt's first station `to`, landing after `dur` as the simulator puts it there
  async function hop(a, delay, to, dur) {
    const { world } = getState();
    clearFog(a); // sent before she had landed at the head: the smoke does not ride along
    if (delay) await tween(delay, () => {});
    const rope = a.link != null && links.find((l) => l.members.includes(a));
    // the rope snaps as the pair is sent: sparks at its middle
    if (rope && !delay) { const [m, n] = rope.members; particles.burstSparks(tmpV.addVectors(m.g.position, n.g.position).multiplyScalar(0.5).setY(0.45 * world.ds), 16, 4); }
    const from = a.g.position.clone(), r0 = a.g.rotation.y;
    await tween(dur, (k, raw) => {
      a.g.position.lerpVectors(from, to, k); a.g.position.y = Math.sin(Math.PI * raw) * 0.5 * world.sc;
      a.g.rotation.y = r0 + (Math.PI - r0) * k; a.body.scale.set(1 - 0.15 * Math.sin(Math.PI * raw), 1 + 0.2 * Math.sin(Math.PI * raw), 1);
    });
    a.state = 'belt';
    braser.light(a);
    if (rope) particles.burstSparks(tmpV.set(to.x, 0.3 * world.ds, to.z), 6, 3);
  }

  // moves a world point sideways (along the camera's right) until a label of half-width hw round it fits the screen
  const cr = new THREE.Vector3(), ft = new THREE.Vector3();
  function keepOnScreen(p, hw) {
    const half = (camera.right - camera.left) / camera.zoom / 2, x = tmpN.copy(p).project(camera).x, m = 0.02 + hw / half;
    const nx = Math.min(1 - m, Math.max(-1 + m, x));
    if (nx !== x) p.addScaledVector(cr.set(1, 0, 0).applyQuaternion(camera.quaternion), (nx - x) * half);
  }

  function pose(all, dt) {
    const { world } = getState();
    for (const a of all) {
      if (a.state === 'col' || a.state === 'wait') {
        // standing still is the rig's own slow breathing (diableAnim.js): here only the landing's squash
        if (!a.slump) { a.body.position.y = 0; a.body.scale.set(1 + 0.25 * a.sq, 1 - 0.25 * a.sq, 1); }
        a.label.sprite.visible = true;
      }
      a.sp.follow(a.g, a.body, a.state === 'jump' ? 'jump' : ['belt', 'burning'].includes(a.state) ? 'belt' : a.state === 'toWait' ? 'walk' : 'stand', dt, camera, 0.2);
      a.sp.umbrella(['belt', 'burning'].includes(a.state));
      // a hammer is only its tool, and in its queue a locked diable only its padlock (hazards.js); one sent before the key lands shows itself
      if (a.tool || a.fog || (a.shut && (a.shut.sprite.visible = a.state === 'col'))) a.sp.root.visible = a.label.sprite.visible = false;
      a.sp.root.updateMatrixWorld(true);
      a.g.updateMatrixWorld(true);
      // the ammo count: under her feet (owner's pick, 7 Dec 2026), so it never covers her; above the head it would sit on
      // the one in front in the queues. Nudged back inside the screen
      a.sp.chest(tmpV);
      const foot = a.sp.root.localToWorld(ft.set(0, 0, 0));
      tmpV.lerpVectors(foot, tmpV, REF.countAt).sub(foot); // -1.6: as far below the feet as 1.6 of the feet-to-chest height (owner: a gap under them)
      // eased, so it rides along with her but not every step of the trot
      if (!a.lblOff) a.lblOff = tmpV.clone(); else a.lblOff.lerp(tmpV, 1 - Math.exp(-dt * 4));
      tmpV.copy(foot).add(a.lblOff);
      if (a.pipe != null && a.state === 'col') tmpV.y -= 0.14 * world.pitch * Math.SQRT2; // under her maw's count (mouths.js)
      keepOnScreen(tmpV, a.label.sprite.scale.x * a.g.scale.x / 2);
      a.g.worldToLocal(a.label.sprite.position.copy(tmpV));
    }
    braser.step(dt, getState(), camera); // after the diables: its tongue and flash reach this frame's tip
    for (const { rope, members } of links) {
      const [a, b] = members.filter((m) => ['col', 'wait'].includes(m.state) && m.g.visible).sort((m, n) => m.g.position.x - n.g.position.x);
      rope.visible = !!b;
      if (!b) continue;
      // as the screen sees them: depth shows 1/√2 as tall
      const dx = b.g.position.x - a.g.position.x, dy = (a.g.position.z - b.g.position.z) * Math.SQRT1_2;
      const w = Math.hypot(dx, dy) / (1 - 2 * ROPE.knot), h = ROPE.aspect * 1.16 * world.pitch;
      rope.material.rotation = Math.atan2(dy, dx);
      rope.scale.set(w, h, 1);
      rope.position.addVectors(a.g.position, b.g.position).multiplyScalar(0.5);
      rope.position.y += (ROPE.hand * world.ds - (0.5 - ROPE.top) * h) * Math.SQRT2;
    }
  }

  return { make, link, placeInColumn, moveTo, hop, pose, squash };
}
