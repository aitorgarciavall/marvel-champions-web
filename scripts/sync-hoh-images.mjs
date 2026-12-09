import fs from "node:fs";
import path from "node:path";

const HOH_PAGES = [
  "https://hallofheroeslcg.com/fear-no-evil/",
  "https://hallofheroeslcg.com/agents-of-shield/",
  "https://hallofheroeslcg.com/next-evolution/",
  "https://hallofheroeslcg.com/the-age-of-apocalypse/",
  "https://hallofheroeslcg.com/jessica-jones/",
  "https://hallofheroeslcg.com/civil-war/",
  "https://hallofheroeslcg.com/elektra-natchios/",
  "https://hallofheroeslcg.com/luke-cage/",
  "https://hallofheroeslcg.com/iron-fist-danny-rand/",
  "https://hallofheroeslcg.com/trickster-takeover/",
  "https://hallofheroeslcg.com/synthezoid-smackdown/",
  "https://hallofheroeslcg.com/jubilee-jubilation-lee/",
  "https://hallofheroeslcg.com/the-mad-titans-shadow/",
  "https://hallofheroeslcg.com/the-mad-titans-shadow-encounters-and-mods/",
  "https://hallofheroeslcg.com/sinister-motives/",
  "https://hallofheroeslcg.com/psylocke-betsy-braddock/",
  "https://hallofheroeslcg.com/quicksilver/",
  "https://hallofheroeslcg.com/the-rise-of-red-skull/",
  "https://hallofheroeslcg.com/the-rise-of-red-skull-player-cards/",
  "https://hallofheroeslcg.com/all-heroes/",
  "https://hallofheroeslcg.com/all-allies/",
  "https://hallofheroeslcg.com/all-basics/",
  "https://hallofheroeslcg.com/all-justice/",
  "https://hallofheroeslcg.com/all-protection/",
  "https://hallofheroeslcg.com/aggression/",
  "https://hallofheroeslcg.com/leadership/",
];

function extractCodeFromUrl(url) {
  const filename = url.split("/").pop()?.split("?")[0] || "";
  // Pattern: exact 5-digit card code with optional a/b/c suffix and optional -2 / _2 / -copy-2 suffixes
  const m = filename.match(/^(?:mc)?(\d{5}[a-c]?)(?:[-_](?:copy|\d+))*\.(?:jpg|jpeg|png|webp)$/i);
  if (m) return m[1].toLowerCase();
  return null;
}

function normalizeName(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/&[#a-z0-9]+;/gi, "")
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

async function main() {
  console.log("Fetching MarvelCDB cards...");
  const mcRes = await fetch("https://marvelcdb.com/api/public/cards/?encounter=1");
  const rawCards = await mcRes.json();

  // Collect all cards including linked_card
  const allCards = [];
  const byCode = new Map();
  for (const c of rawCards) {
    if (!c?.code) continue;
    if (!byCode.has(c.code)) {
      byCode.set(c.code, c);
      allCards.push(c);
    }
    if (c.linked_card?.code && !byCode.has(c.linked_card.code)) {
      byCode.set(c.linked_card.code, c.linked_card);
      allCards.push(c.linked_card);
    }
  }

  // Build reprint fallback map from MarvelCDB itself
  const byNameTypeFaction = new Map();
  for (const c of allCards) {
    if (c.imagesrc) {
      const k = `${normalizeName(c.name)}|${c.type_code}|${c.faction_code}`;
      if (!byNameTypeFaction.has(k)) byNameTypeFaction.set(k, c.imagesrc);
    }
  }

  // Fetch all Hall of Heroes pages in parallel (batches of 6)
  const hohByCode = new Map();
  const hohByFilenameSlug = new Map();

  for (let i = 0; i < HOH_PAGES.length; i += 6) {
    const batch = HOH_PAGES.slice(i, i + 6);
    await Promise.all(
      batch.map(async (url) => {
        try {
          const res = await fetch(url, {
            headers: { "User-Agent": "Mozilla/5.0 MarvelChampionsWeb/1.0" },
          });
          if (!res.ok) {
            console.log(`  [SKIP ${res.status}] ${url}`);
            return;
          }
          const html = await res.text();
          // Extract data-orig-file and src image URLs
          const origMatches = [...html.matchAll(/data-orig-file="([^"]+)"/g)].map((m) => m[1]);
          const srcMatches = [...html.matchAll(/src="(https:\/\/hallofheroeslcg\.com\/wp-content\/uploads\/[^"?]+)"/g)].map((m) => m[1]);
          const allUrls = new Set([...origMatches, ...srcMatches]);

          let codeHits = 0;
          const samples = [];
          for (const imgUrl of allUrls) {
            if (/cropped-hoh|patreon|avatar|logo|banner/i.test(imgUrl)) continue;
            const code = extractCodeFromUrl(imgUrl);
            if (code) {
              codeHits++;
              if (!hohByCode.has(code)) {
                hohByCode.set(code, imgUrl);
              }
            } else {
              const base = (imgUrl.split("/").pop() || "").replace(/\.[a-z0-9]+$/i, "");
              const slug = normalizeName(base.replace(/-\d+$/, ""));
              if (slug.length >= 4 && !hohByFilenameSlug.has(slug)) {
                hohByFilenameSlug.set(slug, imgUrl);
              }
              if (samples.length < 3) samples.push(base);
            }
          }
          console.log(
            `  [OK] ${url.replace("https://hallofheroeslcg.com/", "").padEnd(46)} | imgs=${String(allUrls.size).padStart(3)} | codeHits=${String(codeHits).padStart(3)} | other: ${samples.join(", ")}`
          );
        } catch (err) {
          console.log(`  [ERR] ${url}: ${err.message}`);
        }
      })
    );
  }

  // Now resolve missing images for MarvelCDB cards!
  const resolvedMap = {};
  const resolvedBackMap = {};
  let alreadyHad = 0;
  let viaDuplicate = 0;
  let viaHohCode = 0;
  let viaHohSlug = 0;
  const stillMissing = [];

  for (const c of allCards) {
    const codeLower = c.code.toLowerCase();

    // Check backimagesrc for double-sided cards or main schemes
    if ((c.double_sided || c.type_code === "main_scheme") && !c.backimagesrc) {
      const baseCode = /[ab]$/i.test(codeLower) ? codeLower.slice(0, -1) : codeLower;
      const bCode = `${baseCode}b`;
      if (hohByCode.has(bCode)) {
        resolvedBackMap[c.code] = hohByCode.get(bCode);
      }
    }

    if (c.imagesrc) {
      alreadyHad++;
      continue;
    }

    // 0. Check base card without a/b suffix in MarvelCDB (e.g. 01097a -> 01097)
    if (/[ab]$/i.test(codeLower)) {
      const baseCard = byCode.get(codeLower.slice(0, -1));
      if (baseCard) {
        const useBack = codeLower.endsWith("b");
        const candidate = useBack ? (baseCard.backimagesrc || baseCard.imagesrc) : baseCard.imagesrc;
        if (candidate) {
          viaDuplicate++;
          continue; // handled dynamically in /api/cards
        }
      }
    }

    // 1. Exact Hall of Heroes code match (prefer exact code or code+'a' for double-sided front)
    if (hohByCode.has(codeLower)) {
      resolvedMap[c.code] = hohByCode.get(codeLower);
      viaHohCode++;
      continue;
    }
    if (hohByCode.has(`${codeLower}a`)) {
      resolvedMap[c.code] = hohByCode.get(`${codeLower}a`);
      viaHohCode++;
      continue;
    }
    // If card code ends in 'a' or 'b', check without suffix ONLY if not linked
    if (codeLower.endsWith("a") && hohByCode.has(codeLower.slice(0, -1))) {
      resolvedMap[c.code] = hohByCode.get(codeLower.slice(0, -1));
      viaHohCode++;
      continue;
    }

    // 2. MarvelCDB reprint / duplicate
    if (c.duplicate_of_code && byCode.get(c.duplicate_of_code)?.imagesrc) {
      viaDuplicate++;
      continue; // handled dynamically in /api/cards
    }
    const k = `${normalizeName(c.name)}|${c.type_code}|${c.faction_code}`;
    if (byNameTypeFaction.has(k)) {
      viaDuplicate++;
      continue; // handled dynamically in /api/cards
    }

    // 3. Hall of Heroes filename slug match (for older packs named by card title like "pietro-maximoff.jpg")
    const nameSlug = normalizeName(c.name);
    if (nameSlug.length >= 5 && hohByFilenameSlug.has(nameSlug)) {
      resolvedMap[c.code] = hohByFilenameSlug.get(nameSlug);
      viaHohSlug++;
      continue;
    }

    stillMissing.push(c);
  }

  console.log("\n=== SUMMARY ===");
  console.log(`Total cards (incl. linked): ${allCards.length}`);
  console.log(`Already had MarvelCDB img:  ${alreadyHad}`);
  console.log(`Resolved via reprint/dup:   ${viaDuplicate}`);
  console.log(`Resolved via HoH code:      ${viaHohCode}`);
  console.log(`Resolved via HoH name slug: ${viaHohSlug}`);
  console.log(`Resolved HoH backimages:    ${Object.keys(resolvedBackMap).length}`);
  console.log(`Still missing:              ${stillMissing.length}`);

  const byPack = new Map();
  for (const c of stillMissing) {
    byPack.set(c.pack_name, (byPack.get(c.pack_name) || 0) + 1);
  }
  console.log("\nStill missing by pack:");
  for (const [pack, cnt] of [...byPack.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${pack.padEnd(28)}: ${cnt}`);
  }

  // Verified manual overrides for HoH pages that use short relative filenames (e.g., 0a.jpg, c1b.jpg, s9a.jpg)
  const MANUAL_FRONT_OVERRIDES = {
    "14001b": "https://hallofheroeslcg.com/wp-content/uploads/2020/12/0a.jpg",
    "21180b": "https://hallofheroeslcg.com/wp-content/uploads/2021/08/c1b.jpg",
    "21182b": "https://hallofheroeslcg.com/wp-content/uploads/2021/08/c3b.jpg",
    "21184b": "https://hallofheroeslcg.com/wp-content/uploads/2021/08/c8b.jpg",
    "21186b": "https://hallofheroeslcg.com/wp-content/uploads/2021/08/c13b.jpg",
    "21189b": "https://hallofheroeslcg.com/wp-content/uploads/2021/08/c19b.jpg",
    "27102a": "https://hallofheroeslcg.com/wp-content/uploads/2022/03/s9a.jpg",
    "27102b": "https://hallofheroeslcg.com/wp-content/uploads/2022/03/s9b.jpg",
    "57005b": "https://hallofheroeslcg.com/wp-content/uploads/2025/11/56063b.jpg",
    "57006b": "https://hallofheroeslcg.com/wp-content/uploads/2025/11/56064b.jpg",
    "57044b": "https://hallofheroeslcg.com/wp-content/uploads/2025/11/56096b.jpg",
    "57045b": "https://hallofheroeslcg.com/wp-content/uploads/2025/11/56097b.jpg",
    "63001a": "https://hallofheroeslcg.com/wp-content/uploads/2026/08/e2-1.png",
    "63001b": "https://hallofheroeslcg.com/wp-content/uploads/2026/08/e1-1.png",
    "64001a": "https://hallofheroeslcg.com/wp-content/uploads/2026/08/2.png",
    "64001b": "https://hallofheroeslcg.com/wp-content/uploads/2026/08/1.png",
  };
  const MANUAL_BACK_OVERRIDES = {
    "14001a": "https://hallofheroeslcg.com/wp-content/uploads/2020/12/0a.jpg",
    "27102a": "https://hallofheroeslcg.com/wp-content/uploads/2022/03/s9b.jpg",
    "57005a": "https://hallofheroeslcg.com/wp-content/uploads/2025/11/56063b.jpg",
    "57006a": "https://hallofheroeslcg.com/wp-content/uploads/2025/11/56064b.jpg",
    "57044a": "https://hallofheroeslcg.com/wp-content/uploads/2025/11/56096b.jpg",
    "57045a": "https://hallofheroeslcg.com/wp-content/uploads/2025/11/56097b.jpg",
    "63001a": "https://hallofheroeslcg.com/wp-content/uploads/2026/08/e1-1.png",
    "64001a": "https://hallofheroeslcg.com/wp-content/uploads/2026/08/1.png",
  };
  Object.assign(resolvedMap, MANUAL_FRONT_OVERRIDES);
  Object.assign(resolvedBackMap, MANUAL_BACK_OVERRIDES);

  const outPath = path.join(process.cwd(), "src", "data", "hoh-images.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    JSON.stringify({ front: resolvedMap, back: resolvedBackMap }, null, 2),
    "utf8"
  );
  console.log(`\nSaved ${Object.keys(resolvedMap).length} front + ${Object.keys(resolvedBackMap).length} back URLs to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
