# Fire Devils: nit de foc en un poble de pedra (proposta de Fable)

Tesi: avui l'escena és fosca però **neutra i il·luminada per igual**. Una nit de correfoc és el contrari: gairebé tot és negre, i la pedra només existeix on hi cau la llum d'una carretilla. La foscor i la calidesa surten del mateix gest: **posar la llum a terra, en tolls, i deixar la resta freda i apagada**.

Mockups (pintats sobre les captures amb `mockup.py`; blocs, diables i números són els píxels originals):
`mockup-nit.png` (estat normal) i `mockup-esclat.png` (un bloc rebent una bola).

## a) Recerca

**El correfoc de nit**
- Passa en carrers estrets i places del nucli antic; a Valls, la Nit de Foc de Santa Úrsula omple la plaça del Blat («el foc ha tenyit Valls de vermell», «una plaça del Blat en flames»), amb «els insistents tabals» i una «llum blanca» al balcó de la Casa de la Vila. [Diari de Tarragona](https://www.diaridetarragona.com/camp/273940/llucifer-i-els-diables-encenen-nit-foc-santa-ursula-valls.html) (llegit).
- Foc a les forques, tabals darrere, públic amb barret i mocador contra cremades i fum. [Wikipedia, Correfoc](https://en.wikipedia.org/wiki/Correfoc) (llegit).
- Temperatura de color: la flama fa 1850-1930 K (taronja-vermell); la lluna, uns 4100 K. D'aquí el contrast llum càlida / ombra freda. [Color temperature](https://en.wikipedia.org/wiki/Color_temperature) (resum del cercador).
- Les espurnes de ferro i carbó cremen a uns 1500 °C i són daurades; les de titani, blanques. Una carretilla és pluja daurada amb nucli blanc. [Spark (fire)](https://en.wikipedia.org/wiki/Spark_(fire)), [USGS](https://www.usgs.gov/faqs/what-minerals-produce-colors-fireworks) (resum del cercador).
- Del que conec de fotos i de la festa, sense font comprovada: el fum queda il·luminat des de dins i fa de pantalla taronja; les espurnes reboten a terra i s'hi apaguen; la gent es veu en silueta amb una vora de llum; la carretilla xiula i acaba amb un tro.

**Jocs**
- *Graveyard Keeper*: de nit tot vira a blau amb una LUT i les fonts de llum són sprites; la boira són capes de sprites. Robar: nit freda + llum càlida falsa. [Article del programador](https://www.gamedeveloper.com/programming/graveyard-keeper-how-the-graphics-effects-are-made) (resum del cercador).
- *Hades*: fons fosc i poc saturat, i el color viu reservat al que es juga. Robar: la fitxa és sempre el més saturat de la pantalla. [Kotaku](https://kotaku.com/the-art-of-hades-1845443438) (resum del cercador).
- *Darkest Dungeon* i *Don't Starve* (de memòria): la torxa o la foguera és un radi de llum i fora hi ha negre. Robar: la foscor com a marc.

## b) Proposta, per ordre

1. **Tolls de llum a terra, un per carretilla.** Un `InstancedMesh` de quads plans a terra amb un sol `ShaderMaterial` additiu: textura de pedra × caiguda radial × color càlid, amb el nucli color palla. Substitueix el halo que ara flota. Fins a 12 instàncies, 1 draw call. Cost baix (quads petits). Risc: el taronja cau entre el vermell i el groc dels blocs; per això el nucli és palla poc saturat i el dibuix conserva la seva ombra fosca a sota.
2. **Terra pintat, sense llums reals.** Un pla amb `MeshBasicMaterial` i una textura de lloses irregulars amb la llum fixa i la vinyeta ja cuites. Amb càmera ortogràfica tot el fons és terra, o sigui que la vinyeta surt de franc i no enfosqueix cap fitxa. Permet treure l'exposició 0.45 i les exempcions `toneMapped`. Cost zero o negatiu (la rotllana deixa de ser `MeshStandard`). Risc cap.
3. **Ombra freda, llum càlida, a la paleta.** Sense post. La rotllana i les caselles passen a pissarra blavosa a l'ombra i a gres càlid quan hi passa un diable. Cost zero. Risc: la rotllana s'ha de continuar llegint a les fosques; al mockup es llegeix.
4. **La plaça reacciona.** Cada bloc que peta encén un flaix a terra (una instància més de l'1, 200 ms) i puja un uniform de «caliu» global que decau; al final del nivell, encesa general. Cost zero. Risc: parpelleig; màxim +25 % i mai blanc.
5. **Brases i espurnes que cauen.** Un `Points` amb el moviment al vertex shader (només un uniform de temps), 60-100 punts que pugen, i espurnes de carretilla que toquen terra i s'apaguen. 1 draw call. Risc: confondre-les amb les boles; van en taronja-vermell, 1-2 px, i poques sobre el dibuix.
6. **Fum il·luminat des de dins.** Un quad gran amb soroll que es desplaça, additiu, alfa ≤ 0,1, pintat abans que blocs i diables. Cost mitjà (una passada de pantalla sencera): cal mesurar-ho al S10. Si no hi cap, fum cuit a la textura del terra i dos sprites petits prop de les carretilles.
7. **El poble a les vores.** Dalt, banda frontal 2.5D (sòcol de pedra, portals i porxos encesos, domassos; la senyera, 4 barres) amb la llum dels portals vessant a terra. Baix, el públic en silueta amb vora de foc, barrets i mocadors. Dos quads estàtics. Risc: la silueta ha de cedir a la cua (6 % d'alçada com a molt, i s'amaga si la cua hi arriba).
8. **Pampallugueig.** Cada toll oscil·la ±10 % amb dos sinus desfasats (com ja fa el glow) i el caliu global ±4 %. Cost zero.
9. **So.** Tabals en bucle baix, xiulet de carretilla, tro quan un diable acaba el compte, remor de gent. El so fa més «nit de foc» que cap píxel; s'ha de fer seguint `docs/agents/audio.md`.

Cap cost està mesurat: són estimacions fins que es provi al S10.

## c) Paleta

| Paper | Hex |
| --- | --- |
| Vores i cel (negre càlid) | `#0b0910` |
| Terra a l'ombra | `#1b1722` |
| Juntes | `#120e16` |
| Rotllana a l'ombra (pissarra) | `#3a3644` |
| Terra a mitja llum | `#4a3326` |
| Pedra il·luminada | `#c9853f` |
| Nucli del toll (palla) | `#ffd9a0` |
| Llum de carretilla | `#ff9a3c` |
| Brasa | `#ff5a1f` |
| Espurna | `#ffe9b0` |
| Fum (alfa 6-10 %) | `#7a4a32` |
| Portals i finestres | `#f2a24a` |
| Públic, i la seva vora | `#060409`, `#ff963c` |

## d) Què no s'ha de fer

- `PointLight` per diable, bloom o qualsevol passada de post.
- Vinyeta o filtres en CSS sobre el canvas: el DOM es rasteritza al mateix fil de GPU que el WebGL (`docs/agents/graphics.md`).
- Enfosquir o tenyir blocs i diables, o posar fum i brases per sobre seu.
- Taronja saturat sota el dibuix.
- Blau de lluna saturat: la nit de festa és negre càlid amb un punt de violeta.
- Un plat de fons únic amb perspectiva, o fotos reals de Valls a un generador.
- Sacsejar la càmera (ja descartat).
- Un terra de maons regulars. Al meu mockup encara s'hi assembla, i els portals i el públic hi són d'esbós: l'art final s'ha de pintar per capes i jutjar-lo dins l'escena.
