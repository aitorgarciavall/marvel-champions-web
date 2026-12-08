# Marvel Champions Web — Tauler Multijugador

Adaptació web cooperativa i multijugador en temps real (1–4 jugadors) de **Marvel Champions: The Card Game**, preparada per desplegar-se directament a **Vercel**.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/aitorgarciavall/marvel-champions-web)

## Funcionalitats principals
- **4.701 cartes** sincronitzades amb [es.marvelcdb.com](https://es.marvelcdb.com) (textos oficials en castellà + selector `ES / EN`) i **98,38% d'imatges** (MarvelCDB + [Hall of Heroes](https://hallofheroeslcg.com/browse/)).
- **Multijugador P2P en temps real** (WebRTC via Trystero, sense necessitat de servidor de pagament) compartint el codi de sala o l'enllaç `?room=XXXXXX`.
- **Constructor de Maços propi** (40–50 cartes, validació d'heroi, aspectes i límits de còpies) + **importador de maços de MarvelCDB** per ID o URL.
- **Motor de regles oficials**: pagament obligatori de recursos, accions bàsiques d'Heroi/Alter-Ego, selecció d'objectius (Vilà/Sequaços i Pla Principal/Plans Secundaris), resolució assistida del Vilà i sequaços, conjunt d'Arxienemic (*Nemesis*) automàtic, estats (*Atordit*, *Confús*, *Dur*), *Guàrdia*, *Crisi*, Drag & Drop i guardat/represa de partides.
- **Tutorial interactiu** + **Partida de Pràctica Guiada** (*Spider-Man vs Rhino*).

## Desenvolupament local
```bash
npm install
npm run dev
```

Obre [http://localhost:3000](http://localhost:3000).

Per actualitzar el mapa d'imatges de Hall of Heroes en futures expansions:
```bash
node scripts/sync-hoh-images.mjs
```

> Projecte fan no oficial sense ànim de lucre. Tots els drets de Marvel Champions pertanyen a Marvel i Fantasy Flight Games.
