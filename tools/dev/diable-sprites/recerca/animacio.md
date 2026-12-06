# Recerca d'animació 2D cut-out per al Diable de Valls

Recerca aplicada al rig 2D per peces de [tools/dev/diable-sprites/src/rig.js](file:///Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b/tools/dev/diable-sprites/src/rig.js) i [tools/dev/diable-sprites/src/anim.js](file:///Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b/tools/dev/diable-sprites/src/anim.js) (4 vistes: `front`, `q34`, `side`, `back`; personatge chibi de `H = 456 px` en coordenades de fulla, renderitzat a 40-120 px en joc).

---

## 1. Skills d'agents d'IA per a animació 2D, cut-out i game feel

He revisat els repositoris reals a GitHub i l'ecosistema `skills.sh` / `npx skills` (llegint-ne els `SKILL.md`, referències i llicències). No he instal·lat res.

### Rànquing recomanat per al nostre cas

| Pos. | Skill / Repositori | Què cobreix | Qualitat | Llicència | Val la pena instal·lar-la? |
| --- | --- | --- | --- | --- | --- |
| 1 | **`game-feel`** dins `gamedev-skills/awesome-gamedev-agent-skills` ([GitHub](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/main/skills/disciplines/game-feel)) | Juice independent de motor: squash & stretch que conserva volum, easing per fases, hit-stop, knockback, tremolor per trauma, feedback per nivells d'intensitat. El mateix repo (13.6k estrelles) també inclou `create-game-assets` i `godot-animation`. | **Alta.** Regles concretes, accionables i sense farciment; separa física de capa visual. | **Apache-2.0** | **Sí** (la millor per instal·lar ara mateix amb `npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill game-feel`). |
| 2 | **`spine-hero`** a `enoch3712/spine-hero-skill` ([GitHub](https://github.com/enoch3712/spine-hero-skill)) | Exactament el nostre flux: una pintura tallada en peces sobre esquelet, animacions escrites en codi (idle, walk, run, atacs), portes de validació amb mètriques (`gate.md`), llista de defectes visuals reals (`defects.md`) i regles de locomoció (`locomotion.md`). | **Molt alta en ofici.** Escrita a partir d'errors reals de rigs cut-out pintats (peus que rellisquen, costures trencades, extremitats de fons massa clares). | **Sense llicència** (sense fitxer `LICENSE`, tots els drets reservats per defecte). | **No instal·lar directament** pel buit legal de llicència, però és la millor referència metodològica per llegir-ne les idees de validació. |
| 3 | **`animation-principles`** (`01-by-domain/game-development` i `11-by-principle-focus`) a `dylantarre/animation-principles` ([GitHub](https://github.com/dylantarre/animation-principles)) | 144 skills organitzades sobre els 12 principis de Disney (squash & stretch, anticipació, arcs, overlapping, timing, exageració), incloent-hi el mòdul `game-development` i `continuous-loops`. | **Mitjana-alta.** Bona guia conceptual i checklist dels 12 principis, però genèrica (no dóna valors de rigs cut-out ni angles per peça). | **MIT** | **Opcional** (útil només com a recordatori ràpid; el mòdul `game-development` és curt i lleuger). |
| 4 | **`sprite-animation`** a `asaeed/sprite-animation-skill` ([GitHub](https://github.com/asaeed/sprite-animation-skill)) | Flux per produir i validar sprite sheets 2D (frames dibuixats, rigs segmentats o 3D bakejat): coherència de silueta a mida real de pantalla, alineació de pivots, contacte amb el terra i portes separades d'aparença/moviment/integració. | **Mitjana-alta** en disciplina de QA, però projecte molt jove (1 estrella) i orientat sobretot a validació d'actius. | **Sense llicència** (sense fitxer `LICENSE`). | **No** (sense llicència i massa primerenca). |
| 5 | **`spine-animation-ai`** a `GenielabsOpenSource/spine-animation-ai` ([GitHub](https://github.com/GenielabsOpenSource/spine-animation-ai)) | Pipeline complet amb scripts Python per muntar un rig Spine 4.2 JSON des de peces PNG separades, posicionar-les per visió per computador, generar idle/walk/run/attack i previsualitzar-ho al Spine Web Player. | **Alta tècnicament** (879 estrelles), però acoblada a Spine 4.2 + OpenCV + Gemini API. | **PolyForm Noncommercial 1.0.0** (només ús no comercial). | **No** (la llicència impedeix ús comercial i nosaltres no fem servir Spine runtime, sinó Canvas/atles propi). |
| 6 | **`spritecast`** a `Sunghwan0112/spritecast` ([GitHub](https://github.com/Sunghwan0112/spritecast)) | Plugin de Claude Code per generar sprites 2D en 8 direccions projectant un maniquí 3D i redibuixant cada frame amb IA generativa en l'estil del personatge (amb ombres coherents). | **Alta** (636 estrelles), però serveix per a flipbooks generats per IA, no per a rigs cut-out controlats per codi. | **MIT** | **No** per al rig actual (només tindria sentit si abandonéssim el cut-out per generació frame a frame). |
| 7 | **`pixelfx`** a `patch-gg/pixelfx` ([GitHub](https://github.com/patch-gg/pixelfx)) | 244 efectes visuals 2D escrits en codi (foc, espurnes, explosions, màgia) amb una skill per crear-ne de nous i exportar-los a sprite sheet o JS. | **Alta** (11.5k estrelles) per a VFX, però no cobreix animació de personatges. | **MIT** | **Opcional només per a FX** (espurnes/boles de foc), no per al moviment del Diable. |
| 8 | **`spine_anim_mcp`** a `K-ulucay/spine_anim_mcp` ([GitHub](https://github.com/K-ulucay/spine_anim_mcp)) | Servidor MCP que passa PSD per capes a Spine 4.2 i crea animacions procedurals amb bloqueig IK dels peus per evitar lliscament. | **Bàsica** (5 estrelles, acoblada a Spine 4.2). | **MIT** | **No** (específica de Spine). |

**Nota sobre catàlegs oficials (`anthropics/skills`, `openai/skills`):** no tenen cap skill oficial dedicada a animació de sprites 2D ni a game feel; aquest nínxol viu als repos comunitaris anteriors i a `skills.sh`.

---

## 2. Referències d'ofici (llibres, GDC, YouTube, articles)

### 2.1 Els 12 principis aplicats a videojocs

- **Llibre — *The Animator's Survival Kit***, Richard Williams (Faber & Faber, **2001**; edició ampliada **2009**). La referència troncal de mecànica corporal: cicles de caminar (`Contact`, `Down`, `Passing`, `Up`), caminada de doble bot (*double bounce*), *skip*, desfasament d'extremitats, pes i *timing charts*.
- **Llibre — *Cartoon Animation***, Preston Blair (original *Animation*, Walter Foster **1948**; recopilació **1994**). Fonamental per a personatges chibi/cartoon: línia d'acció, squash & stretch extrem, marxes alegres i cicles de 8 i 12 frames.
- **Llibre — *Game Anim: Video Game Animation Explained***, Jonathan Cooper (CRC Press / Routledge, **2018**, 2a ed. **2021** — [gameanim.com/book](https://www.gameanim.com/book/)). Tradueix els 12 principis a restriccions de joc: responsivitat (anticipació curta de 2-3 frames, acció explosiva, recuperació llarga i cancel·lable), cicles sense lliscament i llegibilitat en moviment.
- **Xerrada GDC — *"Making Fluid and Powerful Animations For 'Skullgirls'"***, Mariel Cartwright, canal **GDC Festival of Gaming** ([YouTube](https://www.youtube.com/watch?v=Mw0h9WmBlsw), pujat el **2016-01-26**, GDC 2014, 21:06).
  - **Minuts clau:** `1:46` principis bàsics d'animació en jocs; `3:52` tècniques de moviment per a jocs (espaiat agressiu i poses clau clares); `6:33` com donar força i pes en pocs frames; `14:24` anàlisi d'errors primerencs (moviments rígids i massa uniformes); `17:11` poliment del *timing*.
- **Xerrada — *"Juice it or lose it"***, Martin Jonasson i Petri Purho, canal **grapefrukt** ([YouTube](https://www.youtube.com/watch?v=Fy0aCDmgnxg), **2012-05-24**, 15:38).
  - **Minuts clau:** `0:00` què converteix una mecànica morta en divertida; `5:34` *tweening*, corbes d'easing i squash & stretch en peces rígides; `9:37` partícules i reacció sincronitzada.
- **Vídeo — *"12 Principles of Animation (Official Full Series)"***, canal **AlanBeckerTutorials** ([YouTube](https://www.youtube.com/watch?v=uDqjIdI4bF4), **2017-05-30**, 24:03).
  - **Minuts clau per al nostre rig:** `0:10` Squash & Stretch (conservació de volum); `2:07` Anticipation; `9:14` Follow Through & Overlapping Action (clau per treure la rigidesa); `11:17` Slow In & Slow Out; `12:57` Arcs; `14:38` Secondary Action; `16:11` Timing; `18:22` Exaggeration.

### 2.2 Cicles de caminar cartoon, doble bot i *skip*

- **Vídeo — *"Why Your Walk Cycles Look Robotic — And How to Fix Them"***, canal **Faf Jr** ([YouTube](https://www.youtube.com/watch?v=B2yxqB3CT7k), **2026-09-06**, 21:51). Diagnòstic directe dels errors mecànics que converteixen una caminada en un autòmat (interpolació lineal, malucs plans, absència de canvi de pes, sincronització simultània de totes les peces).
- **Vídeo — *"How to Animate SKIP Cycles (Biped and Quadruped)"***, canal **Pixi-Gags** ([YouTube](https://www.youtube.com/watch?v=1tY5AJzB8N4), **2023-11-15**, 1:02). Resum visual ràpid de la diferència entre caminar, córrer i fer un *skip-hop* (doble recolzament/impuls sobre el mateix peu abans de canviar de cama).
- **Vídeo — *"2D Animation - Lets Animate a Skipping Cycle"***, canal **AMB Animation Academy** ([YouTube](https://www.youtube.com/watch?v=QVoapUi4o28), **2022-08-10**, classe completa de 183 min). Desglossa pas a pas el ritme asimètric del *skip*: aterratge, compressió, saltet sobre el mateix peu, suspensió a l'aire amb el genoll lliure alt i canvi de peu.
- **Tutorials visuals — Pedro Medeiros (Saint11)** ([saint11.art/blog/pixel-art-tutorials](https://saint11.art/blog/pixel-art-tutorials/) i [GitHub Saint11Tutorials](https://github.com/saint11/Saint11Tutorials), **2016-2023**). Guies concises de *Walk cycle*, *Run cycle*, *Squash & Stretch*, *Anticipation* i *Follow-through* per a sprites de joc compactes (6-12 frames).
- **Catàleg de tutorials — Slynyrd Pixelblog** ([slynyrd.com/pixelblog-catalogue](https://www.slynyrd.com/pixelblog-catalogue), **2018-2025**). Seccions de *Character Animation* i *Walk/Run cycles* amb descomposició d'extremitats i compensació d'alçada del cap.

### 2.3 Animació cut-out / puppet per a personatges chibi (casos reals)

Com ho resolen els jocs i sèries de referència amb siluetes compactes o cut-out:

| Referència | Tècnica real | Què en podem copiar per al Diable | Font verificada |
| --- | --- | --- | --- |
| ***Cult of the Lamb*** (Massive Monster, **2022**) | Rigs 2D en **Spine** amb peces planes modulars + deformació suau, squash & stretch molt elàstic al cos i *waddle* lateral pronunciat al caminar. | El cos chibi es balanceja fort de costat a costat (`lean` i `hipX`) i fa bots clars; les orelles/banyes i accessoris arrosseguen 1-2 frames darrere el cos. | Spine Showcase / Unity Blog ([esotericsoftware.com/blog](https://en.esotericsoftware.com/blog)) |
| ***Don't Starve*** (Klei Entertainment, **2013**) | Cut-out modular estil paper (Flash/Spriter + motor propi): cap, tors, braços i cames en capes intercanviables amb *swaps* puntuals de mans/braços per accions concretes. | No forçar una peça dibuixada cap avall a girar 130° cap amunt: fer **1 peça de swap** per a la màniga aixecada i jugar amb escales i pivots nets. | GDC *"2D Animation at Klei Entertainment"* ([YouTube](https://www.youtube.com/watch?v=8_KBjd0iaCU), **2017-06-02** — min `5:45` Articulation, `6:07` Animation Issues, `8:41` Head Comp, `10:31` Skinning); *"How to Animate Don't Starve Together"* de **Crowne Prince** ([YouTube](https://www.youtube.com/watch?v=3n9vFGub1Jk), **2019-08-09**, 8:18) |
| ***Rayman Legends*** (Ubisoft, **2013**) | Framework **UbiArt**: peces bitmap sobre esquelet 2D amb *spline deformation* i arcs exagerats, sense extremitats rígides que semblin palets. | Compensar les peces rígides amb arcs clars de cos sencer (malucs + tors + cap) i deformació de volum (`sx`/`sy`) en lloc de rotacions pures. | GDC Vault *"Rayman Legends: The Design Process Within the UbiArt Framework"* ([gdcvault.com](https://www.gdcvault.com/play/1020398/Rayman-Legends-The-Design-Process), **2014**) |
| ***Hollow Knight*** (Team Cherry, **2017**) | Tradicional 2D dibuixat a mà (~12-30 fps segons acció dins motor a 60 fps) + efectes gràfics (arcs de foc/espasa) molt grans que venen el moviment. | En un personatge petit (40-120 px) amb cames curtes, la **llegibilitat de l'acció** ve de la silueta global, l'anticipació curta i l'efecte (espurnes/bola de foc) sincronitzat al frame exacte de pic. | *"The Effects Animation of Hollow Knight"*, **New Frame Plus** ([YouTube](https://www.youtube.com/watch?v=SIJtfr-PO4Y), **2019-11-07**, 7:18 — especialment de `1:30` a `5:30` sobre lectura d'impacte i anticipació) |
| ***Cuphead*** (Studio MDHR, **2017**) | Tradicional a **24 fps** ("on ones" / "on twos") dins un joc a 60 fps; *idle* rítmic amb bot constant i poses extremes molt marcades. | Fins i tot en *idle*, el cos respira i balla amb amplitud visible a distància; els salts d'espaiat entre frames clau donen energia còmica. | GDC *"Cuphead's Animation Process and Philosophy"*, Jake Clark ([YouTube](https://www.youtube.com/watch?v=RmGb-jU3uVQ), **2017-08-15** — min `12:21` animació de cicles i ritme, `23:34` per què el ritme clàssic funciona) |
| ***Kingdom Rush*** (Ironhide, **2011+**) | Cut-out/vector 2D (Flash/Spine) per a personatges molt petits (40-80 px) en pantalla carregada. | A 40-100 px, els detalls fins desapareixen: cal exagerar la inclinació del tors, l'amplitud del saltet i l'arc de l'arma perquè es llegeixin de lluny. | Patró documentat als postmortems d'Ironhide i anàlisis de Spine |
| ***Brawl Stars*** (Supercell, **2018**) | Models 3D low-poly amb toon shading animats amb principis 2D (squash & stretch extrem, anticipació ràpida, *overshoot* elàstic). | Les proporcions chibi (cap ~40-45% de l'alçada) necessiten que el cap "pesi" i arrossegui darrere del cos, mai clavats tots dos al mateix frame. | Xerrades GDC de Supercell sobre llegibilitat mòbil |
| ***South Park*** / ***Gumball*** / **Toon Boom Harmony** | Cut-out pur (*South Park*: *waddle* lateral amb bots rígids sobre cames curtes i *swaps* de boca/ulls) i rigs híbrids amb *swaps* de peces per angle (*Gumball* / Harmony). | En vista frontal i posterior d'un chibi amb cames curtes, el *waddle* (inclinació alternada + canvi de pes lateral) llegeix mil vegades millor que pujar una cama amunt com un pistó. | Documentació oficial de Toon Boom Harmony sobre cut-out rigging ([docs.toonboom.com](https://docs.toonboom.com/)) |

### 2.4 Overlapping, squash & stretch en peces rígides, aixecar pes, idle i corbes

- **Squash & Stretch en rigs cut-out — *"Rigging for Squash and Stretch - Spine Tips #1"***, canal **Esoteric Software** ([YouTube](https://www.youtube.com/watch?v=w3gWQoUbSQo), **2022-01-25**, 3:42) i article *"Squash and Stretch - Animating with Spine #5"* ([esotericsoftware.com](https://en.esotericsoftware.com/blog/Squash-and-Stretch-Animating-with-Spine-5)). Explica com preservar l'àrea (`sx ≈ 1 / sy` o `sx = 1 + (1 - sy) * 0.7` per a peces rígides perquè el traç no s'aprima massa) dirigint el moviment des d'un únic eix de control.
- **Overlapping i moviment secundari (banyes, mocador, maça) — *"Offsetting - Spine Tips #2"***, canal **Esoteric Software** ([YouTube](https://www.youtube.com/watch?v=yhhq9g9EwKk), **2022-02-24**, 3:54) i article oficial ([esotericsoftware.com](https://en.esotericsoftware.com/blog/Offsetting-Spine-Tips-2)). Tècnica directa aplicable a codi: animar primer la peça mare (malucs/tors) i **desplaçar la fase** (`k - offset`) de les peces filles (cap, banyes, llaç del mocador, braç lliure, maça) 1 a 3 frames enrere en un bucle cíclic.
- **Corbes d'easing i *spacing* — *"Graph View Basics - Spine Tips #3"*** ([esotericsoftware.com](https://en.esotericsoftware.com/blog/Graph-View-Basics-Spine-Tips-3)), **Easings.net** (equacions de Robert Penner, **2001** — [easings.net](https://easings.net/)) i ***"SBW - Inbetweening and Timing Charts Demo"*** de **Toniko Pantoja** ([YouTube](https://www.youtube.com/watch?v=0rp3zXBEhCE), **2016-04-03**, 57:56).
  - **Minuts clau de Toniko Pantoja:** `8:54` com llegir i construir *timing charts* (espaiat concentrat als extrems = *ease-in/out*, espaiat obert al mig = velocitat/impacte); `32:42` com corregir el desfasament d'orelles/elements secundaris; `35:17` *dual timing charts* (una peça va ràpida mentre una altra frena).
- **Aixecar pes / arcs de braç — *"How To Master WEIGHT LIFTING Animation! Live Workshop with Edward Kurchevsky"***, canal **Animation Club School** ([YouTube](https://www.youtube.com/watch?v=90pQO0NNVEs), **2025-02-08**, 99:30). Principi mecànic: aixecar un objecte amb massa mai comença al braç; comença als malucs i cames (compressió/anticipació), passa pel tors (extensió i lleuger arqueig enrere) i el braç i la càrrega **arrosseguen** al principi i fan *overshoot* al cim.
- **Idle respirant — *"Pixel Art Class - Simple Character Idle Animation"***, canal **AdamCYounis** ([YouTube](https://www.youtube.com/watch?v=vs-ierVdE7I), **2022-02-27**, 17:57).
  - **Minuts clau:** `4:56` frames centrals de respiració; `6:30` pit que puja i baixa; `10:12` moviment secundari dels braços desfasat 1 frame; `12:02` moviment secundari del cap/cabell (equivalent a les banyes i mocador del Diable).
- **Quants frames i FPS per a un personatge de 40-120 px:**
  - En jocs 2D moderns (render a 60 fps), les animacions bakejades a atles d'un personatge cartoon de 40-120 px funcionen millor entre **10 i 16 fps** (equivalent a animació tradicional *on twos* a 24 fps = 12 fps, o *on twos* a 30 fps = 15 fps). Per sota de 8 fps un saltet es veu a trompicons; per sobre de 18-20 fps en un cut-out sense deformació de malla es nota més la "sintètica" interpolació digital (*puppet floatiness*) i l'atles creix sense guanyar personalitat.
  - **Pressupost de frames recomanat per clip:**
    - `idle`: **8-12 frames a 8-10 fps** (cicle d'1,0 a 1,3 s; respiració tranquil·la i llegible).
    - `blink`: **2 frames** (tancat del tot + mig obert, o 1 frame mantingut ~140 ms a 12 fps; 1 sol frame a 12 fps = 83 ms és massa ràpid).
    - `walk` (skip-hop): **16 frames a 14 fps** (8 frames per peu, cicle complet esquerra+dreta de ~1,14 s) — o **12 frames a 12 fps** (6 frames per peu, 1,0 s) si es vol un atles més compacte. El *skip-hop* té dos micro-bots per cama (pas + saltet), per això **16 frames a 14 fps** li dóna aire real per llegir la suspensió i el rebot.
    - `lift`: **12 frames a 12 fps** (3 anticipació, 2 pujada explosiva, 1 overshoot, 4 loop de manteniment vibrant amb espurnes, 2 retorn amb *settle*).
    - `shoot`: **12 frames a 12 fps** (3 anticipació ajupint-se, 2 empenta + salt, 1 pic de tret `fire`, 2 retrocés/aterratge, 4 recuperació amb rebot suau).

---

## 3. Diagnòstic del nostre rig actual i recepta concreta en números

### 3.1 Per què ara es veu rígid, estrany i "ortopèdic"

He revisat [rig.js](file:///Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b/tools/dev/diable-sprites/src/rig.js), [anim.js](file:///Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b/tools/dev/diable-sprites/src/anim.js), [cuts.json](file:///Volumes/development/worktrees/mulassa-tap-tap-dance/wip-fire-devils-742321ef5ffa162b/tools/dev/diable-sprites/pieces/cuts.json) i els atles bakejats (`diable_front.png`, `diable_q34.png`, `diable_side.png`). Aquests són els 7 problemes exactes del codi actual:

1. **El braç que sosté la maça (`armFor()` a `rig.js:41-48`) força una rotació impossible:** la distància espatlla-puny és de només `60 px` (`front`/`q34`) o `73 px` (`side`), però `LIFT = 92 px` li demana pujar el puny 52-66 px *per sobre* de l'espatlla només girant `sleeve_hold` (+82° a +108°) i estirant-lo un 22-32%. Resultat visible a `diable_side.png` (fila 3, cols 5-8): la màniga queda invertida i estirada com un bastó rígid, i el puny i el pal de la maça travessen les ulleres i la màscara. A `diable_front.png`, la màniga es gira del revés i sembla dislocada.
2. **El braç lliure (`arm_free`) surt com un espantaocells:** a `lift` (`armF: 0.4 rad` = 23°) i `shoot` (`0.35 rad`), en vista frontal el braç esquerre es queda clavat obert cap enfora com una ala rígida, en sincronia perfecta amb la maça.
3. **Cames rectes d'"estàtua" al caminar (`skip()` a `anim.js:11-18`):** a `side`, la cama lliure gira `+0.55 rad` (+31,5°) mentre puja `up: 22` sense cap flexió de genoll ni inclinació del turmell: l'espardenya plana surt disparada en diagonal cap endavant com una marxa militar ortopèdica. A `front`/`back`, com que `swing = 0`, la cama puja i baixa en vertical recta (`up: 31 px`) com un pistó d'ascensor.
4. **Cap moviment de malucs ni flexió de cames a l'anticipació:** a `rig.js:85-91`, `leg_a` i `leg_b` no reben ni `hipX` (canvi de pes lateral) ni `hipDrop` (baixada de pelvis flexionant genolls). Quan el Diable s'ajup abans de disparar (`shoot` frames 1-2, `sy: 0.91`), les cames queden 100% congelades al terra i només s'encongeix el tronc!
5. **Amplituds massa tímides per a un chibi de 40-120 px:** `idle` té `sy: ±1.2%` i `headDy: ±1.2 px` (0,26% de `H` = menys de 0,3 px reals en pantalla: es veu congelat). `walk` té `air: 12 px` (2,6% de `H`), `lean: ±2°` (`0.035 rad`) i `headRot: ±1.1°` (`-0.02 rad`): quasi imperceptible. `shoot` només salta `air: 6 px` (1,3% de `H`).
6. **Zero *overlapping action* (tot sincronitzat al mateix frame):** a `anim.js`, `headDy`, `headRot`, `armF`, `sy` i `lift` es calculen tots de la mateixa fase `h` sense retard. En la realitat (i en cartoon), el cap i la maça pesen i arriben 1-2 frames tard.
7. **Errors clàssics de cut-out presents i com evitar-los:**
   - *Interpolació lineal / velocitat constant:* fa que el personatge sembli mogut per un motor. Cal `easeOut` en enlairar-se (ràpid al sortir del terra, lent al cim de l'arc), `easeIn` en caure (gravetat) i `easeInOut` a les respiracions.
   - *Totes les parts arrencant i parant alhora:* trencar sempre amb desfasaments (`+1` frame tors/braç lliure, `+2` frames cap i maça).
   - *Sense canvi de pes (`hipX`):* a `front`/`back`, desplaçar el cos cap al peu de suport (`±12-16 px`) i bascular el tors (`±6-8°`).
   - *Peus que rellisquen:* el peu de suport (`contact`) ha de recórrer la distància horitzontal a velocitat constant mentre toca el terra, però el cos sencer sí que bota en vertical i s'inclina; durant la fase aèria (`air > 0`), el peu de suport ja no bloqueja el terra.
   - *Braços simètrics:* el braç lliure sempre ha de contrapesar (oposat a la cama del seu costat al caminar; enrere en anticipació i obert amb retard en aixecar la maça).
   - *Alçada del cap constant:* el cap ha de descriure una corba sinusoïdal clara amb *squash* al punt `Down` i *hang* al punt `Up`, desfasada +1/+2 frames respecte als malucs.

### 3.2 Millores mínimes recomanades al rig (`rig.js`) abans d'aplicar els números

Amb 6 propietats opcionals noves a l'objecte `pose` (totes compatibles cap enrere amb valor per defecte `0`), el rig guanya tota l'elasticitat d'un cut-out estil *Cult of the Lamb* / *Don't Starve*:

1. **`hipX`** (px de fulla, `+` dreta / `-` esquerra): trasllada tot el cos (malucs, tors, cap, braços) lateralment per al *waddle* de `front`/`back` i el canvi de pes.
2. **`hipDrop`** (px de fulla, `> 0` baixa la pelvis): baixa el pivot `hip` i comprimeix les cames (`sy_leg = 1 - hipDrop / 116`, amb una lleugera obertura `±3°` a `front`/`back`) perquè el personatge **flexioni realment els genolls** a l'anticipació i a l'aterratge.
3. **`shoulderDy`** (px de fulla, `< 0` puja l'espatlla): permet arronsar/pujar l'espatlla de `sleeve_hold` (`-8` a `-12 px`) en aixecar la maça. Sumat a l'extensió del tors (`sy: 1.08`) i al petit salt/puntetes, permet baixar la rotació del braç a un màxim natural de **55°-68°** i reduir l'estirament de la màniga a **`k ≤ 1.12`**.
4. **`gripDx`** (px de fulla, per vista): a `side` (on mira cap a l'esquerra), desplaçar el puny `-14` a `-18 px` cap endavant en aixecar la maça perquè el puny i el pal quedin clarament **davant de la cara** i no travessin mai les ulleres. *(Recomanació artística addicional: dibuixar 1 sol swap `sleeve_hold_up` per vista amb el colze doblegat cap avall per quan `lift > 0.55`, estil Don't Starve.)*
5. **`macaRot`** (graus, dins **±4°** per respectar la decisió de mantenir la maça vertical) i **`macaLagDy`** (px de fulla, `±4-6 px`): dóna pes i inèrcia a la fusta sense tombar mai el pal.
6. **`legSkew`** (cisalla horitzontal `ctx.transform(1, 0, skew, 1, 0, 0)` a la cama en vol, `0.15-0.24`): simula la flexió del genoll plegat enrere durant el *Passing/Hop* sense haver de tallar cada cama en dues peces (cuixa + panxell). Opcionalment `headSkew` (`±0.03-0.05`) per donar elasticitat còmica a les banyes de la caputxa.

---

### 3.3 Convencions de signe i escales de les taules

- **Alçada del Diable:** `H = 456 px` en coordenades de fulla (`1% H ≈ 4.56 px`; `10% H ≈ 46 px`).
- **Eix vertical del cos (`bodyDy %H`):** percentatge de `H`. Negatiu (`-`) = **baixa** (compressió / *Down*, via `hipDrop`); positiu (`+`) = **puja** (enlairat / `air`, peus fora del terra).
- **Rotacions (graus, conveni Canvas):** `+` = sentit horari, `-` = antihorari.
  - A `side` i `q34` (el Diable mira a l'**esquerra**): `lean < 0` inclina el tors **endavant**; `lean > 0` l'inclina **enrere**; `legRot > 0` porta la cama **endavant**; `legRot < 0` la porta **enrere**; `armF > 0` porta el braç lliure **endavant**.
  - A `front` i `back`: `lean > 0` inclina a la dreta de pantalla; `armF > 0` obre el braç lliure cap enfora (ja gestionat per `V.free`); `headRot` inclina el cap de costat.
- **Squash & Stretch `(sx, sy)`:** volum conservat amb `sx ≈ 1 + (1 - sy) * 0.72` (evita que els contorns negres s'aprimin massa).

---

### 3.4 Recepta 1: `idle` (respiració viva) + `blink`

- **Ritme:** **12 frames a 10 fps** (cicle d'1,20 s, bucle perfecte). *(Si es mantenen 8 frames a 8 fps = 1,00 s, agafar els frames parells + pics.)*
- **Qui lidera i qui arrossega:** el **tors (`sy`) lidera** (offset `0` fr); el **braç lliure** arrossega **`+1` frame**; el **cap (`headDy`, `headRot`)** arrossega **`+2` frames**; la **maça (`macaLagDy`, `lift`)** arrossega **`+2` frames**.
- **Corba d'easing:** `easeInOutSine` amb lleuger *hold* suau a la inspiració plena (frames 5-6) i a l'expiració (frames 11-0).

| Fr | Fase | `bodyDy` (%H / px) | Tors `(sx, sy)` | `lean` (°) | `headDy` (%H / px) | `headRot` (°) | `armF` (°) | `lift` (0..1) | `macaLagDy` (px) | Easing cap al següent |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | Exhalació base | `-0.4%` (`-2`) | `(1.02, 0.97)` | `0.0°` | `+0.4%` (`+2`) | `+0.5°` | `-2.0°` | `0.01` | `+1` | `easeInSine` |
| 1 | Inici inspiració | `-0.2%` (`-1`) | `(1.01, 0.985)` | `-0.5°` | `+0.9%` (`+4`) | `+1.5°` | `-3.0°` | `0.00` | `+2` | `easeInOutSine` |
| 2 | Puja pit (cap arrossega) | `0.0%` (`0`) | `(1.00, 1.00)` | `-1.0°` | `+0.6%` (`+3`) | `+1.0°` | `-1.5°` | `0.01` | `+1` | `linear` (mig) |
| 3 | Inspirant | `+0.2%` (`+1`) | `(0.99, 1.015)` | `-1.2°` | `0.0%` (`0`) | `0.0°` | `+1.0°` | `0.025` | `0` | `easeOutSine` |
| 4 | Quasi ple | `+0.4%` (`+2`) | `(0.98, 1.03)` | `-1.0°` | `-0.6%` (`-3`) | `-1.0°` | `+3.0°` | `0.04` | `-1` | `easeOutQuad` |
| 5 | **Cim inspiració** | `+0.6%` (`+3`) | `(0.975, 1.035)` | `-0.5°` | `-1.0%` (`-4.5`) | `-1.8°` | `+4.5°` | `0.05` | `-2` | *hold suau* |
| 6 | Cim (cap arriba al pic) | `+0.5%` (`+2`) | `(0.98, 1.03)` | `+0.2°` | `-1.2%` (`-5.5`) | `-2.0°` | `+5.0°` | `0.055` | `-3` | `easeInSine` |
| 7 | Inici exhalació | `+0.2%` (`+1`) | `(0.99, 1.015)` | `+0.8°` | `-0.9%` (`-4`) | `-1.5°` | `+3.5°` | `0.045` | `-2` | `linear` (mig) |
| 8 | Baixa pit | `0.0%` (`0`) | `(1.00, 1.00)` | `+1.0°` | `-0.3%` (`-1.5`) | `-0.5°` | `+1.0°` | `0.03` | `-1` | `easeOutSine` |
| 9 | Exhalant | `-0.2%` (`-1`) | `(1.01, 0.985)` | `+0.8°` | `+0.3%` (`+1.5`) | `+0.5°` | `-1.0°` | `0.02` | `0` | `easeOutQuad` |
| 10 | Quasi baix | `-0.4%` (`-2`) | `(1.02, 0.975)` | `+0.4°` | `+0.7%` (`+3`) | `+1.2°` | `-2.5°` | `0.01` | `+1` | *hold suau* |
| 11 | Assentament | `-0.5%` (`-2.5`) | `(1.022, 0.97)` | `0.0°` | `+0.8%` (`+3.5`) | `+1.0°` | `-2.5°` | `0.01` | `+1` | `easeInSine` → Fr 0 |

- **`blink`:** disparar en joc cada **2,8-4,6 s** (aleatori, ocasional doble parpelleig). Durada total **150 ms** (`2` frames a 12 fps tancat, o `1` frame tancat `120 ms` amb un micro-squash del cap `headDy: +2 px` i `sy: 0.99` perquè el parpelleig se senti viu).
- **Diferències per vista (`idle`):**
  - `side` / `q34`: `lean` funciona endavant/enrere (com a la taula); `headRot` fa un petit assentiment vertical (`-2°` mira lleugerament amunt en inspirar).
  - `front` / `back`: convertir `lean` en un balanceig lateral molt suau (`±1.2°`) i `hipX: ±2 px`, amb `headRot` en contrafase (`∓1.5°`).

---

### 3.5 Recepta 2: `walk` (skip-hop alegre sobre peus alterns)

Un **skip-hop** no és una marxa simètrica ni un saltet a peus junts: sobre cada peu hi ha un ritme **ta-DUM** (*contacte/pas → compressió → saltet sobre el mateix peu amb l'altre genoll ben amunt → aterratge elàstic → canvi al peu contrari*).

- **Ritme recomanat:** **16 frames a 14 fps** (8 frames per peu A, 8 frames simètrics per peu B; cicle complet = **1,14 s**).
  - *Alternativa compacta (12 frames a 12 fps, 6 per peu):* fusionar Fr 3+4 en un sol cim d'aire i Fr 6+7 en un sol pas d'impuls, mantenint intactes tots els desfasaments.
- **Qui lidera i qui arrossega:**
  - **Malucs i cames (`bodyDy`, `legA/B`)**: offset **`0` frames**.
  - **Tors (`lean`, `sx/sy`)**: offset **`0` a `+1` frame** (es comprimeix 1 frame després del contacte i s'estira al despegar).
  - **Braç lliure (`armF`)**: contrabalanceig oposat a la cama del mateix costat, pic **`+1` frame** després del pic de cama.
  - **Cap (`headDy`, `headRot`, `headSkew`)**: arrossega **`+2` frames** (quan el cos salta amunt a Fr 3, el cap s'enfonsa al coll; quan el cos aterra a Fr 6, el cap encara és alt i cau fort a Fr 7-8!).
  - **Maça (`lift`, `macaRot`, `macaLagDy`)**: arrossega **`+2` frames**, mantenint-se dreta (`macaRot` dins `±3.5°`).

#### Primera meitat del cicle (Fr 0-7: peu A suporta i fa el saltet, cama B puja) — valors base per a vista `side`

| Fr | Posa clau | Contact | `bodyDy` (%H / px) | Tors `(sx, sy)` | `lean` (°) | `legA` (suport: rot / up / sy) | `legB` (vol: rot / up / sy / skew) | `armF` (°) | `headDy` (px) | `headRot` (°) | `lift` / `macaRot` (°) | Easing següent |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | **Contact A** | `a` | `-1.5%` (`-7`) | `(1.03, 0.96)` | `-6°` | `+16° / 0 / 0.96` | `-14° / 8 / 0.94 / +0.08` | `-14°` | `-4` *(drag)* | `+2°` | `0.06 / +1.5°` | `easeOutQuad` |
| 1 | **Down A** *(squash)* | `a` | **`-4.8%` (`-22`)** | **`(1.09, 0.89)`** | `-9°` | `+6° / 0 / 0.86` | `-4° / 18 / 0.88 / +0.16` | `-20°` | `+5` | `+4°` | `0.02 / +3.0°` | `easeInOutQuad` |
| 2 | **Push / Takeoff A** | `a` | `+1.5%` (`+7`) | **`(0.93, 1.09)`** | `-11°` | `-8° / 0 / 1.04` | `+10° / 30 / 0.82 / +0.22` | `+6°` | **`+9`** *(drag)* | `+5°` | `0.00 / +2.0°` | `easeOutCubic` |
| 3 | **Hop Apex 1** *(puja)* | `none` | `+9.5%` (`+43`) | `(0.96, 1.05)` | `-7°` | `-16° / 4 / 1.02` | **`+20° / 36 / 0.80 / +0.20`** | `+24°` | `+1` | `-2°` | `0.04 / -1.0°` | `easeOutSine` *(hang)* |
| 4 | **Hop Apex 2** *(hang)* | `none` | **`+11.5%` (`+52`)** | `(1.00, 1.00)` | `-4°` | `-14° / 6 / 0.98` | `+22° / 34 / 0.82 / +0.14` | **`+28°`** | **`-6`** | **`-5°`** | **`0.10 / -3.0°`** | `easeInQuad` *(cau)* |
| 5 | **Fall / Reach** | `none` | `+4.5%` (`+20`) | `(0.95, 1.06)` | `-3°` | `-6° / 2 / 1.02` | `+14° / 20 / 0.90 / +0.06` | `+16°` | `-8` *(drag)* | `-4°` | `0.11 / -2.5°` | `easeInCubic` |
| 6 | **Hop Land A** *(mini-down)* | `a` | `-3.5%` (`-16`) | `(1.07, 0.91)` | `-7°` | `-12° / 0 / 0.89` | `+18° / 12 / 0.94 / 0.00` | `-4°` | `+3` | `+3°` | `0.05 / +2.0°` | `easeOutQuad` |
| 7 | **Passing / Switch** | `a` | `-0.5%` (`-2`) | `(0.98, 1.03)` | `-8°` | `-18° / 0 / 0.98` | `+20° / 4 / 0.98 / -0.04` | `-12°` | `+6` *(drag)* | `+4°` | `0.03 / +2.5°` | `easeOutQuad` → Fr 8 |

- **Segona meitat (Fr 8-15):** exactament simètrica intercanviant `legA ↔ legB` i `contact: 'b'`, invertint el signe del braç lliure (en vista `side`, el braç lliure passa de `-20°` enrere a `+28°` endavant i torna) i mantenint l'arc de la maça suau (`0.00..0.11`) amb una lleugera asimetria del **-15%** en el segon saltet perquè el personatge no sembli un metrònom.
- **Velocitat de desplaçament sense lliscament:** amb `legLen = 116 px` i escombrada de contacte de `+16°` a `-18°` (`0.59 rad`) en `6` frames a terra (dels 8 totals), el desplaçament per mitja passada és `~68 px` (i durant els `3` frames en l'aire el personatge avança uns `38 px` addicionals al ritme uniforme): **`walkSpeed ≈ 185 px/s`** en vista `side` (`~95 px/s` en `q34`, `0` en `front`/`back`).

#### Adaptació del `walk` per vista (diferències crítiques)

| Paràmetre | `side` (mira esquerra) | `q34` (3/4 esquerra) | `front` (de cara) | `back` (d'esquena) |
| --- | --- | --- | --- | --- |
| `leg.rot` (amplitud) | `100%` (`-18°` a `+22°`) | `60%` (`-11°` a `+13°`) | `±6°` obertura suau del genoll alçat | `±6°` obertura suau del genoll alçat |
| `leg.up` (alçada genoll) | `36 px` (7,9% H) | `34 px` (7,5% H) | `30 px` + `sy: 0.78` (no fer pistó llarg!) | `30 px` + `sy: 0.78` |
| `legSkew` | `0.22` cap enrere | `0.14` | `0` (usar `sy: 0.78` + `±6°` splay) | `0` |
| `hipX` (canvi de pes) | `0` (avança en món) | `±5 px` cap al peu plantat | **`±14 px` (`±3.1% H`)** cap al peu plantat | **`±14 px` (`±3.1% H`)** cap al peu plantat |
| `lean` (inclinació tors) | `-3°` a `-11°` (sempre endavant!) | `-2°` a `-8°` + `±3°` balanceig | **`±7°` waddle lateral** (+ cap al peu plantat a Down, invertit a Apex) | **`±7°` waddle lateral** (signe emmirallat) |
| `headRot` (desfasat +2 fr) | `-5°` a `+5°` (assentiment) | `±4°` | **`∓6°` contrabalanceig** (el cap s'inclina contrari al tors!) | **`∓6°` contrabalanceig** |
| `armF` (braç lliure) | `-20°` a `+28°` (endavant/enrere) | `-12°` a `+22°` | `+4°` a `+22°` (cap enfora en saltar, tancat en aterrar) | `+4°` a `+22°` (cap enfora en saltar) |

---

### 3.6 Recepta 3: `lift` (aixecar la maça dreta + pluja d'espurnes)

Objectiu: sensació que la maça té **pes real**, pujada heroica i festiva (no un ascensor rígid), i braços naturals.

- **Ritme:** **12 frames a 12 fps** (`hold: [5, 8]` en bucle mentre surten les espurnes a `fx.spray()`).
- **Arc del braç que sosté la maça:** l'elevació total del puny (~`90 px`) es reparteix en **`+12 px` d'extensió corporal (`sy: 1.08`) + `+10 px` de pujada d'espatlla (`shoulderDy: -10`) + `+64 px` de rotació de màniga (`≤ 62°`, `k ≤ 1.12`)**. A `side`, `gripDx` avança fins a `-16 px` a l'arc de pujada perquè el puny i el pal no xocin amb les ulleres!
- **Qui lidera i qui arrossega:** **malucs/cames (`hipDrop`) lideren** l'anticipació (Fr 1-2); el **tors (`sy`, `lean`)** dispara a Fr 3; la **maça i el puny** arrosseguen `+1` frame (pugen del cop a Fr 3-4, *overshoot* a Fr 5); el **braç lliure** arrossega `+1` frame en arc de contrapès; el **cap** mira amunt cap a la carretilla amb `+1` frame de retard.

| Fr | Fase | `bodyDy` (%H / px) | Tors `(sx, sy)` | `lean` (°) | `shoulderDy` (px) | `lift` (0..1) | `macaRot` (°) / `macaLagDy` | `armF` (°) | `headDy` (px) | `headRot` (°) | Easing següent |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | Repòs | `0%` (`0`) | `(1.00, 1.00)` | `0°` | `0` | `0.00` | `0° / 0` | `0°` | `0` | `0°` | `easeInQuad` |
| 1 | **Anticipació 1** | `-2.6%` (`-12`) | `(1.05, 0.94)` | `-4°` | `+3` | `-0.04` | `+1.5° / +3` | `-6°` | `+3` | `+2°` | `easeOutQuad` |
| 2 | **Anticipació 2** *(fons)* | **`-5.3%` (`-24`)** | **`(1.10, 0.88)`** | **`-7°`** | **`+6`** | **`-0.08`** | **`+2.5° / +6`** | **`-12°`** | **`+8`** | **`+5°`** | `easeInExpo` *(esclat!)* |
| 3 | **Acció 1** *(impuls)* | `+0.4%` (`+2`) | `(0.94, 1.08)` | `+2°` | `-6` | `0.48` | `-3.5° / +5` | `+8°` | `+2` *(drag)* | `-2°` | `easeOutCubic` |
| 4 | **Acció 2** *(amunt)* | `+2.2%` (`+10`) | **`(0.93, 1.10)`** | `+6°` | `-10` | `0.94` | `-2.0° / -2` | `+22°` | `-4` | `-6°` | `easeOutBack` |
| 5 | **Overshoot / Hold 0** | `+1.3%` (`+6`) | `(0.97, 1.05)` | **`+8°`** | **`-12`** | **`1.06`** | **`+2.0° / -5`** | **`+28°`** | **`-6`** | **`-8°`** | `easeInOutSine` |
| 6 | **Hold 1** *(espurnes)* | `+0.4%` (`+2`) | `(0.99, 1.02)` | `+6°` | `-10` | `0.98` | `-1.5° / +1` | `+24°` | `-4` | `-7°` | `easeInOutSine` |
| 7 | **Hold 2** *(vibració)* | `+0.9%` (`+4`) | `(0.98, 1.035)` | `+7°` | `-11` | `1.02` | `+1.5° / -1` | `+26°` | `-5` | `-8°` | `easeInOutSine` |
| 8 | **Hold 3** *(retorn hold)* | `+0.2%` (`+1`) | `(0.99, 1.015)` | `+5.5°` | `-10` | `0.97` | `-1.0° / +2` | `+23°` | `-3` | `-6.5°` | loop → Fr 5, o surt |
| 9 | **Baixada** | `-1.8%` (`-8`) | `(1.03, 0.96)` | `-2°` | `-2` | `0.45` | `+3.0° / -3` | `+10°` | `-1` *(drag)* | `-1°` | `easeOutQuad` |
| 10 | **Assentament** *(overshoot baix)* | `-2.4%` (`-11`) | `(1.05, 0.94)` | `-3°` | `+3` | `-0.03` | `+1.5° / +4` | `-4°` | `+4` | `+3°` | `easeOutSine` |
| 11 | **Settle** | `0%` (`0`) | `(1.00, 1.00)` | `0°` | `0` | `0.00` | `0° / 0` | `0°` | `+1` | `+0.5°` | → `idle` |

- **Ajustos per vista (`lift`):**
  - `side`: aplicar **`gripDx = -16 * clamp(lift, 0, 1)`** (empeny el puny i la maça 16 px cap endavant per netejar la cara); `lean > 0` arqueja el pit enrere amb orgull.
  - `q34`: aplicar `gripDx = -10 * clamp(lift, 0, 1)` i `hipX = +8 * clamp(lift, 0, 1)` (el pes del cos es decanta lleugerament al costat contrari a la maça per fer contrapès!).
  - `front` / `back`: **`lean` passa a inclinació lateral** de contrapès cap al costat del braç lliure (`+5°` a `front`, `-5°` a `back`) + `hipX` (`+10 px` a `front`, `-10 px` a `back`). Així la silueta forma una **corba en C** dinàmica en lloc d'una T rígida!

---

### 3.7 Recepta 4: `shoot` (llançament de bola de foc amb saltet i retrocés)

Objectiu: càrrega compacta i ràpida (com un moll), tret explosiu a l'aire (`fire: 5`) amb clara separació del terra, i aterratge amb retrocés pesat.

- **Ritme:** **12 frames a 12 fps** (1,00 s total; `fire` al **frame 5**).
- **Arc i timing:** `3` frames d'anticipació (lents, acumulant tensió amb `hipDrop` real i genolls flexionats) → `2` frames de disparada explosiva (`easeOutExpo`, salt de **`+8.3% H` = `+38 px`**) → `1` frame de pic de tret + retrocés instantani de la maça → `2` frames d'aterratge amb *squash* marcat (`sy: 0.87`) → `4` frames de recuperació elàstica amb rebot del cap (`+2` fr lag).

| Fr | Fase | `bodyDy` (%H / px) | Tors `(sx, sy)` | `lean` (°) | `shoulderDy` (px) | `lift` (0..1) | `macaRot` (°) / `macaLagDy` | `armF` (°) | `headDy` (px) | `headRot` (°) | Easing següent |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | Repòs | `0%` (`0`) | `(1.00, 1.00)` | `0°` | `0` | `0.00` | `0° / 0` | `0°` | `0` | `0°` | `easeInQuad` |
| 1 | **Anticipació 1** | `-3.5%` (`-16`) | `(1.07, 0.91)` | `-5°` | `+4` | `-0.05` | `+2° / +4` | `-10°` | `+4` | `+3°` | `easeOutQuad` |
| 2 | **Anticipació 2** *(moll tens)* | **`-7.0%` (`-32`)** | **`(1.14, 0.83)`** | **`-10°`** | **`+8`** | **`-0.10`** | **`+3.5° / +7`** | **`-18°`** | **`+10`** | **`+6°`** | *hold curt* (1 fr) |
| 3 | **Empenta / enlairament** | `+2.6%` (`+12`) | **`(0.90, 1.14)`** | `-2°` | `-8` | `0.62` | `-4.0° / +4` | `+12°` | `+3` *(drag)* | `-2°` | `easeOutExpo` |
| 4 | **Pujada ràpida** | `+7.0%` (`+32`) | `(0.92, 1.11)` | `+5°` | `-12` | `0.98` | `-2.0° / -3` | `+30°` | `-5` | `-7°` | `easeOutSine` |
| 5 | **FIRE (pic + retrocés)** | **`+8.3%` (`+38`)** | `(0.96, 1.06)` | **`+10°`** | `-10` | **`1.05`** | **`+4.0° / +6`** *(retrocés)* | **`+36°`** | **`-8`** | **`-10°`** | `easeInQuad` |
| 6 | **Caiguda + seguiment** | `+3.5%` (`+16`) | `(0.97, 1.04)` | `+7°` | `-4` | `0.78` | `+3.0° / +4` | `+26°` | `-6` *(drag)* | `-7°` | `easeInCubic` |
| 7 | **Aterratge (*impact squash*)** | **`-5.3%` (`-24`)** | **`(1.11, 0.87)`** | `-5°` | `+6` | `0.32` | `+2.5° / +7` | `-8°` | `+6` | `+5°` | `easeOutQuad` |
| 8 | **Rebot amunt** | `-1.3%` (`-6`) | `(0.98, 1.03)` | `+1°` | `+1` | `0.14` | `-1.5° / +2` | `+6°` | **`+9`** *(drag)* | `+6°` | `easeOutSine` |
| 9 | **Assentament 1** | `+0.4%` (`+2`) | `(0.99, 1.015)` | `+1°` | `-1` | `0.05` | `-0.5° / -1` | `+3°` | `-2` | `-1°` | `easeInOutSine` |
| 10 | **Assentament 2** | `-0.4%` (`-2`) | `(1.01, 0.99)` | `-0.5°` | `0` | `0.01` | `0° / +1` | `-1°` | `+1` | `+0.5°` | `easeOutSine` |
| 11 | **Repòs** | `0%` (`0`) | `(1.00, 1.00)` | `0°` | `0` | `0.00` | `0° / 0` | `0°` | `0` | `0°` | → `idle` |

- **Cames durant el salt de `shoot` (Fr 3-6):** a Fr 3-5, pujar lleugerament totes dues cames (`up: 10..14 px`, `sy: 0.90`, i a `side` obrir-les una mica en tisora `legA: +12°`, `legB: -14°`; a `front`/`back` obrir-les `±8°` cap enfora) perquè no pengin rígides com dos pals mentre és a l'aire.
- **Ajustos per vista (`shoot`):**
  - `side` / `q34`: `gripDx = -16` (side) / `-10` (q34) al pic; a Fr 5 (`fire`), el retrocés porta el tors `lean: +10°` enrere (allunyant-se de la direcció de la bola de foc `[-0.6, -0.8]`).
  - `front`: com que la bola surt cap amunt-endavant (`grow: +0.5`), el retrocés a Fr 5 empeny el cap lleugerament enrere (`headDy: -8`, `headRot: -5°` lateral) i el tors fa contrapès lateral (`lean: +7°`, `hipX: +12 px`) amb el braç lliure obert en diagonal.
  - `back`: idèntic a `front` amb els signes laterals invertits (`lean: -7°`, `hipX: -12 px`), i la cara del dimoni de l'esquena es comprimeix/estira de forma molt llegible amb `sx/sy`.

---

## 4. Fonts verificades

### Skills d'agents (GitHub / `skills.sh`)
- `gamedev-skills/awesome-gamedev-agent-skills` (`game-feel`) — https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/main/skills/disciplines/game-feel (Apache-2.0, actualitzat 2026-12-04)
- `enoch3712/spine-hero-skill` (`spine-hero`) — https://github.com/enoch3712/spine-hero-skill (sense fitxer `LICENSE`, actualitzat 2026-11-11)
- `dylantarre/animation-principles` (`game-development`) — https://github.com/dylantarre/animation-principles (MIT, actualitzat 2025-12-30)
- `asaeed/sprite-animation-skill` (`sprite-animation`) — https://github.com/asaeed/sprite-animation-skill (sense fitxer `LICENSE`, actualitzat 2026-12-04)
- `GenielabsOpenSource/spine-animation-ai` (`spine-animation`) — https://github.com/GenielabsOpenSource/spine-animation-ai (PolyForm Noncommercial 1.0.0, actualitzat 2026-08-26)
- `Sunghwan0112/spritecast` — https://github.com/Sunghwan0112/spritecast (MIT, actualitzat 2026-12-06)
- `patch-gg/pixelfx` — https://github.com/patch-gg/pixelfx (MIT, actualitzat 2026-11-13)
- `K-ulucay/spine_anim_mcp` — https://github.com/K-ulucay/spine_anim_mcp (MIT, actualitzat 2026-06-14)

### Llibres, xerrades GDC, YouTube i articles tècnics
- Richard Williams, *The Animator's Survival Kit* (2001 / ed. ampliada 2009).
- Preston Blair, *Cartoon Animation* (1948 / recopilació 1994).
- Jonathan Cooper, *Game Anim: Video Game Animation Explained* (2018-09-10) — https://www.gameanim.com/book/
- Mariel Cartwright (GDC 2014), *"Making Fluid and Powerful Animations For 'Skullgirls'"*, GDC Festival of Gaming (2016-01-26) — https://www.youtube.com/watch?v=Mw0h9WmBlsw
- Martin Jonasson & Petri Purho, *"Juice it or lose it"*, grapefrukt (2012-05-24) — https://www.youtube.com/watch?v=Fy0aCDmgnxg
- Alan Becker, *"12 Principles of Animation (Official Full Series)"*, AlanBeckerTutorials (2017-05-30) — https://www.youtube.com/watch?v=uDqjIdI4bF4
- Klei Entertainment (GDC), *"2D Animation at Klei Entertainment"*, GDC Festival of Gaming (2017-06-02) — https://www.youtube.com/watch?v=8_KBjd0iaCU
- Jake Clark (GDC), *"Cuphead's Animation Process and Philosophy"*, GDC Festival of Gaming (2017-08-15) — https://www.youtube.com/watch?v=RmGb-jU3uVQ
- Chris McEntee (GDC 2014), *"Rayman Legends: The Design Process Within the UbiArt Framework"* — https://www.gdcvault.com/play/1020398/Rayman-Legends-The-Design-Process
- Daniel Floyd, *"The Effects Animation of Hollow Knight"*, New Frame Plus (2019-11-07) — https://www.youtube.com/watch?v=SIJtfr-PO4Y
- Crowne Prince, *"How to Animate Don't Starve Together [Scribble Kibble]"* (2019-08-09) — https://www.youtube.com/watch?v=3n9vFGub1Jk
- Esoteric Software, *"Rigging for Squash and Stretch - Spine Tips #1"* (2022-01-25) — https://www.youtube.com/watch?v=w3gWQoUbSQo
- Esoteric Software, *"Offsetting - Spine Tips #2"* (2022-02-24) — https://www.youtube.com/watch?v=yhhq9g9EwKk i https://en.esotericsoftware.com/blog/Offsetting-Spine-Tips-2
- Esoteric Software, *"Graph View Basics - Spine Tips #3"* — https://en.esotericsoftware.com/blog/Graph-View-Basics-Spine-Tips-3
- Esoteric Software, *"Squash and Stretch - Animating with Spine #5"* — https://en.esotericsoftware.com/blog/Squash-and-Stretch-Animating-with-Spine-5
- Toniko Pantoja, *"SBW - Inbetweening and Timing Charts Demo"* (2016-04-03) — https://www.youtube.com/watch?v=0rp3zXBEhCE
- Faf Jr, *"Why Your Walk Cycles Look Robotic — And How to Fix Them"* (2026-09-06) — https://www.youtube.com/watch?v=B2yxqB3CT7k
- Pixi-Gags, *"How to Animate SKIP Cycles (Biped and Quadruped)"* (2023-11-15) — https://www.youtube.com/watch?v=1tY5AJzB8N4
- AMB Animation Academy, *"2D Animation - Lets Animate a Skipping Cycle"* (2022-08-10) — https://www.youtube.com/watch?v=QVoapUi4o28
- Edward Kurchevsky, *"How To Master WEIGHT LIFTING Animation! Live Workshop"*, Animation Club School (2025-02-08) — https://www.youtube.com/watch?v=90pQO0NNVEs
- AdamCYounis, *"Pixel Art Class - Simple Character Idle Animation"* (2022-02-27) — https://www.youtube.com/watch?v=vs-ierVdE7I
- Pedro Medeiros (Saint11), *Pixel Art Tutorials* — https://saint11.art/blog/pixel-art-tutorials/ i https://github.com/saint11/Saint11Tutorials
- Slynyrd, *Pixelblog Catalogue* — https://www.slynyrd.com/pixelblog-catalogue
- Lospec, *Pixel Art Animation Tutorials* — https://lospec.com/pixel-art-tutorials/tags/animation
- Robert Penner / Easings.net, *Easing Functions Cheat Sheet* (equacions 2001) — https://easings.net/
