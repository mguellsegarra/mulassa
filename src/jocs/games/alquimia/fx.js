// Embers rising from the cauldron and bursts of sparks, on one canvas over the scene.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GOLD = ['#ffd76a', '#ff9d3c', '#fff2d5'];
const SMOKE = ['#8d8497', '#6f6679'];
// One soft puff, drawn once and reused: a blur per frame would be too slow on a phone.
const puffSprite = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(235, 215, 235, .55)');
  g.addColorStop(1, 'rgba(235, 215, 235, 0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
})();

export function startFx(canvas, emberSource) {
  const ctx = canvas.getContext('2d');
  let bits = [], raf = 0, last = 0, embers = true;
  let width = 0, height = 0;
  // The new screen has not been laid out when the player taps. Read both dimensions after layout.
  const resize = new ResizeObserver(([{ contentRect }]) => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = contentRect.width;
    height = contentRect.height;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  });
  function wake() {
    if (reduced || raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function spawn(x, y, n, speed, colors, up) {
    if (reduced) return;
    wake();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (.3 + Math.random() * .7);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, r: 1.5 + Math.random() * 2.5, age: 0, life: .5 + Math.random() * .6, color: colors[i % colors.length] });
    }
  }
  function frame(now) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000));
    last = now;
    if (embers && width) {
      const p = emberSource();
      if (Math.random() < dt * 9) bits.push({ x: p.x + (Math.random() - .5) * p.w, y: p.y, vx: (Math.random() - .5) * 18, vy: -35 - Math.random() * 40, r: 1 + Math.random() * 1.6, age: 0, life: 1 + Math.random() * 1.2, color: GOLD[bits.length % 3] });
      if (Math.random() < dt * 7) bits.push({ x: p.x + (Math.random() - .5) * p.w * .5, y: p.y, vx: (Math.random() - .5) * 8, vy: -22 - Math.random() * 14, r: 10 + Math.random() * 6, age: 0, life: 2.4 + Math.random() * 1.2, puff: true, sway: Math.random() * 6 });
      if (Math.random() < dt * 6) bits.push({ x: p.x + (Math.random() - .5) * p.w * .9, y: p.fireY, vx: (Math.random() - .5) * 34, vy: -55 - Math.random() * 45, r: 1 + Math.random(), age: 0, life: .35 + Math.random() * .35, color: '#ffb04a' });
    }
    ctx.clearRect(0, 0, width, height);
    bits = bits.filter(b => (b.age += dt) < b.life);
    for (const b of bits) {
      const t = b.age / b.life;
      if (b.puff) { // rises slowly, sways and spreads as it fades
        b.x += (b.vx + Math.sin(b.age * 2 + b.sway) * 10) * dt;
        b.y += b.vy * dt;
        const size = b.r * (1 + t * 2.4);
        ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, t * 1.15)) * .7;
        ctx.drawImage(puffSprite, b.x - size, b.y - size, size * 2, size * 2);
        continue;
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 40 * dt;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = embers || bits.length ? requestAnimationFrame(frame) : 0;
  }
  if (!reduced) resize.observe(canvas);
  wake();
  return {
    burst: (x, y) => spawn(x, y, 46, 260, GOLD, 60),
    puff: (x, y) => spawn(x, y, 16, 60, SMOKE, 50),
    embers(on) { embers = on; bits = []; if (on) wake(); },
    stop() { cancelAnimationFrame(raf); resize.disconnect(); },
  };
}

// The bench and the menu cross-fade, so the bench's blurred backdrop never cuts in
export const fade = (el, from, to) => (!el || matchMedia('(prefers-reduced-motion: reduce)').matches ? Promise.resolve()
  : el.animate({ opacity: [from, to] }, { duration: 240, easing: 'ease-out' }).finished.catch(() => {}));

// The tapped element flies to its slot. .orb is content-box with 8% padding; copy its resolved --orb width instead of border-box b.width.
export function flyOrb(layer, from, to, ms) {
  if (reduced || !from) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const ghost = from.cloneNode(true);
  ghost.classList.add('alq-ghost');
  Object.assign(ghost.style, { left: `${b.left}px`, top: `${b.top}px` });
  ghost.style.setProperty('--orb', getComputedStyle(to).width);
  layer.append(ghost);
  const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
  ghost.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: ms, easing: 'ease-in' }).onfinish = () => ghost.remove();
}
