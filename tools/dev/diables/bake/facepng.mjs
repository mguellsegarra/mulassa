// Renders each layer of decals/face.svg (eyes, brows, mouth, blush) to its own transparent PNG at 1024 px wide, in a headless,
// sandboxed Chrome. Usage: node facepng.mjs <face.svg> <out dir> <playwright dir>
import { readFileSync } from 'node:fs';
const { withSandboxedBrowser } = await import('/Users/marc/.agents/skills/chrome/scripts/sandboxed-browser.mjs');
const [svgPath, out, pw] = process.argv.slice(2);
const svg = readFileSync(svgPath, 'utf8'), W = 1024, H = Math.round(W * 170.6 / 260);
await withSandboxedBrowser({ playwrightFrom: pw, minimumChromeVersion: '158.0.8127.0' }, async browser => {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${W}px;height:${H}px}</style>${svg}`);
  for (const layer of ['eyes', 'brows', 'mouth', 'blush']) {
    await page.evaluate(l => { for (const g of document.querySelectorAll('svg > g')) g.style.display = g.id === l ? '' : 'none'; }, layer);
    await page.screenshot({ path: `${out}/face_${layer}.png`, omitBackground: true });
  }
});
