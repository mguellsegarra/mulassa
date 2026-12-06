# Auditoria de les animacions del Diable (sprites)

Data: 6 de desembre de 2026. Només auditoria: no he tocat `tools/dev/diable-sprites/`.

## Com ho he mirat

- **Fotogrames exactes del rig**: he renderitzat en headless (Playwright, `chromiumSandbox: true`) cada vista × animació × fotograma amb `src/rig.js` i `src/anim.js` a escala 1 (cos ≈ 455 px, la mida de l'atles), interceptant cada `drawImage` per guardar la transformació de cada peça i una capa per peça. Són 168 fotogrames. D'aquí surten les mesures (`metriques.txt`): alçada del cap, malucs, soles, punta de la maça, gir de la màniga, peces desconnectades, forats nous a la silueta i diferència entre fotogrames consecutius.
- **Vídeo del visor a 60 fps**: he controlat a mà `requestAnimationFrame` i `performance.now` i he llegit els quatre canvas a cada pas de 1/60 s, així que no es perd cap fotograma. N'hi ha a mida 3× (`visor_*_240.mp4`) i a mida de joc (`visor_*_80.mp4`), amb l'original al costat.
- **Atles**: he comparat cada cel·la de `sprites/diable_<vista>.png` amb el render en viu. Coincideixen (diferència d'alfa < 1), però algunes cel·les toquen la vora (punt 5).
- **Proves**: graelles (`grid_<vista>_<anim>.png`), pells de ceba amb trajectòries del cap, mà lliure, puny, punta de la maça, peus i maluc (`onion_<vista>_<anim>.png`), un gràfic del cap i els peus (`grafic_camina_cap_i_peus.png`), ampliacions dels pitjors fotogrames (`zoom_*.png`), les peces retallades sobre fons verd (`pieces_on_green.png`) i la comparació amb l'original (`likeness_rest.png`). Les eines estan a `eines/`.

La numeració dels fotogrames comença per 1, com al visor. Les mides són en píxels del full (el cos fa uns 455 px; a mida de joc, 80 px CSS, 1 px de joc ≈ 5,7 px del full).

## Llista de defectes

### Camina (saltet sobre peus alterns)

1. **Totes les vistes · fotogrames 1 i 7 · ALTA. El ritme del saltet està trencat.** L'aterratge (aixafament i caiguda del cap) passa als fotogrames 1 i 7, però el vol és als 3 i 4, i als 5 i 6 ja està dreta a terra. El cos s'aixafa sense venir de cap caiguda i sembla que faci un singlot: el cap baixa 27 px en un sol fotograma (432→459 al perfil) i puja 25 px al següent. La corba no s'accelera cap a terra: arriba al cim, s'aplana i cau de cop. A `skip()`, el vol és `h ∈ (.2, .58)` i l'aixafament (`land`) està a `h = 0`, desfasats mig pas. Proves: `grafic_camina_cap_i_peus.png`, `onion_side_walk.png`, `video_camina_perfil.png`.
2. **Totes · 3–4 i 9–10 · ALTA. El salt és massa petit.** L'elevació màxima és de 10,7 px sobre 455 (2,4 %). A mida de joc són uns 2 px, i no es llegeix com un saltet sinó com un pas arrossegat. Proves: `visor_walk_80.mp4`, `grafic_camina_cap_i_peus.png`.
3. **Totes · tot el cicle · ALTA. Les cames són pals rígids, sense genoll ni turmell.** Al perfil i als tres quarts gira la cama sencera des del maluc i la sola queda inclinada: la cama de darrere surt com una post (perfil 3–4, 9–10). A frontal i d'esquena (`swing: 0`) «alçar el genoll» és traslladar tota la cama amunt i escurçar-la (`sy` .9) com un pistó, amb el peu sempre pla i paral·lel. És el moviment «ortopèdic» que diu el propietari. Proves: `zoom_side_walk_legs.png`, `zoom_front_walk_legs.png`, `grid_front_walk.png`.
4. **Perfil, tres quarts i frontal · 1, 2, 6, 7, 8 i 12 · ALTA. Peus ficats sota terra.** Com que la cama gira rígida, la puntera i el taló travessen el terra: al perfil, 23 px als fotogrames 1 i 7 i entre 10 i 12 px als 2, 6, 8 i 12; als tres quarts, 10 px; a frontal, 3,5 px (el peu que no fa suport). Proves: `grafic_camina_cap_i_peus.png` (part de baix), `zoom_side_walk_legs.png`.
5. **Perfil i tres quarts · atles: perfil 1, 2, 6, 7, 8 i 12; tres quarts 1 i 7 · ALTA. L'atles talla la sola en pla.** La cel·la acaba a `GROUND + 10`, i la part enfonsada del peu es retalla en recte. Al joc es veurà un peu amb la sola tallada. Prova: `atlas_side_walk1_peu_retallat.png`.
6. **Perfil · tot el cicle · ALTA. Les dues cames són la mateixa peça de pantalons sencers.** `leg_a` i `leg_b` tenen la mateixa caixa (244×281) i `leg_b` n'és una còpia més fosca. Quan s'obren surten dos barrils amb una falca entremig, i el contorn de la cama del davant travessa els pantalons en diagonal (doble contorn del maluc al peu). Proves: `zoom_side_walk_legs.png`, `atlas_side_walk1_peu_retallat.png`, `pieces_on_green.png`.
7. **Frontal, tres quarts i esquena · 1–8 · MITJANA. El braceig és asimètric.** El braç lliure s'obre a poc a poc durant 6 fotogrames i torna de cop en 2 (frontal: la mà passa de x 474 a 532 en sis fotogrames i de 532 a 462 en dos). `armF` depèn de `legA.rot`, que salta quan canvia el pas, i per això un pas té braceig i l'altre una estrebada. Prova: `onion_front_walk.png` (traça verda).
8. **Frontal i esquena · 3–7 i 9–11 · MITJANA. El braç fa d'ala de pingüí i s'amaga.** El braç lliure s'obre cap al costat en lloc d'anar endavant i endarrere. Quan gira cap endins es posa darrere del tors (`arm_free` es dibuixa abans de `torso`): a frontal 10 la mà gairebé desapareix i a la vora del jaquetó queda un tros de contorn corbat. Proves: `zoom_front_axilla_braç_lliure.png` (front_walk_09), `grid_back_walk.png`.
9. **Frontal, tres quarts i esquena · repòs 2–4, camina i alça · MITJANA. Escletxa i falca a l'aixella.** Amb només 0,03 rad (la respiració del repòs) s'obre una franja de fons entre el tors i el braç, que parpelleja. Quan el braç s'obre més apareix un triangle de vermell pla amb vores rectes: el farcit pintat de la peça. Prova: `zoom_front_axilla_braç_lliure.png` (idle_01, walk_06, lift_04).
10. **Totes · tot el cicle · MITJANA. El cos i la maça no tenen moviment secundari.** El tors gairebé no s'inclina sobre el peu de suport (`lean` 0,035 rad ≈ 2°), el cap no té retard (`headRot` 0,02) i la maça va en bloc amb el puny, sempre vertical: no es balanceja ni arrossega darrere el cos. La corba del cap és la mateixa a les quatre vistes. No hi ha accions superposades ni continuació. Proves: `onion_side_walk.png`, `onion_front_walk.png`.
11. **Perfil i tres quarts · fotogrames amb contacte · MITJANA. La base del pal llisca.** Quan ella toca a terra, la punta del pal hi recolza i no es mou de la cel·la mentre el terra corre sota (12 px per fotograma al perfil): el pal patina. A més, el pal es retalla al terra però els peus no (punt 4), i això és incoherent. Proves: `visor_walk_240.mp4` (perfil), `grid_side_walk.png`.
12. **Tres quarts · 1–4 i 7–10 · MITJANA. La cama porta deixalles del retall.** La peça `leg_a` duu un ganxo (la resta del pal de l'original) a baix a l'esquerra i una ratlla negra solta a la dreta. Surten al costat del peu i es mouen amb la cama. Proves: `zoom_q34_walk_feet.png`, `pieces_on_green.png` (q34 leg_a).
13. **Frontal i esquena · tot el cicle · BAIXA. Camina sobre el lloc.** `walkSpeed` val 0 i les cames no es balancegen: res no indica que avanci cap a la càmera o se n'allunyi. Combinat amb el punt 3, sembla un ninot marcant el pas. Prova: `grid_front_walk.png`.

### Alça la maça

14. **Totes · 3–10 · ALTA. El braç que aixeca és una salsitxa vectorial.** `sleeve_hold` és una peça sintètica plana, sense flames ni volum i amb un altre estil que el full. Gira fins a 85° (frontal, tres quarts i esquena) o 63° (perfil) i s'estira un 22 % (un 32 % al perfil). Es veu com un bastonet prim que surt del jaquetó i no com la màniga gruixuda de l'original. Proves: `zoom_front_lift_arm.png`, `zoom_side_lift_arm.png`, `pieces_on_green.png`.
15. **Frontal, tres quarts i esquena · 3–10 · ALTA. El puny no gira i duu una estella.** El puny només es trasllada. La peça `fist` porta enganxat un rectangle de puny de màniga retallat amb vores rectes, i aquest rectangle queda vertical al costat del puny mentre el braç va inclinat. Prova: `zoom_front_lift_arm.png` (lift_02, 03 i 04).
16. **Totes · 1–11 · ALTA. No hi ha pes.** El maluc i el tors no es mouen gens (maluc constant a y 768), l'espatlla no puja i el cos no s'inclina per compensar una maça llarga aixecada. Només el cap fa un bot (−19 px a l'anticipació). Sembla que la maça no pesi. Prova: `onion_front_lift.png` (el maluc és un sol punt).
17. **Frontal, tres quarts i esquena · 3–10 · MITJANA. El braç lliure aleteja.** S'obre rígid cap a fora fins a 0,4 rad sense cap motiu, com una aleta. Al perfil gairebé no es mou (22 px). Prova: `onion_front_lift.png` (traça verda).
18. **Perfil i tres quarts · manteniment (0,4–1,6 s) · MITJANA. El puny tapa la cara.** Amb la maça dalt, el puny queda davant de la màscara i les ulleres. Proves: `zoom_side_lift_arm.png` (lift_03 i 04), `video_alca_perfil.png`.
19. **Totes · bucle 5–8 · MITJANA. El manteniment va a cops.** El bucle inclou el pic de sobrepassament (`lift` 1,04): la maça puja i baixa 10 px dues vegades i mitja per segon, com si l'empenyés a cops en lloc d'aguantar-la ferma sota les espurnes. Prova: `visor_lift_240.mp4`.
20. **Totes · 4–8 · BAIXA. La pose de dalt és tímida.** El puny només puja 101 px (22 % del cos) i la maça amb prou feines supera el cap. Per alçar la maça amb la carretilla encesa falta una pose més exagerada i còmica. Prova: `grid_front_lift.png`.

### Dispara

21. **Totes · 3→4 · MITJANA-ALTA. El cap fa un salt de cop.** Puja 63–66 px en un sol fotograma (frontal, de 460 a 397), sense estela ni intermedi. A 12 fps es veu com un parpelleig de posició. Proves: `grid_front_shoot.png`, `metriques.txt`, `video_shoot_front.png`.
22. **Totes · 2–3 · MITJANA. L'ajupida no doblega les cames.** L'anticipació aixafa el cos (`sy` .91) i enfonsa el cap 34 px dins la caputxa, però les cames no es dobleguen (l'escala s'aplica al cos, no a les cames) i els braços no hi participen. Sembla que se li encongeixi el coll, no que agafi impuls. Prova: `grid_side_shoot.png` (2–3).
23. **Totes · 4–10 · MITJANA. No es llegeix com un tret.** És la mateixa elevació, més ràpida: el pal sempre vertical, sense direcció ni empenta cap a l'objectiu, i a frontal la bola surt recta amunt. Després la maça baixa a ritme constant en cinc fotogrames (16–19 px cadascun), sense frenada ni rebot, i queda morta. Proves: `onion_front_shoot.png`, `video_shoot_front.png`.
24. **Totes · 4–5 · BAIXA. El saltet no es veu.** Puja 6 px (1,3 %), menys d'un píxel a mida de joc. Prova: `visor_shoot_80.mp4`.

### Repòs i parpelleig

25. **Totes · 1–8 · BAIXA. El repòs és gairebé immòbil.** La respiració fa un cicle per segon a 8 fps i el cos només canvia un 1,2 %. El cap es mou 4 px i la maça 2 px. No hi ha cap acció secundària: ni balanceig del pal, ni pes d'una cama a l'altra, ni gest de la mà lliure. A mida de joc sembla una imatge fixa. Proves: `visor_idle_80.mp4`, `onion_front_idle.png`.
26. **Frontal, tres quarts i perfil · parpelleig · BAIXA. El parpelleig fa saltar el cap.** El parpelleig es posa entre els fotogrames 2 i 4 del repòs, però té la pose del fotograma 1: el cap baixa 3 px i torna a pujar justament quan parpelleja. Prova: `index.html` (`PLAY.idle`) i `metriques.txt`.

### Semblança, retall i integració

27. **Totes · totes · MITJANA. La maça no s'assembla a l'original.** És una peça vectorial nova: un cap cilíndric més petit i pla i la carretilla daurada afegida, d'un estil diferent del dibuix pintat. Sempre és perfectament vertical, mentre que a l'original el pal fa una lleugera inclinació, i és uns 8–10 px a la dreta de l'original a frontal, tres quarts i perfil. La resta del cos en repòs coincideix bé amb l'original. Proves: `likeness_rest.png`, `maca_piece_ends.png`.
28. **Perfil i frontal · aixeca i camina · BAIXA. Hi ha restes de mat blanc a les vores.** Al perfil, quan aixeca la maça, surt una línia clara a l'espatlla. La peça del puny del perfil té punts blancs a sota. Proves: `zoom_side_lift_arm.png` (lift_03, 04 i 08), `pieces_on_green.png`.
29. **Joc · MITJANA. `src/sprite-rig.js` no llegeix el que genera el bake.** Espera `diable.png`, `diable_mask.png`, `S.per`, `S.sheetHeight` i `S.pxPerSheet`, però el bake ara escriu `diable_<vista>.png` sense màscara i el json no té aquestes claus. Al joc no carregaria. A més, el mode `jump` reutilitza el clip d'alçar la maça, perquè no hi ha cap salt ni celebració. Prova: `sprites/diable.json` (claus: anims, cell, cols, feet, frames, rows, scale, soles, source, tip, views, walkSpeed).

## Els 10 més greus, per prioritat

1. El ritme del saltet: l'aixafament no coincideix amb l'aterratge i fa un singlot (1).
2. Les cames rígides com pals o pistons, sense genoll ni peu (3).
3. Els peus sota terra fins a 23 px (4) i la sola tallada a l'atles (5).
4. El braç d'aixecar fet amb una salsitxa vectorial estirada (14).
5. El puny sense gir, amb l'estella de màniga vertical (15).
6. L'alçada de la maça sense pes ni reacció del cos (16).
7. Al perfil, les dues cames són els mateixos pantalons sencers i tenen un doble contorn (6).
8. El salt invisible a mida de joc (2).
9. El braceig asimètric, d'ala de pingüí, amb el braç que s'amaga i l'aixella que s'esquerda (7, 8 i 9).
10. El cop del cap al tret i l'ajupida sense cames (21 i 22).

## Fitxers

- Vídeos a 60 fps: `visor_{idle,walk,lift,shoot}_{240,80}.mp4`. A cada un hi ha les quatre vistes amb l'original a l'esquerra.
- Tots els fotogrames: `grid_<vista>_<anim>.png`. Pells de ceba i trajectòries: `onion_<vista>_<anim>.png`.
- Ampliacions: `zoom_*.png`, `atlas_*_peu_retallat.png`. Peces: `pieces_on_green.png`, `maca_piece_ends.png`.
- Mesures en brut: `metriques.txt`. Eines per tornar a fer la captura: `eines/`.
