# Recerca: millor pipeline assistit per IA per a sprites 2D animats (Correfoc / Fire Devils)

Data: 6 de desembre de 2026  
Àmbit: només recerca per escollir el pipeline del primer POC del Diable (idle, parpelleig, caminar a saltets, aixecar la maça, disparar bola de foc, saltar/celebrar) en un joc Vite + Three.js que ha de córrer fluid en mòbils antics com un Galaxy S10.

## Context i diagnosi del que ja s'ha provat

He revisat les dues làmines de referència ([ref-diable-sheet.png](/Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b/tools/dev/diable-sprites/recerca/ref-diable-sheet.png) i [ref-lineup.jpg](/Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b/tools/dev/diable-sprites/recerca/ref-lineup.jpg)) i el prototip del worktree 2D ([game.js](/Volumes/development/worktrees/mulassa-tap-tap-dance/wip-diable-2d-7a4f79c954cb31f3/tools/dev/correfoc2d/game.js), [fig2d.js](/Volumes/development/worktrees/mulassa-tap-tap-dance/wip-diable-2d-7a4f79c954cb31f3/tools/dev/diables2d/fig2d.js), [sprite.js](/Volumes/development/worktrees/mulassa-tap-tap-dance/wip-diable-2d-7a4f79c954cb31f3/tools/dev/diables2d/sprite.js) i l'atlas [diable.png](/Volumes/development/worktrees/mulassa-tap-tap-dance/wip-diable-2d-7a4f79c954cb31f3/tools/dev/diables2d/sprites/diable.png)).

Aquesta inspecció aclareix tres fets clau que condicionen tota la decisió:

1. **Per què va fallar el 3D de Tripo renderitzat a sprites (`sprites/diable.png`)**: la malla generada té superfície irregular i ombrejat tou de plàstic sense contorn fosc. A 40-120 px d'alçada, les flames negres del vestit es fonen amb el vermell, les aixelles fan plecs rars i es perd la claredat gràfica de les làmines noves (`ref-diable-sheet.png`), que tenen contorn gruixut fosc (`#161211`), colors plans i silueta molt llegible (~2,5 caps d'alçada).
2. **Per què el prototip retallat (`fig2d.js`) es queda curt, però apunta en bona direcció**: `fig2d.js` ja demostra que un rig 2D lleuger en Three.js amb tinta del vestit per shader funciona molt bé per a variants de color i parpelleig. Però té quatre límits clars: fa servir un dibuix antic d'estil plastilina (`front.png`) sense contorn fosc; retalla polígons directament d'una imatge plana sense omplir els píxels tapats darrere braços i cames (apareixen talls o forats en moure'ls); anima amb sinusoides simples sense canvis de dibuix (swap frames); i genera **7 draw calls per diable** (amb 15-25 diables en pantalla entre cues, espera i rotllana, això són 105-175 draw calls només pels personatges, excessiu per a un Galaxy S10).
3. **Separar l'autoria del format d'execució**: en `game.js`, el mode `?sprites` (`sprite.js`) ja té l'arquitectura ideal per a runtime mòbil: un sol quad per diable, una màscara de tinta del vestit (`diable_mask.png`) i les coordenades `tip` per frame per emetre les espurnes de la carretilla des del punt exacte. A més, passar `sprite.js` a `THREE.InstancedMesh` permet dibuixar tots els diables en **1 sol draw call**. Per tant, no cal escollir un format d'execució pesat al navegador encara que l'autoria sigui esquelètica o vectorial: podem animar en 2D estructurat i **enfornar (bake) el resultat a un atlas de sprites** per al runtime de Three.js.

---

## 1. Comparativa dels 5 enfocaments

| Criteri | (a) Raster frame-by-frame (imatge/vídeo IA) | (b) Esquelètic 2D / retallable + IA en capes | (c) Vectorial (SVG / Lottie / Rive) | (d) Pixel art (PixelLab / Retro Diffusion) | (e) 3D-a-2D amb shader toon/contorn |
| --- | --- | --- | --- | --- | --- |
| **Qualitat a 40-120 px** | Mitjana-alta si es neteja bé, però els contorns ballen i els detalls fins (flames, maça) s'enborronen. | **Molt alta**: conserva exactament el traç gruixut i el contrast del dibuix original. | **Molt alta** (línies nítides a qualsevol escala) si el vector és fidel al concepte. | **Molt alta** a 48-96 px, llegibilitat excel·lent. | Baixa-mitjana amb malles IA (el contorn ressalta les imperfeccions de la malla); alta només amb modelat/retopo manual. |
| **Consistència entre frames** | **Baixa-mitjana**: tendència a ball de contorns, mutació de flames/botons, peus que rellisquen i maça que es doblega. | **Excel·lent**: cada peça és idèntica a cada frame; zero deriva d'identitat. | **Excel·lent**: geometria exacta a cada frame. | **Alta** dins d'eines especialitzades (PixelLab/Retro Diffusion) amb bloqueig de paleta. | **Excel·lent** en volum i proporcions; regular en contorns si el shader depèn de normals sorolloses. |
| **Fidelitat a `ref-diable-sheet.png`** | Mitjana: s'hi assembla però reinterpreta flames, cara i gruix de línia en cada generació. | **Exacta (100%)**: parteix directament dels píxels del full de referència. | Mitjana-alta: cal vectoritzar/redibuixar el full (la IA SVG no calca 1:1 sense canviar trets). | **Baixa**: canvia radicalment l'estil aprovat cap a retro pixelat. | Baixa sense retopologia i textures pintades a mà. |
| **Esforç (1r personatge + 5 més)** | Ràpid el primer intent (hores), però moltes iteracions i neteja manual de frames dolents. | Mitjà al principi (desglossar peces + muntar rig base), **molt ràpid** per als següents personatges i variants. | Alt al principi (vectorització neta per capes + muntatge); ràpid després si es reutilitza l'esquelet. | Baix-mitjà per a personatges senzills, però obliga a refer tota la direcció d'art i el fons. | Alt: netejar malles IA, retopologia, UVs i ajustar rig chibi acaba costant tant com modelar en Blender. |
| **Reutilització de variants (colors + cares)** | **Dolenta**: el color del vestit es pot tenyir amb màscara, però canviar cara (noia/barba/avi) obliga a regenerar o fer composició frame a frame. | **Excel·lent**: 1 sol rig i 1 sol conjunt d'animacions; només canvies la capa `cara` i la màscara de color. | **Excel·lent**: canvis d'estil/skins trivials en Rive o SVG per grups. | Mitjana: cal regenerar o editar a mà en Aseprite les cares/variants frame a frame. | Bona en teoria (skins/materials), però rígida si la malla IA no està separada per parts. |
| **Cost a runtime en Three.js / S10 (15-25 diables)** | **Mínim**: 1 atlas PNG/KTX2, 1 quad per diable (o 1 draw call amb `InstancedMesh`), 0 càlcul d'ossos en CPU. | **Mínim si s'enforna a atlas** (mateix que raster); baix-mitjà en viu (`spine-threejs` o malla unificada <20 ossos; malament si són 7 meshes separats com `fig2d.js`). | **Alt en viu dins Three.js** (Lottie/Rive requereixen `CanvasTexture` dinàmica o contextos WebGL extra); **mínim** si s'enforna a atlas. | **Mínim**: textures diminutes (64x64 o 128x128 per cel·la), VRAM mínima, 1 draw call instanciat. | **Mínim** (ja que es renderitza offline a atlas de sprites). |
| **Llicències i costos** | Local: 0 EUR (`LTX-2.3` gratuït <10M $/any; `Wan 2.2` Apache 2.0). Cloud fal.ai: ~0,02-0,17 $/s (~0,50-2 $ per acció). SaaS sprites: 10-20 $/mes. | Rig JS propi + `Qwen-Image-Layered`: 0 EUR local (Apache 2.0) o ~0,05 $/imatge a fal.ai. **Spine**: 99 $ (Essential) o 449 $ (Pro) pagament únic; llicència obligatòria per usar `spine-threejs`. **Live2D**: SDK gratuït <10M JPY/any però Editor Pro de pagament. **LoongBones**: web/gratuït amb ecosistemes més petits. | **Recraft API**: ~0,08 $/SVG (drets comercials). **Rive**: runtimes MIT gratuïts, però eliminar la pantalla splash requereix pla Cadet (~9 $/mes anual o ~17 $/mes mensual). **Lottie/dotLottie**: gratuït/MIT. | **PixelLab**: ~12 $/mes (prova gratuïta). **Retro Diffusion**: 0,03-0,18 $/imatge o 65 $ extensió Aseprite. **Aseprite**: 19,99 $ pagament únic. | **Tripo/Meshy**: crèdits de pagament. **Blender**: GPL gratuït. Però rebutjat si exigeix treball manual en Blender. |

### Anàlisi detallada de cada enfocament

#### (a) Sprites raster frame-by-frame (imatge-a-imatge i vídeo-a-sprite)
Hi ha tres sub-rutes:
- **Generadors web de sprite sheets (Ludo.ai, AutoSprite, SpriteCook, Sprixen)**: pugen una imatge base i generen tires de walk/idle/attack per 10-20 $/mes. Funcionen raonablement bé amb arquetips genèrics (cavaller, mag), però pateixen amb accessoris culturals específics com la maça de Valls amb carretilla, el ceptrot de Llucifer o els cascavells de la Diablessa, i no s'integren de manera determinista en un pipeline local de codi.
- **Edició d'imatge encadenada (`Qwen-Image-2.1-Edit`, `FLUX Kontext`, `Nano Banana Pro`, `GPT Image`)**: generar una graella de 8-16 frames d'un sol cop quasi sempre produeix "bleed" entre cel·les, canvis de proporció ("efecte respiració") i pèrdua del gruix de contorn. Fer-ho frame a frame amb referència millora la identitat però acumula deriva d'escala i posició dels peus.
- **Vídeo-a-sprite (`Kling 3`, `Wan 2.2 Animate`, `Seedance 2`, `LTX-2.3`)**: es posa el diable sobre fons sòlid, es genera un clip de 3-5 s (amb `start_image` = `end_image` per fer bucle, o transferència de moviment amb `Wan 2.2 Animate` a partir d'un vídeo real fent el ball a saltets), s'extreuen 8-12 frames amb `ffmpeg`, es treu el fons amb `rembg`/chroma-key, s'ancoren els peus i s'empaqueta l'atlas. Aporta moviment 2.5D molt orgànic, però els models de vídeo difusiu pateixen especialment amb pals prims i llargs (la maça tendeix a doblegar-se o fondre's), ball de contorns i halos de transparència. A més, trenca la reutilització de cares.

#### (b) Animació esquelètica 2D / retallable (cut-out) assistida per IA
Aquí el salt qualitatiu del desembre 2025/2026 és **`Qwen-Image-Layered`** (Alibaba Qwen, Apache 2.0, desembre 2025): a diferència de SAM2 o un simple retall de polígon, descompon una il·lustració plana en capes RGBA independents i **pinta (inpaints) automàticament els píxels tapats** darrere els braços, el cap o la maça.
Amb les peces netes (caputxa, cara intercanviable, ulls oberts/tancats, tronc, braços, cames, maça), hi ha tres opcions de rig:
- **Rig 2D lleuger propi en JSON/JS/Three.js (o Canvas2D) enfornat a atlas**: evolució directa del que ja existeix a `fig2d.js` + `sprite.js`, però amb peces amb solapament arrodonit, corbes d'animació reals (anticipació, squash-and-stretch, saltet asimètric, retrocés de tir), canvis de vista frontal/esquena/lateral (ja dibuixades a `ref-diable-sheet.png`) i 1-2 swap-frames de cames aixecades. Enfornant-ho offline a un atlas PNG + màscara + JSON (`tip` exacte per frame), el cost al Galaxy S10 és mínim i els agents IA ho controlen de punta a punta.
- **Spine 2D (`@esotericsoftware/spine-threejs`)**: l'estàndard industrial per a jocs 2D. Els seus **Skins** resolen les variants (noia/barba/avi) i les malles amb pesos (només a Spine Pro, 449 $) permeten doblegar la casaca i les flames sense talls rígids. El límit és clar: requereix animar a mà en la GUI de Spine, i la llicència de Spine obliga que **tots** els desenvolupadors que compilen/integren `@esotericsoftware/spine-threejs` tinguin llicència (si en canvi s'exporten seqüències PNG fora del runtime, la llicència només cal per a qui fa servir l'Editor).
- **DragonBones / LoongBones, Live2D, Godot/Unity 2D**: DragonBones original està abandonat i el seu successor web és **LoongBones** (amb ports comunitaris com `@flyskypie/dragonbones-threejs`, ecosistema fràgil). **Live2D** està pensat per a bustos anime/VTuber, no té integració nativa neta amb Three.js i cobra subscripció d'Editor Pro. **Godot 2D / Unity 2D** no tenen runtime lleuger per a Three.js: només servirien com a editor per exportar tires PNG, afegint pes de motor innecessari.

#### (c) Vectorial (SVG / Lottie / Rive)
L'estil de `ref-diable-sheet.png` (contorn uniforme + colors plans) encaixa visualment molt bé amb vector, però xoca amb dues realitats tècniques:
- **Cost d'autoria fidel**: eines com **Recraft V4/V4.1 Vector** (~0,08 $/SVG) generen vectors molt nets des de zero o des d'un estil, però no calquen fidelment un character sheet existent separant automàticament cada articulació en grups nets per animar. Vectoritzar per capes el Diable i els altres 5 personatges del lineup requereix força feina manual (Illustrator/Inkscape/Rive).
- **Fricció dins Three.js en mòbil**: **dotLottie / Lottie** sobre Three.js obliga a rasteritzar vectors a un `<canvas>` i pujar-lo com a `CanvasTexture` cada frame: amb 15-25 personatges simultanis en un Galaxy S10, el cost de CPU i pujada de textures mata el framerate. **Rive** (`@rive-app/webgl2`, runtime MIT, però pla Cadet de 9-17 $/mes per treure la splash screen) té un motor WebGL2 excel·lent per a UI o jocs 100% Rive, però integrar-lo dins una escena 3D de Three.js requereix contextos offscreen compartits (`useOffscreenRenderer: true`) o passar per `CanvasTexture`. Només té sentit si s'enforna a atlas, i llavors perds l'avantatge del vector en temps real.

#### (d) Pixel art
És l'única categoria on els generadors 2D dedicats (**PixelLab**, **Retro Diffusion**) produeixen resultats consistents en múltiples direccions (4/8 angles) i animacions netes. Funciona de meravella a 40-120 px i costa gairebé zero de renderitzar. **Però obliga a abandonar l'estil aprovat** de `ref-lineup.jpg` i refer la coherència visual amb la banda del poble (`fons/codex-1.png`) i la resta de jocs de la Mulassa. Només seria recomanable si en Marc volgués canviar explícitament a estètica retro pixel art.

#### (e) 3D-a-2D amb shader toon/contorn
En teoria, un model 3D amb shader unlit/cel + contorn (Solidify amb normals invertides o Freestyle) i càmera ortogràfica resol la consistència i tots els angles. A la pràctica, amb malles generades per IA (Tripo, Meshy), la topologia és sorollosa i densa: els contorns d'extrusió o detecció de vores (Sobel/Freestyle) ressalten cada bony de la malla i creen taques negres i parpelleigs en moviment. Arreglar-ho exigeix retopologia, suavitzat de normals, UVs nets i pintura plana en Blender: just el flux de modelat manual en Blender que ja s'ha descartat. **El 3D-a-2D no supera el 2D per a aquest estil.**

---

## 2. Què gestionen millor (i on fallen) els agents de codi IA (Claude, Codex, Gemini)

Hi ha molta diferència entre formats que un agent de codi pot generar, modificar i verificar en bucle tancat i formats que exigeixen un editor visual humà.

| Format / tasca | Fiabilitat d'un agent de codi IA | On brilla l'agent | On falla de debò |
| --- | --- | --- | --- |
| **Rig 2D propi en JSON + JS (pivots, capes, keyframes, easing) + script de bake a atlas** | **Molt alta** | Defineix jerarquies d'ossos, corbes d'animació, físiques de molla, shaders de tinta, scripts de bake (Playwright/Canvas) i inspecciona els fulls de contacte PNG visualment per corregir pivotes i timings. | Si no se li donen referències de timing ni bucle visual, tendeix a fer animacions rígides amb `Math.sin` (aspecte robòtic/ninot de paper). |
| **Pipeline de postprocés de sprites (ffmpeg, rembg/chroma, ancoratge de peus, packing, detecció de `tip`)** | **Molt alta** | Automatitza talls, aliniament del terra, eliminació de halos verds, màscares de color i metadades JSON de forma 100% reproduïble. | No pot arreglar per codi un vídeo IA on la maça desapareix o la cara es deforma. |
| **Three.js `InstancedMesh` / shader d'atlas** | **Molt alta** | Escriu el reproductor d'atlas instanciat, el tint del vestit i la integració de partícules (`tip`) sense fricció. | Cal mesurar en dispositiu real (Galaxy S10) per no introduir costos de shaders o memòria. |
| **SVG animat (CSS / JS sobre grups `<g>`)** | **Mitjana-alta** (si l'SVG ve fet) / **Baixa** (si l'ha de dibuixar l'agent) | Anima molt bé transformacions de grups (`rotate`, `translate`, `scale`) d'un SVG ja separat en parts. | Si l'agent dibuixa el personatge en `<path>` des de zero, surt geomètric i perd la gràcia de `ref-diable-sheet.png`. El *path morphing* sol trencar-se per desquadrament de nodes. |
| **Lottie JSON** | **Baixa** (en brut) / **Mitjana-alta** (amb MCP com Lottie Creator MCP) | Pot editar propietats simples o operar via eines MCP estructurades. | Escriure Lottie JSON a pèl falla sovint per l'esquema niat d'After Effects (arrays `ti`/`to`, precomps, corbes Bézier trencades). |
| **Spine JSON / `.skel`** | **Molt baixa** (autoria) / **Alta** (integració de codi) | Integra `@esotericsoftware/spine-threejs` o fa petits scripts sobre JSON ja existents (canviar noms de slots). | Quasi impossible que generi un rig Spine vàlid des de zero: entrenament escàs i no pot calcular pesos de vèrtexs ni deformacions de malla a cegues. |
| **Rive (`.riv`)** | **Nul·la** (autoria del fitxer) / **Alta** (codi runtime) | Connecta la màquina d'estats des de JS (`@rive-app/webgl2`) i pot escriure AnimaScript. | `.riv` és un format binari propietari: l'agent no pot obrir-lo, riggejar ni posar keyframes sense intervenció humana a l'editor Rive. |

**Conclusió pràctica d'agents**: qualsevol pipeline on l'autoria de l'animació visqui en **peces PNG/RGBA netes + un rig/timeline declaratiu en JSON/JS + un script que renderitza tires de comprovació per inspecció visual** multiplica per 5 la velocitat i l'autonomia dels agents (Claude, Codex, Gemini) respecte a Spine, Rive o Lottie.

---

## 3. Eines i models estat de l'art (desembre 2026) i encaix al Mac Studio local

He comprovat el maquinari d'aquesta màquina: és un **Apple M5 Max amb 64 GB de memòria unificada**, i ja té instal·lats `mflux` (`/Volumes/development/projects/image-gen`), `mlx-video` (`/Volumes/development/projects/video-gen`) i `fal-gen` (`/Volumes/development/projects/fal-gen`).

### Descomposició en capes i extracció de peces (per a rig 2D)
- **Qwen-Image-Layered** (Alibaba Qwen, publicat el 19/12/2025, **Apache 2.0**): estat de l'art obert per descompondre una il·lustració RGB en 3-10 capes RGBA amb *inpainting* dels píxels tapats i exportació a PSD/ZIP.
  - *Cloud*: `fal-ai/qwen-image-layered` (~**0,05 $/imatge**).
  - *Local al Mac Studio 64 GB*: gratuït via Python Diffusers o ComfyUI (`ComfyUI-AppleSilicon-Optimized`). No té binari natiu a la instal·lació actual de `mflux` (he verificat els binaris locals).
- **SAM 2 / BiRefNet / `rembg`** (codi obert, gratuït): corre en segons localment a Apple Silicon per a retalls nets i eliminació de fons.

### Generació i edició consistent de poses / variants d'imatge
- **Qwen-Image-2.1-Edit** (ja instal·lat localment via `mflux-generate-qwen-2.1-edit`, ~22 s/imatge a 1024x1024): molt bo per generar variants de cara (barba, avi) o poses concretes a partir de `ref-diable-sheet.png`. **Avís de llicència**: els pesos de `Qwen-Image-2.1` són només per a recerca/avaluació; per a ús comercial cal fer servir **Qwen-Image (2512, Apache 2.0)** o un model cloud amb drets comercials.
- **FLUX.1 Kontext / FLUX.2-Edit** (ja disponibles binaris locals `mflux-generate-kontext` i `mflux-generate-flux2-edit`, i en cloud via API): forts en canvis de pose o vestuari mantenint la identitat. Cal revisar llicència (Dev és no comercial; Pro/API és comercial).
- **Nano Banana Pro** (ecosistema Google Gemini imatge) i **GPT Image** (OpenAI): molt bona adherència a instruccions complexes per preparar variants de caps o swap-frames puntuals (cloud de pagament per imatge).
- **Recraft V4 / V4.1 Vector** (cloud API, ~**0,08 $/SVG** estàndard, 0,30 $/SVG Pro; drets comercials complets en API de pagament): referent en SVG generatiu, però no calca 1:1 un dibuix preexistent en capes articulades.

### Imatge-a-vídeo i transferència de moviment (per a vídeo-a-sprite)
- **LTX-2.3 (distilled / dev)** (ja instal·lat localment via `mlx-video` al Mac Studio: ~1m40s per clip de 4 s, pic de 37,5 GB de RAM, suporta `--image` i `--end-image` per fer bucles). **Llicència**: *LTX-2 Community License* (gratuïta per a ús comercial si els ingressos anuals del grup són inferiors a 10M $).
- **Wan 2.2 (14B / Animate `move` i `replace`)** (pesos oberts Apache 2.0): el millor model obert per a *motion transfer* (animar el diable copiant el moviment d'un vídeo real fent el saltet del correfoc). Corre localment al Mac Studio de 64 GB via `mlx-video` (`mlx_video.wan_2.generate`) o ComfyUI (Q4/Q8), o a fal.ai (~0,02-0,10 $/s).
- **Kling 3.0 / 2.6 Pro (`image-to-video` i `motion-control`)** (només cloud, ja configurat a `fal-gen`): ~**0,084-0,168 $/s** (~0,42-0,84 $ per un clip de 5 s sense/amb control de moviment). Suporta `start_image_url` i `end_image_url`.
- **Seedance 2 / Veo 3.1** (només cloud via fal.ai): molt bons en física i fluïdesa general, facturació per segon similar a Kling (no he verificat el preu exacte per segon de Seedance 2 a fal.ai en data d'avui sense executar la CLI de pagament).

### Generadors dedicats de sprites i editors esquelètics
- **PixelLab** (~12 $/mes, prova gratuïta) i **Retro Diffusion** (0,03-0,18 $/imatge o 65 $ extensió Aseprite): estat de l'art només si l'estil és pixel art.
- **Ludo.ai / AutoSprite / SpriteCook** (10-20 $/mes): útils per prototipar ràpid personatges genèrics, massa tancats per a un pipeline controlat per codi i accessoris propis del correfoc.
- **Spine 2D** (Essential 99 $ / Pro 449 $, pagament únic; llicència obligatòria per usar `@esotericsoftware/spine-threejs`) i **Rive** (gratuït amb splash; Cadet 9-17 $/mes; runtimes MIT).

---

## 4. Cal adaptar l'estil "chunky toy amb contorn gruixut"?

**No. Cal mantenir exactament l'estil de `ref-diable-sheet.png` i `ref-lineup.jpg`.**

Tres raons concretes:
1. **És l'estil òptim per a 40-120 px en mòbil**: un cap gran (~2,5 caps d'alçada), contorn fosc gruixut, vermell saturat i blocs negres de flames tenen una llegibilitat molt superior a qualsevol estil realista, 3D PBR o pictòric.
2. **Afavoreix el rig 2D retallable**: les formes arrodonides i els colors plans permeten amagar molt fàcilment les articulacions (espatlles, malucs, coll) superposant extrems arrodonits i contorns, cosa impossible en art pictòric amb ombres complexes.
3. **Coherència amb el joc**: el fons del poble i el conjunt de 6 personatges ja aprovats tenen aquesta direcció d'art. Canviar a pixel art o vector ultra-geomètric seria un pas enrere.

**Tres micro-ajustos que sí que ajuden a escala de joc (sense canviar l'estil)**:
- **Eliminar el gra de paper i suavitzar els degradats interns** a les peces del sprite: deixar el farcit quasi pla (cel-shading de 2 tons) fa que la màscara de tinta del vestit sigui perfecta i que les articulacions no delatin canvis de llum en girar un braç.
- **Fixar un gruix de contorn generós**: a la resolució d'atlas (p. ex. 160x160 o 192x192 px per cel·la), un contorn d'uns 4-5 px garanteix que en reduir-lo a 50-80 px a la pantalla del mòbil el contorn continuï llegint-se nítid (~1,5-2 px) sense desaparèixer pels mipmaps.
- **Separar sempre la maça com a peça o capa independent**: tant en rig 2D com en enfornat, la maça és massa prima per deixar-la a mans d'un model de vídeo; com a peça rígida pròpia garanteix gruix constant i coordenada exacta de la carretilla (`tip`).

---

## 5. Recomanació ordenada: Top 3 pipelines per al primer POC del Diable

L'objectiu del POC és validar les 4 animacions nuclears del Diable (`idle` + parpelleig, `walk` a saltets en rotllana, `lift maça` amb espurnes i `shoot` bola de foc) amb la màxima fidelitat a `ref-diable-sheet.png` i cost mínim al Galaxy S10.

### #1 (Guanyador recomanat): Rig 2D modular assistit per IA (`Qwen-Image-Layered`) + animació declarativa en codi -> enfornat a atlas de sprites instanciat

Separa l'autoria (peces netes del dibuix original + rig 2D controlable per agents en JSON/JS) de l'execució al navegador (un sol atlas PNG + màscara + JSON dins `sprite.js`, millorat a `THREE.InstancedMesh`).

**Pla pas a pas per al POC**:
1. **Preparació de les vistes base (30 min)**: retallar les vistes frontal i posterior (i opcionalment 3/4) de `ref-diable-sheet.png`, netejar fons i eliminar el gra de paper.
2. **Descomposició de peces amb IA (30-45 min)**: passar el diable frontal per `Qwen-Image-Layered` (via `fal-ai/qwen-image-layered`, ~0,05 $/crida, 3-5 crides en total, o local en ComfyUI/Diffusers) per obtenir capes RGBA amb els píxels tapats ja reconstruïts: `cap_caputxa`, `cara`, `tronc`, `bras_e`, `bras_d`, `cama_e`, `cama_d` i `maca`. Retocar ràpidament qualsevol vora d'articulació (arrodonint espatlles/malucs) i crear 2 swap-frames simples: `ulls_tancats` i `peu_aixecat` (sola d'espardenya vista en saltar/caminar).
3. **Rig declaratiu i animacions amb corbes reals (2-3 h)**: construir un mòdul de rig 2D en JS/Canvas2D o Three.js (reaprofitant la idea de `pieces.json` però sense les limitacions de `fig2d.js`) amb keyframes reals, easing, *squash-and-stretch*, saltet asimètric alternant peus, anticipació i retrocés en aixecar/disparar la maça, i càlcul automàtic de la posició `tip` de la carretilla. Els agents IA poden iterar les corbes mirant tires de frames renderitzades en cada pas.
4. **Enfornat (bake) a atlas i integració a `correfoc2d` (1-2 h)**: script headless que renderitza totes les animacions a un atlas `diable.png` (cel·les de 160x160 o 192x192 px, ~36-48 frames en total -> textura de ~1024x1024 px, <1 MB), genera automàticament `diable_mask.png` (només la capa vermella del vestit, neta al 100%) i `diable.json` (incloent `tip[frame]`). Connectar-ho directament a `sprite.js` i, si passa la validació visual d'en Marc, passar el render a `THREE.InstancedMesh` (1 draw call per a tots els diables).
5. **Prova de variant (30 min)**: generar només una capa `cara_barba` (amb `Qwen-Image-2512` o `Nano Banana Pro` / edició local) i re-enfornar un segon atlas en 1 segon per comprovar la reutilització.

- **Eines**: `Qwen-Image-Layered` (fal.ai o local), Python/Node (`sharp`/Pillow) o Playwright/Canvas2D per al baker, Three.js (`sprite.js`).
- **Temps estimat**: **0,5 - 1 jornada** (4-6 hores) per al POC complet i provable al mòbil.
- **Cost**: **< 1 $** (unes quantes crides a `fal-ai/qwen-image-layered` a 0,05 $, o 0 $ si es munta localment).
- **Riscos i mitigació**: risc que el moviment sembli massa "titella de paper" si només roten peces planes. Mitigació: arrodonir articulacions, afegir *squash-and-stretch* al tronc/cap, usar 2 swap-frames de peus aixecats per al saltet i alternar vistes frontal/posterior quan el diable puja o baixa per la rotllana.

---

### #2 (Alternativa i experiment ràpid de contrast): Vídeo-a-sprite (`Wan 2.2 Animate` / `Kling 3` / `LTX-2.3` local) -> neteja automàtica -> atlas `sprite.js`

Recomanable només si en Marc prioritza un moviment 2.5D més fluid i "dibuixat a mà" per sobre de la fidelitat exacta de píxels i la reutilització fàcil de cares. També serveix molt bé com a **experiment ràpid de 2 hores** o per obtenir referència de moviment per al pipeline #1.

**Pla pas a pas per al POC**:
1. **Imatge neta de partida (20 min)**: aïllar el Diable frontal de `ref-diable-sheet.png` (millor **sense maça**, per afegir-la per codi o provar primer amb maça) sobre fons verd/magenta uniforme.
2. **Generació de clips (1-2 h)**:
   - Prova gratuïta local amb `LTX-2.3` (`--image` + `--end-image` iguals per forçar bucle) al Mac Studio.
   - Si no manté prou bé el contorn 2D, prova en cloud amb `fal-ai/wan/v2.2-14b/animate/move` (guiat amb un vídeo curt d'algú fent el ball a saltets) o `fal-ai/kling-video/v3/pro/image-to-video` (`start_image_url` = `end_image_url`).
3. **Postprocés automàtic (1-2 h)**: script Python/Node amb `ffmpeg` per extreure 8-10 frames per acció, eliminació de fons (`rembg` + defringe de vores), alineació automàtica dels peus a una línia base fixa, generació de màscara del vermell del vestit, marcatge del `tip` i empaquetat en el format de `sprite.js`.

- **Eines**: `mlx-video` (`LTX-2.3` o `Wan 2.2`) local, `fal-gen` (`Kling 3` / `Wan 2.2 Animate`), `ffmpeg`, `rembg`, Node/Python.
- **Temps estimat**: **0,5 - 1 jornada** (molt depenent de quants intents calguin per obtenir clips nets).
- **Cost**: **0 $** (local) o **3 - 10 $** a fal.ai per provar i iterar les 4 animacions (~0,40-0,85 $ per clip de 5 s).
- **Riscos**: ball de contorns, mutació de les flames negres del vestit, distorsió de la maça i **mala escalabilitat per a variants de cara** (cal regenerar cada variant o superposar cares a posteriori, perdent l'avantatge del vídeo).

---

### #3 (Opció d'estudi si es vol deformació de malla suau): `Qwen-Image-Layered` (PSD) -> Spine 2D -> exportació a atlas o `@esotericsoftware/spine-threejs`

La millor opció a nivell d'animació pura (malles deformables que fan ondular la casaca i les flames, cinemàtica inversa perquè els peus no rellisquin mai i sistema natiu de **Skins** per a noia/barba/avi), però amb un coll d'ampolla humà perquè els agents IA no poden animar dins Spine.

**Pla pas a pas per al POC**:
1. Descompondre `ref-diable-sheet.png` a PSD amb `Qwen-Image-Layered` i polit manual de capes (1 h).
2. Importar el PSD a **Spine 2D** (prova gratuïta per avaluar, sense exportació comercial; per exportar cal Essential 99 $ o Pro 449 $ per a malles i IK), crear l'esquelet (~12-16 ossos), els Skins de cares i les 4 animacions (1-2 jornades si qui anima ja domina Spine; més si hi ha corba d'aprenentatge).
3. Exportar a seqüència PNG/atlas per a `sprite.js` (0 cost extra de runtime i sense necessitat de llicència per a cada programador que només toca Three.js) o integrar `@esotericsoftware/spine-threejs` directament.

- **Eines**: `Qwen-Image-Layered`, Photopea/Photoshop, Spine 2D, Three.js.
- **Temps estimat**: **1,5 - 3 jornades** per al primer personatge (molt més ràpid per a variants amb Skins).
- **Cost**: **99 $** (Spine Essential, sense malles ni IK) o **449 $** (Spine Pro, necessari per aprofitar l'avantatge real respecte al pipeline #1).
- **Riscos**: dependència d'un humà en una GUI; els agents de codi no poden iterar ni ajustar les animacions per si sols.

---

### Decisions i costos que ha d'aprovar en Marc abans d'engegar el POC

1. **Escollir el camí del POC**: anar directament al **#1 (Rig 2D modular enfornat a atlas)**, o fer primer un test paral·lel d'una hora del **#2 (un sol clip de walk amb `LTX-2.3` local o `Wan 2.2`/`Kling 3`)** per comparar-los costat per costat a 60-90 px.
2. **Autorització de despesa mínima a `fal.ai`**:
   - Per al **#1**: pressupost simbòlic d'uns **1-2 $** per passar `ref-diable-sheet.png` per `fal-ai/qwen-image-layered` (0,05 $/imatge) sense perdre temps muntant ComfyUI local abans de validar la idea.
   - Si vol provar el **#2** en cloud: pressupost de **5-10 $** per a `Kling 3` / `Wan 2.2 Animate`.
   - Si vol anar al **#3**: decisió de compra de **Spine Essential (99 $) o Pro (449 $)** i disponibilitat humana per animar a l'editor.
3. **Angles a la rotllana**: confirmar si en el joc el diable sempre mira a càmera com a billboard (frontal + mirall horitzontal, com a `sprite.js` actual) o si vol 2-3 orientacions (frontal, esquena i lateral) aprofitant que ja existeixen a `ref-diable-sheet.png`.
4. **Llicència d'assets finals**: recordar que si generem capes de cares/variants localment al Mac Studio per a la versió final del joc, cal usar `Qwen-Image` 2512 (Apache 2.0) o models cloud comercials, no `Qwen-Image-2.1` (només recerca/avaluació).

---

## Què no he pogut verificar

- **Qualitat real de `Qwen-Image-Layered` sobre `ref-diable-sheet.png`**: no he executat el model (ni en local ni a fal.ai) perquè aquesta tasca és només de recerca i sense despesa; caldrà validar en el primer pas del POC fins a quin punt separa bé braços i cames vermelles sobre tronc vermell sense retoc manual excessiu.
- **Preu exacte per segon de `Seedance 2` a `fal.ai` al desembre 2026**: no he executat `fal_run.py info` ni he trobat una taula pública oficial actualitzada amb la tarifa exacta de Seedance 2.
- **Mètriques reals en ms al Galaxy S10**: no he perfilat `fig2d.js` vs `sprite.js` (ni la versió `InstancedMesh`) sobre el dispositiu real; l'anàlisi de draw calls (7 per diable vs 1 instanciat) es basa en la inspecció del codi de `fig2d.js`, `sprite.js` i `game.js`.
- **Límits comercials exactes d'algunes plataformes SaaS petites (Sprixen, AutoSprite, SpriteCook)**: els preus orientatius provenen de comparatives web de 2025-2026 i caldria revisar els seus termes d'ús abans de contractar-les (tot i que no són recomanades).

---

## Fonts

- Qwen-Image-Layered (repositori oficial, Apache 2.0, desembre 2025): https://github.com/QwenLM/Qwen-Image-Layered
- Qwen-Image-Layered (article arXiv:2512.15603, 18 desembre 2025): https://arxiv.org/abs/2512.15603
- Qwen-Image-Layered (model a Hugging Face, desembre 2025): https://huggingface.co/Qwen/Qwen-Image-Layered
- mflux (implementació Apple MLX per a Qwen-Image-2.1, FLUX.2, Kontext, consultat desembre 2026): https://github.com/filipstrand/mflux
- Lightricks LTX-2 Community License (llindar comercial 10M $/any, consultat desembre 2026): https://github.com/Lightricks/LTX-2/blob/main/LICENSE
- Esoteric Software Spine (preus i tiers Essential/Pro/Enterprise, consultat desembre 2026): https://esotericsoftware.com/spine-purchase
- Esoteric Software Spine Runtimes i `spine-threejs` (repositori oficial i paquet npm, consultat desembre 2026): https://github.com/EsotericSoftware/spine-runtimes i https://www.npmjs.com/package/@esotericsoftware/spine-threejs
- Rive (plans Free/Cadet/Voyager i llicència MIT dels runtimes, consultat desembre 2026): https://rive.app/pricing
- Rive WebGL2 Runtime (`@rive-app/webgl2` i `useOffscreenRenderer`, consultat desembre 2026): https://rive.app/docs/runtimes/web/webgl2
- Live2D Cubism SDK License (exempció <10M JPY/any per a petits creadors, consultat desembre 2026): https://www.live2d.com/en/sdk/license/
- DragonBonesJS i LoongBones (estat del repositori i successor web, consultat desembre 2026): https://github.com/DragonBones/DragonBonesJS i https://www.loongbones.com/
- Recraft AI (plans i preus API V4/V4.1 Vector SVG, consultat desembre 2026): https://www.recraft.ai/pricing
- PixelLab, Retro Diffusion i Aseprite (eines i tarifes pixel art, consultat desembre 2026): https://www.pixellab.ai/, https://www.retrodiffusion.ai/ i https://www.aseprite.org/
- fal.ai (tarifes pay-as-you-go per segon/imatge per a Kling, Wan, LTX i Qwen-Image-Layered, consultat desembre 2026): https://fal.ai/pricing
- LottieFiles / dotLottie (documentació i Lottie Creator MCP, consultat desembre 2026): https://developers.lottiefiles.com/
