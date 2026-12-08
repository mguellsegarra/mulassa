# Propostes de textos per a les targetes de mecànica — Ronda 2 (Mulassa Pixel Fire)

Propostes provisionals en català (ronda 2) per a les 13 targetes de mecànica nova (`intro.<id>.title` i `intro.<id>.text`), incorporant les tries i notes de `tries-r1/tries/*.json`. Aquest fitxer és només de proposta; no modifica els fitxers de locale ni el codi.

Criteris aplicats:
- Límits: títol <= 22 caràcters, text <= 42 caràcters, sense punt final.
- Paraules planes que entengui una criatura de 10 anys i vocabulari del joc (**diables**, **rotllana**, **blocs**, **foc**).
- Es mantenen les tries del propietari on no ha demanat canvis.

| id | títol final | text final | alternatives (fins a 2) | motiu |
| --- | --- | --- | --- | --- |
| hooded | Diable de fum | Al davant mostra sol el color i el número | Text 1: Quan és al davant mostra el color i el foc / Text 2: Quan arriba al davant es destapa sol | Corregit: no es destapa tocant-lo, sinó tot sol quan arriba al davant de la cua; el text proposat destaca "sol" i els dos elements visibles (color i número) |
| link | Lligats amb corda | Deixa lloc: surten junts a la rotllana | — | Es manté la tria del propietari (B + B); compleix límits (17 / 38), vocabulari ("rotllana") i puntuació |
| big | Bloc gegant | Envia diables del seu color fins a zero | — | Es manté la tria del propietari (A + A); compleix límits (11 / 39), vocabulari ("diables") i puntuació |
| lock | Cadenat i clau | Obre pas fins a la clau per alliberar-lo | — | Es manté la tria del propietari (B + B) amb **cadenat**, que és la forma correcta en català segons el DIEC2 i l'Optimot (vegeu la nota a sota) |
| gate | Muralla de blocs | Empeny-la enrere amb diables del seu color | 1: Muralla / Aparta-la amb diables del seu color · 2: Mur de blocs / El foc del seu color l'empeny enrere | Sense tanques (es manté l'aspecte de blocs de color); recull la idea de "Muralla" lligada a "blocs" i explica que els diables del seu color l'empenyen enrere sense repetir la frase de `snake` |
| pipe | Polvorí | On cremes, posa un bloc nou fins a zero | Text 1: Substitueix cada bloc cremat fins a zero / Text 2: On cremes un bloc, n'hi posa un altre | Es manté el títol triat (A); el text nou aclareix la regla real: no trenca el dibuix, sinó que cada bloc cremat es reposa amb un bloc nou del polvorí fins que el número arriba a zero |
| surprise | Blocs de cendra | Deixa'ls a la vista per veure'n el color | — | Es manté la tria del propietari (A + B); compleix límits (15 / 40) i puntuació |
| snake | Cua de drac | Fes-la recular amb diables del seu color | — | Es manté la tria del propietari (B + A); concorda en femení ("la cua" / "Fes-la") i compleix límits (11 / 40) |
| egg | Caixa de petards | Encén-los amb el seu color fins que petin | — | Es manté la tria del propietari (A + A); compleix límits (16 / 41) i puntuació |
| mouth | Cau de diables | No pararan de sortir-ne fins que s'acabin | Text 1: En sortiran sense parar fins que s'acabin / Text 2: N'aniran sortint fins que s'acabin | Es manté el títol triat (B) i s'adopta la proposta del propietari (41 caràcters, natural i clara amb "diables" en plural), amb dues variants més directes o curtes |
| ice | Placa de gel | Cada bloc que cremis desfà el gel | — | Es manté la tria del propietari (A + B); compleix límits (12 / 33), vocabulari ("bloc") i puntuació |
| wood | Maça de Llucifer | Fes avançar la maça i trencarà la fusta | — | Es manté la tria del propietari (A + A); compleix límits (16 / 39) i puntuació |
| frozen | Diable glaçat | Acaba el foc d'altres per descongelar-lo | Text 1: Acaba el foc d'altres per desglaçar-lo | S'ajusta el títol a "Diable glaçat" (en lloc de "gelat"/"congelat") i es manté el text triat (B); s'afegeix una variant opcional amb "desglaçar-lo" per si es vol repetir l'arrel |

## Nota lingüística (`lock`): "cadenat" o "candau"?

La paraula correcta en català és **cadenat**:

- **DIEC2** (Diccionari de la llengua catalana, IEC): recull **cadenat** (pany portàtil amb una anella metàl·lica) i no té cap entrada per a *candau* (0 registres).
- **Optimot** (Generalitat de Catalunya): indica que *candau* no és acceptable en català estàndard perquè és un castellanisme adaptat de *candado*, i prescriu **cadenat**.
- **ésAdir** (3Cat): el marca com a ús informal no recollit al DIEC i recomana **cadenat**.
