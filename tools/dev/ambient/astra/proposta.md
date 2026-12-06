# Fire Devils · La plaça a les fosques

Faria que la claror de cada carretilla arribés a les llambordes sota els peus del diable. A `joc-volta.png` ja es llegeixen el ventall d'espurnes, el nombre de trets i el sentit de la marxa. El terra té el mateix marró al costat d'una carretilla encesa que sota l'últim diable de la cua. Aquí començaria el canvi.

## Referents

Per Santa Úrsula, el correfoc recorre el nucli antic de Valls i desemboca a la plaça del Blat, on les colles fan les enceses. L'abanderat dels diables locals porta una bandera negra foradada. Per evocar aquest final de recorregut, dibuixaria la boca d'un carrer estret al capdamunt de la pantalla. Un balcó de ferro i dues persones que miren des d'un portal donen escala a les pedres. [Crònica i fotografies de Santa Úrsula, Festes.org](https://www.festes.org/ca/calendari/festes-de-tardor/685/article/868/correfoc-i-baixada-de-l-arcangel)

A les fotografies del salt de Plens de Berga, el fum atrapa la llum del foc i fa visible l'aire entre la gent i les façanes. En prendria un sol detall, un tel de fum color de coure al portal. Com a guia pictòrica, triaria un ambre de flama d'uns 2.000 K per a la llum reflectida i crema gairebé blanca al nucli de l'espurna. Són indicacions de color per a l'art. [La plaça de Sant Pere durant el salt de Plens, Catalan News](https://www.catalannews.com/culture/item/in-photos-rain-and-fire-as-la-patum-opens-in-berga)

De *Kingdom* prendria la manera com una torxa permet distingir un grup de figures petites sota un cel gris blavós. De *The Last Campfire*, el passadís on les flames revelen fragments de paret. Amb una sola vora il·luminada s'entén el volum de la pedra. [Kingdom, escena nocturna a GameOn, p. 69](https://datassette.s3.us-west-004.backblazeb2.com/revistas/gameon_72_2015-09.pdf?VersionId=4_zd2580b9b75789e418f390019_f118a396b5cf032d2_d20221118_m004445_c004_v0402000_t0051_u01668732285461#page=69) · [The Last Campfire, captures a Digitale Spiele, p. 29](https://www.stadt-koeln.de/mediaasset/content/pdf51/digitale-spiele-band30.pdf#page=29)

## Ordre de prioritat

| | Element | Com el faria amb three.js | Cost previst i risc de lectura |
|---|---|---|---|
| 1 | **Lloses de plaça** | Un pla opac sota l'ombra existent amb una textura sRGB pintada, ajustada a la columna de joc. Lloses irregulars d'unes tres caselles d'ample. Al centre i sota les cues, juntes fines i de poc contrast. Enfosquiment suau als angles, pintat al mateix mapa. | +1 crida de dibuix i una lectura de textura per píxel. Una junta tan marcada com el contorn d'un bloc faria llegir una casella falsa. |
| 2 | **Claror als peus del diable** | Projectaria una el·lipse amb una mica de gra sobre la rotllana, seguint cada portador encès. Un sol `InstancedMesh` de plans additius i una textura compartida. Dibuix després del paviment i abans dels personatges i els nombres. Conservaria el nucli lluminós a la maça. | +1 crida per al conjunt, dues cares triangulars per taca. Radi inferior a l'amplada de la pista. Una taca massa clara es menja el groc del vestit. |
| 3 | **Un tros de poble** | A la franja superior del mateix mapa, pintaria un balcó, un portal amb claror lateral i dos caps a contrallum. Reservaria espai fosc darrere els recomptes que passen per dalt i darrere el botó de reinici. | +0 crides sobre el terra. Mantindria el portal més apagat que una carretilla, fins i tot a 320 px d'ample. |
| 4 | **Vora de pedra i llocs d'espera** | Aprofitaria la geometria de `rotllanaMesh` i les fletxes de `trackTex`. Colors de vèrtex estàtics per donar un reflex coure només al tram que mira al portal. Als cinc buits, llavi de pedra gris i interior mat. | +0 crides. Una vora taronja contínua semblaria una barra de progrés. Comprovaria la rampa ratllada i el diable gris de la Mulassa sobre la pedra. |
| 5 | **Rebot quan cau un bloc** | A `explodeVoxel`, una taca de brasa a la llosa acabada de descobrir, amb el mateix material instanciat del punt 2. Màxim dues alhora, mig bloc de radi i uns 100 ms fins a apagar-se. | +0 crides si comparteix el lot. En una ràfega, deixaria extingir la taca anterior i mantindria els blocs veïns amb el seu color. |
| 6 | **Fum i caliu** | Pintaria el primer tel de fum dins el fons. Si la imatge demana moviment, dues o tres brases petites pujarien pel portal amb els `Points` existents. Les 60 espurnes de cada carretilla ja donen moviment al recorregut. | Fum estàtic, +0 crides. Brases, fins a tres punts més. Fora de la rotllana perquè cap punt es confongui amb una bola disparada. |

## Paleta

Objectius sRGB **en pantalla**, després de l'exposició. Cel de tinta `#101421`, ombra fonda `#171820`, llosa central `#292730`, pedra de vorada `#555058`, pedra tocada pel foc `#8C5842`, llum ambre `#E49449`, nucli d'espurna `#FFF1C7`. Reservaria el valor més clar per als punts d'espurna i els nombres.

## Límits i comprovació

Descartaria el filtre sèpia global, el *bloom* de pantalla sencera, la boira sobre les fitxes, la filera de torxes i les banderoles damunt la pista. Mantindria l'exposició 0,45 del mode `?sprites` i els materials actuals de fitxes i vestits. A la cua, `placeInColumn` barreja el vestit amb `groundCol`. Ajustaria aquesta mescla per separat, sobretot per al gris i el marró.

La previsió del conjunt és de dues crides noves en joc, sense llums reals addicionals ni postprocessat. Prepararia materials i textures abans de jugar. Per validar-ho al Galaxy S10, compararia la mateixa volta amb la pista plena i una ràfega d'impactes, inclòs el primer impacte. Comprovaria que els efectes reutilitzen el mateix programa de shader durant la partida i que els fotogrames es mantenen dins els 16–20 ms. La maqueta és una prova de composició. El cost encara s'ha de mesurar.
