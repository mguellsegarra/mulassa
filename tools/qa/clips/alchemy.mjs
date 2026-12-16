// Mulassa Alchemy's clips for the games selector (tools/qa/record-clip.mjs): the cauldron close up, without the Mulassa
// (the card below already shows her), drawn by one shader over a painted plate (clips/alchemy/index.html). Fire, brew,
// bubbles, steam and embers move; nothing is played, so nothing jumps.
// The plate is a Codex edit of public/jocs/alchemy/cards/menu-escriptori.jpg; the shader's positions are in its pixels.
// Run `npm run dev` first; PORT if it is not 5178.
export const url = `http://localhost:${process.env.PORT ?? 5178}/tools/qa/clips/alchemy/`;
export const seconds = 10;
export const crf = 25;
export const clips = [{ name: 'alchemy', viewport: [1920, 720] }, { name: 'alchemy-tall', viewport: [768, 720] }];

export async function prepare(page) {
  await page.waitForFunction(() => window.ready);
  // the scene's clock starts when the recorder holds it, so every clip begins on the same frame
  await page.evaluate(() => { const hold = window.__clip.hold; window.__clip.hold = () => { hold(); window.held = true; }; });
}
