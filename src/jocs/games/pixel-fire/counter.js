// Mulassa Pixel Fire — the free-places counter beside the belt ("free/max"): it bumps on each send, pulses when the belt
// is full and flashes ember red when a diable is refused.
export function createBeltCounter({ paving, labels, tween, ease }) {
  let label, base;
  function mount(level, { x, z, w, h }, show) {
    label = paving.makeLabel(); labels.add(label);
    label.sprite.scale.set(w, h, 1);
    label.sprite.position.set(x, 0, z);
    base = label.sprite.scale.clone();
    if (show) level.add(label.sprite);
  }
  const draw = (free, max) => label.draw(`${free}/${max}`);
  function bump(full) {
    const s = label.sprite;
    tween(full ? 0.5 : 0.2, (k, raw) => s.scale.copy(base).multiplyScalar(1 + (full ? 0.3 * Math.abs(Math.sin(raw * Math.PI * 2)) : 0.25 * Math.sin(Math.PI * raw))), ease.lin);
  }
  function flash() {
    const m = label.sprite.material;
    tween(0.5, (k, raw) => m.color.setRGB(1, 0.25 + 0.75 * raw, 0.2 + 0.8 * raw), ease.lin).then(() => m.color.setRGB(1, 1, 1));
  }
  return { mount, draw, bump, flash };
}
