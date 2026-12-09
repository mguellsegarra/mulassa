# Image generation with Nano Banana 3

How agents make raster art (shop photos, social posts, picker images, references) with Google's Nano Banana 3
(`gemini-nano-banana-3`). Source: [flaviocopes.com/nano-banana-3](https://flaviocopes.com/nano-banana-3/) (8 Dec 2026),
a secondary source: check parameter names and prices against
[ai.google.dev image generation](https://ai.google.dev/gemini-api/docs/image-generation) before relying on them in code.

Every output carries an invisible SynthID watermark and C2PA credentials. The game's own rules still apply on top of
this page: the senyera has four red bars on yellow, no brand logos we do not own, and art is judged inside its scene
at its real size.

## Which route

| Route | When | Cost |
| --- | --- | --- |
| **Google Flow** in Chrome (owner's Google AI Ultra account, Image · Nano Banana 3) | Default for agent work: one-offs and batches of a few dozen | 0 credits on Ultra |
| Gemini API (`@google/genai`, `google-genai`, curl) | Scripted pipelines, masks, layer decomposition, SVG, upscaling in code | Paid key only; ~$0.034 per 1K image. No key in the `Agents` vault yet: ask the owner |
| Codex imagegen | Mulassa Games picker images (`docs/ui/games-menu-images.md`) | — |

Flow also does layer extraction, layered SVG export, batch edit of up to 5 images, Style Packs and upscaling to 8K, so
most API recipes below have a button there. Drive Flow through the browser tools (`browsermcp` on mac-studio), check the
signed-in account first, and download the results into the task's own folder, never into the repository unless the
file is the deliverable.

## Prompt rules

- **Name the object, its material and form**, then exclude what you do not want in so many words: «zero drop shadow,
  zero outer glow», «no text», «no logo».
- **Exact colours as HEX** (`#C8102E`), fonts by family name. Both are honoured.
- **Edit, don't regenerate.** Iterate on the same image (Flow: edit the result; API: `previous_interaction_id`) and
  say what must stay: «keep the exact silhouette, proportions and transparent background».
- **References**: up to 14 images (up to 10 objects and 4 characters). For a real figure (Mulassa, Bou, Drac) pass real
  photos of it, not a description from memory, and compare the result against them before showing it.
- **Text on packaging or posters** is generated in the image: name it in quotes. Never paste a logo or lettering on
  top afterwards with a script; it looks fake.
- Prototype at 1K with `minimal` or `medium` thinking; use `high` only for decomposition or hard compositions.
  Upscale only the picked image.

## Capabilities worth knowing

- **Transparent PNG**: RGBA output with clean edges (stickers, icons, cut-out products). Also keeps an existing
  transparency while recolouring.
- **Layer decomposition**: one flat image → 3–6 full-canvas layers. Layer 0 is the background with the foreground
  inpainted away; layers 1–N are transparent PNGs at the original coordinates. Useful to animate parts separately or
  swap a background.
- **Hard mask edits**: a same-size binary PNG; white (≥128) may change, black stays byte-identical.
- **Segmentation by name**: «extract the Mulassa as a full-canvas transparent PNG».
- **Layered SVG**: live `<text>`, `<g>` groups and real `<rect>`s with the given HEX, but textures stay embedded base64
  PNGs (one test was 2.68 MB). Not a lightweight vector: hand-written SVG is still better for UI icons, diagrams and
  OG cards.
- **Upscale** 1K → 2K/4K/8K keeping composition and ratio. 8K needs a ≥2K input (1K → 2K → 8K in two steps).
- **Perception**: instance segmentation maps, metric depth (m) and surface normals as lossless PNG.
- Aspect ratios from `1:8` to `8:1`; video frames accepted as input; optional Google Search grounding.

## API recipes

Client: API version `v1beta` (`httpOptions: { apiVersion: 'v1beta' }`), timeout ≥ 300 000 ms for decomposition, SVG and
4K/8K. The key comes from `GEMINI_API_KEY`; read it with `op run`/`op read`, never print it. Main endpoint: Interactions
(`v1beta/interactions`); `generateContent` works too (`imageConfig.background`, `imageConfig.task`,
`imageMetadata.referenceType` in upper case). Batch API is half price.

- **Transparent asset**: `response_format: { type: 'image', background: 'transparent', mime_type: 'image/png',
  aspect_ratio: '1:1', image_size: '1K' }`. Transparent + `image/jpeg` → `400 INVALID_ARGUMENT`. Read
  `output_image.data` (base64).
- **Second turn**: pass the first call's `id` as `previous_interaction_id`; no re-upload.
- **Decomposition**: image + text, `generation_config: { thinking_level: 'high' }`, PNG. **Leave `background` unset**
  (transparent would also empty layer 0). Prompt for N full-canvas registered layers at the exact original pixel
  coordinates and scale, no re-centring, enlarging or cropping, and name each layer. Each layer bills as one output
  image. Read every `content` item of type `image` from the `model_output` steps.
- **Layered SVG**: `generation_config.image_config.task: 'svg_layering'`, `thinking_level: 'medium'`,
  `response_modalities: ['text', 'image']`. Single turn only, no grounding. Over curl add `Api-Revision: 2026-05-20`.
- **Upscale**: `image_config.task: 'upscale'`, `image_size: '2K' | '4K' | '8K'`, 1–14 images. No text prompt, no
  `aspect_ratio` (both → 400). No thinking tokens.
- **Masked edit**: base image with `annotations: [{ type: 'image_metadata', reference_type: 'base_image' }]`, mask with
  `reference_type: 'mask'`.
- Never set `max_output_tokens` on Nano Banana models: it does not cap image tokens and can break the request. Control
  cost with `thinking_level` and `image_size`.

Measured times at 1K: a single image 12–16 s, decomposition ~44 s, SVG ~52 s. Run them in the background and keep
working; never block a reply on them.

Prices per image (Standard / Batch): 1K $0.034 / $0.017, 2K $0.050 / $0.025, 4K $0.113 / $0.057, 8K $0.340 / $0.170.
Thinking tokens bill at $7.50 per 1M on top.
