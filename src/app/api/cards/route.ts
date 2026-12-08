import { NextResponse } from "next/server";
import type { CardData } from "@/types/marvel";
import hohImagesRaw from "@/data/hoh-images.json";

export const dynamic = "force-dynamic";

const hohImages = hohImagesRaw as {
  front: Record<string, string>;
  back: Record<string, string>;
};

function normalizeName(str?: string | null): string {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function slimCard(raw: any): CardData {
  return {
    code: String(raw.code),
    name: String(raw.name ?? raw.real_name ?? ""),
    real_name: raw.real_name ? String(raw.real_name) : null,
    subname: raw.subname ?? null,
    pack_code: String(raw.pack_code ?? ""),
    pack_name: String(raw.pack_name ?? ""),
    type_code: String(raw.type_code ?? ""),
    type_name: String(raw.type_name ?? ""),
    faction_code: String(raw.faction_code ?? ""),
    faction_name: String(raw.faction_name ?? ""),
    card_set_code: raw.card_set_code ?? null,
    card_set_name: raw.card_set_name ?? null,
    card_set_type_name_code: raw.card_set_type_name_code ?? null,
    linked_to_code: raw.linked_to_code ?? null,
    linked_to_name: raw.linked_to_name ?? null,
    position: typeof raw.position === "number" ? raw.position : undefined,
    set_position: typeof raw.set_position === "number" ? raw.set_position : null,
    cost: typeof raw.cost === "number" ? raw.cost : null,
    quantity: typeof raw.quantity === "number" ? raw.quantity : 1,
    deck_limit: typeof raw.deck_limit === "number" ? raw.deck_limit : null,
    hand_size: typeof raw.hand_size === "number" ? raw.hand_size : null,
    health: typeof raw.health === "number" ? raw.health : null,
    health_per_hero: Boolean(raw.health_per_hero),
    thwart: typeof raw.thwart === "number" ? raw.thwart : null,
    thwart_cost: typeof raw.thwart_cost === "number" ? raw.thwart_cost : null,
    attack: typeof raw.attack === "number" ? raw.attack : null,
    attack_cost: typeof raw.attack_cost === "number" ? raw.attack_cost : null,
    defense: typeof raw.defense === "number" ? raw.defense : null,
    recover: typeof raw.recover === "number" ? raw.recover : null,
    scheme: typeof raw.scheme === "number" ? raw.scheme : null,
    boost: typeof raw.boost === "number" ? raw.boost : null,
    threat: typeof raw.threat === "number" ? raw.threat : null,
    base_threat: typeof raw.base_threat === "number" ? raw.base_threat : null,
    base_threat_fixed: Boolean(raw.base_threat_fixed),
    escalation_threat: typeof raw.escalation_threat === "number" ? raw.escalation_threat : null,
    escalation_threat_fixed: Boolean(raw.escalation_threat_fixed),
    stage: raw.stage ?? null,
    resource_energy: typeof raw.resource_energy === "number" ? raw.resource_energy : null,
    resource_physical: typeof raw.resource_physical === "number" ? raw.resource_physical : null,
    resource_mental: typeof raw.resource_mental === "number" ? raw.resource_mental : null,
    resource_wild: typeof raw.resource_wild === "number" ? raw.resource_wild : null,
    traits: raw.traits ?? raw.real_traits ?? null,
    real_traits: raw.real_traits ?? null,
    text: raw.text ?? raw.real_text ?? null,
    real_text: raw.real_text ?? null,
    back_text: raw.back_text ?? null,
    flavor: raw.flavor ?? null,
    double_sided: Boolean(raw.double_sided),
    is_unique: Boolean(raw.is_unique),
    permanent: Boolean(raw.permanent),
    imagesrc: raw.imagesrc ?? null,
    backimagesrc: raw.backimagesrc ?? null,
    colors: Array.isArray(raw.meta?.colors) ? raw.meta.colors : undefined,
  };
}

let memoryCache: { data: CardData[]; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12h in-memory cache

export async function GET() {
  try {
    if (memoryCache && Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS) {
      return NextResponse.json(memoryCache.data, {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      });
    }

    const res = await fetch("https://es.marvelcdb.com/api/public/cards/?encounter=1", {
      cache: "no-store",
      headers: {
        "User-Agent": "MarvelChampionsWeb/1.0",
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `MarvelCDB API error: ${res.status}` },
        { status: 502 }
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawCards: any[] = await res.json();
    const cards: CardData[] = [];
    const seen = new Set<string>();
    const dupOf = new Map<string, string>();

    for (const raw of rawCards) {
      if (!raw?.code) continue;
      if (raw.duplicate_of_code) {
        dupOf.set(String(raw.code), String(raw.duplicate_of_code));
      }
      if (!seen.has(raw.code)) {
        seen.add(raw.code);
        cards.push(slimCard(raw));
      }
      // Also extract embedded linked_card (e.g., Alter-Ego backs) if not already in top-level array
      if (raw.linked_card?.code && !seen.has(raw.linked_card.code)) {
        seen.add(raw.linked_card.code);
        cards.push(slimCard(raw.linked_card));
      }
    }

    // Build lookup indexes for resolving missing images via Hall of Heroes & MarvelCDB reprints
    const byCode = new Map<string, CardData>();
    const byNameTypeFaction = new Map<string, string>();

    for (const card of cards) {
      // 1. Fill direct Hall of Heroes matches first when MarvelCDB lacks an image
      if (!card.imagesrc && hohImages.front[card.code]) {
        card.imagesrc = hohImages.front[card.code];
      }
      if (!card.backimagesrc && hohImages.back[card.code]) {
        card.backimagesrc = hohImages.back[card.code];
      }
      byCode.set(card.code, card);
      if (card.imagesrc) {
        const key = `${normalizeName(card.real_name || card.name)}|${card.type_code}|${card.faction_code}`;
        if (!byNameTypeFaction.has(key)) {
          byNameTypeFaction.set(key, card.imagesrc);
        }
      }
    }

    // 2. Second pass: resolve reprints, split a/b cards, and same-name cards
    for (const card of cards) {
      if (card.imagesrc) continue;

      const origCode = dupOf.get(card.code);
      if (origCode) {
        const origImg = byCode.get(origCode)?.imagesrc ?? hohImages.front[origCode];
        if (origImg) {
          card.imagesrc = origImg;
          continue;
        }
      }

      if (/[ab]$/i.test(card.code)) {
        const base = byCode.get(card.code.slice(0, -1));
        if (base) {
          const useBack = card.code.toLowerCase().endsWith("b");
          const candidate = useBack ? base.backimagesrc || base.imagesrc : base.imagesrc;
          if (candidate) {
            card.imagesrc = candidate;
            continue;
          }
        }
      }

      const key = `${normalizeName(card.real_name || card.name)}|${card.type_code}|${card.faction_code}`;
      const sameNameImg = byNameTypeFaction.get(key);
      if (sameNameImg) {
        card.imagesrc = sameNameImg;
      }
    }

    memoryCache = { data: cards, fetchedAt: Date.now() };

    return NextResponse.json(cards, {
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err) {
    console.error("Failed to fetch MarvelCDB cards:", err);
    return NextResponse.json(
      { error: "No s'han pogut carregar les cartes de MarvelCDB" },
      { status: 500 }
    );
  }
}
