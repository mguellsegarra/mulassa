Requested model gemini-4-carbon; the provider reported running gemini-4-carbon-medium.

He revisat les dades dels 35 primers nivells a [levels.json](/Users/marc/Desktop/Pixel%20Flow%20-%20Inventari%20i%20recerca/web/levels.json), les mecàniques documentades a [meta.json](/Users/marc/Desktop/Pixel%20Flow%20-%20Inventari%20i%20recerca/web/meta.json) i [mechanics.md](/Users/marc/Desktop/Pixel%20Flow%20-%20Inventari%20i%20recerca/recerca/mechanics.md), els fulls de contacte i el catàleg cultural de [recipes.js](/Volumes/development/worktrees/mulassa-minijocs/minijoc-alquimia/src/games/alquimia/recipes.js) i [copy.js](/Volumes/development/worktrees/mulassa-minijocs/minijoc-alquimia/src/copy.js).

He descartat qualsevol traducció visual 1 a 1 dels dibuixos de Pixel Flow (ni bolets al #6, ni ocells al #8, ni ninots d'hivern al #10, ni alvocats al #11, ni volcans al #24, ni espases al #31). Del joc de referència en conservo l'esquelet mecànic exacte: mides de graella, proporció d'espai buit (`f`), nombre de colors (`k`), colors inicialment tapats (`hid`), llargada de cues, pics de dificultat i alternança entre taulers geomètrics i figuratius.

---

## 1. Fil conductor, punt de vista dels diables i ritme narratiu

### Per què no és un àlbum de postals catalanes
Si encadenem icones catalanes neutres (un calçot, una sardana, un porró, un campanar), el joc sembla una botiga de records. En un **Ball de Diables**, en canvi, res no és neutre: la colla mira el poble, el Seguici i el país amb burla i pólvora. Tot el que apareix al tauler central hi és per una de tres raons orgàniques:
1. **Ofici de civader (taulers geomètrics/estructurals):** proves de pólvora, graelles de metxes, pedaços d'arpillera pintada, rajoles de plaça o rodes d'espurnes. Expliquen de manera natural per què hi ha taulers abstractes entre figura i figura.
2. **Rivalitat de Seguici (taulers figuratius festius):** les altres figures i colles vistes des de darrere les tanques (l'Àliga plena de protocol però sense cap espurna, la Mulassa que fa 4,60 metres i t'encalla el carreró, el Drac que presumeix de disset punts de foc).
3. **El blanc dels Versots (taulers figuratius satírics):** mals eterns i costumisme passat pel sedàs dels versots, on cremes des d'un petard mullat, una caca de gos a la vorera, un guiri gamba davant la refineria o un tren avariat a la catenària fins als invents burocràtics de Sant Miquel.

### Repartiment i traducció física de la mecànica
La mecànica de cinta de Pixel Flow encaixa sense forçar res amb l'estructura real d'una colla:
- **El jugador (el Novell del Civader):** mitja hora abans de sortir a plaça, el vell Civader s'ha socarrimat les celles amb un petard humit. Et toca a tu governar l'ordre de sortida de les files cap a **la Roda de Foc** (la cinta de 5 places).
- **El Banc del Civader (les 5 ranures d'espera):** quan un diable acaba la volta a la roda i encara li queden carretilles enceses a la forca perquè no tenia el seu color a tir, s'asseu al banc. Si s'hi asseuen 5 diables carregats de foc viu alhora, s'encén el sac del civader i s'acaba el ball.
- **Llucifer:** cap de l'infern i cap de colla patidor. Grandiloqüent quan agafa el ceptrot per recitar, rondinaire quan parla de pressupostos, humitat o rivals de plaça.
- **La Diablessa:** el cap clar de la colla. Reparteix el foc, porta els comptes del sac i clava les sentències més esmolades amb mitja frase.
- **Sant Miquel:** no és un enemic fosc, sinó un antagonista còmic d'estil Nintendo. Fa d'arcàngel inspector d'ordenances municipals: plomes blanques impol·lutes, carpeta de normatives i obsessió per imposar "foc fred homologat", tanques ignífugues (que justifiquen l'entrada dels `BigPixels` al #30) i, més endavant, cadenats a les files (`Locks` al #40).

### Intro estil Nintendo i piràmide de text (sostenible i sense saturar)
- **Jugar en menys de 8 segons:** abans del #1 només hi ha 3 bafarades curtes al pati del local (saltables amb un toc). Al #1 no hi ha paràgrafs: un indicador tàctil sobre el primer diable i prou. Al #2, quan el primer diable del color tapat va a parar al banc, salta una sola línia viva de la Diablessa explicant el límit de 5 llocs. Del #3 al #5 el jugador aprèn jugant, en silenci.
- **Piràmide de 3 intensitats per als 35 nivells** (evita que el jugador es cansi de tancar text i redueix dràsticament el volum d'escriptura i traducció):
  1. **Escena breu + Versot (només 5 cops en 35 nivells: #1, #8, #14, #29 i #30):** 2 o 3 rèpliques curtes amb retrat expressiu (estil *WarioWare*) o una quarteta de versot en obrir mecànica o arribar al clímax.
  2. **Rematada d'una línia a la targeta de victòria (18 nivells, els figuratius):** s'entra a jugar sense interrupció; en completar el tauler, surt el títol del blanc cremat i una sola frase seca (70-90 caràcters, sense punt final segons la norma de UI del projecte).
  3. **Zero diàleg, només nom tècnic d'encesa (12 nivells, els geomètrics):** deixen descansar la lectura i mantenen el ritme àgil entre acudit i acudit.

*(Nota de procés del projecte: els textos de mostra d'aquest document marquen to, estructura i límit de longitud com a proposta provisional de disseny; la redacció definitiva de UI i catàlegs i18n correspondrà a Codex.)*

---

## 2. Arquitectura de Fases (Nivells 1-35)

 Les dades de [levels.json](/Users/marc/Desktop/Pixel%20Flow%20-%20Inventari%20i%20recerca/web/levels.json) divideixen els primers 35 nivells en **5 fases naturals** (`7 + 6 + 7 + 9 + 6 = 35`) que segueixen el recorregut físic d'una nit de Festa Major:

| Fase | Nivells | Escenari i arc narratiu | Funció mecànica i fites de la corba |
| :--- | :---: | :--- | :--- |
| **1. El Pati del Local** | **#1 - #7** (7) | Tarda d'assaig a porta tancada. El Civader es crema les celles i t'estrenes governant la roda fins a cremar el primer petard xop (#6). | Bucle base pur (`Easy`, `16x15` a `22x25`, 2-3 colors, `m={}`). 5 taulers geomètrics seguits per fixar capes (`hid=1`), línies de tir i gestió del banc abans del primer premi figuratiu (#6). |
| **2. Els Carrerons del Fum** | **#8 - #13** (6) | Cau la nit i comença el cercavila pels carrers estrets. Amb la fumera i les caputxes baixades cal gestionar imprevistos i queixes veïnals. | Introducció de **`SurpriseShooters`** al #8 (**Diables Encaputxats**: color i carretilles ocults sota la caputxa fins a fila 1). Pugem a 5-6 colors, 4 cues (#11) i tanquem amb els primers taulers grans `25x28` de 3 colors (#12-#13). |
| **3. El Seguici Picat** | **#14 - #20** (7) | El tram cap a la plaça on la colla es creua i es pica amb la resta del Seguici i les autoritats fins a entrar a la plaça plena (#20). | Introducció de **`ConnectedShooters`** al #14 (**Parelles de Foc**: dos diables amb metxa compartida que salten i s'asseuen junts). **1r `Medium`** (#17, `hid=3`), **1a combinació `Surprise + Connected`** (#19, `hid=6`) i **1r mosaic `30x35`** de 8 colors (#20). |
| **4. El Cadafal dels Versots** | **#21 - #29** (9) | L'hora dels versots al mig de la plaça. Sàtira directa i competició de potència fins a la Gran Carretillada que encén tot el cel (#29). | Sense regles noves: examen d'escala i resistència alternant respirs geomètrics de 4 colors amb cims exigents: **9 colors** (#22 `Medium`), **1r `Hard`** (#24 `31x31`), **mega-tauler `35x40` de 1.400 cel·les** (#25), **5 cues** (#28 `Hard`) i **clímax `Very Hard`** (#29, 39 diables). |
| **5. El Decret de Sant Miquel** | **#30 - #35** (6) | Sant Miquel atura l'acte indignat pels versots i planta tanques i vitrines ignífugues. La colla li rebenta els blindatges i li deixa un últim regal (#35). | Introducció de **`BigPixels` + `pixelHealths`** al #30 (**Blocs Blindats** multicel·la amb comptador de trets). Silueta de blocs grossos (#31), **1a triple combinació** (#32), **cofre perimetral blindat `Hard`** (#33) i comiat burleta (#35) que deixa servit el retorn de Sant Miquel amb cadenats (`Locks` al #40). |

---

## 3. Catàleg nivell per nivell (#1 a #35)

| # | Fase | Dades base (`WxH`, `f`, colors `k`/`hid`, cues, dif., mecàniques) | Tipus | Tema / Imatge proposada | Justificació mecànica, espacial i narrativa | Text / Escena |
| :-: | :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | 1 | `16x15` (`f=0.75`), `k=2, hid=0`, `q=[3,3]`, Easy | Geomètric | **Boca de Fornal** (dos blocs simètrics brasa i sofre al voltant d'un buit central fosc) | Els 2 colors estan exposats (`hid=0`) i el forat central replica el `f=0.75`. Impossible encallar-se: ensenya el toc i el gir a la roda en 15 segons. | **Escena 1** (3 bafarades curtes d'inici) |
| **2** | 1 | `20x20` (`f=1.0`), `k=2, hid=1`, `q=[4,4,4]`, Easy | Geomètric | **Metxa en Espiral** (cordó de pólvora cargolat amb embolcall exterior que tapa l'ànima groga) | Només 1 dels 2 colors es veu des de fora (`hid=1`). Força el primer aparcament al Banc i explica visualment la regla de les 5 ranures. | **1 avís en viu** en trepitjar el banc |
| **3** | 1 | `20x20` (`f=0.57`), `k=3, hid=1`, `q=[6,6]`, Easy | Geomètric | **Passadís de Pólvora** (4 cantons d'estoc i 2 nuclis interns separats per corredors oberts) | Aprofita el 43% d'aire (`f=0.57`) per mostrar que els diables disparen pels buits a mesura que giren pels quatre costats. | Res |
| **4** | 1 | `20x20` (`f=1.0`), `k=3, hid=1`, `q=[4,4,3]`, Easy | Geomètric | **Pedaços d'Arpillera** (anells quadrats quarterats com la pintura d'una casaca tradicional) | Primera decisió real d'obertura: la cua 1 arrenca amb el color interior tapat (`hid=1`); toca decidir si l'aparques per alliberar la cua o peles abans. | Res |
| **5** | 1 | `22x25` (`f=1.0`), `k=3, hid=1`, `q=[6,5,6]`, Easy | Geomètric | **Portó del Civader** (marc vertical de tres capes concèntriques: bastiment, fusta i forrellat) | Primer tauler de 550 cel·les (`17` diables). Fixa el ritme de buidar anells grans abans d'obrir la porta del local. | Res |
| **6** | 1 | `20x20` (`f=1.0`), `k=3, hid=1`, `q=[4,4,4]`, Easy | **Figuratiu** | **El Petard Mullat** (petard pansit amb la metxa caiguda dins d'un marc de bassal d'aigua) | Primer premi figuratiu! Amb 3 colors llegeix netíssim a `20x20`, lliga amb `mullat` d'Alchemy i remata l'acudit de per què el vell Civader ha plegat. | **Frase 1 línia** (victòria) |
| **7** | 1 | `20x20` (`f=1.0`), `k=3, hid=1`, `q=[5,6,5]`, Easy | Geomètric | **Rodet de Quatre Aspes** (molinet pirotècnic en rotació simètrica) | Simetria rotacional als 4 costats de la roda per tancar l'assaig amb agilitat abans d'entrar al carrer fosc. | Res |
| **8** | 2 | `20x20` (`f=0.72`), `k=5, hid=1`, `q=[7,8]`, Easy, **`Surprise: 10`** | **Figuratiu** (silueta oberta) | **La Carretilla Esbojarrada** (coet travessant la nit amb deixant d'espurnes sobre fons buit) | **Estrena `SurpriseShooters` (Diables Encaputxats)**. El 28% d'espai obert al voltant (`f=0.72`) dóna tir franc gairebé sempre perquè el `?` sorprengui sense frustrar. | **Escena 2 + Versot** (les caputxes i el fum) |
| **9** | 2 | `20x20` (`f=1.0`), `k=5, hid=0`, `q=[8,8,8]`, Easy, `Surprise: 13` | **Figuratiu** | **La Careta de Banyes** (màscara clàssica de diable somrient de front) | Com que hi ha 13 encaputxats en 3 cues llargues, `hid=0` (tots 5 colors toquen vora) evita bloquejos injustos mentre consolides la mecànica. | **Frase 1 línia** |
| **10** | 2 | `20x20` (`f=0.57`), `k=6, hid=2`, `q=[6,6,5]`, Easy, `Surprise: 8` | **Figuratiu** (amb marc) | **El Veí de la Galleda** (sota el marc d'un balcó lateral, silueta d'un veí a punt de tirar aigua) | Clava la geometria del #10 de referència: pilars exteriors que tapen els tirs laterals i buit fosc (`f=0.57`) al voltant de la figura central. Clàssic de tot correfoc. | **Frase 1 línia** |
| **11** | 2 | `20x20` (`f=1.0`), `k=6, hid=1`, `q=[5,7,7,4]`, Easy, `Surprise: 10` | **Figuratiu** | **La Mina de Vorera (Caca de Gos)** (rajola de panot exterior i "regal" fumejant al centre) | **1r nivell de 4 cues**, estructura de capes concèntriques de fora cap al nucli (`hid=1`). Sàtira municipal directa que ve de `caca` a Alchemy. | **Frase 1 línia** |
| **12** | 2 | `25x28` (`f=1.0`), `k=3, hid=2`, `q=[6,7,7]`, Easy | **Figuratiu** (emblema) | **Estendard de la Maça i les Banyes** (escut de la colla a 3 tintes tancat per doble sanefa) | **1r tauler `25x28` (700 cel·les)** sense `?` (`m={}`). Trencar la doble vora (`hid=2`) i netejar grans blocs de 3 colors fa de respir molt gustós. | Res |
| **13** | 2 | `25x28` (`f=1.0`), `k=3, hid=1`, `q=[8,6,8]`, Easy | **Figuratiu** (icònic) | **El Tabal de Mitjanit** (gran timbal de diables amb cordes en ziga-zaga i baquetes) | Segon `25x28` fluid a 3 colors (`timbal` d'Alchemy). Marca el pas sonor de la colla abans de l'encesa per parelles del #14. | **Frase 1 línia** |
| **14** | 3 | `16x15` (`f=0.83`), `k=6, hid=2`, `q=[5,5]`, Easy, **`Connected: 4`** | Geomètric | **Bastidor de Metxes Bessones** (marcs i barres encaixades de 6 colors en format reduït) | **Estrena `ConnectedShooters` (Parelles de Foc)**. Baixar a `16x15` amb bandes geomètriques netes deixa claríssim que una parella ocupa 2 llocs de roda i 2 de banc. | **Escena 3** (parelles lligades) |
| **15** | 3 | `20x20` (`f=1.0`), `k=6, hid=1`, `q=[6,7,6]`, Easy, `Connected: 4` | **Figuratiu** | **El Porró Traïdor** (porró de vidre ple de vi negre apuntant un raig perillós) | Primer figuratiu amb parelles: cal obrir l'embolcall i el vidre exterior abans de fer entrar la parella del color del vi interior (`hid=1`). | **Frase 1 línia** |
| **16** | 3 | `20x20` (`f=1.0`), `k=6, hid=0`, `q=[6,8,8,6]`, Easy, `Connected: 7` | **Figuratiu** | **L'Àliga Mudada al Balcó** (l'Àliga coronada amb el colom al bec traient pit) | Càrrega alta de parelles (`Connected: 7`) compensada amb 4 cues i `hid=0`. Enceta el pique directe dels diables amb el protocol senyorial del Seguici. | **Frase 1 línia** |
| **17** | 3 | `20x20` (`f=1.0`), `k=5, hid=3`, `q=[7,9,7]`, **`Medium`**, `m={}` | **Figuratiu** | **La Mulassa Entravessada** (cap i manta vermella de la Mulassa encallada entre dues parets estretes) | **1r nivell `Medium`**! Sense trucs de cua (`m={}`), però amb **3 de 5 colors tapats** (`hid=3`) per les parets exteriors. Picada d'ullet directa al joc principal! | **Frase 1 línia** |
| **18** | 3 | `25x28` (`f=1.0`), `k=4, hid=0`, `q=[8,8,8]`, Easy, `Surprise: 13` | Geomètric | **Faixes Esteses** (quatre bandes verticals entrellaçades amb puntejat de píxels) | Respir `Easy` de 700 cel·les després del primer `Medium`. Tots 4 colors accessibles dalt i baix mentre reintrodueix `Surprise` abans del #19. | Res |
| **19** | 3 | `20x20` (`f=0.95`), `k=7, hid=6`, `q=[6,7,6]`, **`Medium`**, **`Surprise: 10, Connected: 5`** | **Figuratiu** | **El Nan de les Perles** (capgròs d'autoritat municipal amb collaret de perles tancat dins un cordó oficial) | **1a combinació `Surprise + Connected`** i `hid=6` de `7`: d'entrada només pots atacar el cordó perimetral d'un sol color per destapar tota la figura interior! | **Frase 1 línia** |
| **20** | 3 | `30x35` (`f=0.79`), `k=8, hid=0`, `q=[9,10,9,8]`, Easy, `Connected: 6` | **Figuratiu** (mosaic coral) | **Pinya i Mocadors a Plaça** (mar diagonal de mocadors i camises de 8 colors esvaint-se en espurnes a dalt a la dreta) | **1r tauler gran `30x35`** (`830` cel·les). Conserva la tessel·lació diagonal amb cantó obert (`f=0.79, hid=0`) i celebra l'entrada de la colla a la plaça plena. | **Frase 1 línia** |
| **21** | 4 | `25x28` (`f=1.0`), `k=4, hid=0`, `q=[8,8,8]`, Easy | Geomètric | **Tendals de Firagost** (quatre quadrants d'angles concèntrics a 4 colors vists des de sota) | Tauler òptic pur (`m={}`) per agafar velocitat a l'inici dels Versots abans del salt a 9 colors. | Res |
| **22** | 4 | `20x24` (`f=1.0`), `k=9, hid=1`, `q=[6,7,6,6]`, **`Medium`**, `Connected: 5` | **Figuratiu** (paisatge) | **El Guiri Gamba i la Refineria** (cel rogent amb xemeneies al fons, mar, sorra i turista vermell llagostí) | **Rècord de 9 colors**! Demana composició per franges horitzontals (`hid=1`); amb 9 colors i parelles lligades, gestionar les 5 places del banc és un puzle fi. | **Frase 1 línia** |
| **23** | 4 | `25x28` (`f=1.0`), `k=4, hid=0`, `q=[10,6,10]`, Easy | Geomètric | **Rajola del Quilòmetre Zero** (anells quadrats dentats concèntrics amb creu al centre, Plaça del Blat) | Calma hipnòtica de vores dentades a 4 colors just abans d'afrontar el primer nivell `Hard` del joc. | Res |
| **24** | 4 | `31x31` (`f=1.0`), `k=7, hid=2`, `q=[8,9,10,7]`, **`Hard`**, `m={}` | **Figuratiu** | **El Drac de Dos Caps en Plena Encesa** (el gran rival de plaça envoltat de fum i 17 punts de foc) | **1r nivell `Hard`** (`960` cel·les, 34 diables, 7 colors, `hid=2`). Sense mecàniques afegides: pur duel de fons a plaça contra l'altra gran bèstia de foc. | **Frase 1 línia** |
| **25** | 4 | `35x40` (`f=1.0`), `k=4, hid=0`, `q=[10,9,8,10]`, Easy | **Figuratiu** (arquitectònic) | **El Campanar de Sant Joan amb Lluminàries** (façana simètrica vertical a 4 tintes amb rellotge i llums) | **El tauler més gran del tram (`35x40`, 1.400 cel·les)**. Proporció vertical clavada per al campanar de 74 m i catarsi de 4 colors després del primer `Hard`. | **Frase 1 línia** |
| **26** | 4 | `32x32` (`f=0.61`), `k=7, hid=1`, `q=[11,10,11]`, **`Medium`**, `Surprise: 13, Connected: 5` | **Figuratiu** | **El Calçotaire Socarrimat** (pitet blanc tacat de salsa, dits negres de sutge i manat de calçots al foc sobre fons obert) | Aprofita el `32x32` amb 39% d'aire exterior (`f=0.61`) i 3 cues fondes d'11 diables amb les dues mecàniques actives. Humor de brasa vist pels diables. | **Frase 1 línia** |
| **27** | 4 | `31x35` (`f=0.99`), `k=4, hid=0`, `q=[10,10,10]`, Easy | Geomètric | **Trencadís Socarrimat** (peces grans de ceràmica de 4 colors encaixades amb junta fosca) | Últim respir gran (`1.080` cel·les, 4 colors, `m={}`) abans de l'embús dels dos nivells més durs del primer cicle (#28 i #29). | Res |
| **28** | 4 | `26x30` (`f=0.96`), `k=6, hid=2`, `q=[7,8,8,9,6]`, **`Hard`**, `Surprise: 13, Connected: 4` | **Figuratiu** | **El Tren Eternament Avariat** (frontal de comboi aturat amb espurnes a la catenària i cartell de retard) | **Únic nivell de 5 cues** (`38` diables) amb `Hard` + `Surprise` + `Connected`. La sensació d'andana col·lapsada quadra de ple amb el versot ferroviari etern. | **Frase 1 línia** |
| **29** | 4 | `30x35` (`f=1.0`), `k=6, hid=1`, `q=[13,13,13]`, **`Very Hard`**, `Surprise: 19, Connected: 8` | **Figuratiu** (radial èpic) | **La Gran Carretillada (El Sostre de Foc)** (ceptrot i maça alçats sota un ventall gegant de flamarades i estrelles) | **Clímax `Very Hard`** (`1.050` cel·les, 3 cues de 13 diables, 19 encaputxats i 8 parelles). Composició radial d'apoteosi final de plaça que provoca la baixada de Sant Miquel. | **Escena 4 + Versot** (clímax i xiulet d'inspector) |
| **30** | 5 | `20x20` (`f=0.69`), `k=4, hid=2`, `q=[5,8,5]`, Easy, **`BigPixels: 28, Healths: 28`** | Geomètric | **Les Tanques Homologades de Sant Miquel** (bastidor amb 4 grans segells centrals `3x3` de 10 i 20 tocs) | **Estrena `BigPixels` + `pixelHealths` (Blocs Blindats)**. Excedent alt de munició (`sl=76`) i espai obert (`f=0.69`) per aprendre a picar blocs multicel·la amb comptador. | **Escena 5** (irrupció de Sant Miquel) |
| **31** | 5 | `31x31` (`f=0.42`), `k=6, hid=1`, `q=[5,7,7,4]`, Easy, `BigPixels: 61, Healths: 61` | **Figuratiu** (silueta diagonal) | **El Ceptrot Forjat Roent** (gran forca de ferro de Llucifer amb banyes i brases massisses en diagonal sobre fons negre) | Clava el `31x31` buit al 58% (`f=0.42`) format per 61 peces massisses. Resposta de ferro forjat de la colla contra les tanques, sense copiar cap espasa. | **Frase 1 línia** |
| **32** | 5 | `25x28` (`f=0.54`), `k=8, hid=0`, `q=[6,7,6,6]`, Easy, **`Surprise: 9, Connected: 1, BigPixels: 16`** | **Figuratiu** (4 racons) | **Les Quatre plagues d'Estiu** (4 mini-icones als cantons amb centre lliure: mosquit tigre, panerola, aixeta seca i gralla matinera) | Respecta l'estructura exacta de 4 figures als cantons amb passadís central (`f=0.54`, 8 colors) i **ajunta per primer cop les 3 mecàniques** en mode `Easy`. | **Frase 1 línia** |
| **33** | 5 | `20x20` (`f=1.0`), `k=8, hid=4`, `q=[7,7,6,6]`, **`Hard`**, `BigPixels: 22, Healths: 22` | **Figuratiu** (cofre blindat) | **La Vitrina Ignífuga de Sant Miquel** (perímetre sencer de 22 barres dures que tanca el casc amb plomall i la balança daurada) | En les dades del #33, els 22 `BigPixels` formen literalment una cuirassa perimetral que amaga 4 dels 8 colors (`hid=4`). Rebantar-li la vitrina a Sant Miquel és pura narrativa mecànica. | **Frase 1 línia** |
| **34** | 5 | `25x28` (`f=1.0`), `k=4, hid=0`, `q=[10,7,10]`, Easy | Geomètric / ornamental | **Catifa de Flors Socarrimada** (tapís festiu simètric de 4 colors amb argelaga i sutge) | Descompressió visual de 700 cel·les sense obstacles després de suar trencant el blindatge `Hard` del #33. | Res |
| **35** | 5 | `20x20` (`f=1.0`), `k=5, hid=0`, `q=[6,6,6,6]`, Easy | **Figuratiu** | **El Caganer sota el Faristol** (caganer amb barretina i camisa blanca plantat amb tota la calma del món) | Encaixa fins i tot amb el repartiment de 5 colors del #35 (`blanc, negre, vermell, carn, ocre`, `hid=0`, 4 cues `[6,6,6,6]`). Gamberrada final que explica per què al #40 Sant Miquel portarà cadenats! | **Frase / micro-epíleg** (pont cap al #40 `Locks`) |

---

## 4. Mostres de diàleg estil Nintendo i versots (proposta de to)

### Mostra 1: Arrencada al segon 0 i aprenentatge en viu (Nivells #1 i #2)
*(Abans del Nivell #1: tres bafarades ràpides sobre el pati ple de fum; un toc les salta.)*
> **Llucifer:** Mitja hora per sortir a plaça i el Civader es crema les celles amb un trist misto!
> **La Diablessa:** Deixa de plorar, banyut. Ei, novell: posa't a la taula i vés donant roda, que aquests cremen sols.
> **La Diablessa:** Tu treu-los quan tinguin el seu color a vista i no m'omplis el banc, que tenim el sac obert!

*(Dins del Nivell #2, només quan el primer diable amb carretilles sobreres s'asseu a una de les 5 ranures:)*
> **La Diablessa:** Alerta el banc! Si s'hi asseuen cinc amb foc a la forca, ens peta el civader als morros

---

### Mostra 2: Introducció dels Encaputxats (#8) i Versot de Clímax (#29)
*(Obertura del Nivell #8, `SurpriseShooters`:)*
> **Llucifer:** Qui ha abaixat les caputxes abans d'entrar al carrer Major?! No veig qui porta què!
> **La Diablessa:** Amb la fumera que fa, fins que no treguin el nas a primera fila serà una rifa. Vés obrint lloc!

*(Obertura del Nivell #29, `Very Hard`, abans de la Gran Carretillada a plaça:)*
> **Llucifer i La Diablessa (Versot):**
> *"Ja som al mig de la plaça,*
> *prepareu bé els paraigües:*
> *que aquí crema des del bisbe*
> *fins al tren que mai no arriba!"*

*(En completar el #29, sona un xiulet d'àrbitre i cau una ploma blanca impecable al mig del sutge.)*

---

### Mostra 3: L'entrada de Sant Miquel (#30 `BigPixels`) i la rematada del #35
*(Obertura del Nivell #30, `BigPixels` / Blocs Blindats:)*
> **Sant Miquel:** Prou! En nom del Cel i de l'Ordenança de Sorolls 42-Bis, declaro aquest correfoc precintat!
> **Sant Miquel:** He plantat blocs ignífugs homologats. Amb una espurneta no els fareu ni pessigolles!
> **La Diablessa:** "Homologats", diu. Novell, carrega ràfegues del mateix color i fon-li els quatre segells!

*(Targeta de victòria i micro-epíleg del Nivell #35, després de descobrir el Caganer sota el faristol celestial:)*
> **La Diablessa:** Mira quin record més polit li hem deixat sota el faristol
> **Sant Miquel:** Un caganer?! Això és desacato celestial! Tornaré amb cadenats per a tota la fila!

---

## Referència visual de l'estructura analitzada (Pixel Flow #1-#35)

Aquests són els dos fulls de contacte consultats per respectar el ritme espacial entre taulers geomètrics, siluetes obertes (`f < 1.0`), marcs perimetrals i graelles grans sense copiar-ne cap motiu figuratiu:

![Full de contacte estructural dels nivells 1 a 30](/Users/marc/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/345e0b3f-5aa5-425f-8751-843b9b56c3ce/scratch/levels_1_30.png)

![Full de contacte estructural dels nivells 31 a 60](/Users/marc/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/345e0b3f-5aa5-425f-8751-843b9b56c3ce/scratch/levels_31_60.png)