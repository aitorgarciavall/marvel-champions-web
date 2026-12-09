# TODO — Marvel Champions Web

Llistat viu de funcionalitats, regles del joc i millores. Revisa les propostes del reglament i expansions al final i marca o digue'm quines vols que implementem!

---

## Fet fins ara (v1 → v2)
- [x] Projecte Next.js 15 + TypeScript + Tailwind CSS v4 preparat per a **Vercel**
- [x] API `/api/cards` amb **4.701 cartes** de MarvelCDB i **textos oficials en castellà** (`es.marvelcdb.com`) + selector `ES / EN` al modal
- [x] **98,38% d'imatges oficials** (MarvelCDB + **484 imatges de Hall of Heroes** + resolució de reimpressions)
- [x] Explorador de cartes bilingüe (cerca per nom ES/EN, tret, text, tipus i aspecte)
- [x] Multijugador en temps real P2P (Trystero WebRTC) amb codi de sala i enllaç d'invitació (`?room=XXXXXX`)
- [x] Lobby 1–4 jugadors (tots els vilans, Estàndard/Expert, conjunts modulars, maços automàtics de 40 cartes i importació de maços de MarvelCDB per ID/URL)
- [x] Tutorial interactiu (6 passos) + **Partida de Pràctica Guiada** (Spider-Man vs Rhino)
- [x] Layout del tauler sense superposició amb la mà (scroll independent + botó Amagar/Mostrar mà)
- [x] **Pagament estricte de recursos** (barra interactiva de pagament, reserva de recursos, doble recurs d'aspecte *El poder de...*, reducció de cost i botó d'habilitat)
- [x] Regles bàsiques del motor: accions bàsiques d'Heroi/Alter-Ego, 1 gir de forma per ronda, estats (*Atordit*, *Confús*, *Dur*), *Guàrdia* i *Crisi*, dany derivat i límit d'aliats (3), derrota automàtica de sequaços/plans secundaris, carta d'encontre en buidar maço i pantalla de Victòria/Derrota
- [x] **1. Triar objectiu en Atacar / Intervenir:** Selector visual (barra superior + clic directe a la carta il·luminada) per dirigir atacs d'Heroi/Aliat contra el **Vilà** o qualsevol **Sequaç** (respectant *Guàrdia*, *Dur* i *Duresa* automàtica en entrar), i intervencions contra el **Pla Principal** o qualsevol **Pla Secundari** (respectant *Crisi*, derrota automàtica i avís de *«Cuando se derrote»*).
- [x] **2. Resolució assistida de l'atac/conspiració del Vilà i Sequaços:** Panell assistit que suma `Base + ★ d'Impuls + Accessoris/Modificador`, permet triar defensa (*Sense defensa*, *Heroi* o *Aliat*), aplica *Brutalitat* i *Penetrant* del vilà, descarta impulsos i permet activar sequaços enfrontats individualment o tots de cop.
- [x] **3. Conjunt d'Arxienemic (*Nemesis*) automàtic:** Botó directe a la capçalera de cada heroi i dins del modal quan es revela *Sombras del pasado* per posar en joc el sequaç Arxienemic + el seu pla secundari i barrejar la resta al maço d'encontres.
- [x] **4. Restriccions de forma i requisits de cartes individuals:** Validació d'esdeveniments restringits a forma d'Heroi o d'Alter-Ego (bloqueig al botó de jugar) + avís visual dins la barra de pagament quan una carta té efectes lligats a recursos concrets (`⚡ / ✊ / 🧠 / ✨`).
- [x] **5. Fi de fase amb límit de mà + Modal de «Quan es revela»:** Avís i botó de descart a la mà si superes la mida màxima al final de la Fase dels Jugadors, i finestra destacada en castellà cada cop que es revela una Traïció, Obligació o carta amb *«Cuando se revela»*.
- [x] **6. Constructor de maços propi (Deckbuilder):** Pantalla completa per crear, editar, validar (40–50 cartes, heroi obligatori, límits de còpies, corba de cost i recursos) i guardar maços personalitzats al navegador, seleccionables directament des del Lobby.
- [x] **8. Arrossegar i deixar anar (Drag & Drop):** Arrossegar cartes de la Mà a la Zona de Joc (obre pagament/juga) o al Descart, i de la Zona de Joc al Descart.
- [x] **9. Guardar / reprendre partides:** Botó «Guardar» al tauler (fins a 10 ranures a `localStorage`) i secció «Partides Guardades» a l'inici per reprendre qualsevol partida on la vas deixar.
- [x] **Barra discreta de fases:** Franja superior plegable que mostra els passos de la Fase dels Jugadors i canvia automàticament als 5 passos oficials de la Fase del Vilà (amb dreceres clicables i marcatge `✓`).

---

## Desplegament
- [x] **7. Publicar a Vercel:** Projecte **`marvel-champions-web`** desplegat en producció a https://vercel-marvel-champions-web.vercel.app (i sincronitzat amb GitHub `aitorgarciavall/marvel-champions-web`).

---

## Onada 1 — Motor de Paraules Clau Oficials RRG 1.7 (Blocs A + B) ✅ COMPLETADA

### A. Paraules clau oficials de combat i encontre (RRG 1.7)
- [x] **A1. Patrulla (*Patrol*):** Bloqueja intervenir al Pla Principal mentre tinguis un sequaç amb *Patrulla* enfrontat (amb etiqueta `🚓 PATRULLA` i bloqueig al selector d'objectius).
- [x] **A2. Represàlia X (*Retaliate X*) + A distància (*Ranged*):** Aplica automàticament `X` de dany a l'atacant (heroi, aliat, vilà o sequaç) si el defensor sobreviu, ignorat si l'atac té *A distància*.
- [x] **A3. Brutalitat (*Overkill*) i Penetrant (*Piercing*) en atacs d'Herois/Aliats:** En derrotar un sequaç amb *Brutalitat*, el dany sobrant passa automàticament al Vilà; amb *Penetrant*, retira *Dur* abans d'aplicar el dany.
- [x] **A4. Ferm (*Stalwart*) i Impassible (*Steady / Tesón*):** Bloqueja *Atordit*/*Confús* en personatges *Ferms*, i permet apilar 2 fitxes (`1/2`, `2/2`) en personatges *Impassibles* (només anul·len activació en tenir-ne 2).
- [x] **A5. Assalt ràpid (*Quickstrike*) i Malvat (*Villainous / Infame*):** Botó directe *«Resoldre Assalt Ràpid»* en revelar un sequaç amb *Assalt ràpid* estant en Heroi; els sequaços *Infames* roben i apliquen 1 carta d'Impuls en activar-se.
- [x] **A6. Onada (*Surge*), Entorpir X (*Hinder / Complicación X*), Incitar X (*Incite X*) i Perill (*Peril*):**
  - *Entorpir X* (incloent `× jugador`): suma `+X` d'amenaça automàticament en entrar el pla secundari.
  - *Incitar X*: suma `+X` d'amenaça al Pla Principal en revelar la carta.
  - *Onada*: botó directe *«Revelar carta d'Onada»* dins del modal de carta revelada.
  - *Perill*: avís vermell destacat de carta aïllada sense ajuda d'altres jugadors.
- [x] **A7. Icones globals d'Encontre — Risc (*Hazard* ☢️) i Amplificació (*Amplify*):** Les icones de *Risc* reparteixen automàticament cartes d'encontre extra al Pas 3 (en ordre des del 1r Jugador), i les d'*Amplificació* sumen `+1 ★` a cada carta d'Impuls (amb micro-etiquetes visibles només quan són en joc).

### B. Paraules clau i zones de cartes de jugador (RRG 1.7)
- [x] **B1. Usos X (*Uses*):** Entra automàticament amb `X` comptadors (i *Duresa* automàtica en aliats), i es descarta sola en arribar a `0` usos.
- [x] **B2. Restringida (*Restricted*):** Comptador discret `🔒 Restringides: X/2` (només visible si en tens alguna en joc) amb avís en superar el límit de 2.
- [x] **B3. Zona de Victòria (*Victory X*):** Pila separada `🏆 Victòria` (només visible quan hi ha cartes) on van automàticament els sequaços i plans secundaris derrotats amb *Victòria X*.
- [x] **B4. Permanent i Preparació (*Setup*):** Les cartes *Permanent* i *Inicio/Setup* comencen directament en joc al principi de la partida, i les *Permanent* tenen bloquejat el descart accidental (`∞`).
- [x] **B5. Aliança (*Team-Up / Equipo*):** Valida que tots dos personatges requerits siguin en joc (com a Heroi/Alter-Ego o Aliat) abans de permetre jugar la carta.

---

## Onada 2 i 3 — Expansions, Herois Especials i Modes Avançats (Blocs C + D) ✅ COMPLETADA

### C. Mecàniques especials d'Herois i Aspectes d'expansions
- [x] **C1. Aspecte `'Pool` (Deadpool):** Afegit l'aspecte rosa `'Pool` al Lobby, importació de MarvelCDB, explorador de cartes, generador automàtic i Constructor de Maços.
- [x] **C2. Herois multi-forma (3+ cares) i millores reversibles:** Suport complet per a identitats amb 3+ formes (*Ant-Man*, *Wasp*, *Angel*, *Ironheart*) amb selector directe de forma, i botó `↻` a les millores de doble cara en joc (*Shadowcat* Sòlida/En fase, *Spectrum*, *Vision*).
- [x] **C3. Herois amb maços secundaris propis:** Panell compacte automàtic per al **Maço d'Invocacions** de *Doctor Strange* (carta superior visible + botó *Llançar Invocació* + reciclatge) i el **Maço de Clima** de *Storm* (canvi d'entorn actiu amb 1 clic).
- [x] **C4. Regles especials de construcció de maço al Deckbuilder:** Suport integrat amb bàner informatiu per a *Spider-Woman* (2 aspectes simultanis), *Adam Warlock* (4 aspectes, màx. 1 còpia), *Gamora* (esdeveniments d'Atac/Intervenció d'altres aspectes), *Cyclops* (aliats X-Men de qualsevol aspecte) i *Cable* (Plans Secundaris de Jugador de qualsevol aspecte).

### D. Escenaris avançats, Conjunts Estàndard II/III i Campanyes
- [x] **D1. Selector d'Estàndard I / II / III i Expert I / II:** Acordió discret *«Opcions avançades d'expansió»* al Lobby per triar *Estàndard I / II / III / PvP* i *Expert I / II*, amb comptador *🔍 Perseguit* automàtic a *Estàndard III* i botó ràpid d'Arxienemic en arribar a 4+.
- [x] **D2. Escenaris multi-vilà simultanis:** Detecció automàtica (*Tower Defense*, *Sinister Six*, *Four Horsemen*...) amb franja de **Vilans Simultanis** (PV, estats i selector de vilà actiu).
- [x] **D3. Plans Secundaris de Jugador (*NeXt Evolution*):** Validació del límit d'1 pla secundari de jugador per ronda i diferenciació visual cian (`🛡️ PLA DE JUGADOR`) a la zona de plans secundaris.
- [x] **D4. Mode Campanya + Quadern de Campanya:** Modal sincronitzat en temps real (accessible des del Lobby i la barra del tauler) amb selector de campanya, escenari #1–5, comptador de Crèdits/Reputació, notes persistents i **Tauler de Proves (*Evidence*) d'Agents of S.H.I.E.L.D.**
- [x] **D5. Expansió *Civil War* (Líders i Mode PvP):** Tots els **Líders** de *Civil War* inclosos al selector d'escenaris (`[Líder Civil War]`), conjunt *Estàndard PvP* i etiqueta diferenciada al tauler.
- [x] **D6. Mode Èpic / Àrees separades (*Kang* / *Trickster Takeover*):** Botó discret **`🔀 Àrees`** en partides multijugador per assignar cada jugador a la seva àrea independent (`Àrea A / B / C / D`).
- [x] **Automatització de Recursos, Reductors de Cost i Modificadors d'Estadístiques:** Motor genèric que detecta automàticament:
  - **Modificadors passius (`+INT / +ATC / +DEF / +REC / +PV màx. / +Mà / +Aliats`)**: *Chaleco blindado* (`+1 DEF`), *Entrenamiento de combate* (`+1 ATC`), *Intuición heroica* (`+1 INT`), *Tomarse un respiro* (`+2 REC`), *Aguante* (`+3 PV`), *Armadura Mark V* (`+6 PV`), *Asgard* (`+1 Mà`), *Traje simbionte*, *Centro de entrenamiento*, *Triskelion*, *Iron Man* (`Tech`), etc., sumats en temps real als botons d'acció, defensa del vilà, vida màxima i robatori de mà.
  - **Generadors de recursos amb 1 clic**: botó directe **`+🧠 / +✨ / +⚡ / +✊ Rec`** sobre identitats (*Peter Parker* 1/ronda, *Veneno*, *Júbilo*, *Fénix*...) i cartes en joc (*Lanzarredes*, *Quintransporte*, *Suero de supersoldado*, *El Ojo de Agamotto*, *Jet-X*, *Pepper Potts*, *Diadema de Tormenta*...), gestionant esgotar, usos i 1×ronda automàticament.
  - **Reductors de cost amb 1 clic**: botó directe **`-1 / -2 Cost`** (*Helitransporte*, *Steve Rogers*, *Concentración eficaz*, *Espíritu de equipo*, *Nakia Bahadir*, *Torre de los Vengadores*...) que descompta el cost automàticament de la següent carta que juguis.
- [x] **100% d'imatges de tots els packs publicats i herois/Alter-Egos:** Afegides les imatges verificades de Hall of Heroes per a *Pietro Maximoff* (`14001b`), cares B de *La Sombra del Titán Loco*, *La luz al final del túnel*, *Sedición Sintezoide* i identitats d'*Elektra* i *Iron Fist* (`4.641 / 4.701` cartes, `98,72%`).
- [x] **Redisseny estètic estil Còmic Marvel:** Tipografies de còmic (`Bangers` + `Comic Neue`), vinyetes no paral·leles amb vores negres gruixudes i irregulars entintades amb filtre SVG, ombres dures en tinta negra, colors vistosos i trames *Halftone* (punts Ben-Day).
- [x] **Finestra d'Interrupció en revelar Perfídies/Encontres (esdeveniments a la mà) + Efectes segons forma (Heroi/Alter-Ego):** Permet jugar *Sentido arácnido mejorado*, *¡Poneos detrás de mí!*, *Alterar la realidad*, *Metaconocimiento*, *Orden y caos*, *Sugestión telepática*... directament dins el modal d'encontre revelat, i separa correctament les clàusules `(Heroi)` vs `(Alter-Ego)` a *Estampida*, *Asalto*, *Avance*, etc.

---

## Onada 4 — Interaccions, Interrupcions, Respostes i Flux Jugar→Pagar *(Completada ✅)*

Tots els punts de l'auditoria sobre les 1.807 cartes úniques de jugador + la millora de flux de pagament oficial (*Play-then-Pay*) estan implementats al motor i a la interfície:

### Prioritat Alta — Finestres de Combat i Encontres
- [x] **E1. Interrupcions en iniciar-se un Atac del Vilà:** `VillainActivationBanner` detecta automàticament habilitats d'inici d'atac com **Spiderman (*Sentido arácnido*)** i ofereix el botó ràpid d'1 clic **`🕷️ Sentido arácnido (+1 carta)`**.
- [x] **E2. Interrupcions de Prevenció de Dany en rebre un atac:** `VillainActivationBanner` ofereix una caixa d'interrupció per jugar/activar cartes com **Voltereta hacia atrás** (evita tot el dany), *Bloqueo de escudo*, *Barrera de energía*, *Postura defensiva*, etc., amb pagament en línia si tenen cost.
- [x] **E3. Cancel·lació d'Encontres des de cartes en joc (Aliats i Millores):** `RevealedEncounterModal` detecta tant esdeveniments a la mà com cartes a `playArea` (**Viuda Negra** aliat, *Gancho de escalada*, *Tácticas de infiltración*, *Salvaguardia cósmica*, *Cucos de Stepford*...) esgotant-les o descartant-les segons el seu text.
- [x] **E4. Interrupcions en revelar cartes d'Impuls ★:** Quan es revelen cartes d'impuls dins `VillainActivationBanner`, s'ofereixen les interrupcions de cancel·lació d'Impuls (*Ataque preventivo*, *Combate acrobático*, *Objetivo fijado*, *Estrella del Norte*...).
- [x] **E5. Interrupcions en Conspiració / Col·locar Amenaça:** Dins el banner de conspiració s'ofereixen d'1 clic cartes de reducció/prevenció d'amenaça (*Emergencia*, *Una gran responsabilidad*, *Jennifer Walters*, *Contraespionaje*, *Tempus*...).
- [x] **E6. Respostes «Després de defensar»:** En resoldre una defensa d'Heroi, apareix el `QuickResponseToast` amb botons ràpids per a **Contragolpe**, **Indómito**, **Imperturbable** i **Armadura electrostática**.

### Prioritat Mitjana — Vinculacions i Respostes de Tauler
- [x] **E7. Millores vinculables a Enemics, Sequaços o Plans:** Suport complet per vincular **Rastreador arácnido**, **Envuelto en telaraña**, **Seguimiento**, **Vigilancia discreta** (`+4` llindar automàtic al Pla Principal), etc. Mostra xips `📎` sobre l'objectiu, cancel·la automàticament l'atac del vilà si porta *Envuelto en telaraña* (i l'atordeix!), i dispara els efectes en derrotar sequaços/plans.
- [x] **E8. Respostes en derrotar un Sequaç o Pla Secundari:** Dispara `QuickResponseToast` (o auto-prepara *Graymalkin*) en derrotar sequaços o plans secundaris si tens **Sala de interrogatorios**, **Salón de los Héroes**, **Investigador sagaz**, **Rastreador arácnido** o **Seguimiento**.
- [x] **E9. Efectes d'entrada d'Aliats:** Dispara `QuickResponseToast` en jugar aliats amb efecte d'entrada (**Nick Furia** amb les 3 opcions, **Pájaro Burlón**, **María Hill**, **Spiderwoman**...).

### Prioritat Baixa — Activadors d'Accions Bàsiques, Canvis de Forma, Sinergies i Recursos
- [x] **E10. Interrupcions / Respostes en usar un Atribut Bàsic:** **Mercurio** es prepara automàticament 1 cop per fase després d'usar un atribut bàsic; **Fuerza sobrehumana** i **Fuerza bruta** es descarten automàticament després d'un atac bàsic (atordint l'objectiu en el cas de *Fuerza sobrehumana*).
- [x] **E11. Respostes i Obligacions en canviar de forma Heroi ↔ Alter-Ego:** Descart obligatori automàtic de *Furia desatada*, *History with the Hand* i *Ice Slide* en passar a Alter-Ego, i prompt de *Perseverancia* en passar a Heroi.
- [x] **E12. Sinergies directes amb personatges concrets:** Helper `isNamedCharacterInPlay` + indicadors visuals de sinergia (*Pietro Maximoff* / *Wanda Maximoff*) juntament amb les cartes *Aliança (Team-Up)*.
- [x] **E13. Cartes de Recurs condicionals, variables i Flux Oficial «Jugar → Pagar»:**
  - **Flux Jugar → Pagar (sense botó «Rec» previ):** Eliminat el botó `Rec` / `Recurs (+1)` de les cartes de la mà per seguir fidelment el reglament oficial de Marvel Champions. Ara sempre cliques **«Jugar»** primer i pagues seleccionant cartes de la mà (amb avaluació exacta `×2!`, `×3!`, variables i restriccions) o clicant els **generadors de taula / identitat en 1 clic** directament dins la barra de pagament!
  - **Doble recurs per TRET corregit:** *El poder de la mente* (`[[Psiónico]]` ×2) i *El poder del vuelo* (`[[Aéreo]]` ×2).
  - **Recursos variables:** *Todos juntos / Band Together* (aliats, màx. 3), *Secuencia de entrenamiento / Montage* (`+⏩`, màx. 3), *Confianza / Autocontrol / Instinto de Supervivencia* (`'Pool` ×2/×3 segons dany) i *The Defenders* (màx. 4).
  - **Restriccions i efectes en gastar:** *Fuerza ilimitada* bloquejada en Alter-Ego, i prompts automàtics d'efecte en gastar *Audacia*, *Determinación*, *Preservación*, *Innovación*, *Genialidad*, *Energía agresiva/defensiva*, etc.
- [x] **E14. Resolució automàtica d'Esdeveniments d'Atac i Intervenció + Identificació única de Sequaços (`#1`, `#2`, `#3`):**
  - En jugar un esdeveniment d'atac (ex. **Balanceo con patada**, *Rayo fotónico*, *Gancho*, *Asalto implacable*, *Golpe heroico*...) o d'intervenció (ex. **¡Por la justicia!**, *Despejar la zona*, *Escabullirse*...):
    - Si **no hi ha cap altre enemic** en joc (o cap pla secundari), aplica el dany directament al **Vilà** (o l'amenaça al **Pla Principal**), respectant *Atordit*, *Confús*, *Dur*, *Brutalitat*, *Penetrant*, *Represàlia* i bonus per recurs pagat.
    - Si **hi ha més enemics** legalment atacables, obre el selector d'objectius respectant **Guàrdia**, **Crisi**, **Patrulla** i **Àrees separades**.
  - Tots els sequaços duplicats en joc (siguin del mateix jugador o de jugadors diferents) reben automàticament una etiqueta única **`#1`**, **`#2`**, **`#3`** visible sobre la carta al tauler, als botons del selector d'objectius (amb ressaltat en passar el cursor per sobre), al selector de millores vinculades i al registre de xat.
- [x] **E15. Cartes amb «Jugador / Personatge objectiu» en multijugador (zero preguntes en solitari):**
  - **Reduccions de cost i recursos:** *Helitransporte* (corregit esgotament), *Torre de los Vengadores*, *Steve Rogers*, *Campaña de reclutamiento* (cost 0), *Comedor social*, *Equipo para la misión*, *«Bienvenido a bordo»*, *Apuesta segura*, *Milano*, *Jet-X*, *Personal de apoyo*, *Lengua de signos*.
  - **Millores i suports «Play under any player's control» (`42 cartes`):** *Entrenamiento de combate*, *Intuición heroica*, *Chaleco blindado*, *Aguante* (`+3 PV`), *Tomarse un respiro*, *Destreza marcial*, *Nervios de acero*, *Sentido de la justicia*, *Imperturbable*, *Armadura electrostática*, *Investigador sagaz*, *Entrenamiento en equipo*, *Camarote de tripulante*... En multijugador et deixen triar sota el control de quin jugador posar-les!
  - **Robar cartes a jugador escollit:** *Mansión de los Vengadores*, *Carol Danvers (Comandante)*, *Equipo para la misión*, *Capilla de Kurt* (botó `🃏 +1`).
  - **Curació a herois i aliats:** *Equipo médico* (3 usos), *Primeros auxilios*, *Camarote de tripulante* (Alter-Ego), *Tía May* (`+4 PV`), *Bodega de carga* (botó `💚 +X` i resolució automàtica d'esdeveniments).
  - **Dany AoE sobre un jugador (`Vilà + sequaços enfrontats`):** *Flecha explosiva*, *Acribillar*, *Ráfaga de viento*, *Bombas fuera*, *Lanzacohetes*, *El Belerofonte* (botó `💥 AoE` i resolució automàtica d'esdeveniments).
