# Pixel Fire (Fire Devils) — Recerca de diables, narrativa i proposta de nivells (#1–#35)

Documentació de feina guardada per reprendre més endavant la decisió sobre la història, els versots i el catàleg dels primers 35 nivells de Pixel Fire.

## 1. Com tornar a obrir la pàgina interactiva de decisió

La pàgina interactiva (comparativa cara a cara de **Proposta A · Fable** vs **Proposta B · Carbon**, mostres de diàleg estil Nintendo, decisions de to i els 35 primers nivells amb les miniatures reals de referència i exportació de resum) és autocontinguda dins de `tools/dev/pixel-fire-proposta/`.

Per aixecar-la a la xarxa local (LAN / Tailscale):

```sh
python3 -m http.server 5295 --bind 0.0.0.0 --directory tools/dev/pixel-fire-proposta
```

Després obre-la amb la IP de la màquina (`ipconfig getifaddr en0` per a LAN o `tailscale ip -4` per a Tailscale) al port `5295`.

Les propostes íntegres originals de cada agent són a:
- `tools/dev/pixel-fire-proposta/fable.md`
- `tools/dev/pixel-fire-proposta/carbon.md`

---

## 2. Context festiu i dates de llançament

- **No existeix cap "Dia dels Diables" oficial** a Catalunya (l'única data institucionalitzada del món del foc és el **24 de novembre**, Dia Europeu del Bestiari Festiu).
- **Dates més bones per llançar el joc:**
  - **29 de setembre (Sant Miquel):** encaixa temàticament (rival directe de Llucifer i els diables) i cau just després de Santa Tecla (23) i la Mercè (24), amb l'ambient de foc encara viu però sense competir amb el pic de gent al carrer.
  - **20–23 de juny (Setmana de Sant Joan):** màxima connexió amb el foc arreu del país (millor 2–3 dies abans de la revetlla).
  - **16–17 de gener (Sant Antoni):** opció forta d'hivern, amb poca competència festiva.
  - **Corpus Christi (maig/juny):** bressol històric dels balls de diables i els Plens de la Patum.
  - **21 d'octubre (Fira de Santa Úrsula):** enllaç directe amb el calendari vallenc de la Mulassa.

---

## 3. Estructura del Ball Parlat i els versots

- El ball parlat tradicional (Valls, Tarragona, Vilafranca, l'Arboç) combina un **guió fix** (crida de Llucifer i la Diablessa, aparició de Sant Miquel, disputa i derrota/carretillada final) i els **versots satírics** que es renoven cada any.
- **Format dels versots:** quartetes (4 versos) de 7 o 8 síl·labes amb rima consonant clara (`ABAB`, `ABBA` o `AABB`), pensades per dir-se a crits a plaça: 2 versos presenten el blanc, el 3r prepara la broma i el 4t clava el remat abans del cop de tabal i la carretilla.
- **Nota de procés:** tots els textos de mostra d'aquestes propostes són provisionals; el text final de joc i les traduccions els escriu Codex.

---

## 4. Resum de les dues propostes (#1–#35)

Totes dues propostes descarten buscar símils visuals 1 a 1 amb els dibuixos de Pixel Flow (que resultaven forçats) i conserven només l'esquelet mecànic (mides `W×H`, proporció de buits, colors, colors tapats, dificultat i entrada de mecàniques: `SurpriseShooters` al #8, `ConnectedShooters` al #14, `BigPixels` al #30). Totes dues s'inspiren en l'univers de cultura popular del minijoc Alchemy (`minijoc-alquimia/src/games/alquimia/recipes.js`).

### Proposta A — Fable ("Una sola nit: només Foc o Versot")
- **Criteri:** cada tauler és o bé **foc** (peces reals del muntatge pels geomètrics: porta de l'infern, timbal, roda, túnel, banderoles, cascada, traca, font de la plaça, carretillada) o bé **versot** (allò que la colla rosteix de nit: el veí del balcó, el cotxe mal aparcat, el mòbil gravant, els municipals, l'alcalde genèric, les obres, el tren que no arriba). Deixa fora menjar i paisatges per evitar l'àlbum de postals.
- **5 Actes (una sola nit, primera sortida d'un diable nou):**
  1. *El bateig* (#1–7)
  2. *El fum* (#8–13, `SurpriseShooters`)
  3. *La corda* (#14–23, `ConnectedShooters`)
  4. *La plaça* (#24–29, clímax amb Sant Miquel al #29)
  5. *L'endemà* (#30–35, `BigPixels` i carta d'una altra colla al #35)
- **Sant Miquel:** funcionari correcte i cansat que guanya cada any perquè ho diu el text.
- **Volum de text:** 8 escenes, 8 versots, 11 frases i 8 nivells sense res (~110 línies curtes).

### Proposta B — Carbon ("El Novell del Civader: Ofici, Seguici i Versot")
- **Traducció física de les mecàniques:** el vell Civader es crema les celles amb un petard mullat; tu governes la **Roda de Foc** (cinta) i el **Banc del Civader** (les 5 ranures; si s'hi asseuen 5 diables amb foc viu, peta el sac).
- **3 potes temàtiques:** Ofici de civader (geomètrics), **Rivalitat de Seguici** (Àliga mudada, Mulassa entravessada, Nan de les Perles, Drac de dos caps) i Versots satírics (petard mullat, veí de la galleda, mina de vorera, guiri gamba, tren eternament avariat, caganer sota el faristol).
- **5 Fases:**
  1. *El Pati del Local* (#1–7)
  2. *Els Carrerons del Fum* (#8–13, `SurpriseShooters`)
  3. *El Seguici Picat* (#14–20, `ConnectedShooters`)
  4. *El Cadafal dels Versots* (#21–29, clímax `Very Hard` al #29)
  5. *El Decret de Sant Miquel* (#30–35, `BigPixels`, tancant amb el Caganer que prepara els cadenats del #40)
- **Sant Miquel:** inspector d'ordenances municipals obsessionat amb el "foc fred homologat" i les tanques ignífugues.
- **Volum de text:** 5 escenes grosses (#1, #8, #14, #29, #30), 18 frases d'una línia i 12 nivells sense text.

---

## 5. Decisions pendents per quan es reprengui

1. **Base general:** Proposta A (Fable), Proposta B (Carbon) o híbrid.
2. **Caràcter de Sant Miquel:** funcionari cansat (A), inspector d'ordenances (B) o més clàssic.
3. **Abast de la sàtira:** si entren l'alcalde i municipals genèrics als versots o només costums/infraestructures.
4. **Pes del Seguici (Mulassa, Drac, Àliga):** tot un acte de pique (B) o només un cameo puntual (A).
