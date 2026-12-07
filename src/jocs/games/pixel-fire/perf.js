// ?perf (dev): every 3 s the frame rate, the worst frame, what a frame costs in JS (the rigs, then three.js's render) and the
// draws, in the console, window.__perf and a line at the top (a phone has no console). ?perf=sync also waits for the GPU
export function createPerf(renderer) {
  const mode = new URLSearchParams(location.search).get('perf');
  if (mode == null) return null;
  const line = Object.assign(document.createElement('div'), { id: 'perf' });
  line.style.cssText = 'position:fixed;left:0;right:0;top:env(safe-area-inset-top);z-index:99;font:11px monospace;color:#fff;text-align:center;pointer-events:none';
  document.body.append(line);
  const gl = renderer.getContext(), px = new Uint8Array(4);
  let from = 0, prev = 0, n = 0, worst = 0, rig = 0, render = 0;
  return {
    frame(now, rigMs, renderMs, all) {
      if (mode === 'sync') { const t = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); renderMs += performance.now() - t; }
      if (!from) from = prev = now;
      else { n++; worst = Math.max(worst, now - prev); prev = now; rig += rigMs; render += renderMs; }
      if (now - from < 3000) return;
      window.__perf = {
        fps: +(n * 1000 / (now - from)).toFixed(1), worst: +worst.toFixed(1), rig: +(rig / n).toFixed(2), render: +(render / n).toFixed(2),
        diables: all.filter((a) => a.sp.root.visible && a.sp.root.parent).length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
      };
      line.textContent = Object.entries(window.__perf).map(([k, v]) => `${k} ${v}`).join(' · ');
      console.log('[perf]', line.textContent);
      from = now; n = worst = rig = render = 0;
    },
  };
}
