# Proposta d'ambient nocturn per a Fire Devils

El joc actual (`?sprites`) no se sent ni prou fosc ni prou càlid: el terra és un color pla únic (`#3d3530` després de multiplicar `#5a5049` per `0.45`) i la rotllana queda d'un gris mort sota un `DirectionalLight('#ffffff')`. Per aconseguir una nit de correfoc en un poble de pedra cal **clarobscur de dues temperatures**: el foc només crema quan la nit que l'envolta és freda i profunda.

Mockups sobre les captures de referència: [mockup-inici.png](./mockup-inici.png) (pantalla completa) i [mockup-detall.png](./mockup-detall.png) (detall de pedra, llum i llegibilitat).

## (a) Recerca: correfoc nocturn i referents de jocs

### Què construeix l'ambient d'un correfoc en un poble de pedra
- **Foc càlid vs nit freda.** Carretilles, torxes i brases emeten a **1.500-2.200 K** (taronja i ambre), mentre la foscor es percep blavosa per l'**efecte Purkinje** (en poca llum l'ull desplaça la penombra cap al blau-indi). Sense ombres fredes (`#0b0e1c`), el foc sembla marró brut. Fonts: [Color temperature](https://en.wikipedia.org/wiki/Color_temperature), [Purkinje effect](https://en.wikipedia.org/wiki/Purkinje_effect), [Chiaroscuro](https://en.wikipedia.org/wiki/Chiaroscuro).
- **Bassals de llum sobre pedra tancada.** Lloses i llambordes absorbeixen la foscor; només vora el foc brillen arestes daurades sobre juntes negres. Ràfecs, balcons i públic en silueta tanquen la plaça. Fonts: [Correfoc](https://ca.wikipedia.org/wiki/Correfoc), [Ball de diables](https://ca.wikipedia.org/wiki/Ball_de_diables), [FemTurisme](https://femturisme.cat/en/news/discover-the-correfocs-the-festival-that-lights-up-the-streets).
- **Fum i brases.** El fum difon la llum (blau-gris a l'ombra, coure vora la carretilla) i les brases lentes omplen la nit entre ràfegues.

### Referents de videojocs (i què robar-ne)
- **Darkest Dungeon** ([Game Developer](https://www.gamedeveloper.com/business/-i-darkest-dungeon-i-designing-for-despair-and-kicking-you-when-you-re-down), [Point'n Think](https://www.pointnthink.fr/en/the-art-of-darkest-dungeon/)): *robar* la regla de dues temperatures (indi fred vs torxa càlida) i els contorns foscos gruixuts.
- **Curse of the Dead Gods** ([Steam Devblog](https://store.steampowered.com/news/app/1123770/view/1697231221626410267)): *robar* bassals de llum de caiguda curta que deixen la meitat inactiva en penombra.
- **Hades** ([80.lv](https://80.lv/articles/ares-from-hades-recreated-in-stunning-hand-painted-3d)): *robar* pedra de fons de baix contrast intern perquè el primer pla salti de cop.
- **Don't Starve** i **Clash Royale (arenes nocturnes)**: *robar* peces autoil·luminades (`toneMapped: false`) sobre un terra que reacciona al foc.

## (b) Proposta concreta (ordenat per impacte/cost)

1. **Plaça de lloses de pedra amb llum analítica (`uLights[8]`)**
   Substituir el fons pla per un únic `PlaneGeometry` amb `CanvasTexture` procedural de 1024x1024 de **lloses grans desgastades** (morter fi, contrast intern < 15% perquè guanyin la rotllana i els blocs) i un `ShaderMaterial`. Calcula: ambient nocturn blau-indi amb vinyeta perimetral, base càlida suau sota el tauler (per mantenir llegible el bloc gris fosc `k: #44474e`) i `uniform vec4 uLights[8]` (5 diables + 3 esclats) que il·lumina pedra i bisells (canal alfa).
   *Cost S10:* ~0,3-0,5 ms (1 draw call, 0 llums reals, 0 recompilacions). *Llegibilitat:* risc baix si les lloses sota el dibuix són subtils.

2. **Rotllana i caselles d'espera reactives al foc**
   Passar `rotllanaMesh` de `MeshStandardMaterial` a `MeshLambertMaterial` (o `ShaderMaterial`) parchejat una sola vegada amb `onBeforeCompile` per compartir el mateix `uLights[8]`, amb pedra sorrenca càlida i morter fosc. Les llambordes sota cada diable s'encenen en ambre-coure mentre el costat oposat queda en blau pissarra; les caselles ocupades reben un petit rebot càlid interior.
   *Cost S10:* < 0,2 ms (més barat que el PBR actual). *Llegibilitat:* risc molt baix; ressalta els diables actius.

3. **Marges de poble i 2 pebeters superiors**
   A les franges mortes verticals: a dalt (fora del botó de reinici), silueta subtil de ràfecs, barana de forja i banderoles fosques (si hi ha senyera, estrictament 4 barres vermelles sobre groc); a les cantonades inferiors (lluny de les cues), siluetes difoses de públic amb perfilat taronja. Dos **pebeters** de forja just sobre les cantonades superiors de la rotllana donen vida càlida des del primer segon.
   *Cost S10:* ~0,1-0,2 ms (1 pla estàtic + 2 sprites de flama, zero DOM). *Llegibilitat:* risc mitjà si s'envaeix la zona de joc; mantenir-ho fosc (`< 12%` luminància) als marges.

4. **Fum de pólvora a contrallum sota els blocs**
   14-18 núvols suaus en un sol `InstancedMesh` amb `NormalBlending`, `depthWrite: false` i opacitat `0.08-0.16`, tintats de blau fosc a coure vora el foc. Com que `game.js` ja eleva els blocs amb `BLOCK_LIFT`, posar el fum a `y = 0.05` el fa passar **per sota** del dibuix sense enterbolir cap voxel.
   *Cost S10:* ~0,3-0,5 ms (limitar mida/recompte per fillrate). *Llegibilitat:* risc nul sobre els blocs; baix a la rotllana.

5. **Brases flotants d'ambient**
   Reservar 40 slots permanents del buffer `sparks` existent (`MAXS = 900`, `AdditiveBlending`) per a brases lentes en deriva diagonal amb parpelleig suau.
   *Cost S10:* ~0,05 ms (0 draw calls nous). *Llegibilitat:* risc molt baix.

6. **Llum reactiva en esclatar blocs i disparar boles de foc**
   Halo càlid en pool (màx. 6) a cada bola (`shoot`); en impactar (`explodeVoxel`), dispara un slot de `uLights[5..7]` al terra (flaix ambre de 180 ms, `exp(-12 * dt)`) i 6-8 espurnes.
   *Cost S10:* < 0,1 ms. *Llegibilitat:* risc baix; el flaix passa a la pedra.

7. **Ajust subtil de llum, ombres de contacte i cua en penombra**
   Mantenir `toneMapped: false` a blocs i diables. Escalfar `sun` a `#fff3dc` i `HemisphereLight` a `#dce4ff`. Afegir una ombra oval sota cada sprite (`sprite.js`), virar el halo de carretilla cap a coure-ambre (diables grocs i números guanyen contrast) i fondre la cua posterior (`placeInColumn`) cap a `#161826`.
   *Cost S10:* ~0,05 ms. *Llegibilitat:* risc nul; la millora.

8. **Ambient sonor de nit de plaça**
   Llit suau (-24 dB) de brases i remor nocturna (àudio pre-generat, descodificat fora del fil principal), xiulet de carretilla escalat als diables en pista i petard sec en esclatar blocs.
   *Cost S10:* < 0,1 ms. *Llegibilitat:* cap risc.

## (c) Paleta (hex)

| Rol | Hex | Ús |
| --- | --- | --- |
| Cel / marges | `#090b15` / `#101322` | Vinyeta exterior, ràfecs i nit profunda |
| Ombra nocturna | `#1a1e2e` | Pedra fora de l'abast del foc |
| Terra plaça (centre) | `#282120` -> `#382820` | Lloses sota el tauler (contrast per a `k: #44474e`) |
| Pedra rotllana | `#7c6d60` (morter `#151622`) | Pedra sorrenca que passa de blau-gris a ambre |
| Llum de foc | `#ff7a1c` / `#ff9e3b` | Bassals de carretilla, pebeters i esclats |
| Nucli / brases | `#ffe07a` / `#ff4e0f` | Nucli de flama, espurnes i brases |

## (d) Què NO fer

- **Cap `UnrealBloomPass` ni `EffectComposer`:** afegeix resolució de MSAA i passades full-screen (+3-6 ms al S10) i desfà la nitidesa dels blocs grocs/blancs i dels números.
- **Cap `THREE.PointLight` dinàmic per diable o esclat:** dispara recompilacions de shaders i cost de fragment; `uLights[8]` dona el mateix resultat en < 0,5 ms.
- **Cap vinyeta, `mix-blend-mode` ni gradient CSS animat sobre el canvas:** a Android S10 i Safari < 18 (`docs/agents/graphics.md`) bloqueja el compositor. Tot dins WebGL.
- **Cap colour grading taronja global sobre els blocs:** el blau (`#0099fe`) es torna verdós, el blanc (`#f6f4ee`) groc i el groc es confon amb el taronja (`#f2a64a`).
- **Cap terra `#000000` pur sota el dibuix:** els blocs gris fosc (`k`) i els contorns perden silueta.
- **Cap fum dens sobre el tauler ni sacseig de càmera:** el fum frena el color-matching i en Marc ja va descartar el camera shake per mareig.
