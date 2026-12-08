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

## Desplegament pendent
- [ ] **7. Publicar a Vercel** (repositori ja publicat a GitHub `aitorgarciavall/marvel-champions-web` — només cal importar-lo a `vercel.com/new` en 2 clics).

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

## Onada 2 i 3 — Propostes pendents d'Expansions *(per revisar i aprovar!)*

### C. Mecàniques especials d'Herois i Aspectes d'expansions
- [ ] **C1. Aspecte `'Pool` (Deadpool):** Afegir l'aspecte rosa `'Pool` al Lobby, al generador automàtic i al Constructor de Maços.
- [ ] **C2. Herois multi-forma (3+ cares):** Suport per a identitats amb més de 2 cares/estadis: *Ant-Man* / *Wasp* / *Angel* (Diminut / Gegant / Alter-Ego), *Ironheart* (Versions 1 → 2 → 3), *Spectrum* (3 formes d'energia), *Vision* (Densa/Intangible), *Shadowcat* (Sòlida/Intangible).
- [ ] **C3. Herois amb maços secundaris propis:** Suport per al **Maço d'Invocacions** de *Doctor Strange* (5 cartes visibles a banda), **Maço de Clima** de *Storm* (entorn actiu intercanviable) i **Interfícies** de *SP//dr*.
- [ ] **C4. Regles especials de construcció de maço al Deckbuilder:** *Spider-Woman* (2 aspectes simultanis), *Adam Warlock* (4 aspectes), *Gamora* (fins a 6 esdeveniments d'altres aspectes), *Cyclops* (aliats X-Men de qualsevol aspecte), *Cable* (Plans Secundaris de Jugador de qualsevol aspecte).

### D. Escenaris avançats, Conjunts Estàndard II/III i Campanyes
- [ ] **D1. Selector d'Estàndard I / II / III i Expert I / II:** Permetre triar al Lobby entre *Estàndard I* (Core), *Estàndard II* (*The Hood*) o *Estàndard III* (*Age of Apocalypse*, amb comptador de *Perseguit* per desencadenar l'Arxienemic!) i *Expert I / II*.
- [ ] **D2. Escenaris multi-vilà simultanis:** Suport visual i de vida/activació per a escenaris amb més d'un vilà actiu alhora (*Wrecking Crew*, *Tower Defense*, *Sinister Six*, *Four Horsemen*).
- [ ] **D3. Plans Secundaris de Jugador (*NeXt Evolution*):** Límit d'1 pla secundari de jugador per ronda, zona visual diferenciada i modal de recompensa en completar-lo.
- [ ] **D4. Mode Campanya + Quadern de Campanya:** Seguiment entre escenaris (vida/obligacions/millores de campanya, tauler de proves *Evidence* d'*Agents of S.H.I.E.L.D.*, mercat de *Galaxy's Most Wanted*, reputació de *Sinister Motives*).
- [ ] **D5. Expansió *Civil War* (Líders i Mode PvP / Equips):** Suport per a cartes de tipus `leader` (ja disponibles a l'API) i enfrontament Registre vs Resistència.
- [ ] **D6. Mode Èpic / Àrees separades (*Kang* / *Trickster Takeover*):** Permetre dividir jugadors en àrees d'escenari independents durant fases especials.
