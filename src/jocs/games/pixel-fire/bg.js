// Infernal magma forge backdrop for Mulassa Pixel Fire (G1: Forja de Magma).
export function createInfernalBg() {
  const blocks = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 0.381966) % 1,
    y: (i * 0.713) % 1,
    size: 6 + (i % 4) * 4,
    speed: 0.04 + (i % 6) * 0.014,
    phase: i * 1.7,
    hot: i % 3 === 0,
  }));

  return (ctx, t, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#120305');
    g.addColorStop(0.52, '#2a0808');
    g.addColorStop(0.84, '#6e160a');
    g.addColorStop(1, '#d94412');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Basalt ridge silhouette at the foot
    const horizon = h * 0.78;
    ctx.fillStyle = '#180506';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, horizon + 12);
    ctx.lineTo(w * 0.18, horizon - 14);
    ctx.lineTo(w * 0.36, horizon + 6);
    ctx.lineTo(w * 0.56, horizon - 18);
    ctx.lineTo(w * 0.78, horizon + 8);
    ctx.lineTo(w, horizon - 10);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Breathing magma glow from below
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.8);
    const lava = ctx.createRadialGradient(w * 0.5, h * 1.02, 12, w * 0.5, h * 0.96, Math.max(w, h) * 0.65);
    lava.addColorStop(0, `rgba(255, 196, 58, ${0.46 + pulse * 0.16})`);
    lava.addColorStop(0.42, `rgba(255, 82, 18, ${0.26 + pulse * 0.1})`);
    lava.addColorStop(1, 'rgba(18, 3, 5, 0)');
    ctx.fillStyle = lava;
    ctx.fillRect(0, 0, w, h);

    // Glowing lava cracks along the bottom
    ctx.strokeStyle = `rgba(255, 152, 42, ${0.45 + pulse * 0.25})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.12, h);
    ctx.lineTo(w * 0.24, h * 0.9);
    ctx.lineTo(w * 0.42, h * 0.93);
    ctx.lineTo(w * 0.58, h * 0.86);
    ctx.lineTo(w * 0.76, h * 0.92);
    ctx.lineTo(w * 0.89, h);
    ctx.stroke();

    // Rising voxel embers
    for (const b of blocks) {
      const y = (1 - ((b.y + t * b.speed) % 1)) * (h + 24) - 12;
      const x = ((b.x + Math.sin(t * 0.8 + b.phase) * 0.02 + 1) % 1) * w;
      const a = Math.max(0, Math.min(1, (y / h) * 1.1)) * (0.45 + 0.45 * Math.sin(t * 3 + b.phase));
      ctx.fillStyle = b.hot ? `rgba(255, 230, 118, ${a})` : `rgba(255, 98, 28, ${a})`;
      ctx.fillRect(Math.round(x), Math.round(y), b.size, b.size);
    }
  };
}
