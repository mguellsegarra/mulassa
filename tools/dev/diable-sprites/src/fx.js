// The carretilla's fire, drawn over the sprite from the mouth the atlas json gives per frame (json.tip):
// spray() sends up an umbrella of sparks that arc out and fall; fire() throws a fireball. Units: sheet px times `scale`
// (canvas px per sheet px), so a game and the viewer share it at any size.
const rnd = (a, b) => a + Math.random() * (b - a);

export function createFx() {
  const sparks = [], balls = [];
  let owed = 0;
  return {
    // sparks per second from the mouth at (x, y): a cone round straight up that opens out as gravity takes them
    spray(x, y, dt, scale, rate = 420) {
      owed += rate * dt;
      for (; owed >= 1; owed--) {
        const a = rnd(-1.25, 1.25), v = rnd(330, 520) * scale;
        sparks.push({ x, y, px: x, py: y, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, age: 0, life: rnd(.7, 1.25) });
      }
    },
    // a fireball leaving the mouth along dir ([dx, dy], unit); grow > 0 comes at the camera, < 0 goes away from it
    fire(x, y, dir, scale, grow = 0) {
      balls.push({ x, y, vx: dir[0] * 400 * scale, vy: dir[1] * 400 * scale, r: 22 * scale, grow, age: 0 });
      for (let i = 0; i < 40; i++) {   // the burst at the mouth
        const a = rnd(0, Math.PI * 2), v = rnd(60, 220) * scale;
        sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * scale, age: 0, life: rnd(.2, .45) });
      }
    },
    step(dt, scale) {
      for (const s of sparks) { s.px = s.x; s.py = s.y; s.vy += 640 * scale * dt; s.vx *= 1 - .35 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.age += dt; }
      for (let i = sparks.length; i--;) if (sparks[i].age > sparks[i].life) sparks.splice(i, 1);
      for (const b of balls) {
        b.age += dt; b.vy += 140 * scale * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r *= 1 + b.grow * dt;
        for (let i = 0; i < 3; i++) sparks.push({ x: b.x, y: b.y, px: b.x, py: b.y, vx: rnd(-60, 60) * scale, vy: rnd(-20, 60) * scale, age: 0, life: rnd(.2, .45) });   // embers behind it
      }
      for (let i = balls.length; i--;) if (balls[i].age > 1.3) balls.splice(i, 1);
    },
    clear() { sparks.length = 0; balls.length = 0; owed = 0; },
    draw(g, scale) {
      g.save();
      g.lineCap = 'round';
      for (const s of sparks) {   // a short streak, pale yellow when young, orange then red as it dies (reads on day and night)
        const f = 1 - s.age / s.life;
        g.strokeStyle = `rgba(${(225 + 30 * f) | 0},${(60 + 175 * f) | 0},${(20 + 120 * f * f) | 0},${Math.min(1, f * 1.6)})`;
        g.lineWidth = (1.2 + 2.2 * f) * scale;
        g.beginPath(); g.moveTo(s.px, s.py); g.lineTo(s.x + (s.x - s.px) * .6, s.y + (s.y - s.py) * .6); g.stroke();
      }
      g.restore();
      for (const b of balls) {   // chunky like the sheet: a dark outline, orange, a yellow core
        const f = Math.max(0, 1 - Math.max(0, b.age - .9) / .4), r = b.r;
        g.save(); g.globalAlpha = f;
        const ang = Math.atan2(b.vy, b.vx);
        g.translate(b.x, b.y); g.rotate(ang);
        const blob = (rr, tail) => { g.beginPath(); g.ellipse(-rr * tail * .5, 0, rr * (1 + tail * .5), rr, 0, 0, Math.PI * 2); };
        g.fillStyle = '#161211'; blob(r + 2.6 * scale, .7); g.fill();
        g.fillStyle = '#e8541d'; blob(r, .7); g.fill();
        g.fillStyle = '#f9a93a'; blob(r * .68, .45); g.fill();
        g.fillStyle = '#fff1b8'; g.beginPath(); g.arc(r * .2, -r * .1, r * .32, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    },
    get busy() { return sparks.length > 0 || balls.length > 0; },
  };
}

// Where a fireball goes in each view (up and forward; she faces left on the side and three-quarter views)
export const FIRE_DIR = { front: [[0, -1], .5], q34: [[-.42, -.91], .2], side: [[-.6, -.8], 0], back: [[0, -1], -.45] };
