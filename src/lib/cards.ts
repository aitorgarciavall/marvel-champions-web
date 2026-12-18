import type { CardData, PlayerAspect } from "@/types/marvel";

export function getCardImageUrl(card: CardData | undefined, back = false): string | null {
  if (!card) return null;
  const src = back ? card.backimagesrc : card.imagesrc;
  if (!src) return null;
  if (src.startsWith("http")) return src;
  return `https://marvelcdb.com${src}`;
}

export function cleanCardText(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/<span[^>]*class="[^"]*icon-energy[^"]*"[^>]*><\/span>/gi, "⚡")
    .replace(/<span[^>]*class="[^"]*icon-physical[^"]*"[^>]*><\/span>/gi, "✊")
    .replace(/<span[^>]*class="[^"]*icon-mental[^"]*"[^>]*><\/span>/gi, "🧠")
    .replace(/<span[^>]*class="[^"]*icon-wild[^"]*"[^>]*><\/span>/gi, "✨")
    .replace(/<span[^>]*class="[^"]*icon-(?:star|boost)[^"]*"[^>]*><\/span>/gi, "★")
    .replace(/<span[^>]*class="[^"]*icon-acceleration[^"]*"[^>]*><\/span>/gi, "⏩")
    .replace(/<span[^>]*class="[^"]*icon-crisis[^"]*"[^>]*><\/span>/gi, "⚠️")
    .replace(/<span[^>]*class="[^"]*icon-hazard[^"]*"[^>]*><\/span>/gi, "☢️")
    .replace(/<span[^>]*class="[^"]*icon-per_hero[^"]*"[^>]*><\/span>/gi, "👤")
    .replace(/<span[^>]*class="[^"]*icon-unique[^"]*"[^>]*><\/span>/gi, "✦")
    .replace(/<\/p>\s*<p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\[energy\]/gi, "⚡")
    .replace(/\[physical\]/gi, "✊")
    .replace(/\[mental\]/gi, "🧠")
    .replace(/\[wild\]/gi, "✨")
    .replace(/\[star\]/gi, "★")
    .replace(/\[boost\]/gi, "★")
    .replace(/\[acceleration\]/gi, "⏩")
    .replace(/\[crisis\]/gi, "⚠️")
    .replace(/\[hazard\]/gi, "☢️")
    .replace(/\[per_hero\]/gi, "👤")
    .replace(/\[unique\]/gi, "✦")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .trim();
}

export interface HeroOption {
  code: string;
  alterEgoCode: string;
  name: string;
  alterEgoName: string;
  setCode: string;
  packName: string;
  imagesrc?: string | null;
  health: number;
  handSize: number;
  colors?: string[];
}

export interface VillainOption {
  setCode: string;
  name: string;
  packCode: string;
  packName: string;
  stages: CardData[];
  mainSchemes: CardData[];
  encounterCount: number;
  previewImage?: string | null;
  isLeader?: boolean;
  isMultiVillain?: boolean;
}

export interface ModularOption {
  setCode: string;
  name: string;
  packCode: string;
  packName: string;
  cardCount: number;
  previewImage?: string | null;
}

export interface ScenarioBoxMeta {
  packCode: string;
  boxImage: string;
  kind: "base" | "campaign" | "scenario";
  order: number;
  accent: string;
}

export const SCENARIO_BOX_META: Record<string, ScenarioBoxMeta> = {
  core: { packCode: "core", boxImage: "/boxes/core.jpg", kind: "base", order: 1, accent: "#e62429" },
  gob: { packCode: "gob", boxImage: "/boxes/gob.jpg", kind: "scenario", order: 2, accent: "#16c963" },
  twc: { packCode: "twc", boxImage: "/boxes/twc.jpg", kind: "scenario", order: 3, accent: "#f97316" },
  trors: { packCode: "trors", boxImage: "/boxes/trors.jpg", kind: "campaign", order: 4, accent: "#dc2626" },
  toafk: { packCode: "toafk", boxImage: "/boxes/toafk.png", kind: "scenario", order: 5, accent: "#0ea5e9" },
  gmw: { packCode: "gmw", boxImage: "/boxes/gmw.jpg", kind: "campaign", order: 6, accent: "#a855f7" },
  mts: { packCode: "mts", boxImage: "/boxes/mts.png", kind: "campaign", order: 7, accent: "#eab308" },
  hood: { packCode: "hood", boxImage: "/boxes/hood.png", kind: "scenario", order: 8, accent: "#b91c1c" },
  sm: { packCode: "sm", boxImage: "/boxes/sm.png", kind: "campaign", order: 9, accent: "#ec4899" },
  mut_gen: { packCode: "mut_gen", boxImage: "/boxes/mut_gen.png", kind: "campaign", order: 10, accent: "#facc15" },
  mojo: { packCode: "mojo", boxImage: "/boxes/mojo.png", kind: "scenario", order: 11, accent: "#22c55e" },
  next_evol: { packCode: "next_evol", boxImage: "/boxes/next_evol.png", kind: "campaign", order: 12, accent: "#38bdf8" },
  aoa: { packCode: "aoa", boxImage: "/boxes/aoa.png", kind: "campaign", order: 13, accent: "#ef4444" },
  aos: { packCode: "aos", boxImage: "/boxes/aos.png", kind: "campaign", order: 14, accent: "#3b82f6" },
  tt: { packCode: "tt", boxImage: "/boxes/tt.png", kind: "scenario", order: 15, accent: "#10b981" },
  cw: { packCode: "cw", boxImage: "/boxes/cw.png", kind: "campaign", order: 16, accent: "#f43f5e" },
  synthezoid: { packCode: "synthezoid", boxImage: "/boxes/synthezoid.png", kind: "scenario", order: 17, accent: "#14b8a6" },
  fne: { packCode: "fne", boxImage: "/boxes/fne.png", kind: "campaign", order: 18, accent: "#dc2626" },
};

export function getScenarioBoxMeta(packCode: string): ScenarioBoxMeta {
  return (
    SCENARIO_BOX_META[packCode] ?? {
      packCode,
      boxImage: "/boxes/core.jpg",
      kind: "scenario",
      order: 99,
      accent: "#f59e0b",
    }
  );
}

export interface CardCatalogIndex {
  byCode: Map<string, CardData>;
  heroes: HeroOption[];
  villains: VillainOption[];
  modulars: ModularOption[];
  evidenceCards: CardData[];
}

export function buildCatalogIndex(cards: CardData[]): CardCatalogIndex {
  const byCode = new Map<string, CardData>();
  for (const c of cards) {
    byCode.set(c.code, c);
  }

  // Heroes: group by card_set_code to avoid duplicate promo printings
  const heroMap = new Map<string, HeroOption>();
  for (const c of cards) {
    if (c.type_code === "hero" && c.card_set_code && !heroMap.has(c.card_set_code)) {
      const linked = c.linked_to_code ? byCode.get(c.linked_to_code) : undefined;
      heroMap.set(c.card_set_code, {
        code: c.code,
        alterEgoCode: linked?.code ?? c.linked_to_code ?? c.code,
        name: c.name,
        alterEgoName: linked?.name ?? c.linked_to_name ?? c.name,
        setCode: c.card_set_code,
        packName: c.pack_name,
        imagesrc: c.imagesrc,
        health: c.health ?? 10,
        handSize: c.hand_size ?? 5,
        colors: c.colors,
      });
    }
  }

  // Villains + Civil War Leaders: group by card_set_code
  const villainGroups = new Map<string, CardData[]>();
  const evidenceCards: CardData[] = [];
  for (const c of cards) {
    if (c.type_code.startsWith("evidence_")) {
      evidenceCards.push(c);
    }
    if (
      (c.card_set_type_name_code === "villain" ||
        c.card_set_type_name_code === "leader") &&
      c.card_set_code
    ) {
      const list = villainGroups.get(c.card_set_code) ?? [];
      list.push(c);
      villainGroups.set(c.card_set_code, list);
    }
  }

  const villains: VillainOption[] = [];
  for (const [setCode, setCards] of villainGroups.entries()) {
    const isLeader = setCards.some(
      (c) => c.type_code === "leader" || c.card_set_type_name_code === "leader"
    );
    const stages = setCards
      .filter((c) => c.type_code === "villain" || c.type_code === "leader")
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const rawMainSchemes = setCards
      .filter((c) => c.type_code === "main_scheme")
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

    const baseMainSchemes = rawMainSchemes.filter((c) => !/[ab]$/i.test(c.code));
    const mainSchemes =
      baseMainSchemes.length > 0
        ? baseMainSchemes
        : rawMainSchemes.filter((c) => /b$/i.test(c.code) || rawMainSchemes.length === 1);

    if (stages.length === 0) continue;

    // Detect simultaneous multi-villain scenarios (distinct villain real_names in same set!)
    const distinctNames = new Set(stages.map((s) => (s.real_name || s.name).toLowerCase()));
    const isMultiVillain = distinctNames.size >= 2;

    const encounterCount = setCards
      .filter(
        (c) =>
          c.type_code !== "villain" &&
          c.type_code !== "leader" &&
          c.type_code !== "main_scheme"
      )
      .reduce((acc, c) => acc + (c.quantity || 1), 0);

    villains.push({
      setCode,
      name: isLeader
        ? `${stages[0].card_set_name || stages[0].name} [Civil War]`
        : stages[0].card_set_name || stages[0].name,
      packCode: stages[0].pack_code || "core",
      packName: stages[0].pack_name,
      stages,
      mainSchemes,
      encounterCount,
      previewImage: stages[0].imagesrc,
      isLeader,
      isMultiVillain,
    });
  }

  // Sort Core Set villains first (Rhino, Klaw, Ultron), then chronologically by first stage code
  const coreOrder: Record<string, number> = { rhino: 1, klaw: 2, ultron: 3 };
  villains.sort((a, b) => {
    const ao = coreOrder[a.setCode] ?? 999;
    const bo = coreOrder[b.setCode] ?? 999;
    if (ao !== bo) return ao - bo;
    return (a.stages[0]?.code ?? "").localeCompare(b.stages[0]?.code ?? "");
  });

  // Modular sets
  const modGroups = new Map<string, CardData[]>();
  for (const c of cards) {
    if (c.card_set_type_name_code === "modular" && c.card_set_code) {
      const list = modGroups.get(c.card_set_code) ?? [];
      list.push(c);
      modGroups.set(c.card_set_code, list);
    }
  }

  const modulars: ModularOption[] = [];
  for (const [setCode, setCards] of modGroups.entries()) {
    const cardCount = setCards.reduce((acc, c) => acc + (c.quantity || 1), 0);
    modulars.push({
      setCode,
      name: setCards[0].card_set_name || setCode,
      packCode: setCards[0].pack_code || "core",
      packName: setCards[0].pack_name,
      cardCount,
      previewImage: setCards[0].imagesrc,
    });
  }

  const modOrder: Record<string, number> = {
    bomb_scare: 1,
    masters_of_evil: 2,
    under_attack: 3,
    legions_of_hydra: 4,
    the_doomsday_chair: 5,
  };
  modulars.sort((a, b) => {
    const ao = modOrder[a.setCode] ?? 999;
    const bo = modOrder[b.setCode] ?? 999;
    if (ao !== bo) return ao - bo;
    return a.name.localeCompare(b.name);
  });

  // Sort heroes: Core set first, then by code
  const heroes = Array.from(heroMap.values()).sort((a, b) => a.code.localeCompare(b.code));

  return { byCode, heroes, villains, modulars, evidenceCards };
}

/**
 * Builds a valid ~40-card Marvel Champions deck for any Hero + Aspect:
 * 1. All 15 Hero signature cards (from card_set_code, excluding hero, alter_ego, obligation, nemesis)
 * 2. Core basic staples (Energy, Genius, Strength, Avengers Mansion, Helicarrier, Nick Fury, Mockingbird)
 * 3. Aspect cards from the chosen aspect up to 40 total cards!
 */
export function buildAutoDeckSlots(
  cards: CardData[],
  byCode: Map<string, CardData>,
  heroCode: string,
  aspect: PlayerAspect
): Record<string, number> {
  const hero = byCode.get(heroCode);
  const slots: Record<string, number> = {};
  if (!hero) return slots;

  const setCode = hero.card_set_code;
  const playableTypes = new Set(["ally", "event", "support", "upgrade", "resource", "player_side_scheme"]);

  // 1. Hero signature cards
  let total = 0;
  for (const c of cards) {
    if (
      c.card_set_code === setCode &&
      c.faction_code === "hero" &&
      playableTypes.has(c.type_code) &&
      !/[b]$/i.test(c.code)
    ) {
      const qty = Math.min(c.quantity || 1, c.deck_limit || 3);
      slots[c.code] = qty;
      total += qty;
    }
  }

  // 2. Classic Core Set basic staples (Energy, Genius, Strength, Mockingbird, Nick Fury, Avengers Mansion, Helicarrier)
  const basicStaples: [string, number][] = [
    ["01088", 1], // Energy
    ["01089", 1], // Genius
    ["01090", 1], // Strength
    ["01083", 1], // Mockingbird
    ["01084", 1], // Nick Fury
    ["01091", 1], // Avengers Mansion
    ["01092", 1], // Helicarrier
    ["01093", 1], // First Aid
  ];
  for (const [code, qty] of basicStaples) {
    if (byCode.has(code) && !slots[code]) {
      slots[code] = qty;
      total += qty;
    }
  }

  // 3. Fill remaining slots up to 40 with cards from the selected aspect (preferring Core & early packs with images)
  const aspectCandidates = cards
    .filter(
      (c) =>
        c.faction_code === aspect &&
        !c.card_set_code &&
        playableTypes.has(c.type_code) &&
        c.imagesrc
    )
    .sort((a, b) => a.code.localeCompare(b.code));

  for (const c of aspectCandidates) {
    if (total >= 40) break;
    if (slots[c.code]) continue;
    const maxCopy = c.is_unique ? 1 : Math.min(2, c.deck_limit || 3);
    const add = Math.min(maxCopy, 40 - total);
    if (add > 0) {
      slots[c.code] = add;
      total += add;
    }
  }

  return slots;
}

export const CORE_STARTER_PRESETS: {
  label: string;
  heroCode: string;
  aspect: PlayerAspect;
  description: string;
}[] = [
  {
    label: "Spider-Man (Justícia)",
    heroCode: "01001a",
    aspect: "justice",
    description: "Àgil, controla l'amenaça i roba cartes quan el vilà ataca.",
  },
  {
    label: "Captain Marvel (Lideratge)",
    heroCode: "01010a",
    aspect: "leadership",
    description: "Generació d'energia massiva, aliats i atacs devastadors.",
  },
  {
    label: "She-Hulk (Agressivitat)",
    heroCode: "01019a",
    aspect: "aggression",
    description: "Dany brutal i canvis constants entre Jennifer Walters i She-Hulk.",
  },
  {
    label: "Iron Man (Agressivitat)",
    heroCode: "01029a",
    aspect: "aggression",
    description: "Construeix l'armadura peça a peça fins dominar la partida.",
  },
  {
    label: "Black Panther (Protecció)",
    heroCode: "01040a",
    aspect: "protection",
    description: "Resistent, contraatacs i combos de Wakanda Forever!",
  },
];

export const ASPECT_LABELS: Record<PlayerAspect, { name: string; color: string; bg: string; border: string }> = {
  justice: {
    name: "Justícia",
    color: "text-amber-300",
    bg: "bg-amber-500/15",
    border: "border-amber-400/50",
  },
  aggression: {
    name: "Agressivitat",
    color: "text-red-300",
    bg: "bg-red-500/15",
    border: "border-red-500/50",
  },
  leadership: {
    name: "Lideratge",
    color: "text-sky-300",
    bg: "bg-sky-500/15",
    border: "border-sky-400/50",
  },
  protection: {
    name: "Protecció",
    color: "text-emerald-300",
    bg: "bg-emerald-500/15",
    border: "border-emerald-400/50",
  },
  pool: {
    name: "'Pool (Deadpool)",
    color: "text-pink-300",
    bg: "bg-pink-500/15",
    border: "border-pink-400/50",
  },
};

export const STANDARD_SET_OPTIONS: { code: "standard" | "standard_ii" | "standard_iii" | "standard_pvp"; label: string }[] = [
  { code: "standard", label: "Estàndard I (Core Set)" },
  { code: "standard_ii", label: "Estàndard II (The Hood — difícil)" },
  { code: "standard_iii", label: "Estàndard III (Age of Apocalypse — Perseguit)" },
  { code: "standard_pvp", label: "Estàndard PvP (Civil War)" },
];

export const EXPERT_SET_OPTIONS: { code: "none" | "expert" | "expert_ii"; label: string }[] = [
  { code: "none", label: "Sense set Expert" },
  { code: "expert", label: "Expert I (Core Set)" },
  { code: "expert_ii", label: "Expert II (The Hood — molt difícil)" },
];

export interface HeroDeckbuildingRule {
  kind: "standard" | "spider_woman" | "adam_warlock" | "gamora" | "cyclops" | "cable";
  badge: string;
  description: string;
}

export function getHeroDeckbuildingRule(hero?: CardData): HeroDeckbuildingRule {
  const sc = (hero?.card_set_code ?? "").toLowerCase();
  if (sc.includes("spider_woman")) {
    return {
      kind: "spider_woman",
      badge: "Doble Aspecte",
      description:
        "Spider-Woman pot incloure cartes de 2 aspectes alhora (en quantitats iguals de cada aspecte).",
    };
  }
  if (sc.includes("adam_warlock")) {
    return {
      kind: "adam_warlock",
      badge: "4 Aspectes (1 còpia)",
      description:
        "Adam Warlock pot incloure cartes dels 4 aspectes (Justícia, Agressivitat, Lideratge, Protecció), màx. 1 còpia de cadascuna.",
    };
  }
  if (sc.includes("gamora")) {
    return {
      kind: "gamora",
      badge: "+6 Esdeveniments Atac/Intervenció",
      description:
        "Gamora pot incloure fins a 6 esdeveniments d'Atac o Intervenció de qualsevol altre aspecte.",
    };
  }
  if (sc.includes("cyclops")) {
    return {
      kind: "cyclops",
      badge: "Aliats X-Men (tots els aspectes)",
      description:
        "Cíclope pot incloure aliats amb el tret X-Men de qualsevol aspecte.",
    };
  }
  if (sc.includes("cable")) {
    return {
      kind: "cable",
      badge: "Plans Secundaris (tots els aspectes)",
      description:
        "Cable pot incloure Plans Secundaris de Jugador de qualsevol aspecte.",
    };
  }
  return {
    kind: "standard",
    badge: "Estàndard",
    description: "1 aspecte + cartes Bàsiques (40–50 cartes).",
  };
}

export interface CardResourceCount {
  energy: number;
  physical: number;
  mental: number;
  wild: number;
  total: number;
}

export function getCardResources(card?: CardData): CardResourceCount {
  if (!card) return { energy: 0, physical: 0, mental: 0, wild: 0, total: 0 };
  const energy = card.resource_energy ?? 0;
  const physical = card.resource_physical ?? 0;
  const mental = card.resource_mental ?? 0;
  const wild = card.resource_wild ?? 0;
  return { energy, physical, mental, wild, total: energy + physical + mental + wild };
}

export interface ResourceEvalContext {
  allyCount?: number;
  accelerationTokens?: number;
  heroDamageTaken?: number;
  defenderCharacterCount?: number;
  isAlterEgo?: boolean;
}

/**
 * Calculates how many resources `paymentCard` generates when paying for `targetCard`.
 * Handles ALL 50 resource cards in Marvel Champions (E13):
 * - Double-resource basics (Energy, Genius, Strength, Vibranium)
 * - "The Power of Justice/Aggression/Leadership/Protection" (aspect x2)
 * - "The Power in All of Us" (basic x2)
 * - "The Power of the Mind" ([[PSIONIC]] x2) & "The Power of Flight" ([[AERIAL]] x2)
 * - Variable resources: Band Together (ally count, max 3), Montage (+acceleration, max 3),
 *   'Pool Self Confidence/Control/Preservation (x2 if <5 dmg, x3 if 0 dmg), The Defenders (max 4)
 * - Form restriction: Limitless Strength (Hero form only)
 */
export function getResourceValueForTarget(
  paymentCard?: CardData,
  targetCard?: CardData,
  ctx?: ResourceEvalContext
): { count: number; doubledByAspect: boolean; bonusLabel?: string; blockedReason?: string } {
  const base = getCardResources(paymentCard);
  if (!paymentCard) {
    return { count: 0, doubledByAspect: false };
  }

  const realName = (paymentCard.real_name || paymentCard.name).toLowerCase();
  const targetTraits = `${targetCard?.real_traits ?? ""} ${targetCard?.traits ?? ""}`;

  // Limitless Strength (10007): Spend only in hero form
  if (realName === "limitless strength" && ctx?.isAlterEgo) {
    return {
      count: 0,
      doubledByAspect: false,
      blockedReason: "Només en forma d'Heroi",
    };
  }

  // Trait-based double resources (MUST check BEFORE aspect-based!)
  if (realName === "the power of the mind") {
    const isPsionic = /\bpsionic|psi[oó]nic/i.test(targetTraits);
    return {
      count: isPsionic ? base.total * 2 : base.total,
      doubledByAspect: isPsionic,
      bonusLabel: isPsionic ? "×2 Psiónic!" : undefined,
    };
  }
  if (realName === "the power of flight") {
    const isAerial = /\baerial|a[eé]reo/i.test(targetTraits);
    return {
      count: isAerial ? base.total * 2 : base.total,
      doubledByAspect: isAerial,
      bonusLabel: isAerial ? "×2 Aeri!" : undefined,
    };
  }

  // Aspect-based "The Power of [Aspect]"
  const isPowerOfAspect =
    Boolean(targetCard) &&
    realName.startsWith("the power of ") &&
    paymentCard.faction_code !== "basic" &&
    paymentCard.faction_code === targetCard!.faction_code;
  const isPowerInAll =
    Boolean(targetCard) &&
    realName === "the power in all of us" &&
    targetCard!.faction_code === "basic";

  if ((isPowerOfAspect || isPowerInAll) && base.total > 0) {
    return { count: base.total * 2, doubledByAspect: true, bonusLabel: "×2!" };
  }

  // Band Together (21018): 1 wild per ally you control (max 3)
  if (realName === "band together") {
    const count = Math.min(3, Math.max(0, ctx?.allyCount ?? 1));
    return {
      count,
      doubledByAspect: count >= 2,
      bonusLabel: `${count} aliats`,
    };
  }

  // Montage (44007): base + 1 wild per acceleration token (max +3)
  if (realName === "montage") {
    const extra = Math.min(3, Math.max(0, ctx?.accelerationTokens ?? 0));
    const count = Math.max(1, base.total) + extra;
    return {
      count,
      doubledByAspect: extra > 0,
      bonusLabel: extra > 0 ? `+${extra} ⏩` : undefined,
    };
  }

  // 'Pool resource cards (Self Confidence / Self Control / Self Preservation): x2 if <5 dmg, x3 if 0 dmg
  if (
    realName === "self confidence" ||
    realName === "self control" ||
    realName === "self preservation"
  ) {
    const dmg = ctx?.heroDamageTaken ?? 0;
    if (dmg === 0) {
      return { count: base.total * 3, doubledByAspect: true, bonusLabel: "×3 (0 dany)!" };
    }
    if (dmg < 5) {
      return { count: base.total * 2, doubledByAspect: true, bonusLabel: "×2 (<5 dany)!" };
    }
    return { count: base.total, doubledByAspect: false };
  }

  // The Defenders (64033): 1 physical per Defender character (max 4)
  if (realName === "the defenders") {
    const count = Math.min(4, Math.max(1, ctx?.defenderCharacterCount ?? 1));
    return {
      count,
      doubledByAspect: count >= 2,
      bonusLabel: `${count} Def.`,
    };
  }

  return { count: base.total, doubledByAspect: false };
}

/**
 * E13: Returns automatic bonus effect when a special resource card is spent!
 */
export function getResourceSpendEffect(
  card?: CardData
):
  | {
      kind: "damage_villain_1" | "remove_threat_1" | "heal_hero_1" | "heal_ally_1" | "draw_1" | "hint";
      label: string;
    }
  | null {
  if (!card || card.type_code !== "resource") return null;
  const rn = (card.real_name || card.name).toLowerCase();
  if (rn === "audacity") return { kind: "damage_villain_1", label: "Audacia: -1 PV al Vilà" };
  if (rn === "determination") return { kind: "remove_threat_1", label: "Determinación: -1 amenaça al Pla Principal" };
  if (rn === "preservation") return { kind: "heal_hero_1", label: "Preservación: +1 PV a l'Heroi" };
  if (rn === "innovation") return { kind: "heal_ally_1", label: "Innovación: +1 PV a un Aliat" };
  if (rn === "stroke of genius") return { kind: "draw_1", label: "Genialidad: +1 carta i +1 progrés" };
  if (
    rn === "aggressive energy" ||
    rn === "defensive energy" ||
    rn === "passion for justice" ||
    rn === "effective leadership" ||
    rn === "pym particles" ||
    rn === "molecular acceleration" ||
    rn === "avian anatomy"
  ) {
    return { kind: "hint", label: `${card.name}: recorda aplicar el seu efecte de recurs!` };
  }
  return null;
}

export function hasGuardKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bGuard\b|\bGuardia\b/i.test(txt);
}

export function hasCrisisIcon(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\[crisis\]|icon-crisis|Crisis Icon|icono de Crisis/i.test(txt);
}

export function hasToughnessKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bToughness\b|\bDureza\b/i.test(txt);
}

export function hasWhenDefeatedEffect(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /When Defeated|Cuando se derrote|Cuando sea derrotad/i.test(txt);
}

export function hasWhenRevealedEffect(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /When Revealed|Cuando se revel|Al revelarse/i.test(txt);
}

export function hasOverkillKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bOverkill\b|\bBrutalidad\b/i.test(txt);
}

export function hasPiercingKeyword(card?: CardData): boolean {
  if (!card) return false;
  // Conditional piercing handled dynamically (e.g. Crossbones while Weapon attached)
  if (card.code === "04058" || card.code === "04059" || card.code === "04060") return false;
  const txt = `${card.real_text ?? ""} ${card.text ?? ""}`;
  if (/\bwhile\b[^.\n]*\bpiercing\b/i.test(txt)) return false;
  return /\bPiercing\b|\bPenetrante\b/i.test(txt);
}

export function isShadowOfThePastCard(card?: CardData): boolean {
  if (!card) return false;
  if (card.code === "01190") return true;
  const rn = (card.real_name || card.name).toLowerCase();
  return rn.includes("shadow of the past") || rn.includes("sombras del pasado");
}

/**
 * Checks whether an Event card can ONLY be played in Hero or Alter-Ego form.
 * (Upgrades/Supports/Allies can generally be played in either form unless explicitly restricted.)
 */
export function getEventFormRestriction(card?: CardData): "hero" | "alter_ego" | null {
  if (!card || card.type_code !== "event") return null;
  const txt = `${card.real_text ?? ""} ${card.text ?? ""}`;
  const hasHeroOnly = /\bHero (?:Action|Interrupt|Response)\b|Acci[oó]n de H[eé]roe|Interrupci[oó]n de H[eé]roe|Respuesta de H[eé]roe/i.test(txt);
  const hasAlterOnly = /\bAlter-Ego (?:Action|Interrupt|Response)\b|Acci[oó]n de Alter ego|Interrupci[oó]n de Alter ego|Respuesta de Alter ego/i.test(txt);
  if (hasHeroOnly && !hasAlterOnly) return "hero";
  if (hasAlterOnly && !hasHeroOnly) return "alter_ego";
  return null;
}

/**
 * Detects whether a card has a bonus/requirement tied to spending a specific resource type.
 */
export function getResourceBonusHint(card?: CardData): string | null {
  if (!card) return null;
  const txt = card.text || card.real_text || "";
  if (!/recurso|resource|pagado|paid using|spend a/i.test(txt)) return null;
  const icons: string[] = [];
  if (/\[energy\]|icon-energy/i.test(txt)) icons.push("⚡ Energia");
  if (/\[physical\]|icon-physical/i.test(txt)) icons.push("✊ Físic");
  if (/\[mental\]|icon-mental/i.test(txt)) icons.push("🧠 Mental");
  if (/\[wild\]|icon-wild/i.test(txt)) icons.push("✨ Comodí");
  if (icons.length === 0) return null;
  return `Efecte relacionat amb: ${icons.join(" / ")}`;
}

// ===== RRG 1.7 OFFICIAL KEYWORD PARSERS (BLOCS A + B) =====

export function hasPatrolKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bPatrol\b|\bPatrullas?\b/i.test(txt);
}

export function getRetaliateValue(card?: CardData): number {
  const txt = card?.real_text || card?.text || "";
  const m = txt.match(/\b(?:Retaliate|Represalia)\s+(\d+)/i);
  return m ? parseInt(m[1], 10) : 0;
}

export function hasRangedKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bRanged\b|\bA distancia\b/i.test(txt);
}

export function hasStalwartKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bStalwart\b|\bFirmeza\b/i.test(txt);
}

export function hasSteadyKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bSteady\b|\bTes[oó]n\b/i.test(txt);
}

export function hasQuickstrikeKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bQuickstrike\b|\bAtaque veloz\b/i.test(txt);
}

export function hasVillainousKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bVillainous\b|\bInfame\b/i.test(txt);
}

export function hasSurgeKeyword(card?: CardData, isAlterEgo?: boolean): boolean {
  if (!card) return false;
  const en = stripHtmlKeepIcons(card.real_text || "");
  const es = stripHtmlKeepIcons(card.text || "");
  const txt = en || es;
  if (!/\bSurge\b|\bOleada\b/i.test(txt)) return false;

  // Check if Surge is ONLY inside a form-specific "When Revealed (Alter-Ego)" or "(Hero)" clause!
  // Example: Stampede (01106) / Assault (01189): "When Revealed (Alter-Ego): This card gains surge."
  if (typeof isAlterEgo === "boolean" && en) {
    const lines = en
      .split(/(?=(?:When Revealed|Forced|Boost|Hero|Alter-Ego))/i)
      .map((s) => s.trim())
      .filter(Boolean);

    // Unconditional keyword "Surge." outside form-conditional clauses
    const hasUnconditionalSurge = lines.some(
      (line) =>
        /\bSurge\./i.test(line) &&
        !/When Revealed\s*\((?:Alter-Ego|Hero)\)/i.test(line) &&
        !/gains?\s+surge/i.test(line)
    );
    if (hasUnconditionalSurge) return true;

    const aeSurge = lines.some(
      (line) => /When Revealed\s*\(Alter-Ego\)/i.test(line) && /\bsurge\b/i.test(line)
    );
    const heroSurge = lines.some(
      (line) => /When Revealed\s*\(Hero\)/i.test(line) && /\bsurge\b/i.test(line)
    );
    if (aeSurge || heroSurge) {
      return isAlterEgo ? aeSurge : heroSurge;
    }

    // Check "if you are in alter-ego form, this card gains surge"
    if (/in alter-ego form[^.]*gains?\s+surge/i.test(en)) return isAlterEgo;
    if (/in hero form[^.]*gains?\s+surge/i.test(en)) return !isAlterEgo;
  }

  return true;
}

/**
 * Detects whether a revealed encounter card triggers an immediate Villain Attack
 * or Villain Scheme for the target player's CURRENT form (Hero vs Alter-Ego).
 */
export function getEncounterTriggeredActivation(
  card: CardData | undefined,
  isAlterEgo: boolean
): { villainAttack: boolean; villainScheme: boolean } {
  if (!card || card.type_code !== "treachery") {
    return { villainAttack: false, villainScheme: false };
  }
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return { villainAttack: false, villainScheme: false };

  // Exclude Boost-only text at the end of the card
  const mainPart = en.split(/\bBoost\s*:/i)[0] || en;

  // Split into sections by "When Revealed (Alter-Ego)" vs "When Revealed (Hero)"
  const aeMatch = mainPart.match(/When Revealed\s*\(Alter-Ego\)\s*:([\s\S]*?)(?=When Revealed\s*\(Hero\)|$)/i);
  const heroMatch = mainPart.match(/When Revealed\s*\(Hero\)\s*:([\s\S]*?)(?=When Revealed\s*\(Alter-Ego\)|$)/i);

  let activeText = mainPart;
  if (aeMatch || heroMatch) {
    activeText = isAlterEgo ? aeMatch?.[1] ?? "" : heroMatch?.[1] ?? "";
  }

  const villainAttack =
    /\b(?:the villain|rhino|klaw|ultron|[A-Z][a-z]+)\s+attacks\s+you\b/i.test(activeText) &&
    !isAlterEgo;
  const villainScheme =
    /\b(?:the villain|rhino|klaw|ultron|[A-Z][a-z]+)\s+schemes\b/i.test(activeText);

  return { villainAttack, villainScheme };
}

/**
 * E3: Checks if a player card (EVENT in hand OR ALLY/UPGRADE/SUPPORT in play!)
 * can cancel a just-revealed encounter card (Enhanced Spider-Sense, Get Behind Me!,
 * Black Widow ally, Grappling Hook, Spycraft, Cosmic Ward, Stepford Cuckoos...).
 */
export function canCardCancelRevealedEncounter(
  playerCard: CardData | undefined,
  encounterCard: CardData | undefined,
  playerIsAlterEgo: boolean,
  source: "hand" | "playArea" = "hand"
): {
  canCancel: boolean;
  requiresExhaust?: boolean;
  discardsSelf?: boolean;
  extraCost?: number;
  cancelsWholeCard?: boolean;
} {
  const no = { canCancel: false };
  if (!playerCard || !encounterCard) return no;

  if (source === "hand" && playerCard.type_code !== "event") return no;
  if (
    source === "playArea" &&
    !["ally", "upgrade", "support"].includes(playerCard.type_code)
  ) {
    return no;
  }

  const en = stripHtmlKeepIcons(playerCard.real_text || "");
  if (!en) return no;

  if (!/\bInterrupt\b/i.test(en) || !/\bcancel\b/i.test(en)) return no;

  if (/\bHero Interrupt\b/i.test(en) && playerIsAlterEgo) return no;
  if (/\bAlter-Ego Interrupt\b/i.test(en) && !playerIsAlterEgo) return no;

  // Exclude boost-only interrupts (handled separately in E4)
  if (/when a boost card is turned faceup/i.test(en) && !/when (?:a treachery|an encounter|a card) is revealed/i.test(en)) {
    return no;
  }
  // Exclude scheme-only interrupts like Tempus (handled in E5)
  if (/when the villain would scheme/i.test(en)) return no;

  const isTreacheryOnly =
    /when (?:a treachery|you reveal a treachery)/i.test(en) &&
    !/when (?:an encounter|a card) is revealed|when you reveal an encounter card/i.test(en);

  if (isTreacheryOnly && encounterCard.type_code !== "treachery") return no;

  const isMinionOnly = /when you reveal a non-\[\[ELITE\]\] minion/i.test(en);
  if (isMinionOnly && encounterCard.type_code !== "minion") return no;

  const matchesReveal =
    /when (?:a treachery|an encounter|a) card is revealed|when you reveal (?:a treachery|an encounter|a card|a non-\[\[ELITE\]\] minion)|when a player reveals a treachery/i.test(
      en
    );
  if (!matchesReveal) return no;

  const requiresExhaust = source === "playArea" && /\bexhaust\b/i.test(en);
  const discardsSelf =
    source === "playArea" &&
    /\bdiscard\s+(?:this card|Grappling Hook|Spycraft|Cosmic Ward|Lucky Break|Intelligence Analysis)/i.test(
      en
    );
  const extraCost =
    source === "playArea" && /spend a \[(?:mental|energy|physical|wild)\] resource/i.test(en)
      ? 1
      : 0;
  const cancelsWholeCard =
    /cancel (?:all of its effects|the effects of that (?:card|treachery)) and discard it/i.test(en);

  return {
    canCancel: true,
    requiresExhaust,
    discardsSelf,
    extraCost,
    cancelsWholeCard,
  };
}

// ============================================================================
// E1, E2, E4, E5, E6, E7, E8, E9, E10, E11 — COMBAT & TABLETOP INTERACTIONS
// ============================================================================

/** E1: Detects "When the villain initiates an attack against you" (e.g. Spider-Man 01001a Spider-Sense!) */
export function hasVillainAttackDrawInterrupt(card?: CardData): boolean {
  if (!card) return false;
  const en = stripHtmlKeepIcons(card.real_text || "");
  return /when the villain initiates an attack against you.*draw 1 card/i.test(en);
}

/** E2: Detects cards in hand or playArea that prevent/reduce attack damage or grant +DEF for an attack
 * (Backflip, Shield Block, Energy Barrier, Defensive Stance, Side Step, Wiggle Room, Cosmic Flight,
 * Magic Shield, Warning, Expert Defense, Desperate Defense, Never Back Down, Crosscounter...)
 */
export function getDamagePreventionInfo(
  card: CardData | undefined,
  source: "hand" | "playArea",
  isAlterEgo: boolean
): {
  preventAll: boolean;
  amount: number;
  cost: number;
  requiresExhaust: boolean;
  discardsSelf: boolean;
  consumesUse: boolean;
  isDefenseBonus?: boolean;
  bonusDraw?: number;
} | null {
  if (!card) return null;
  if (source === "hand" && card.type_code !== "event") return null;
  if (source === "playArea" && !["upgrade", "support"].includes(card.type_code)) return null;

  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en || !/\bInterrupt\b/i.test(en)) return null;
  if (/\bHero Interrupt\b/i.test(en) && isAlterEgo) return null;

  // Exclude non-defense threat/attack-boost interrupts
  if (/when you play an \[\[attack\]\] event/i.test(en)) return null;
  if (/when a treachery card is revealed/i.test(en)) return null;
  if (/when any amount of threat would be placed/i.test(en)) return null;

  const preventAll =
    /prevent all(?: of that(?: attack's)?)? damage|take no damage from (?:that|this) attack/i.test(
      en
    ) && !/if you take no damage/i.test(en);

  const prevNumMatch = en.match(/prevent (\d+) (?:of that )?damage/i);
  const redNumMatch = en.match(
    /reduce (?:that amount|that damage|the amount of damage(?: this attack deals)?) by (\d+)/i
  );
  const defBonusMatch = en.match(/gets? \+(\d+) DEF for (?:that|this) attack/i);

  const isDamageTrigger =
    /(?:would take|take any amount of|damage would be dealt|when (?:an enemy|the villain) attacks|when (?:your hero|you|[A-Z][a-z]+) defends against an attack)/i.test(
      en
    );

  if (!isDamageTrigger) return null;
  if (!preventAll && !prevNumMatch && !redNumMatch && !defBonusMatch) return null;

  const isDefenseBonus = Boolean(!preventAll && !prevNumMatch && !redNumMatch && defBonusMatch);
  const amount = preventAll
    ? 99
    : prevNumMatch
    ? parseInt(prevNumMatch[1], 10)
    : redNumMatch
    ? parseInt(redNumMatch[1], 10)
    : defBonusMatch
    ? parseInt(defBonusMatch[1], 10)
    : 2;

  const requiresExhaust = source === "playArea" && /\bexhaust\b/i.test(en);
  const consumesUse =
    source === "playArea" && /remove 1 [^.]*counter/i.test(en) && getUsesCount(card) > 0;
  const discardsSelf =
    source === "playArea" &&
    /\bdiscard\b/i.test(en) &&
    !/discard the top card/i.test(en) &&
    !consumesUse;
  const bonusDraw =
    source === "hand" && /\bdraw 1 card\b/i.test(en) && !/if you take no damage/i.test(en)
      ? 1
      : undefined;

  return {
    preventAll,
    amount,
    cost: source === "hand" ? card.cost ?? 0 : 0,
    requiresExhaust,
    discardsSelf,
    consumesUse,
    isDefenseBonus: isDefenseBonus || undefined,
    bonusDraw,
  };
}

/** E4: Detects cards that cancel boost icons/abilities when a boost card is turned faceup / face up */
export function canCardCancelBoost(
  card: CardData | undefined,
  source: "hand" | "playArea",
  isAlterEgo: boolean
): { cost: number; requiresExhaust: boolean; discardsSelf: boolean; dealsBackDamage: boolean } | null {
  if (!card) return null;
  if (source === "hand" && card.type_code !== "event") return null;
  if (source === "playArea" && !["upgrade", "support", "ally"].includes(card.type_code)) return null;

  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;
  if (/\bHero (?:Interrupt|Response)\b/i.test(en) && isAlterEgo) return null;
  if (!/boost card is turned face\s?up/i.test(en) || !/\bcancel\b/i.test(en)) return null;

  return {
    cost: source === "hand" ? card.cost ?? 0 : 0,
    requiresExhaust: source === "playArea" && /\bexhaust\b/i.test(en),
    discardsSelf: source === "playArea" && /\bdiscard\b/i.test(en),
    dealsBackDamage: /deal 1 damage to the (?:villain|attacking enemy) for each boost icon/i.test(en),
  };
}

/** E5: Detects cards that reduce or prevent threat during a Villain Scheme (Emergency, Great Responsibility, Jennifer Walters, Tempus...) */
export function getSchemePreventionInfo(
  card: CardData | undefined,
  source: "hand" | "playArea" | "identity",
  isAlterEgo: boolean
): {
  amount: number;
  preventAll: boolean;
  takeDamageInstead: boolean;
  cost: number;
  discardsSelf: boolean;
  oncePerRound: boolean;
} | null {
  if (!card) return null;
  if (source === "hand" && card.type_code !== "event") return null;
  if (source === "playArea" && !["upgrade", "support", "ally"].includes(card.type_code)) return null;
  if (source === "identity" && !["hero", "alter_ego"].includes(card.type_code)) return null;

  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en || !/\bInterrupt\b/i.test(en)) return null;
  if (/\bHero Interrupt\b/i.test(en) && isAlterEgo) return null;
  if (/\bAlter-Ego Interrupt\b/i.test(en) && !isAlterEgo) return null;

  if (!/(?:when the villain schemes|when (?:any amount of )?threat would be placed|when the villain would scheme)/i.test(en)) {
    return null;
  }

  const preventAll = /cancel that activation|prevent all of that threat/i.test(en);
  const takeDamageInstead = /take damage equal to the amount of threat/i.test(en);
  const amtMatch = en.match(/(?:reduce the amount of threat placed by|prevent) (\d+)/i);
  const amount = preventAll || takeDamageInstead ? 99 : amtMatch ? parseInt(amtMatch[1], 10) : 1;

  return {
    amount,
    preventAll: preventAll || takeDamageInstead,
    takeDamageInstead,
    cost: source === "hand" ? card.cost ?? 0 : 0,
    discardsSelf: source === "playArea" && /\bdiscard\b/i.test(en),
    oncePerRound: /limit once per round/i.test(en),
  };
}

/** E7 & M9: Detects player upgrades that attach to enemies, minions, side schemes, main scheme, or allies */
export function getUpgradeAttachmentTargetKind(
  card?: CardData
): "minion" | "enemy" | "sideScheme" | "mainScheme" | "ally" | null {
  if (!card || card.type_code !== "upgrade") return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;
  if (/attach to the main scheme/i.test(en)) return "mainScheme";
  if (/attach to a side scheme/i.test(en)) return "sideScheme";
  if (/attach to a minion/i.test(en)) return "minion";
  if (/attach to an enemy|attach to the villain/i.test(en)) return "enemy";
  if (/attach to an? (?:\[\[[^\]]+\]\] )?ally/i.test(en)) return "ally";
  return null;
}

/** E11 & M9: Detects upgrades that must be discarded upon changing to Alter-Ego (Boundless Rage, History with the Hand, Berserker Frenzy, Mental Paralysis) */
export function shouldDiscardOnFlipToAlterEgo(card?: CardData): boolean {
  if (!card || card.type_code !== "upgrade") return false;
  const en = stripHtmlKeepIcons(card.real_text || "");
  return /forced response:\s*after you (?:change|flip) (?:form|to alter-ego form),\s*discard this card/i.test(
    en
  );
}

/** M9: Detects upgrades that shuffle into deck on flip to Alter-Ego (Ice Slide) */
export function shouldShuffleOnFlipToAlterEgo(card?: CardData): boolean {
  if (!card || card.type_code !== "upgrade") return false;
  const en = stripHtmlKeepIcons(card.real_text || "");
  return /forced response:\s*after you (?:change|flip) (?:form|to alter-ego form),\s*shuffle this card into your deck/i.test(
    en
  );
}

export interface EventAutoEffect {
  kind: "attack" | "thwart";
  targetScope: "enemy" | "minion" | "villain" | "scheme" | "mainScheme" | "sideScheme";
  amount: number;
  isAttack: boolean;
  isThwart: boolean;
  overkill?: boolean;
  piercing?: boolean;
  ranged?: boolean;
  ignoresCrisis?: boolean;
  stunTarget?: boolean;
  confuseTarget?: boolean;
  bonusDraw?: number;
  requiresExhaustCardName?: string;
  onDefeatRemoveThreat?: number;
  onDefeatDraw?: number;
  note?: string;
}

/**
 * Detects targeted Attack (damage) and Thwart (threat removal) Event cards
 * (e.g. Swinging Web Kick 8 dmg, Uppercut 5 dmg, Photonic Blast 5 dmg, Haymaker 3 dmg,
 * Relentless Assault 5 dmg to minion, For Justice! 3/4 threat, Clear the Area 2 threat...)
 */
export function getEventAutoEffect(
  card?: CardData,
  paidResources?: { energy: number; physical: number; mental: number; wild: number }
): EventAutoEffect | null {
  if (!card || card.type_code !== "event") return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;

  // Skip pure interrupts / defense events / divided damage
  if (/\bInterrupt\b/i.test(en) && !/\bAction\b/i.test(en)) return null;
  if (/divided among/i.test(en)) return null;

  const hasRes = (r: "energy" | "physical" | "mental") =>
    Boolean(paidResources && (paidResources[r] > 0 || paidResources.wild > 0));

  const isAttack = /\(attack\)/i.test(en);
  const isThwart = /\(thwart\)/i.test(en);

  // Detect mandatory exhaust cost of a specific in-play card (e.g. "Exhaust Hawkeye's Bow → deal 6 damage...")
  let requiresExhaustCardName: string | undefined;
  const preArrow = en.includes("→") ? en.split("→")[0].trim() : "";
  const exhNamed = preArrow.match(/\b[Ee]xhaust\s+([A-Z][A-Za-z0-9' -]{2,32}?)(?:\s+and\b|\s*$)/);
  if (exhNamed) {
    const candidate = exhNamed[1].trim();
    if (!/^(?:your hero|your identity|an ally|a character|this card)$/i.test(candidate)) {
      requiresExhaustCardName = candidate;
    }
  }

  // 1. Targeted Damage Event (Attack)
  const dmgMatch = en.match(/deal (\d+) damage to (an enemy|a minion|the villain)\b/i);
  if (dmgMatch) {
    let amount = parseInt(dmgMatch[1], 10);
    const rawTarget = dmgMatch[2].toLowerCase();
    const targetScope: EventAutoEffect["targetScope"] =
      rawTarget === "a minion"
        ? "minion"
        : rawTarget === "the villain"
        ? "villain"
        : "enemy";

    let overkill = false;
    let piercing = false;
    let ranged = false;
    let stunTarget = false;
    let confuseTarget = false;
    let bonusDraw = 0;
    const notes: string[] = [];

    // Conditional resource upgrades (e.g. paid using [physical] / [energy] / [mental])
    const paidDmgUpgrade = en.match(
      /\((\d+) damage instead if you paid for this card using (?:a |an )?\[(energy|physical|mental)\]/i
    );
    if (paidDmgUpgrade) {
      const req = paidDmgUpgrade[2].toLowerCase() as "energy" | "physical" | "mental";
      if (hasRes(req)) {
        amount = parseInt(paidDmgUpgrade[1], 10);
        notes.push(`bonificat per recurs [${req}]`);
      }
    }

    if (/gains overkill/i.test(en)) {
      const condOverkill = en.match(/if you paid.*\[(physical|energy|mental)\].*gains overkill/i);
      if (!condOverkill) {
        overkill = true;
      } else {
        const req = condOverkill[1].toLowerCase() as "energy" | "physical" | "mental";
        if (hasRes(req)) {
          overkill = true;
          notes.push("Brutalitat activada");
        }
      }
    }
    if (/gains piercing/i.test(en)) {
      const condPierce = en.match(/if you paid.*\[(physical|energy|mental)\].*gains piercing/i);
      if (!condPierce || hasRes(condPierce[1].toLowerCase() as "energy" | "physical" | "mental")) {
        piercing = true;
      }
    }
    if (/gains ranged/i.test(en)) {
      ranged = true;
    }

    const condDraw = en.match(/if you paid.*\[(physical|energy|mental)\].*draw 1 card/i);
    if (condDraw && hasRes(condDraw[1].toLowerCase() as "energy" | "physical" | "mental")) {
      bonusDraw = 1;
      notes.push("+1 carta per recurs");
    }

    const condStun = en.match(/if you paid.*\[(physical|energy|mental)\].*stun that enemy/i);
    if (condStun) {
      if (hasRes(condStun[1].toLowerCase() as "energy" | "physical" | "mental")) {
        stunTarget = true;
        notes.push("Atordeix l'objectiu");
      }
    } else if (/and stun (?:that|it|the) enemy/i.test(en)) {
      stunTarget = true;
    }

    if (/and confuse (?:that|it|the) enemy/i.test(en)) {
      confuseTarget = true;
    }

    // Conditional "If that enemy is defeated by this attack, remove X threat from a scheme / draw X" (Stealth Strike, Chase Them Down, etc.)
    let onDefeatRemoveThreat: number | undefined;
    let onDefeatDraw: number | undefined;
    const defThw = en.match(
      /if (?:that enemy|this attack) (?:is defeated|defeats (?:that|an) enemy)[^.]*remove (\d+) threat from a scheme/i
    );
    if (defThw) onDefeatRemoveThreat = parseInt(defThw[1], 10);
    const defDraw = en.match(
      /if (?:that enemy|this attack) (?:is defeated|defeats (?:that|an) enemy)[^.]*draw (\d+) card/i
    );
    if (defDraw) onDefeatDraw = parseInt(defDraw[1], 10);

    // Drop Kick: if paid using ONLY [physical] resources -> stun + draw 1!
    if (
      /if you paid for this card using only \[physical\] resources,\s*stun that enemy and draw 1 card/i.test(en) &&
      paidResources &&
      paidResources.energy === 0 &&
      paidResources.mental === 0 &&
      (paidResources.physical > 0 || paidResources.wild > 0)
    ) {
      stunTarget = true;
      bonusDraw = Math.max(bonusDraw, 1);
      notes.push("Només ✊: Atordir + Robar 1!");
    }

    return {
      kind: "attack",
      targetScope,
      amount,
      isAttack,
      isThwart: false,
      overkill,
      piercing,
      ranged,
      stunTarget,
      confuseTarget,
      bonusDraw: bonusDraw || undefined,
      requiresExhaustCardName,
      onDefeatRemoveThreat,
      onDefeatDraw,
      note: notes.length > 0 ? notes.join(" · ") : undefined,
    };
  }

  // 1b. Onada C: Status / Control Attack Events (Pheromones, Concussive Blow, Tackle, Electric Arrow, Think Fast!, generic stun/confuse)
  if (card.code === "04036" || /stun and confuse (an enemy|a minion|the villain)/i.test(en)) {
    return {
      kind: "attack",
      targetScope: "enemy",
      amount: 0,
      isAttack,
      isThwart: false,
      stunTarget: true,
      confuseTarget: true,
      requiresExhaustCardName,
      note: "Atordeix i Confon l'objectiu",
    };
  }
  if (card.code === "05031") {
    // Concussive Blow: Confuse an enemy. If paid with [physical], deal 3 damage.
    const dmg = hasRes("physical") ? 3 : 0;
    return {
      kind: "attack",
      targetScope: "enemy",
      amount: dmg,
      isAttack: true,
      isThwart: false,
      confuseTarget: true,
      note: dmg > 0 ? "✊ Confon + 3 dany!" : "Confon l'objectiu (sense ✊)",
    };
  }
  if (card.code === "05015") {
    // Tackle: Stun an enemy. If paid with [physical], deal 3 damage.
    const dmg = hasRes("physical") ? 3 : 0;
    return {
      kind: "attack",
      targetScope: "enemy",
      amount: dmg,
      isAttack: true,
      isThwart: false,
      stunTarget: true,
      note: dmg > 0 ? "✊ Atordeix + 3 dany!" : "Atordeix l'objectiu (sense ✊)",
    };
  }
  if (card.code === "04007") {
    // Electric Arrow: Exhaust Hawkeye's Bow -> stun an enemy and deal 3 damage (5 if already stunned)
    return {
      kind: "attack",
      targetScope: "enemy",
      amount: 3,
      isAttack: true,
      isThwart: false,
      stunTarget: true,
      requiresExhaustCardName: "Hawkeye's Bow",
      note: "Fletxa elèctrica: Atordeix + 3 dany (5 si ja Atordit)",
    };
  }
  const stunOnly = en.match(/\bstun (an enemy|a minion|the villain)\b/i);
  if (stunOnly) {
    const rawT = stunOnly[1].toLowerCase();
    return {
      kind: "attack",
      targetScope: rawT === "a minion" ? "minion" : rawT === "the villain" ? "villain" : "enemy",
      amount: 0,
      isAttack,
      isThwart: false,
      stunTarget: true,
      requiresExhaustCardName,
      note: "Atordeix l'objectiu",
    };
  }
  const confuseOnly = en.match(/\bconfuse (an enemy|a minion|the villain)\b/i);
  if (confuseOnly && card.code !== "19031") {
    const rawT = confuseOnly[1].toLowerCase();
    return {
      kind: "attack",
      targetScope: rawT === "a minion" ? "minion" : rawT === "the villain" ? "villain" : "enemy",
      amount: 0,
      isAttack,
      isThwart: false,
      confuseTarget: true,
      requiresExhaustCardName,
      note: "Confon l'objectiu",
    };
  }

  // 2. Targeted Threat Removal Event (Thwart)
  const thwMatch = en.match(
    /remove (?:a total of )?(\d+) threat from (a scheme|the main scheme|a side scheme|among schemes)\b/i
  );
  if (thwMatch) {
    let amount = parseInt(thwMatch[1], 10);
    const rawTarget = thwMatch[2].toLowerCase();
    const targetScope: EventAutoEffect["targetScope"] =
      rawTarget === "the main scheme"
        ? "mainScheme"
        : rawTarget === "a side scheme"
        ? "sideScheme"
        : "scheme";

    const notes: string[] = [];
    const paidThwUpgrade = en.match(
      /\((\d+) threat instead if you paid for this card using (?:a |an )?\[(energy|physical|mental)\]/i
    );
    if (paidThwUpgrade) {
      const req = paidThwUpgrade[2].toLowerCase() as "energy" | "physical" | "mental";
      if (hasRes(req)) {
        amount = parseInt(paidThwUpgrade[1], 10);
        notes.push(`+1 amenaça per recurs [${req}]`);
      }
    }

    const ignoresCrisis = /ignoring (?:any )?crisis/i.test(en);

    return {
      kind: "thwart",
      targetScope,
      amount,
      isAttack: false,
      isThwart,
      ignoresCrisis,
      note: notes.length > 0 ? notes.join(" · ") : undefined,
    };
  }

  return null;
}

export function hasPerilKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bPeril\.|\bPeligro\./i.test(txt);
}

export function getHinderAmount(card: CardData | undefined, numPlayers: number): number {
  const txt = card?.real_text || card?.text || "";
  const m = txt.match(/\b(?:Hinder|Complicaci[oó]n)\s+(\d+)\s*(\[per_hero\]|icon-per_hero)?/i);
  if (!m) return 0;
  const base = parseInt(m[1], 10);
  return m[2] ? base * Math.max(1, numPlayers) : base;
}

export function getInciteValue(card?: CardData): number {
  const txt = card?.real_text || card?.text || "";
  const m = txt.match(/\b(?:Incite|Incitar)\s+(\d+)/i);
  return m ? parseInt(m[1], 10) : 0;
}

export function getHazardIconCount(card?: CardData): number {
  if (!card) return 0;
  const en = card.real_text || "";
  const es = card.text || "";
  const enMatches = (en.match(/\[hazard\]|icon-hazard|Hazard Icon/gi) || []).length;
  const esMatches = (es.match(/\[hazard\]|icon-hazard|icono de Riesgo/gi) || []).length;
  return Math.max(enMatches, esMatches);
}

export function getAmplifyIconCount(card?: CardData): number {
  if (!card) return 0;
  const en = card.real_text || "";
  const es = card.text || "";
  const enMatches = (en.match(/\[amplify\]|icon-amplify|Amplify Icon/gi) || []).length;
  const esMatches = (es.match(/\[amplify\]|icon-amplify|icono de Amplificaci/gi) || []).length;
  return Math.max(enMatches, esMatches);
}

export function getUsesCount(card?: CardData): number {
  const txt = card?.real_text || card?.text || "";
  const m = txt.match(/\b(?:Uses|Usos)\s*\(\s*(\d+)/i);
  if (m) return parseInt(m[1], 10);
  const m2 = txt.match(/enters play with (\d+) [^.]*?counters?/i);
  return m2 ? parseInt(m2[1], 10) : 0;
}

export function hasRestrictedKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bRestricted\.|\bRestringida\./i.test(txt);
}

export function getVictoryPoints(card?: CardData): number {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  const m = txt.match(/\b(?:Victory|Victoria)\s+(\d+)\./i);
  return m ? parseInt(m[1], 10) : 0;
}

export function hasVictoryKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\b(?:Victory|Victoria)\s+\d+\./i.test(txt);
}

export function isPermanentCard(card?: CardData): boolean {
  if (!card) return false;
  if (card.permanent) return true;
  const txt = `${card.real_text ?? ""} ${card.text ?? ""}`;
  return /\bPermanent\.|\bPermanente\./i.test(txt);
}

export function hasSetupKeyword(card?: CardData): boolean {
  if (!card) return false;
  if (card.type_code === "main_scheme" || card.type_code === "event") return false;
  const txt = `${card.real_text ?? ""} ${card.text ?? ""}`;
  return /\bSetup\.|\bInicio\./i.test(txt);
}

export function getTeamUpRequirements(card?: CardData): string[] | null {
  const txt = card?.real_text || "";
  const m = txt.match(/\bTeam-Up\s*\(([^)]+)\)/i);
  if (!m) return null;
  const parts = m[1]
    .split(/\s+and\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length >= 2 ? parts : null;
}

/**
 * Helper for Steady/Standard status counts (backwards compatible with boolean status).
 */
export function getStatusCount(
  status: { stunned: boolean; confused: boolean; stunnedCount?: number; confusedCount?: number },
  kind: "stunned" | "confused"
): number {
  const countField = kind === "stunned" ? status.stunnedCount : status.confusedCount;
  if (typeof countField === "number") return countField;
  return status[kind] ? 1 : 0;
}

export function isStatusEffective(
  status: { stunned: boolean; confused: boolean; stunnedCount?: number; confusedCount?: number },
  kind: "stunned" | "confused",
  isSteady: boolean
): boolean {
  const cnt = getStatusCount(status, kind);
  return isSteady ? cnt >= 2 : cnt >= 1;
}

// ============================================================================
// AUTOMATIC CARD ABILITY PARSERS (Resources, Cost Reductions, Stat Modifiers)
// ============================================================================

export interface CardStatModifiers {
  thwart: number;
  attack: number;
  defense: number;
  recover: number;
  maxHp: number;
  handSize: number;
  handSizeHeroOnly?: boolean;
  allyThwart: number;
  allyAttack: number;
  allyMaxHp: number;
  allyLimit: number;
}

export interface CardResourceAbility {
  resource: "energy" | "physical" | "mental" | "wild";
  amount: number;
  requiresExhaust: boolean;
  consumesUse: boolean;
  consumesIdentityCounter?: boolean;
  discardsSelf: boolean;
  selfDamage: number;
  oncePerRound: boolean;
  formOnly?: "hero" | "alter_ego";
  restrictionHint?: string;
  specialMode?: "top_discard" | "weather_deck";
  canTargetAnyPlayer?: boolean;
  targetTraitRequirement?: string;
}

export interface CardCostReductionAbility {
  amount: number;
  requiresExhaust: boolean;
  discardsSelf: boolean;
  dealsEncounterCard?: boolean;
  oncePerRound: boolean;
  formOnly?: "hero" | "alter_ego";
  hint?: string;
  canTargetAnyPlayer?: boolean;
  reducesToZero?: boolean;
}

function stripHtmlKeepIcons(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/<span[^>]*class="[^"]*icon-energy[^"]*"[^>]*><\/span>/gi, "[energy]")
    .replace(/<span[^>]*class="[^"]*icon-physical[^"]*"[^>]*><\/span>/gi, "[physical]")
    .replace(/<span[^>]*class="[^"]*icon-mental[^"]*"[^>]*><\/span>/gi, "[mental]")
    .replace(/<span[^>]*class="[^"]*icon-wild[^"]*"[^>]*><\/span>/gi, "[wild]")
    .replace(/<\/p>\s*<p>/gi, ". ")
    .replace(/<br\s*\/?>/gi, ". ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses unconditional passive stat bonuses (+THW, +ATK, +DEF, +REC, +HP, +hand size,
 * +ally limit, +ally stats) from any in-play card (upgrade, support, weather, etc.).
 */
export function getCardStatModifiers(card?: CardData): CardStatModifiers {
  const empty: CardStatModifiers = {
    thwart: 0,
    attack: 0,
    defense: 0,
    recover: 0,
    maxHp: 0,
    handSize: 0,
    allyThwart: 0,
    allyAttack: 0,
    allyMaxHp: 0,
    allyLimit: 0,
  };
  if (!card) return empty;
  if (!["upgrade", "support", "ally"].includes(card.type_code)) return empty;

  const en = stripHtmlKeepIcons(card.real_text || card.text);
  if (!en) return empty;

  // Ignore cards attached to enemies or to a single specific ally (not the hero)
  if (/attach to an? (?:minion|enemy|villain|ally)/i.test(en)) return empty;

  // Special case: Symbiote Suit ("+1 to each of its basic powers, +1 hand size, and +10 hit points")
  if (/\+1 to each of (?:its|your) basic powers/i.test(en)) {
    empty.thwart += 1;
    empty.attack += 1;
    empty.defense += 1;
    empty.recover += 1;
  }

  // Ally limit bonus (Triskelion, Avengers Tower, Utopia)
  const allyLimitMatch = en.match(/ally limit is increased by (\d+)/i);
  if (allyLimitMatch && !/\bif\b/i.test(en.slice(0, en.indexOf(allyLimitMatch[0])))) {
    empty.allyLimit += parseInt(allyLimitMatch[1], 10);
  }

  // Split into sentences and inspect only passive, non-triggered sentences
  const sentences = en.split(/(?<=[.!])\s+/);
  for (const s of sentences) {
    // Skip triggered / temporary / conditional sentences (except "While in hero form")
    if (/(?:Action|Interrupt|Response|Special|Resource):/i.test(s)) continue;
    if (/until the end of|for this (?:attack|thwart|defense|activation)/i.test(s)) continue;
    if (/\b(?:for each|if you|if all|if your|when you)\b/i.test(s)) continue;

    const isWhileHero = /\bwhile\s+(?:you are\s+)?in hero form\b/i.test(s);
    if (/\bwhile\b/i.test(s) && !isWhileHero) continue;

    // Ally-wide aura (Boot Camp, Team Training, Innate Inspiration)
    if (/(?:each ally you control|allies you control)\s+get/i.test(s)) {
      for (const m of s.matchAll(/([+-]\d+)\s*(THW|ATK)\b/g)) {
        const val = parseInt(m[1], 10);
        if (m[2] === "THW") empty.allyThwart += val;
        if (m[2] === "ATK") empty.allyAttack += val;
      }
      const hpM = s.match(/\+(\d+)\s*hit points?\b/i);
      if (hpM) empty.allyMaxHp += parseInt(hpM[1], 10);
      continue;
    }

    // For ally cards, only apply if it explicitly targets "your hero" / "you" (e.g. Helpful Bystander)
    if (card.type_code === "ally" && !/\b(?:your hero|your identity|you get)\b/i.test(s)) {
      continue;
    }

    // Hero / identity stat modifiers (+N or -N THW / ATK / DEF / REC)
    for (const m of s.matchAll(/([+-]\d+)\s*(THW|ATK|DEF|REC)\b/g)) {
      // Skip parenthetical conditional upgrades like "(+2 DEF if you have AERIAL)"
      const idx = m.index ?? 0;
      const before = s.slice(0, idx);
      if (/\([^)]*$/.test(before)) continue;
      const val = parseInt(m[1], 10);
      if (m[2] === "THW") empty.thwart += val;
      if (m[2] === "ATK") empty.attack += val;
      if (m[2] === "DEF") empty.defense += val;
      if (m[2] === "REC") empty.recover += val;
    }

    // Max Hit Points (+N hit points)
    const hpM = s.match(/\+(\d+)\s*hit points?\b/i);
    if (hpM && !/attached ally/i.test(s)) {
      empty.maxHp += parseInt(hpM[1], 10);
    }

    // Hand Size (+N hand size)
    const handM = s.match(/\+(\d+)\s*hand size\b/i);
    if (handM) {
      empty.handSize += parseInt(handM[1], 10);
      if (isWhileHero) empty.handSizeHeroOnly = true;
    }
  }

  return empty;
}

export function hasAnyStatModifiers(mods: CardStatModifiers): boolean {
  return (
    mods.thwart !== 0 ||
    mods.attack !== 0 ||
    mods.defense !== 0 ||
    mods.recover !== 0 ||
    mods.maxHp !== 0 ||
    mods.handSize !== 0 ||
    mods.allyThwart !== 0 ||
    mods.allyAttack !== 0 ||
    mods.allyMaxHp !== 0 ||
    mods.allyLimit !== 0
  );
}

/**
 * Parses Resource-generating abilities from identities (Peter Parker, Venom, Jubilee...)
 * and in-play supports/upgrades (Web-Shooter, Quincarrier, Super-Soldier Serum, X-Jet, etc.).
 */
export function getCardResourceAbility(card?: CardData): CardResourceAbility | null {
  if (!card) return null;
  if (!["hero", "alter_ego", "upgrade", "support", "ally"].includes(card.type_code)) {
    return null;
  }

  const en = stripHtmlKeepIcons(card.real_text || card.text);
  if (!en) return null;

  // Special case: Spider-Ham (30001a) - Each toon counter can be spent as a [wild] resource
  if (card.type_code === "hero" && /toon counter on spider-ham can be spent as if it were a \[wild\]/i.test(en)) {
    return {
      resource: "wild",
      amount: 1,
      requiresExhaust: false,
      consumesUse: false,
      consumesIdentityCounter: true,
      discardsSelf: false,
      selfDamage: 0,
      oncePerRound: false,
      formOnly: "hero",
      restrictionHint: "Gasta 1 comptador Toon",
    };
  }

  // Must have a Resource trigger or generate resource sentence
  const resIdx = en.search(/(?:Hero |Alter-Ego )?Resource:/i);
  if (resIdx === -1) return null;

  const clause = en.slice(resIdx);
  if (!/\bgenerat(?:e|es)\b/i.test(clause)) return null;

  // Ignore SP//dr Suit (requires choosing another Interface card) and Wonder Man Mr. Hollywood (overpay only)
  if (/exhaust an? \[\[Interface\]\]|overpay/i.test(clause)) return null;

  let formOnly: "hero" | "alter_ego" | undefined;
  if (/^Hero Resource:/i.test(clause)) formOnly = "hero";
  else if (/^Alter-Ego Resource:/i.test(clause)) formOnly = "alter_ego";
  else if (card.type_code === "hero") formOnly = "hero";
  else if (card.type_code === "alter_ego") formOnly = "alter_ego";

  const requiresExhaust = /\bexhaust\b/i.test(clause);
  const consumesUse =
    /remove 1 .*? counter/i.test(clause) && getUsesCount(card) > 0;
  const discardsSelf =
    /\bdiscard\s+(?:this card|Resourceful|Jet Belt)/i.test(clause) && !requiresExhaust;
  const dmgMatch = clause.match(/(?:take|deal)\s+(\d+)\s+damage/i);
  const selfDamage = dmgMatch ? parseInt(dmgMatch[1], 10) : 0;
  const oncePerRound = /limit once per (?:round|phase)/i.test(clause);

  // Special modes: Pepper Potts (top discard) and Storm's Crown (weather deck)
  if (/top card of your discard pile/i.test(clause)) {
    return {
      resource: "wild",
      amount: 1,
      requiresExhaust: true,
      consumesUse: false,
      discardsSelf: false,
      selfDamage: 0,
      oncePerRound,
      formOnly,
      specialMode: "top_discard",
      restrictionHint: "Recursos del descart superior",
    };
  }
  if (/printed on your \[\[Weather\]\]/i.test(clause)) {
    return {
      resource: "wild",
      amount: 1,
      requiresExhaust: true,
      consumesUse: false,
      discardsSelf: false,
      selfDamage: 0,
      oncePerRound,
      formOnly,
      specialMode: "weather_deck",
      restrictionHint: "Recurs del Clima actiu",
    };
  }

  // Extract generated resource type & count from the part after "generate"
  const afterGen = clause.slice(clause.search(/\bgenerat(?:e|es)\b/i));
  const firstSentence = afterGen.split(/[.!]/)[0] || afterGen;

  let resource: "energy" | "physical" | "mental" | "wild" = "wild";
  let amount = 1;
  const iconMatches = [...firstSentence.matchAll(/\[(energy|physical|mental|wild)\]/gi)];
  if (iconMatches.length > 0) {
    resource = iconMatches[0][1].toLowerCase() as "energy" | "physical" | "mental" | "wild";
    // Count consecutive identical icons like [wild][wild] (War Cry, Redirect Chi)
    const doubleMatch = firstSentence.match(
      /\[(energy|physical|mental|wild)\]\s*\[(energy|physical|mental|wild)\]/i
    );
    if (doubleMatch) amount = 2;
  } else {
    return null;
  }

  // Extract optional restriction hint ("for an Attack event", "for a Shield card", etc.)
  let restrictionHint: string | undefined;
  const forMatch = firstSentence.match(/\bfor\s+(?:an?\s+|your\s+)?([^.(]+)/i);
  if (forMatch) {
    restrictionHint = forMatch[1].replace(/\[\[|\]\]/g, "").trim();
  }

  // Detect multi-player resource generators (Milano, The X-Jet, Support Staff, American Sign Language)
  const canTargetAnyPlayer =
    /\b(?:for any player|for a player|by any player|choose a player)\b/i.test(firstSentence);
  let targetTraitRequirement: string | undefined;
  if (canTargetAnyPlayer) {
    const trMatch = firstSentence.match(/identity has the \[\[([^\]]+)\]\] trait/i);
    if (trMatch) targetTraitRequirement = trMatch[1].trim();
  }

  return {
    resource,
    amount,
    requiresExhaust,
    consumesUse,
    discardsSelf,
    selfDamage,
    oncePerRound,
    formOnly,
    restrictionHint,
    canTargetAnyPlayer: canTargetAnyPlayer || undefined,
    targetTraitRequirement,
  };
}

/**
 * Parses table/identity cost-reduction abilities (Helicarrier, Deft Focus, Steve Rogers,
 * Avengers Tower, Team-Building Exercise, Nakia Bahadir, Soup Kitchen, Recruitment Drive, etc.).
 */
export function getCardCostReductionAbility(card?: CardData): CardCostReductionAbility | null {
  if (!card) return null;
  if (!["hero", "alter_ego", "upgrade", "support"].includes(card.type_code)) return null;

  const en = stripHtmlKeepIcons(card.real_text || card.text);
  if (!en) return null;

  // Special case: Star-Lord (17001a) "What could go wrong?" -> deal 1 facedown encounter card to reduce cost by 3 (1/round)
  if (card.type_code === "hero" && /deal yourself 1 facedown encounter card.*reduce the cost to play that card by (\d+)/i.test(en)) {
    const m = en.match(/by (\d+)/i);
    return {
      amount: m ? parseInt(m[1], 10) : 3,
      requiresExhaust: false,
      discardsSelf: false,
      dealsEncounterCard: true,
      oncePerRound: true,
      formOnly: "hero",
      hint: "+1 carta d'encontre → -3 cost",
    };
  }

  // Exclude self-cost reducers ("Reduce the cost to play <this card>")
  if (
    !/(?:reduce|reducing)\s+(?:the\s+|its\s+)?(?:resource\s+)?cost\s+of/i.test(en) &&
    !/reducing its (?:resource )?cost by/i.test(en)
  ) {
    return null;
  }

  // Split sentences and also include the immediately preceding trigger sentence when split by "."
  // (e.g. Helicarrier: "Action: Exhaust Helicarrier → choose a player. Reduce the resource cost of the next card that player plays this phase by 1.")
  const sentences = en.split(/(?<=[.!])\s+/);
  const clauseIdx = sentences.findIndex(
    (s) =>
      /(?:reduce|reducing)\s+(?:the\s+|its\s+)?(?:resource\s+)?cost/i.test(s) &&
      !/cost to play/i.test(s)
  );
  if (clauseIdx === -1) return null;

  const clause = sentences[clauseIdx];
  const prevSentence = clauseIdx > 0 ? sentences[clauseIdx - 1] : "";
  const prevIsTriggerForClause =
    Boolean(prevSentence) &&
    /(?:Action|Interrupt|Response|Exhaust|Discard|choose a player)/i.test(prevSentence) &&
    !/^Max \d+|^Setup|^If each/i.test(prevSentence);
  const combined = prevIsTriggerForClause ? `${prevSentence} ${clause}` : clause;

  // Skip Star-Lord (requires dealing an encounter card)
  if (/deal yourself 1 facedown encounter/i.test(combined)) return null;

  const reducesToZero = /\bcost[^.]*?to 0\b/i.test(clause);
  const amtMatch = clause.match(/cost[^.]*?by (\d+)/i);
  const amount = reducesToZero ? 99 : amtMatch ? parseInt(amtMatch[1], 10) : 1;

  let formOnly: "hero" | "alter_ego" | undefined;
  if (/Hero Action:/i.test(combined)) formOnly = "hero";
  else if (/Alter-Ego Action:|Alter-ego form only/i.test(en)) formOnly = "alter_ego";
  else if (card.type_code === "hero") formOnly = "hero";
  else if (card.type_code === "alter_ego") formOnly = "alter_ego";

  const requiresExhaust = /\bexhaust\b/i.test(combined);
  const discardsSelf = /\bdiscard\b/i.test(combined) && !requiresExhaust;
  const oncePerRound =
    !requiresExhaust &&
    !discardsSelf &&
    (/first .*? each round|once per (?:round|phase)/i.test(combined) ||
      card.type_code === "alter_ego" ||
      card.type_code === "hero");

  // Detect abilities that let you choose a player or apply to any player's next card
  // (Helicarrier, Recruitment Drive, Steve Rogers, Avengers Tower, Soup Kitchen, Mission Team)
  const explicitlyChoosesPlayer = /\b(?:choose a player|that player|any player|another player)\b/i.test(
    combined
  );
  const appliesToNextPlayedByAnyone =
    /\b(?:first|next)\b[^.]*\bplayed\b/i.test(clause) &&
    !/\byou play\b|\bfrom your hand\b/i.test(clause);
  const canTargetAnyPlayer = explicitlyChoosesPlayer || appliesToNextPlayedByAnyone;

  let hint = "Següent carta";
  if (reducesToZero && /ally/i.test(clause)) hint = "Següent Aliat (cost 0)";
  else if (/ally or support/i.test(clause)) hint = "Següent Aliat/Suport";
  else if (/ally/i.test(clause)) hint = "Següent Aliat";
  else if (/superpower/i.test(clause)) hint = "Superpoder";
  else if (/S\.H\.I\.E\.L\.D\./i.test(clause)) hint = "Carta S.H.I.E.L.D.";
  else if (/trait in common|shares a trait/i.test(combined)) hint = "Tret comú";
  else if (/identity-specific/i.test(clause)) hint = "Carta d'Heroi";
  else if (/aerial/i.test(clause)) hint = "Esdeveniment Aeri";
  else if (/event/i.test(clause)) hint = "Següent Esdeveniment";

  return {
    amount,
    requiresExhaust,
    discardsSelf,
    oncePerRound,
    formOnly,
    hint,
    canTargetAnyPlayer: canTargetAnyPlayer || undefined,
    reducesToZero: reducesToZero || undefined,
  };
}

/**
 * Detects event cards whose main action reduces the cost of the next card/ally played this phase
 * (e.g. "Welcome Aboard" -2 next ally, Sure Gamble -3 next card).
 */
export function getEventCostReductionInfo(card?: CardData): {
  amount: number;
  hint: string;
  canTargetAnyPlayer: boolean;
} | null {
  if (!card || card.type_code !== "event") return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;
  const m = en.match(
    /reduce the (?:resource )?cost of the next (ally|card) played this phase by (\d+)/i
  );
  if (!m) return null;
  return {
    amount: parseInt(m[2], 10),
    hint: m[1].toLowerCase() === "ally" ? "Següent Aliat" : "Següent carta",
    canTargetAnyPlayer: true,
  };
}

/**
 * Detects upgrades/supports with "Play under any player's control." (42 cards:
 * Combat Training, Heroic Intuition, Armored Vest, Endurance, Down Time, Martial Prowess,
 * Sense of Justice, Nerves of Steel, Unflappable, Electrostatic Armor, Crew Quarters, etc.).
 */
export function canPlayUnderAnyPlayersControl(card?: CardData): boolean {
  if (!card || !["upgrade", "support"].includes(card.type_code)) return false;
  const en = stripHtmlKeepIcons(card.real_text || "");
  return /play under any player'?s control/i.test(en);
}

export interface CardDrawAbility {
  amount: number;
  requiresExhaust: boolean;
  oncePerRound: boolean;
  formOnly?: "hero" | "alter_ego";
  canTargetAnyPlayer: boolean;
  healSelf?: number;
}

/**
 * Detects table/identity "draw card" action abilities targeting a chosen player
 * (Avengers Mansion, Carol Danvers Commander, Mission Team B, Kurt's Chapel)
 * OR self-draw supports (The Golden City +2, Steve's Apartment +1 & heal 1, etc.).
 */
export function getCardDrawAbility(card?: CardData): CardDrawAbility | null {
  if (!card || !["hero", "alter_ego", "support", "upgrade"].includes(card.type_code)) return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;

  // Match "Action: Exhaust ... -> choose a player. That player draws 1 card." or "Action: Choose a player to draw 1 card."
  const isTargetDraw =
    /(?:Action|Response):[^.]*(?:choose a player)[^.]*(?:draws? (\d+) card|to draw (\d+) card)/i.test(
      en
    ) ||
    /Action:[^.]*choose a player\.\s*that player draws? (\d+) card/i.test(en);

  // Also match simple self-draw Support actions without discard/resource/damage cost (The Golden City, Steve's Apartment, etc.)
  const isSimpleSelfSupportDraw =
    card.type_code === "support" &&
    /(?:Hero |Alter-Ego )?Action:\s*Exhaust [^→.]+→\s*draw (\d+) cards?/i.test(en) &&
    !/discard|spend|remove \d+|take \d+ damage/i.test(en.split("→")[0] || "");

  if (!isTargetDraw && !isSimpleSelfSupportDraw) return null;

  const amtMatch = en.match(/(?:draws?|to draw) (\d+) card/i);
  const amount = amtMatch ? parseInt(amtMatch[1], 10) : 1;

  let formOnly: "hero" | "alter_ego" | undefined;
  if (/Hero Action:/i.test(en) || card.type_code === "hero") formOnly = "hero";
  else if (/Alter-Ego (?:Action|Response):/i.test(en) || card.type_code === "alter_ego") {
    formOnly = "alter_ego";
  }

  const requiresExhaust = /\bexhaust\b/i.test(en);
  const oncePerRound =
    !requiresExhaust &&
    (/limit once per round/i.test(en) || card.type_code === "alter_ego" || card.type_code === "hero");

  const healAfter = en.match(/draw \d+ cards? and heal (\d+) damage/i);
  const healSelf = healAfter ? parseInt(healAfter[1], 10) : undefined;

  return {
    amount,
    requiresExhaust,
    oncePerRound,
    formOnly,
    canTargetAnyPlayer: isTargetDraw,
    healSelf,
  };
}

export interface CardHealAbility {
  amount: number;
  requiresExhaust: boolean;
  consumesUse: boolean;
  formOnly?: "hero" | "alter_ego";
  canTargetAnyPlayer: boolean;
  allowAllies: boolean;
  alterEgoOnly?: boolean;
  specificCharacter?: string;
}

/**
 * Detects table heal abilities (Med Team, Crew Quarters, Aunt May, Cargo Hold, etc.).
 */
export function getCardHealAbility(card?: CardData): CardHealAbility | null {
  if (!card || !["support", "upgrade"].includes(card.type_code)) return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;

  const m = en.match(
    /(?:Action):[^.]*heal (\d+) damage from (any friendly character|any character|a friendly character|an alter-ego|an identity|a hero|peter parker|your identity|your hero)/i
  );
  if (!m) return null;

  const amount = parseInt(m[1], 10);
  const targetStr = m[2].toLowerCase();

  let formOnly: "hero" | "alter_ego" | undefined;
  if (/Hero Action:/i.test(en)) formOnly = "hero";
  else if (/Alter-Ego Action:/i.test(en)) formOnly = "alter_ego";

  const requiresExhaust = /\bexhaust\b/i.test(en);
  const consumesUse = /\bremove 1\b[^.]*\bcounter/i.test(en);

  const isAnyFriendly =
    targetStr === "any friendly character" ||
    targetStr === "any character" ||
    targetStr === "a friendly character";
  const isAnyIdentity = targetStr === "an identity" || targetStr === "a hero";
  const isAlterEgo = targetStr === "an alter-ego";

  return {
    amount,
    requiresExhaust,
    consumesUse,
    formOnly,
    canTargetAnyPlayer: isAnyFriendly || isAnyIdentity || isAlterEgo,
    allowAllies: isAnyFriendly,
    alterEgoOnly: isAlterEgo || undefined,
    specificCharacter: targetStr === "peter parker" ? "Peter Parker" : undefined,
  };
}

/**
 * Detects targeted Heal event cards (e.g. First Aid, Second Wind with [mental] bonus).
 */
export function getEventHealInfo(
  card?: CardData,
  paidResources?: { energy: number; physical: number; mental: number; wild: number }
): {
  amount: number;
  canTargetAnyPlayer: boolean;
  allowAllies: boolean;
} | null {
  if (!card || card.type_code !== "event") return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;
  // Skip multi-choice or attack-linked heals
  if (/choose one|choose:|deal \d+ damage/i.test(en)) return null;
  const m = en.match(
    /heal (\d+) damage from (any character|any friendly character|a friendly character|an identity|a hero)/i
  );
  if (!m) return null;
  let amount = parseInt(m[1], 10);
  const paidBonus = en.match(
    /\((\d+) damage instead if you paid for this card using (?:a |an )?\[(energy|physical|mental)\]/i
  );
  if (paidBonus && paidResources) {
    const req = paidBonus[2].toLowerCase() as "energy" | "physical" | "mental";
    if (paidResources[req] > 0 || paidResources.wild > 0) {
      amount = parseInt(paidBonus[1], 10);
    }
  }
  const targetStr = m[2].toLowerCase();
  return {
    amount,
    canTargetAnyPlayer: true,
    allowAllies: targetStr.includes("character"),
  };
}

/**
 * BUG #8: Detects explicit resource Requirements on player cards
 * (e.g. "Requirement ([energy])", "Requirement ([mental][mental])", "Requirement ([physical])").
 */
export function getCardResourceRequirement(
  card?: CardData
): { energy: number; physical: number; mental: number } | null {
  if (!card) return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  const m = en.match(/Requirement\s*\(([^)]+)\)/i);
  if (!m) return null;
  const inside = m[1];
  const energy = (inside.match(/\[energy\]/gi) || []).length;
  const physical = (inside.match(/\[physical\]/gi) || []).length;
  const mental = (inside.match(/\[mental\]/gi) || []).length;
  if (energy + physical + mental === 0) return null;
  return { energy, physical, mental };
}

/**
 * BUG #8: Detects identity trait prerequisites on player cards
 * (e.g. "Play only if your identity has the [[Avenger]] trait", "Play only if your hero has the [[PSIONIC]] trait").
 */
export function getCardTraitRequirement(card?: CardData): string[] | null {
  if (!card) return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  const m = en.match(
    /Play only if your (?:identity|hero) has the ([^.]+?) trait/i
  );
  if (!m) return null;
  const traits = [...m[1].matchAll(/\[\[([^\]]+)\]\]/g)].map((x) => x[1].trim());
  return traits.length > 0 ? traits : null;
}

export interface PlayerAoeAbility {
  amount: number;
  requiresExhaust: boolean;
  consumesUse: boolean;
  formOnly?: "hero" | "alter_ego";
  ranged?: boolean;
  discardToughFirst?: boolean;
}

/**
 * Detects cards that say "choose a player -> deal X damage to the villain and each minion engaged with that player"
 * (Explosive Arrow, Spray Fire, Blast of Wind, Bombs Away, Rocket Launcher, The Bellerophon...).
 */
export function getPlayerAoeDamageInfo(card?: CardData): PlayerAoeAbility | null {
  if (!card || !["event", "support", "upgrade"].includes(card.type_code)) return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;
  if (/special:|choose one/i.test(en)) return null;

  const m = en.match(
    /choose a player[^.]*(?:deal (\d+) damage to the villain and (?:to )?each (?:minion|enemy) engaged with that player)/i
  );
  if (!m) return null;

  let formOnly: "hero" | "alter_ego" | undefined;
  if (/Hero Action/i.test(en)) formOnly = "hero";
  else if (/Alter-Ego Action/i.test(en)) formOnly = "alter_ego";

  return {
    amount: parseInt(m[1], 10),
    requiresExhaust: card.type_code !== "event" && /\bexhaust\b/i.test(en),
    consumesUse: card.type_code !== "event" && /\bremove 1\b[^.]*\bcounter/i.test(en),
    formOnly,
    ranged: /gains ranged/i.test(en) || undefined,
    discardToughFirst: /discarding all tough status cards/i.test(en) || undefined,
  };
}

export type FormChangeResponseEffect =
  | { kind: "damage_enemy"; amount: number }
  | { kind: "remove_threat"; amount: number }
  | { kind: "heal_self"; amount: number }
  | { kind: "tough_self" };

/**
 * Detects identity "After you change to this form" responses
 * (She-Hulk 2 dmg to an enemy, Ant-Man Tiny -1 threat, Ant-Man Giant 1 dmg, Scott Lang heal 1, Colossus tough).
 */
export function getFormChangeResponseEffect(card?: CardData): FormChangeResponseEffect | null {
  if (!card || !["hero", "alter_ego"].includes(card.type_code)) return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en || !/after you change to this form/i.test(en)) return null;

  const afterClause = en.slice(en.search(/after you change to this form/i)).split(/[.!]/)[0] || "";
  const dmgMatch = afterClause.match(/deal (\d+) damage to an enemy/i);
  if (dmgMatch) return { kind: "damage_enemy", amount: parseInt(dmgMatch[1], 10) };

  const thwMatch = afterClause.match(/remove (\d+) threat from a scheme/i);
  if (thwMatch) return { kind: "remove_threat", amount: parseInt(thwMatch[1], 10) };

  const healMatch = afterClause.match(/heal (\d+) damage from/i);
  if (healMatch && !/for each/i.test(afterClause)) {
    return { kind: "heal_self", amount: parseInt(healMatch[1], 10) };
  }

  if (/give [^.]*a tough status card/i.test(afterClause)) {
    return { kind: "tough_self" };
  }

  return null;
}

/**
 * Detects unconditional targeted "After <Ally> enters play" responses
 * (Mockingbird stun an enemy, Dazzler confuse an enemy, Agent 13 -2 threat,
 * Valkyrie 2/3 dmg to a minion, Marrow 2 dmg to an enemy, Spider-Woman 52033 1 dmg).
 */
export function getAllyEntersPlayAutoEffect(
  card?: CardData,
  paidResources?: { energy: number; physical: number; mental: number; wild: number }
): {
  kind: "attack" | "thwart";
  targetScope: "enemy" | "minion" | "scheme";
  amount: number;
  stunTarget?: boolean;
  confuseTarget?: boolean;
  note?: string;
} | null {
  if (!card || card.type_code !== "ally") return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en || !/after [^.]*enters play/i.test(en)) return null;

  // Skip multi-choice or conditional-form/discard allies (Nick Fury, Professor X, Wasp, Lockheed, Captain Marvel, Bob)
  if (/choose one|discard the top|if you are in| or remove /i.test(en)) return null;

  const afterClause = en.slice(en.search(/after [^.]*enters play/i)).split(/[.!]/)[0] || "";
  const hasRes = (r: "energy" | "physical" | "mental") =>
    Boolean(paidResources && (paidResources[r] > 0 || paidResources.wild > 0));

  if (/\bstun an enemy\b/i.test(afterClause)) {
    return { kind: "attack", targetScope: "enemy", amount: 0, stunTarget: true };
  }
  if (/\bconfuse an enemy\b/i.test(afterClause)) {
    return { kind: "attack", targetScope: "enemy", amount: 0, confuseTarget: true };
  }

  const dmgMatch = afterClause.match(/deal (\d+) damage to (an enemy|a minion)\b/i);
  if (dmgMatch && !/for each/i.test(afterClause)) {
    let amount = parseInt(dmgMatch[1], 10);
    let note: string | undefined;
    const paidUp = afterClause.match(
      /\((\d+) damage instead if you paid for this card using (?:a |an )?\[(energy|physical|mental)\]/i
    );
    if (paidUp) {
      const req = paidUp[2].toLowerCase() as "energy" | "physical" | "mental";
      if (hasRes(req)) {
        amount = parseInt(paidUp[1], 10);
        note = `bonificat per recurs [${req}]`;
      }
    }
    return {
      kind: "attack",
      targetScope: dmgMatch[2].toLowerCase() === "a minion" ? "minion" : "enemy",
      amount,
      note,
    };
  }

  const thwMatch = afterClause.match(/remove (\d+) threat from a scheme\b/i);
  if (thwMatch && !/for each/i.test(afterClause)) {
    return { kind: "thwart", targetScope: "scheme", amount: parseInt(thwMatch[1], 10) };
  }

  return null;
}

export interface EventReadyHeroInfo {
  readiesHero: boolean;
  readiesWeaponUpgrades?: boolean;
  healSelf?: number;
  removeMainThreat?: number;
  bonusDraw?: number;
  requiresPhysicalResource?: boolean;
  note?: string;
}

/**
 * Detects event cards that ready your hero/identity when played
 * (One-Two Punch, Always Be Running, Unstoppable Force, Ever Vigilant, Run and Gun,
 * What Doesn't Kill Me, Limitless Stamina, Shadowcat Surprise, Stepping Disc, Army of One,
 * Daring Escape, "Fight Me, Coward!", Breakthrough, Son of Zeus, etc.).
 */
export function getEventReadyHeroInfo(
  card?: CardData,
  paidResources?: { energy: number; physical: number; mental: number; wild: number }
): EventReadyHeroInfo | null {
  if (!card || card.type_code !== "event") return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;

  // Exclude conditional interrupts ("If you take no damage... ready your hero", "If this attack defeats...")
  if (/\bInterrupt\b/i.test(en) && !/\bAction\b/i.test(en)) return null;
  if (/if you take no damage|if this attack defeats|if that attack still deals/i.test(en)) return null;
  // Exclude choice-only ready events ("Choose: ... Ready your hero")
  if (/choose:\s*•/i.test(en)) return null;

  const readyMatch = en.match(
    /\bready (?:your hero|your identity|she-hulk|hulk|quicksilver|venom|hercules|iron man|spider-man|captain america|ms\. marvel|black panther|thor|wolverine|storm|colossus|gamora|drax|ghost-spider|a friendly character)\b/i
  );
  if (!readyMatch) return null;

  const hasRes = (r: "energy" | "physical" | "mental") =>
    Boolean(paidResources && (paidResources[r] > 0 || paidResources.wild > 0));

  // Double Life: only readies if paid with [physical]
  if (/if you paid for this card using a \[physical\] resource,\s*ready your identity/i.test(en)) {
    if (!hasRes("physical")) return null;
  }

  const readiesWeaponUpgrades = /ready [^.]*and each \[\[weapon\]\] upgrade/i.test(en);
  const healMatch = en.match(/heal (\d+) damage from your hero/i);
  const mainThwMatch = en.match(/remove (\d+) threat from the main scheme/i);

  let bonusDraw = 0;
  if (/ready your hero and draw 1 card|ready a friendly character\.\s*draw 1 card/i.test(en)) {
    bonusDraw = 1;
  } else if (/if you paid for this card using (?:a |only )?\[physical\] resources?,\s*draw 1 card/i.test(en)) {
    if (hasRes("physical")) bonusDraw = 1;
  }

  return {
    readiesHero: true,
    readiesWeaponUpgrades: readiesWeaponUpgrades || undefined,
    healSelf: healMatch ? parseInt(healMatch[1], 10) : undefined,
    removeMainThreat: mainThwMatch ? parseInt(mainThwMatch[1], 10) : undefined,
    bonusDraw: bonusDraw || undefined,
  };
}

export interface CardReadyHeroAbility {
  requiresExhaust: boolean;
  discardsSelf: boolean;
  selfDamage: number;
  healSelf: number;
  formOnly?: "hero" | "alter_ego";
}

/**
 * Detects in-play upgrades/supports with an active Action to ready your hero/identity
 * (Arc Reactor, Host Spider, Storm's Cape, Techno-Organic Wings, Propulsion Gauntlet, Adrenal Stims, Stand Alone).
 */
export function getCardReadyHeroAbility(card?: CardData): CardReadyHeroAbility | null {
  if (!card || !["upgrade", "support"].includes(card.type_code)) return null;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return null;

  // Exclude passive/triggered-only discards (Indomitable, Ready to Rumble, Battle Fury, Justice Served, Anticipation)
  if (!/\b(?:Hero )?Action\b/i.test(en)) return null;
  // Exclude spend-resource actions (Tenacity, Stick-To-Itiveness, Ferocious Attack)
  if (/spend (?:a|\d+) /i.test(en)) return null;

  const hasReady =
    /\bready (?:your hero|your identity|iron man|doctor strange|sp\/\/dr suit|storm|angel|hercules)\b/i.test(
      en
    );
  if (!hasReady) return null;

  const requiresExhaust = /\bexhaust\b/i.test(en);
  const discardsSelf = /\bdiscard this card\b/i.test(en) && !requiresExhaust;
  if (!requiresExhaust && !discardsSelf) return null;

  const selfDmgMatch = en.match(/take (\d+) (?:indirect )?damage/i);
  const healMatch = en.match(/heal (\d+) damage/i);

  return {
    requiresExhaust,
    discardsSelf,
    selfDamage: selfDmgMatch ? parseInt(selfDmgMatch[1], 10) : 0,
    healSelf: healMatch ? parseInt(healMatch[1], 10) : 0,
    formOnly: /Hero Action/i.test(en) ? "hero" : undefined,
  };
}

export interface IdentityCounterMeta {
  label: string;
  icon: string;
  max?: number;
}

/**
 * Returns counter metadata for Hero/Alter-Ego identities that hold counters directly on the identity card.
 */
export function getIdentityCounterMeta(heroCode: string): IdentityCounterMeta | null {
  switch (heroCode) {
    case "16001a":
    case "16001b":
      return { label: "Creixement", icon: "🌱", max: 10 };
    case "19001a":
    case "19001b":
      return { label: "Venjança", icon: "💢", max: 3 };
    case "23001a":
    case "23001b":
      return { label: "Munició", icon: "🔫" };
    case "29001a":
    case "29001b":
    case "29002a":
    case "29002b":
    case "29003a":
    case "29003b":
      return { label: "Progrés", icon: "⚙️" };
    case "30001a":
    case "30001b":
      return { label: "Toon", icon: "🐷" };
    case "37001a":
    case "37001b":
      return { label: "Càrrega", icon: "🃏" };
    case "64001a":
    case "64001b":
      return { label: "Chi", icon: "🐉" };
    default:
      return null;
  }
}

export interface IdentityActiveAbility {
  id: string;
  label: string;
  tooltip: string;
  limit: "round" | "phase" | "none";
  requiresExhaust?: boolean;
  tone?: "sky" | "amber" | "emerald" | "rose" | "purple";
}

/**
 * Catalog of all active Hero & Alter-Ego identity abilities (Groups 2 & 3)
 * rendered as interactive comic buttons on the player's identity panel.
 */
export function getIdentityActiveAbilities(card?: CardData): IdentityActiveAbility[] {
  if (!card || !["hero", "alter_ego"].includes(card.type_code)) return [];
  const code = card.code;
  const list: IdentityActiveAbility[] = [];

  switch (code) {
    // --- GROUP 2A: PEEK TOP ---
    case "04031b": // Jessica Drew (Spider-Woman AE)
      list.push({
        id: "jessica_drew_peek",
        label: "👁️ Mirar Top Maço",
        tooltip: "Acció (1/ronda): Mira la carta superior de qualsevol maço.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "01029b": // Tony Stark (Iron Man AE)
      list.push({
        id: "tony_stark_futurist",
        label: "🔍 Futurista (3→1)",
        tooltip: "Acció (1/ronda): Mira les 3 superiors del teu maço; afegeix-ne 1 a la mà i descarta la resta.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "18001b": // Gamora AE
      list.push({
        id: "gamora_ae_peek",
        label: "👁️ Mirar Top (Atac/Int)",
        tooltip: "Acció (1/ronda): Mira la carta superior del teu maço. Si és un esdeveniment d'Atac o Intervenció, roba-la.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "37001b": // Remy LeBeau (Gambit AE)
      list.push({
        id: "gambit_ae_thief",
        label: "🃏 Lladre (Top 2 Encontres)",
        tooltip: "Acció (intervenció): Esgota → mira les 2 superiors del maço d'encontres, descarta'n 1 i treu tanta amenaça com icones d'impuls.",
        limit: "none",
        requiresExhaust: true,
        tone: "purple",
      });
      break;

    // --- GROUP 2B: SEARCH DECK / DISCARD ---
    case "04001b": // Clint Barton (Hawkeye AE)
      list.push({
        id: "clint_search_bow",
        label: "🏹 Cercar Arc (1 rec)",
        tooltip: "Acció (1/fase): Gasta 1 recurs → cerca Hawkeye's Bow al maço/descart i afegeix-lo a la mà.",
        limit: "phase",
        tone: "amber",
      });
      break;
    case "06001b": // Odinson (Thor AE)
      list.push({
        id: "odinson_search_mjolnir",
        label: "🔨 Cercar Mjolnir",
        tooltip: "Acció (1/ronda): Cerca Mjolnir al maço o descart i afegeix-lo a la mà.",
        limit: "round",
        tone: "amber",
      });
      break;
    case "28001b": // Sam Alexander (Nova AE)
      list.push({
        id: "sam_search_helmet",
        label: "🪖 Cercar Casc (1 rec)",
        tooltip: "Acció: Gasta 1 recurs → cerca Supernova Helmet (a la mà, o en joc si pagat amb comodí).",
        limit: "none",
        tone: "amber",
      });
      break;
    case "33001b": // Scott Summers (Cyclops AE)
      list.push({
        id: "scott_search_tactic",
        label: "📋 Cercar Tàctica",
        tooltip: "Acció (1/ronda): Cerca una millora Tàctica al teu maço i afegeix-la a la mà.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "44001b": // Wade Wilson (Deadpool AE)
      list.push({
        id: "wade_search_event",
        label: "🌮 Cercar Esdeveniment (Desc 1)",
        tooltip: "Acció (1/ronda): Descarta 1 carta de la mà → cerca un esdeveniment de Deadpool al maço.",
        limit: "round",
        tone: "rose",
      });
      break;
    case "47001b": // Jubilation Lee (Jubilee AE)
      list.push({
        id: "jubilee_search_shopping",
        label: "🛍️ Cercar Shopping Spree",
        tooltip: "Acció (1/fase): Cerca Shopping Spree al maço i posa'l en joc.",
        limit: "phase",
        tone: "purple",
      });
      break;
    case "48001a": // Nightcrawler Hero
      list.push({
        id: "nightcrawler_return_bamf",
        label: "💨 Recuperar Bamf! (1 rec)",
        tooltip: "Acció (1/fase): Gasta 1 recurs → retorna Bamf! del descart a la mà.",
        limit: "phase",
        tone: "purple",
      });
      break;
    case "48001b": // Kurt Wagner AE
      list.push({
        id: "kurt_search_bamf",
        label: "💨 Cercar Bamf!",
        tooltip: "Acció (1/ronda): Cerca Bamf! al maço i afegeix-lo a la mà.",
        limit: "round",
        tone: "purple",
      });
      break;
    case "50001b": // Maria Hill AE
      list.push({
        id: "maria_hill_search_shield",
        label: "🔍 Cercar Suport SHIELD",
        tooltip: "Acció: Esgota Maria Hill → cerca un suport S.H.I.E.L.D. al maço i afegeix-lo a la mà.",
        limit: "none",
        requiresExhaust: true,
        tone: "sky",
      });
      break;
    case "51001b": // Shuri AE
      list.push({
        id: "shuri_search_upgrade",
        label: "🔬 Cercar Millora (-2 cost)",
        tooltip: "Acció (1/ronda): Esgota Shuri → cerca una millora Black Panther o Tech al maço (cost -2).",
        limit: "round",
        requiresExhaust: true,
        tone: "purple",
      });
      break;
    case "53001b": // Sam Wilson (Falcon AE)
      list.push({
        id: "sam_wilson_search_bird",
        label: "🦅 Cercar Ocell (Desc 1)",
        tooltip: "Acció (1/ronda): Descarta 1 carta de la mà → cerca una carta Bird al maço/descart.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "54001b": // Bucky Barnes (Winter Soldier AE)
      list.push({
        id: "bucky_search_arm",
        label: "🦾 Cercar Braç (1 rec)",
        tooltip: "Acció: Gasta 1 recurs → cerca Cybernetic Arm al maço/descart i posa'l en joc.",
        limit: "none",
        tone: "amber",
      });
      break;
    case "56001b": // Greer Nelson (Tigra AE)
      list.push({
        id: "tigra_search_hunted",
        label: "🐯 Cercar Hunted",
        tooltip: "Acció (1/ronda): Cerca Hunted al maço/descart i afegeix-lo a la mà.",
        limit: "round",
        tone: "amber",
      });
      break;
    case "56029b": // Teddy Altman (Hulkling AE)
      list.push({
        id: "hulkling_search_shapeshift",
        label: "🟢 Cercar Shapeshift",
        tooltip: "Acció (1/ronda): Cerca una millora Shapeshift al maço/descart i afegeix-la a la mà.",
        limit: "round",
        tone: "emerald",
      });
      break;
    case "62001b": // Luke Cage AE
      list.push({
        id: "luke_search_burstein",
        label: "💪 Cercar Burstein Process",
        tooltip: "Acció (1/fase): Cerca Burstein Process al maço/descart i afegeix-lo a la mà.",
        limit: "phase",
        tone: "amber",
      });
      break;
    case "64001b": // Danny Rand (Iron Fist AE)
      list.push({
        id: "danny_search_technique",
        label: "🐉 Cercar Tècnica → En joc",
        tooltip: "Acció (1/fase): Cerca una carta Technique al maço/descart i posa-la en joc.",
        limit: "phase",
        tone: "emerald",
      });
      break;

    // --- GROUP 2C: MILL UNTIL FIND ---
    case "05001b": // Kamala Khan (Ms. Marvel AE)
      list.push({
        id: "kamala_teen_spirit",
        label: "⚡ Buscar Ms. Marvel (Descart)",
        tooltip: "Acció (1/ronda): Descarta cartes del maço fins trobar una carta de Ms. Marvel i afegeix-la a la mà.",
        limit: "round",
        tone: "amber",
      });
      break;
    case "49001a": // Magneto Hero
      list.push({
        id: "magneto_magnetic_pull",
        label: "🧲 Atracció Magnètica",
        tooltip: "Acció (1/ronda): Descarta cartes del maço fins trobar una carta Magnetic i afegeix-la a la mà.",
        limit: "round",
        tone: "purple",
      });
      break;

    // --- GROUP 2D: RECYCLE DISCARD ---
    case "13001b": // Nadia Van Dyne (Wasp AE)
      list.push({
        id: "nadia_recycle_mental",
        label: "🧠 Reciclar fins 2 [mental]",
        tooltip: "Acció (1/ronda): Barreja fins a 2 cartes amb recurs mental del descart al maço.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "23001b": // James Rhodes (War Machine AE)
      list.push({
        id: "rhodes_recycle_wm",
        label: "🔄 Reciclar War Machine",
        tooltip: "Acció (1/fase): Barreja 1 carta de War Machine del descart al maço.",
        limit: "phase",
        tone: "sky",
      });
      break;
    case "27001b": // Gwen Stacy (Ghost-Spider AE)
      list.push({
        id: "gwen_ticket_or_george",
        label: "🕸️ Ticket / George Stacy",
        tooltip: "Acció (1/ronda): Barreja Ticket to the Multiverse del descart al maço O prepara George Stacy.",
        limit: "round",
        tone: "purple",
      });
      break;
    case "41001b": // Betsy Braddock (Psylocke AE)
      list.push({
        id: "betsy_recycle_psionic",
        label: "🔮 Reciclar Psíquic",
        tooltip: "Acció: Esgota 1 millora Psi-Energy → barreja 1 carta Psionic del descart al maço.",
        limit: "none",
        tone: "purple",
      });
      break;
    case "43001b": // Laura Kinney (X-23 AE)
      list.push({
        id: "laura_recycle_draw",
        label: "🐾 Reciclar Honey/Sisterly → +1",
        tooltip: "Acció (1/ronda): Barreja Honey Badger o Sisterly Bond del descart al maço → roba 1 carta.",
        limit: "round",
        tone: "amber",
      });
      break;

    // --- GROUP 2E: HAND CYCLE / SWAP / DRAW ---
    case "10001b": // Bruce Banner (Hulk AE)
      list.push({
        id: "bruce_research",
        label: "🧪 Roba 1, Descarta 1",
        tooltip: "Acció (1/ronda): Roba 1 carta i després descarta 1 carta de la mà.",
        limit: "round",
        tone: "emerald",
      });
      break;
    case "14001b": // Pietro Maximoff (Quicksilver AE)
    case "15001b": // Wanda Maximoff (Scarlet Witch AE)
      list.push({
        id: "maximoff_siblings",
        label: "👯 Germans (Desc 2 → Roba 2/3)",
        tooltip: "Acció (1/ronda): Descarta 2 cartes de la mà → roba 2 (o 3 si l'altre germà és en joc).",
        limit: "round",
        tone: "sky",
      });
      break;
    case "16029b": // Rocket Raccoon AE
      list.push({
        id: "rocket_tinkering",
        label: "🔧 Descartar Tech → +2 Cartes",
        tooltip: "Acció (1/ronda): Descarta 1 millora Tech que controlis → roba 2 cartes.",
        limit: "round",
        tone: "amber",
      });
      break;
    case "17001b": // Peter Quill (Star-Lord AE)
    case "40037a": // Domino Hero
      list.push({
        id: "swap_hand_deck_top",
        label: "🔀 Intercanviar Mà ↔ Top Maço",
        tooltip: "Acció (1/ronda): Tria 1 carta de la mà i intercanvia-la amb la superior del maço.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "40037b": // Neena Thurman (Domino AE)
      list.push({
        id: "swap_hand_discard_top",
        label: "🔀 Intercanviar Mà ↔ Top Descart",
        tooltip: "Acció (1/ronda): Tria 1 carta de la mà i intercanvia-la amb la superior del descart.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "31002a": // Peni Parker (SP//dr AE)
      list.push({
        id: "peni_maintenance",
        label: "🤖 Esgotar SP//dr Suit → +2",
        tooltip: "Acció: Esgota SP//dr Suit → roba 2 cartes.",
        limit: "none",
        tone: "sky",
      });
      break;
    case "52001b": // Cindy Moon (Silk AE)
      list.push({
        id: "silk_discard_tucked",
        label: "🕷️ Descartar Sota Seda → +2",
        tooltip: "Acció (1/ronda): Descarta 1 carta ficada sota Seda → roba 2 cartes.",
        limit: "round",
        tone: "purple",
      });
      break;

    // --- GROUP 3: ACTIVE COMBAT, HEAL, READY, COUNTERS, FORMS ---
    case "01010a": // Captain Marvel Hero
      list.push({
        id: "cap_marvel_rechannel",
        label: "⚡ Rechannel (⚡→+1 PV +1 Carta)",
        tooltip: "Acció (1/ronda): Gasta 1 recurs d'Energia i cura 1 dany → roba 1 carta.",
        limit: "round",
        tone: "amber",
      });
      break;
    case "03001a": // Captain America Hero
      list.push({
        id: "cap_america_ready",
        label: "🛡️ Preparar (Desc 1)",
        tooltip: "Acció (1/ronda): Descarta 1 carta de la mà → prepara Capitán América.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "04001a": // Hawkeye Hero
      list.push({
        id: "hawkeye_quick_draw",
        label: "🏹 Preparar Arc",
        tooltip: "Acció: Esgota Ojo de Halcón → prepara Hawkeye's Bow.",
        limit: "none",
        requiresExhaust: true,
        tone: "purple",
      });
      break;
    case "16001b": // Groot AE
      list.push({
        id: "groot_growth_spurt",
        label: "🌱 +2 Creixement (màx 10)",
        tooltip: "Acció (1/ronda): Posa 2 comptadors de creixement a Groot (màxim 10).",
        limit: "round",
        tone: "emerald",
      });
      break;
    case "21031a": // Adam Warlock Hero
      list.push({
        id: "adam_battle_mage",
        label: "✨ Mag de Batalla (Desc 1)",
        tooltip: "Acció (1/fase): Descarta 1 carta → efecte segons el seu aspecte (Agressivitat/Justícia/Protecció/Lideratge).",
        limit: "phase",
        tone: "amber",
      });
      break;
    case "21031b": // Adam Warlock AE
      list.push({
        id: "adam_clear_status",
        label: "✨ Netejar Estat (Desc 1)",
        tooltip: "Acció: Descarta 1 carta de la mà → retira una carta d'estat d'Adam Warlock.",
        limit: "none",
        tone: "emerald",
      });
      break;
    case "25001a": // Valkyrie Hero
      list.push({
        id: "valkyrie_play_deathglow",
        label: "⚔️ Jugar Death-Glow",
        tooltip: "Acció: Posa en joc Death-Glow des de la zona apartada.",
        limit: "none",
        tone: "rose",
      });
      break;
    case "25001b": // Brunilda AE
      list.push({
        id: "valkyrie_set_aside_deathglow",
        label: "↩️ Apartar Death-Glow",
        tooltip: "Acció: Desvincula Death-Glow i aparta'l fora de joc.",
        limit: "none",
        tone: "sky",
      });
      break;
    case "26001a": // Vision Hero
      list.push({
        id: "vision_flip_mass",
        label: "🔄 Canviar Forma de Massa",
        tooltip: "Acció (1/ronda): Gira la millora de forma de massa (Intangible ↔ Dense).",
        limit: "round",
        tone: "purple",
      });
      break;
    case "27030a": // Miles Morales Hero
      list.push(
        {
          id: "miles_venom_blast",
          label: "⚡ Venom Blast (2 dany + Atordir)",
          tooltip: "Especial: Fes 2 de dany a un enemic i atordeix-lo.",
          limit: "none",
          tone: "amber",
        },
        {
          id: "miles_camouflage",
          label: "👻 Camuflatge (Dur + Confondre)",
          tooltip: "Especial: Guanya Dur i confon un enemic.",
          limit: "none",
          tone: "purple",
        }
      );
      break;
    case "29001a": // Ironheart v1
      list.push({
        id: "ironheart_level_up_2",
        label: "🚀 Level Up v2 (-6 Progrés)",
        tooltip: "Acció: Treu 6 comptadors de progrés → prepara Ironheart i passa a Versió 2.",
        limit: "none",
        tone: "amber",
      });
      break;
    case "29002a": // Ironheart v2
      list.push({
        id: "ironheart_level_up_3",
        label: "🚀 Level Up v3 (-6 Progrés)",
        tooltip: "Acció: Treu 6 comptadors de progrés → prepara, guanya Dur i passa a Versió 3.",
        limit: "none",
        tone: "amber",
      });
      break;
    case "29003a": // Ironheart v3
      list.push({
        id: "ironheart_v3_blast",
        label: "💥 Làser (-1 Progrés → 2 dany)",
        tooltip: "Acció: Treu 1 comptador de progrés → fes 2 de dany a un enemic.",
        limit: "none",
        tone: "rose",
      });
      break;
    case "29001b": // Riri v1
    case "29002b": // Riri v2
    case "29003b": // Riri v3
      list.push({
        id: "riri_progress",
        label: "⚙️ +1 Progrés",
        tooltip: "Acció (1/ronda): Gasta el recurs indicat → posa 1 comptador de progrés.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "32030b": // Kitty Pryde AE
      list.push({
        id: "kitty_flip_phase",
        label: "🔄 Canviar Fase (Solid↔Phased)",
        tooltip: "Acció (1/ronda): Gira la millora de forma de massa.",
        limit: "round",
        tone: "purple",
      });
      break;
    case "33001a": // Cyclops Hero
      list.push({
        id: "cyclops_optic_blast",
        label: "🔴 Raig Òptic (1 rec → 3 dany)",
        tooltip: "Acció d'atac (1/ronda): Gasta 1 recurs → 3 de dany a un enemic amb una millora vinculada.",
        limit: "round",
        tone: "rose",
      });
      break;
    case "37001a": // Gambit Hero
      list.push({
        id: "gambit_charge",
        label: "🃏 +1 Càrrega",
        tooltip: "Acció (1/ronda): Posa 1 comptador de càrrega a Gambito.",
        limit: "round",
        tone: "purple",
      });
      break;
    case "38001a": // Rogue Hero
      list.push({
        id: "rogue_skin_contact",
        label: "🧤 Vincular Touched",
        tooltip: "Acció (1/ronda): Posa Touched en joc vinculat a un personatge.",
        limit: "round",
        tone: "emerald",
      });
      break;
    case "42001b": // Warren Worthington III (Angel AE)
      list.push({
        id: "angel_regrowth",
        label: "💚 +1 PV (Regrowth)",
        tooltip: "Acció (1/ronda): Cura 1 punt de dany a Warren Worthington III.",
        limit: "round",
        tone: "emerald",
      });
      break;
    case "50001a": // Maria Hill Hero
      list.push({
        id: "maria_hill_reassignment",
        label: "📦 Moure Comptador SHIELD",
        tooltip: "Acció (1/ronda): Mou 1 comptador d'un suport S.H.I.E.L.D. a un altre.",
        limit: "round",
        tone: "sky",
      });
      break;
    case "50034b": // Nick Fury AE
      list.push({
        id: "nick_fury_stealth",
        label: "🕵️ Vestit Stealth",
        tooltip: "Acció: Canvia la millora de vestit a forma Stealth.",
        limit: "none",
        tone: "purple",
      });
      break;
    case "61001b": // Jessica Jones AE
      list.push({
        id: "jessica_jones_incognito",
        label: "🕵️ Mode Incògnit (Girar a Heroi)",
        tooltip: "Acció: Canvia a forma d'Heroi (no pots tornar a Alter-Ego aquesta fase).",
        limit: "none",
        tone: "purple",
      });
      break;
  }

  return list;
}

// ============================================================================
// UPGRADE AUTOMATION CLASSIFIERS (GROUPS M1 – M9)
// ============================================================================

export interface AllyAttachmentStats {
  thwart: number;
  attack: number;
  maxHp: number;
  consequentialExtra: number;
  piercing: boolean;
  overkill: boolean;
  ranged: boolean;
  aerial: boolean;
}

/**
 * M1 + M9: Parses passive stat & keyword bonuses granted by an upgrade attached to an ally
 * (Inspired, Enraged, Reinforced Suit, Energy Spear, Sidearm, Laser Blaster, Comms Implant,
 * Danger Room Training, Attack/Protective/Mission Training, Sky Cycle, Desperate Measures).
 */
export function getAllyAttachmentStats(card?: CardData): AllyAttachmentStats {
  const empty: AllyAttachmentStats = {
    thwart: 0,
    attack: 0,
    maxHp: 0,
    consequentialExtra: 0,
    piercing: false,
    overkill: false,
    ranged: false,
    aerial: false,
  };
  if (!card || card.type_code !== "upgrade") return empty;
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!/attached ally/i.test(en)) return empty;

  const thw = en.match(/attached ally gets[^.]*?\+(\d+)\s*THW/i);
  const atk = en.match(/attached ally gets[^.]*?\+(\d+)\s*ATK/i);
  const hp = en.match(/attached ally gets[^.]*?\+(\d+)\s*hit points?/i);
  const cons = en.match(/takes\s*\+(\d+)\s*consequential damage/i);

  return {
    thwart: thw ? parseInt(thw[1], 10) : 0,
    attack: atk ? parseInt(atk[1], 10) : 0,
    maxHp: hp ? parseInt(hp[1], 10) : 0,
    consequentialExtra: cons ? parseInt(cons[1], 10) : 0,
    piercing: /\bgains?\s+piercing\b/i.test(en),
    overkill: /\bgains?\s+overkill\b/i.test(en),
    ranged: /\bgains?\s+ranged\b/i.test(en),
    aerial: /\bgains?\s+\[\[aerial\]\]/i.test(en),
  };
}

/** M1: Detects whether a card grants the [[Aerial]] trait to the hero */
export function cardGrantsAerial(card?: CardData): boolean {
  if (!card) return false;
  if (/\baerial\b/i.test(card.real_traits || "")) return true;
  const en = stripHtmlKeepIcons(card.real_text || "");
  return /(?:you gain|your hero gains|gains?)\s+(?:the\s+)?\[\[aerial\]\]/i.test(en) && !/until the end/i.test(en);
}

/** M1: Detects cards that increase Restricted upgrade limit by 1 (Side Holster, Venom) */
export function getRestrictedLimitBonus(card?: CardData): number {
  if (!card) return 0;
  const en = stripHtmlKeepIcons(card.real_text || "");
  return /control 1 additional upgrade that has the restricted/i.test(en) ? 1 : 0;
}

export interface UpgradeActiveAction {
  id: string;
  label: string;
  tooltip: string;
  kind:
    | "damage_enemy"
    | "damage_all_enemies"
    | "thwart_scheme"
    | "thwart_all_schemes"
    | "stun_enemy"
    | "confuse_enemy"
    | "sonic_rifle"
    | "stun_gun_minion"
    | "stun_gun_villain"
    | "tough_self"
    | "burstein_process"
    | "draw_self"
    | "ready_attached_ally"
    | "ready_hero_special"
    | "boost_next_basic_attack"
    | "energy_channel_charge"
    | "energy_channel_fire"
    | "plan_b"
    | "domino_pistol"
    | "bishop_rifle"
    | "plasma_rifle"
    | "bazooka";
  amount?: number;
  aerialBonusAmount?: number;
  aerialAffectsAllSchemes?: boolean;
  requiresExhaust?: boolean;
  requiresIdentityExhaust?: boolean;
  consumesCounter?: number; // counters on this card
  consumesIdentityCounter?: number; // War Machine ammo, Iron Fist chi, Spider-Ham toon
  consumesTucked?: boolean; // Silk Organic Webbing
  discardsSelf?: boolean;
  selfDamage?: number;
  spendResource?: "any" | "energy" | "physical" | "mental";
  spendResourceCount?: number;
  formOnly?: "hero" | "alter_ego";
  overkill?: boolean;
  piercing?: boolean;
  ranged?: boolean;
  isAttack?: boolean;
  isThwart?: boolean;
  nextCardDiscount?: number;
  tone?: "rose" | "amber" | "sky" | "purple" | "emerald";
}

/**
 * GROUPS M3, M4, M5, M6: Detects active play-area buttons for Upgrade cards!
 */
export function getUpgradeActiveActions(card?: CardData): UpgradeActiveAction[] {
  if (!card || card.type_code !== "upgrade") return [];
  const en = stripHtmlKeepIcons(card.real_text || "");
  if (!en) return [];

  const actions: UpgradeActiveAction[] = [];
  const code = card.code;
  const rn = (card.real_name || "").toLowerCase();

  // --- Specific well-known / special upgrades first ---
  if (rn === "energy channel") {
    actions.push(
      {
        id: "ec_charge",
        label: "⚡ +1 Càrrega (⚡)",
        tooltip: "Gasta 1 recurs [energy] de la reserva → +1 comptador d'energia aquí.",
        kind: "energy_channel_charge",
        spendResource: "energy",
        spendResourceCount: 1,
        tone: "amber",
      },
      {
        id: "ec_fire",
        label: "💥 Descarregar (2×Càrregues)",
        tooltip: "Acció d'Heroi (atac): Descarta Energy Channel → 2 de dany per comptador (màx 10)!",
        kind: "energy_channel_fire",
        discardsSelf: true,
        formOnly: "hero",
        isAttack: true,
        tone: "rose",
      }
    );
    return actions;
  }

  if (rn === "powered gauntlets") {
    actions.push({
      id: "pg_fire",
      label: "💥 1/2 Dany",
      tooltip: "Acció d'Heroi (atac): Esgota → 1 de dany (2 si tens el tret Aeri).",
      kind: "damage_enemy",
      amount: 1,
      aerialBonusAmount: 2,
      requiresExhaust: true,
      formOnly: "hero",
      isAttack: true,
      tone: "rose",
    });
    return actions;
  }

  if (rn === "mark v helmet") {
    actions.push({
      id: "mvh_thw",
      label: "📋 -1 Amenaça (Tots si Aeri)",
      tooltip: "Acció d'Heroi (intervenció): Esgota → -1 amenaça d'un pla (o de TOTS si tens Aeri).",
      kind: "thwart_scheme",
      amount: 1,
      aerialAffectsAllSchemes: true,
      requiresExhaust: true,
      formOnly: "hero",
      isThwart: true,
      tone: "sky",
    });
    return actions;
  }

  if (rn === "multi-gun") {
    actions.push(
      {
        id: "mg_dmg",
        label: "💥 2 Dany",
        tooltip: "Esgota Multi-Gun → 2 de dany a un enemic.",
        kind: "damage_enemy",
        amount: 2,
        requiresExhaust: true,
        formOnly: "hero",
        tone: "rose",
      },
      {
        id: "mg_thw",
        label: "📋 -2 Amenaça",
        tooltip: "Esgota Multi-Gun → treu 2 d'amenaça d'un pla.",
        kind: "thwart_scheme",
        amount: 2,
        requiresExhaust: true,
        formOnly: "hero",
        tone: "sky",
      }
    );
    return actions;
  }

  if (rn === "sonic rifle") {
    actions.push({
      id: "sr_use",
      label: "🔊 Confondre / 3 Dany",
      tooltip: "Esgota + -1 càrrega → Confon un enemic (o 3 de dany si ja està Confús!).",
      kind: "sonic_rifle",
      amount: 3,
      requiresExhaust: true,
      consumesCounter: 1,
      formOnly: "hero",
      tone: "purple",
    });
    return actions;
  }

  if (rn === "stun gun") {
    actions.push(
      {
        id: "sg_minion",
        label: "⚡ Atordir Sequaç (-1)",
        tooltip: "Esgota + -1 càrrega → Atordeix un sequaç.",
        kind: "stun_gun_minion",
        requiresExhaust: true,
        consumesCounter: 1,
        formOnly: "hero",
        tone: "amber",
      },
      {
        id: "sg_villain",
        label: "⚡ Atordir Vilà (-2)",
        tooltip: "Esgota + -2 càrregues → Atordeix el Vilà.",
        kind: "stun_gun_villain",
        requiresExhaust: true,
        consumesCounter: 2,
        formOnly: "hero",
        tone: "rose",
      }
    );
    return actions;
  }

  if (rn === "burstein process") {
    actions.push({
      id: "bp_tough",
      label: "🛡️ +Dur (Luke Cage)",
      tooltip: "Acció d'Alter-Ego: Esgota → dona Dur a Luke Cage (2 si no en tenia).",
      kind: "burstein_process",
      requiresExhaust: true,
      formOnly: "alter_ego",
      tone: "emerald",
    });
    return actions;
  }

  if (rn === "focused rage") {
    actions.push({
      id: "fr_draw",
      label: "🃏 +1 Carta (-1 PV)",
      tooltip: "Acció d'Heroi: Esgota i rep 1 de dany → roba 1 carta.",
      kind: "draw_self",
      amount: 1,
      requiresExhaust: true,
      selfDamage: 1,
      formOnly: "hero",
      tone: "sky",
    });
    return actions;
  }

  if (rn === "tactical scanner") {
    actions.push({
      id: "ts_draw",
      label: "🃏 Descartar → +5 Cartes",
      tooltip: "Acció d'Heroi: Descarta → roba 5 cartes.",
      kind: "draw_self",
      amount: 5,
      discardsSelf: true,
      formOnly: "hero",
      tone: "sky",
    });
    return actions;
  }

  if (rn === "sky cycle") {
    actions.push({
      id: "sc_ready_ally",
      label: "⚡ Preparar Aliat",
      tooltip: "Acció: Esgota Sky Cycle → prepara l'aliat vinculat.",
      kind: "ready_attached_ally",
      requiresExhaust: true,
      tone: "amber",
    });
    return actions;
  }

  if (rn === "organic webbing" && code === "30011") {
    actions.push({
      id: "ow_ham_ready",
      label: "⚡ Preparar (-1 Toon)",
      tooltip: "Acció d'Heroi: Esgota i treu 1 comptador Toon → prepara Spider-Ham.",
      kind: "ready_hero_special",
      requiresExhaust: true,
      consumesIdentityCounter: 1,
      formOnly: "hero",
      tone: "amber",
    });
    return actions;
  }

  if (rn === "organic webbing" && code === "52009") {
    actions.push({
      id: "ow_silk_ready",
      label: "⚡ Preparar (-1 Sota Seda)",
      tooltip: "Acció d'Heroi: Esgota i descarta 1 carta ficada sota Seda → prepara Seda.",
      kind: "ready_hero_special",
      requiresExhaust: true,
      consumesTucked: true,
      formOnly: "hero",
      tone: "amber",
    });
    return actions;
  }

  if (rn === "keep 'em coming") {
    actions.push({
      id: "kec_ready",
      label: "⚡ Preparar (-2 Chi)",
      tooltip: "Acció d'Heroi: Treu 2 comptadors de Chi → prepara Iron Fist.",
      kind: "ready_hero_special",
      consumesIdentityCounter: 2,
      formOnly: "hero",
      tone: "amber",
    });
    return actions;
  }

  if (rn === "tenacity") {
    actions.push({
      id: "ten_ready",
      label: "⚡ Preparar (✊+Desc)",
      tooltip: "Acció d'Heroi: Gasta 1 [physical] de la reserva i descarta → prepara l'Heroi.",
      kind: "ready_hero_special",
      discardsSelf: true,
      spendResource: "physical",
      spendResourceCount: 1,
      formOnly: "hero",
      tone: "amber",
    });
    return actions;
  }

  if (rn === "stick-to-itiveness") {
    actions.push({
      id: "sti_ready",
      label: "⚡ Preparar (✊+Esgota)",
      tooltip: "Acció d'Heroi: Gasta 1 [physical] de la reserva i esgota → prepara l'Heroi.",
      kind: "ready_hero_special",
      requiresExhaust: true,
      spendResource: "physical",
      spendResourceCount: 1,
      formOnly: "hero",
      tone: "amber",
    });
    return actions;
  }

  if (rn === "plan b") {
    actions.push({
      id: "planb_fire",
      label: "💥 2 Dany (Desc 1 aleat.)",
      tooltip: "Acció d'Heroi: Esgota i descarta 1 carta aleatòria de la mà → 2 de dany a un enemic.",
      kind: "plan_b",
      amount: 2,
      requiresExhaust: true,
      formOnly: "hero",
      tone: "rose",
    });
    return actions;
  }

  if (rn === "domino's pistol") {
    actions.push({
      id: "domino_fire",
      label: "💥 Disparar (Top Maço)",
      tooltip: "Esgota i descarta el top del maço → 1 de dany per cada icona de recurs (A distància).",
      kind: "domino_pistol",
      requiresExhaust: true,
      formOnly: "hero",
      ranged: true,
      isAttack: true,
      tone: "rose",
    });
    return actions;
  }

  if (rn === "bishop's rifle") {
    actions.push({
      id: "bishop_fire",
      label: "💥 Disparar (Recursos mà)",
      tooltip: "Esgota → 1 de dany per cada carta de recurs a la teva mà (A distància).",
      kind: "bishop_rifle",
      requiresExhaust: true,
      formOnly: "hero",
      ranged: true,
      isAttack: true,
      tone: "rose",
    });
    return actions;
  }

  if (rn === "plasma rifle") {
    actions.push({
      id: "plasma_rifle_fire",
      label: "💥 Disparar (⚡→Victòria)",
      tooltip: "Esgota + gasta ⚡ → 1 de dany per cada pla secundari a Victòria (màx 4, A distància).",
      kind: "plasma_rifle",
      requiresExhaust: true,
      spendResource: "energy",
      spendResourceCount: 1,
      formOnly: "hero",
      ranged: true,
      isAttack: true,
      tone: "rose",
    });
    return actions;
  }

  if (rn === "bazooka") {
    actions.push({
      id: "bazooka_fire",
      label: "💥 Bazooka (Icones joc)",
      tooltip: "Descarta Bazooka → 1 de dany per cada Crisi/Acceleració/Amplificació/Perill en joc!",
      kind: "bazooka",
      discardsSelf: true,
      formOnly: "hero",
      ranged: true,
      isAttack: true,
      tone: "rose",
    });
    return actions;
  }

  if (rn === "elektra's sai") {
    actions.push({
      id: "sai_fire",
      label: "💥 1 Dany (-1 Cost)",
      tooltip: "Acció d'Heroi: Esgota → 1 de dany a un enemic i -1 cost al següent esdeveniment.",
      kind: "damage_enemy",
      amount: 1,
      requiresExhaust: true,
      nextCardDiscount: 1,
      formOnly: "hero",
      tone: "rose",
    });
    return actions;
  }

  if (rn === "disguise") {
    actions.push({
      id: "disguise_thw",
      label: "📋 -2 Amenaça (Esgota Id)",
      tooltip: "Acció (intervenció): Esgota Disguise i la teva identitat → -2 amenaça d'un pla.",
      kind: "thwart_scheme",
      amount: 2,
      requiresExhaust: true,
      requiresIdentityExhaust: true,
      isThwart: true,
      tone: "sky",
    });
    return actions;
  }

  if (rn === "feel the flow") {
    actions.push({
      id: "ftf_thw",
      label: "📋 -1 Amenaça (-1 Chi)",
      tooltip: "Acció d'Heroi (intervenció): Treu 1 comptador de Chi → -1 amenaça d'un pla.",
      kind: "thwart_scheme",
      amount: 1,
      consumesIdentityCounter: 1,
      formOnly: "hero",
      isThwart: true,
      tone: "sky",
    });
    return actions;
  }

  if (rn === "missile launcher") {
    actions.push({
      id: "ml_fire",
      label: "💥 2 Dany (-1 Munició)",
      tooltip: "Esgota + treu 1 Munició de War Machine → 2 de dany (A distància).",
      kind: "damage_enemy",
      amount: 2,
      requiresExhaust: true,
      consumesIdentityCounter: 1,
      formOnly: "hero",
      ranged: true,
      isAttack: true,
      tone: "rose",
    });
    return actions;
  }

  // Group M6 Basic Attack Boosters (pre-attack buff buttons!)
  if (rn === "hand cannon") {
    actions.push({
      id: "hc_boost",
      label: "⚡ +2 ATC + Brutalitat (-1)",
      tooltip: "Esgota + -1 càrrega → el teu següent atac bàsic guanya +2 ATC i Brutalitat!",
      kind: "boost_next_basic_attack",
      amount: 2,
      requiresExhaust: true,
      consumesCounter: 1,
      overkill: true,
      formOnly: "hero",
      tone: "amber",
    });
    return actions;
  }

  if (rn === "godslayer") {
    actions.push({
      id: "gs_boost",
      label: "⚡ +2 ATC (Únic)",
      tooltip: "Esgota → el teu següent atac bàsic contra un enemic únic guanya +2 ATC!",
      kind: "boost_next_basic_attack",
      amount: 2,
      requiresExhaust: true,
      formOnly: "hero",
      tone: "amber",
    });
    return actions;
  }

  if (rn === "sharp claws") {
    actions.push({
      id: "sc_boost",
      label: "⚡ +1 ATC (Penetr/Brut)",
      tooltip: "Esgota → el teu següent atac bàsic guanya +1 ATC i Brutalitat/Penetrant!",
      kind: "boost_next_basic_attack",
      amount: 1,
      requiresExhaust: true,
      piercing: true,
      overkill: true,
      formOnly: "hero",
      tone: "amber",
    });
    return actions;
  }

  if (rn === "unyielding persistence") {
    actions.push({
      id: "up_tough",
      label: "🛡️ Especial: +Dur",
      tooltip: "Especial: Dona estat DUR a Nébula.",
      kind: "tough_self",
      formOnly: "hero",
      tone: "emerald",
    });
    return actions;
  }

  if (rn === "evasive maneuvering") {
    actions.push(
      {
        id: "em_stun",
        label: "⚡ Especial: Atordir",
        tooltip: "Especial: Atordeix un enemic.",
        kind: "stun_enemy",
        formOnly: "hero",
        tone: "amber",
      },
      {
        id: "em_confuse",
        label: "😵 Especial: Confondre",
        tooltip: "Especial: Confon un enemic.",
        kind: "confuse_enemy",
        formOnly: "hero",
        tone: "purple",
      }
    );
    return actions;
  }

  // --- Generic pattern detector for remaining M3 / M4 Action & Special upgrades! ---
  const actionMatch = en.match(/(Hero Action|Alter-Ego Action|Action|Special)([^.]*(?:\.[^.]*)?)/i);
  if (!actionMatch) return actions;
  const header = actionMatch[1].toLowerCase();
  const body = en.slice(actionMatch.index ?? 0);

  const formOnly: "hero" | "alter_ego" | undefined = header.includes("hero")
    ? "hero"
    : header.includes("alter-ego")
    ? "alter_ego"
    : undefined;
  const requiresExhaust = /\bexhaust\b/i.test(body.split("→")[0] || "");
  const discardsSelf = /\bdiscard (?:this card|[^→.]*)/i.test(body.split("→")[0] || "") && !requiresExhaust;
  const consumesCounter = /remove (\d+) [^→.]*counter/i.test(body.split("→")[0] || "") ? 1 : 0;
  const selfDmgMatch = (body.split("→")[0] || "").match(/take (\d+) damage/i);
  const selfDamage = selfDmgMatch ? parseInt(selfDmgMatch[1], 10) : 0;

  let spendResource: UpgradeActiveAction["spendResource"];
  let spendResourceCount = 0;
  const preArrow = body.split("→")[0] || "";
  if (/spend \[mental\]\[mental\]/i.test(preArrow)) {
    spendResource = "mental";
    spendResourceCount = 2;
  } else if (/spend \[energy\]\[energy\]/i.test(preArrow)) {
    spendResource = "energy";
    spendResourceCount = 2;
  } else if (/spend \[physical\]\[physical\]/i.test(preArrow)) {
    spendResource = "physical";
    spendResourceCount = 2;
  } else if (/spend (?:a |1 )?\[energy\]/i.test(preArrow)) {
    spendResource = "energy";
    spendResourceCount = 1;
  } else if (/spend (?:a |1 )?\[physical\]/i.test(preArrow)) {
    spendResource = "physical";
    spendResourceCount = 1;
  } else if (/spend (?:a |1 )?\[mental\]/i.test(preArrow)) {
    spendResource = "mental";
    spendResourceCount = 1;
  } else if (/spend (\d+) resources? of any type/i.test(preArrow)) {
    const sm = preArrow.match(/spend (\d+) resources? of any type/i);
    spendResource = "any";
    spendResourceCount = sm ? parseInt(sm[1], 10) : 1;
  }

  const afterArrow = body.includes("→") ? body.split("→").slice(1).join("→") : body;

  // Generic Damage Enemy / All Enemies
  const allDmg = afterArrow.match(/deal (\d+) damage to (?:the villain and )?each enemy/i);
  if (allDmg && !/choose a player/i.test(body)) {
    const amt = parseInt(allDmg[1], 10);
    actions.push({
      id: "gen_aoe_dmg",
      label: `💥 ${amt} Dany (Tots)`,
      tooltip: cleanCardText(card.text || card.real_text || ""),
      kind: "damage_all_enemies",
      amount: amt,
      requiresExhaust,
      discardsSelf,
      consumesCounter,
      selfDamage,
      spendResource,
      spendResourceCount,
      formOnly,
      isAttack: /\(attack\)/i.test(body),
      ranged: /\bgains? ranged\b/i.test(afterArrow),
      piercing: /\bgains? piercing\b/i.test(afterArrow),
      overkill: /\bgains? overkill\b/i.test(afterArrow),
      tone: "rose",
    });
    return actions;
  }

  const singleDmg = afterArrow.match(/deal (\d+) damage to (?:an enemy|attached enemy)/i);
  if (singleDmg && !/for each/i.test(afterArrow)) {
    const amt = parseInt(singleDmg[1], 10);
    const costTag = spendResourceCount > 0 ? ` (${spendResourceCount} rec)` : selfDamage > 0 ? ` (-${selfDamage} PV)` : "";
    actions.push({
      id: "gen_dmg",
      label: `💥 ${amt} Dany${costTag}`,
      tooltip: cleanCardText(card.text || card.real_text || ""),
      kind: "damage_enemy",
      amount: amt,
      requiresExhaust,
      discardsSelf,
      consumesCounter,
      selfDamage,
      spendResource,
      spendResourceCount,
      formOnly,
      isAttack: /\(attack\)/i.test(body),
      ranged: /\bgains? ranged\b/i.test(afterArrow),
      piercing: /\bgains? piercing\b/i.test(afterArrow),
      overkill: /\bgains? overkill\b/i.test(afterArrow),
      tone: "rose",
    });
    return actions;
  }

  // Generic Thwart All Schemes / Single Scheme
  const allThw = afterArrow.match(/remove (\d+) threat from each scheme/i);
  if (allThw) {
    const amt = parseInt(allThw[1], 10);
    actions.push({
      id: "gen_aoe_thw",
      label: `📋 -${amt} Tots Plans`,
      tooltip: cleanCardText(card.text || card.real_text || ""),
      kind: "thwart_all_schemes",
      amount: amt,
      requiresExhaust,
      discardsSelf,
      consumesCounter,
      spendResource,
      spendResourceCount,
      formOnly,
      isThwart: /\(thwart\)/i.test(body),
      tone: "sky",
    });
    return actions;
  }

  const singleThw = afterArrow.match(/remove (\d+) threat from (?:a scheme|among schemes)/i);
  if (singleThw) {
    const amt = parseInt(singleThw[1], 10);
    const costTag = spendResourceCount > 0 ? ` (${spendResourceCount} rec)` : "";
    actions.push({
      id: "gen_thw",
      label: `📋 -${amt} Amenaça${costTag}`,
      tooltip: cleanCardText(card.text || card.real_text || ""),
      kind: "thwart_scheme",
      amount: amt,
      requiresExhaust,
      discardsSelf,
      consumesCounter,
      spendResource,
      spendResourceCount,
      formOnly,
      isThwart: /\(thwart\)/i.test(body),
      tone: "sky",
    });
    return actions;
  }

  return actions;
}

// ============================================================================
// ONADA B: VILLAIN PHASE & ENCOUNTER CARD AUTOMATION PARSERS
// ============================================================================

export interface VillainAttachmentRemovalInfo {
  formOnly: "hero" | "alter_ego" | "any";
  requiresExhaust: boolean;
  resources: { energy: number; physical: number; mental: number; wild: number; any: number };
  totalResources: number;
  discardRandomHand: number;
  selfDamage: number;
  placeThreat: number;
  triggersVillainAttack: boolean;
  destination: "discard" | "shuffle_encounter";
  label: string;
  tooltip: string;
}

/**
 * Parses removal Action texts on encounter Attachment cards (125+ attachments across MC):
 * e.g. Enhanced Ivory Horn, Hysteria, Laser Rifle, Taskmaster's Sword, Ball and Chain, Vibranium Armor...
 */
export function getVillainAttachmentRemovalCost(
  card?: CardData
): VillainAttachmentRemovalInfo | null {
  if (!card || card.type_code !== "attachment") return null;
  const raw = card.real_text || "";
  if (!raw) return null;

  const actionMatch = raw.match(
    /<b>\s*(Hero Action|Alter-Ego Action|Action)\s*:?\s*<\/b>\s*:?\s*([^\n]+)/i
  );
  if (!actionMatch) return null;

  const header = actionMatch[1].toLowerCase();
  const body = actionMatch[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

  const isShuffle = /shuffle (?:this card|it) into the encounter deck/i.test(body);
  const isDiscard = /discard (?:this card|it|[A-Z][\w'’\- ]+)\.?/i.test(body);
  if (!isShuffle && !isDiscard) return null;

  const arrowParts = body.split(/→|->/);
  const costPart = arrowParts.length > 1 ? arrowParts[0] : body;

  const formOnly: "hero" | "alter_ego" | "any" = header.includes("alter-ego")
    ? "alter_ego"
    : header.includes("hero")
    ? "hero"
    : "any";

  const requiresExhaust = /exhaust your (?:hero|alter-ego|identity)/i.test(costPart);
  const triggersVillainAttack = /villain.*attacks you/i.test(body);

  const energy = (costPart.match(/\[energy\]/gi) || []).length;
  const physical = (costPart.match(/\[physical\]/gi) || []).length;
  const mental = (costPart.match(/\[mental\]/gi) || []).length;
  const wild = (costPart.match(/\[wild\]/gi) || []).length;
  const anyMatch = costPart.match(/spend (\d+) resources? of any type/i);
  const any = anyMatch ? parseInt(anyMatch[1], 10) : 0;
  const totalResources = energy + physical + mental + wild + any;

  const randDiscMatch = costPart.match(/discard (\d+) cards? at random from your hand/i);
  const discardRandomHand = randDiscMatch ? parseInt(randDiscMatch[1], 10) : 0;

  const selfDmgMatch = costPart.match(/take (\d+) damage/i);
  const selfDamage = selfDmgMatch ? parseInt(selfDmgMatch[1], 10) : 0;

  const threatMatch = costPart.match(/place (\d+) threat/i);
  const placeThreat = threatMatch ? parseInt(threatMatch[1], 10) : 0;

  // Must have at least one clear actionable cost or effect
  if (
    !requiresExhaust &&
    totalResources === 0 &&
    discardRandomHand === 0 &&
    selfDamage === 0 &&
    placeThreat === 0 &&
    !triggersVillainAttack
  ) {
    return null;
  }

  const parts: string[] = [];
  if (requiresExhaust) parts.push("Esgotar");
  if (energy > 0) parts.push("⚡".repeat(energy));
  if (physical > 0) parts.push("✊".repeat(physical));
  if (mental > 0) parts.push("🧠".repeat(mental));
  if (wild > 0) parts.push("✨".repeat(wild));
  if (any > 0) parts.push(`${any} rec.`);
  if (discardRandomHand > 0) parts.push(`-${discardRandomHand} mà atzar`);
  if (selfDamage > 0) parts.push(`-${selfDamage} PV`);
  if (placeThreat > 0) parts.push(`+${placeThreat} am.`);
  if (triggersVillainAttack) parts.push("Atac vilà");

  const prefix = isShuffle ? "🔀 Barrejar" : "🗑️ Treure";
  const label = `${prefix} (${parts.join(" + ")})`;

  return {
    formOnly,
    requiresExhaust,
    resources: { energy, physical, mental, wild, any },
    totalResources,
    discardRandomHand,
    selfDamage,
    placeThreat,
    triggersVillainAttack,
    destination: isShuffle ? "shuffle_encounter" : "discard",
    label,
    tooltip: cleanCardText(card.text || card.real_text || ""),
  };
}

export type CardBoostEffect =
  | { kind: "put_minion_in_play"; summary: string }
  | { kind: "put_side_scheme_in_play"; summary: string }
  | { kind: "attach_to_villain"; summary: string }
  | { kind: "give_villain_tough"; fallbackHeal?: number; summary: string }
  | { kind: "extra_boost_card"; count: number; summary: string }
  | {
      kind: "extra_boost_icons";
      amount: number;
      condition: "always" | "attacking" | "goblin_engaged" | "per_upgrade";
      summary: string;
    }
  | { kind: "stun_player"; ifDealsDamage?: boolean; summary: string }
  | { kind: "confuse_player"; summary: string }
  | { kind: "exhaust_hero"; ifDealsDamage?: boolean; summary: string }
  | { kind: "exhaust_allies"; summary: string }
  | { kind: "exhaust_character"; summary: string }
  | { kind: "discard_random_hand"; amount: number; summary: string }
  | {
      kind: "place_threat";
      amount: number;
      ifUndefended?: boolean;
      ifDefeatsAlly?: boolean;
      summary: string;
    }
  | { kind: "place_test_counter"; amount: number; summary: string }
  | {
      kind: "deal_damage";
      amount: number;
      scope: "target" | "each_hero" | "each_character";
      summary: string;
    }
  | { kind: "heal_villain"; amount: number; perDrone?: number; summary: string }
  | { kind: "deal_encounter"; amount: number; summary: string }
  | { kind: "mill_encounter"; amount: number; summary: string }
  | { kind: "shuffle_after_activation"; summary: string }
  | { kind: "put_drone_in_play"; summary: string }
  | { kind: "discard_upgrade_if_undefended"; summary: string };

/**
 * Parses [star] <b>Boost</b>: abilities on encounter cards (200+ cards across Core & expansions).
 */
export function getCardBoostEffect(card?: CardData): CardBoostEffect | null {
  if (!card) return null;
  const raw = card.real_text || "";
  const m = raw.match(/<b>\s*Boost\s*:?\s*<\/b>\s*:?\s*([^\n]+)/i);
  if (!m) return null;
  const t = m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const low = t.toLowerCase();

  // 1. Put minion into play engaged with you
  if (card.type_code === "minion" && /put .+ into play engaged with you/i.test(t)) {
    return { kind: "put_minion_in_play", summary: `⚔️ Entra en joc enfrontat a tu!` };
  }

  // 2. Put side scheme into play
  if (card.type_code === "side_scheme" && /put .+ into play/i.test(t)) {
    return { kind: "put_side_scheme_in_play", summary: `📋 Pla secundari entra en joc!` };
  }

  // 3. Attach attachment to villain (e.g. Ball and Chain, Weapons)
  if (
    card.type_code === "attachment" &&
    /(?:attach (?:this card|it) to the villain|reveal this card)/i.test(t)
  ) {
    return { kind: "attach_to_villain", summary: `🔗 S'adjunta al Vilà!` };
  }

  // 4. Put top card of deck as Drone minion (Android Efficiency 01144a/b/c)
  if (/put the top card of (?:your|the) deck into play facedown.*drone/i.test(t)) {
    return { kind: "put_drone_in_play", summary: `🤖 +1 Dron d'Ultron enfrontat a tu!` };
  }

  // 5. Give villain Tough (with optional "If you cannot, heal X damage")
  if (/give (?:the villain|[A-Z][a-z ]+?) a tough status card/i.test(t)) {
    const healFallback = t.match(/heal (\d+) damage/i);
    const fb = healFallback ? parseInt(healFallback[1], 10) : undefined;
    return {
      kind: "give_villain_tough",
      fallbackHeal: fb,
      summary: fb ? `🛡️ Vilà guanya DUR (o cura ${fb} PV)` : `🛡️ Vilà guanya estat DUR!`,
    };
  }

  // 6. Additional boost card
  const extraBoost = t.match(/give (?:the villain|him|her|[A-Z][a-z ]+?) (\d+) additional boost cards?/i);
  if (extraBoost) {
    const count = parseInt(extraBoost[1], 10);
    return {
      kind: "extra_boost_card",
      count,
      summary: `➕ +${count} carta d'Impuls addicional!`,
    };
  }

  // 7. Extra boost icons (conditional or Taskmaster per upgrade)
  if (/gets \+1 sch and \+1 atk for each upgrade you control/i.test(low)) {
    return {
      kind: "extra_boost_icons",
      amount: 1,
      condition: "per_upgrade",
      summary: `★ +1 per cada millora que controlis!`,
    };
  }
  const extraIcons = t.match(/gets \+(\d+) boost icons?/i);
  if (extraIcons) {
    const amt = parseInt(extraIcons[1], 10);
    if (/goblin/i.test(low)) {
      return {
        kind: "extra_boost_icons",
        amount: amt,
        condition: "goblin_engaged",
        summary: `★ +${amt} impuls si tens un Duende enfrontat`,
      };
    }
    if (/attack/i.test(low)) {
      return {
        kind: "extra_boost_icons",
        amount: amt,
        condition: "attacking",
        summary: `★ +${amt} impuls si el vilà ataca`,
      };
    }
    return {
      kind: "extra_boost_icons",
      amount: amt,
      condition: "always",
      summary: `★ +${amt} icona d'impuls extra`,
    };
  }

  // 8. Stun player (immediate or if deals damage)
  if (/if this (?:activation|attack) deals damage.*stun/i.test(low)) {
    return {
      kind: "stun_player",
      ifDealsDamage: true,
      summary: `⚡ Si fa dany, el defensor queda ATORDIT`,
    };
  }
  if (/you are stunned|stun your (?:hero|identity)/i.test(low)) {
    return { kind: "stun_player", summary: `⚡ Quedes ATORDIT!` };
  }

  // 9. Confuse player
  if (/you are confused|confuse your (?:hero|identity)/i.test(low)) {
    return { kind: "confuse_player", summary: `🌀 Quedes CONFÚS!` };
  }

  // 10. Exhaust hero / allies / character
  if (/if this (?:activation|attack) deals damage.*exhaust your (?:hero|identity)/i.test(low)) {
    return {
      kind: "exhaust_hero",
      ifDealsDamage: true,
      summary: `💤 Si et fa dany, esgota el teu heroi`,
    };
  }
  if (/exhaust each ally you control/i.test(low)) {
    return { kind: "exhaust_allies", summary: `💤 Esgota tots els teus aliats!` };
  }
  if (/exhaust your (?:hero|identity)/i.test(low)) {
    return { kind: "exhaust_hero", summary: `💤 Esgota la teva identitat!` };
  }
  if (/exhaust a character you control/i.test(low)) {
    return { kind: "exhaust_character", summary: `💤 Esgota un personatge que controlis!` };
  }

  // 11. Discard random hand card
  const discRand = t.match(/discard (\d+) cards? at random from your hand/i);
  if (discRand) {
    const amt = parseInt(discRand[1], 10);
    return {
      kind: "discard_random_hand",
      amount: amt,
      summary: `🃏 Descarta ${amt} carta(es) a l'atzar de la mà!`,
    };
  }

  // 12. Discard upgrade if undefended (Electric Whip Attack, Chaos In the Prison)
  if (/undefended.*discard an upgrade you control/i.test(low)) {
    return {
      kind: "discard_upgrade_if_undefended",
      summary: `💥 Si atac sense defensa: descarta 1 millora!`,
    };
  }

  // 13. Place test counter on main scheme (Zola)
  const testCnt = t.match(/place (\d+) test counters? on the main scheme/i);
  if (testCnt) {
    const amt = parseInt(testCnt[1], 10);
    return {
      kind: "place_test_counter",
      amount: amt,
      summary: `🧪 +${amt} comptador de Prova al Pla Principal`,
    };
  }

  // 14. Place threat on main scheme (immediate, if undefended, or if defeats ally)
  const threatM = t.match(/place (\d+) threat on the main scheme/i);
  if (threatM) {
    const amt = parseInt(threatM[1], 10);
    if (/undefended/i.test(low)) {
      return {
        kind: "place_threat",
        amount: amt,
        ifUndefended: true,
        summary: `📋 Si sense defensa: +${amt} amenaça al Pla Principal`,
      };
    }
    if (/defeats an ally/i.test(low)) {
      return {
        kind: "place_threat",
        amount: amt,
        ifDefeatsAlly: true,
        summary: `📋 Si derrota un aliat: +${amt} amenaça al Pla Principal`,
      };
    }
    return {
      kind: "place_threat",
      amount: amt,
      summary: `📋 +${amt} amenaça al Pla Principal!`,
    };
  }

  // 15. Deal damage
  const dmgM = t.match(/deal (\d+) (?:indirect )?damage to (each hero|each character you control|each friendly character|you|your hero|your identity)/i);
  if (dmgM) {
    const amt = parseInt(dmgM[1], 10);
    const tgt = dmgM[2].toLowerCase();
    const scope = tgt.includes("each hero")
      ? "each_hero"
      : tgt.includes("each")
      ? "each_character"
      : "target";
    return {
      kind: "deal_damage",
      amount: amt,
      scope,
      summary:
        scope === "each_hero"
          ? `💥 ${amt} dany a cada heroi!`
          : scope === "each_character"
          ? `💥 ${amt} dany a cada personatge teu!`
          : `💥 Reps ${amt} de dany!`,
    };
  }

  // 16. Heal villain (static or per Drone like Repair Sequence)
  const healDrone = t.match(/heals (\d+) damage for each \[\[drone\]\]/i);
  if (healDrone) {
    const per = parseInt(healDrone[1], 10);
    return {
      kind: "heal_villain",
      amount: 0,
      perDrone: per,
      summary: `💚 Vilà cura ${per} PV per cada Dron enfrontat!`,
    };
  }
  const healM = t.match(/(?:the villain|he|she|[A-Z][a-z]+) heals (\d+) damage/i);
  if (healM) {
    const amt = parseInt(healM[1], 10);
    return { kind: "heal_villain", amount: amt, summary: `💚 Vilà cura ${amt} de dany!` };
  }

  // 17. Deal facedown encounter card
  const encM = t.match(/deal (?:yourself|you) (\d+) facedown encounter cards?/i);
  if (encM) {
    const amt = parseInt(encM[1], 10);
    return { kind: "deal_encounter", amount: amt, summary: `💀 Reparteix ${amt} carta d'encontre!` };
  }

  // 18. Mill encounter deck (Electro, etc.)
  const millM = t.match(/discard (\d+) cards? from the (?:top of the )?encounter deck/i);
  if (millM) {
    const amt = parseInt(millM[1], 10);
    return { kind: "mill_encounter", amount: amt, summary: `🗑️ Descarta ${amt} cartes del maço d'encontres` };
  }

  // 19. Shuffle back after activation (Goblin Knight, Monster)
  if (/after this activation ends, shuffle this card into the encounter deck/i.test(low)) {
    return {
      kind: "shuffle_after_activation",
      summary: `🔀 Es torna a barrejar al maço d'encontres en acabar`,
    };
  }

  return null;
}

export interface EncounterAutoEffect {
  kind:
    | "gang_up"
    | "caught_off_guard"
    | "under_fire"
    | "stampede"
    | "klaw_vengeance"
    | "sound_manipulation"
    | "sonic_boom"
    | "android_efficiency"
    | "repair_sequence"
    | "swarm_attack"
    | "rage_of_ultron"
    | "death_from_above"
    | "overconfidence"
    | "i_see_you"
    | "hard_as_nails"
    | "deviant_syndrome"
    | "hydra_bomber"
    | "bitter_rival"
    | "spreading_lies"
    | "infinite_power"
    | "mind_ray"
    | "masterplan"
    | "full_auto"
    | "hunted_by_hydra"
    | "explosion"
    | "raid_armory"
    | "unrelenting_savage"
    | "test_counter"
    | "give_villain_tough"
    | "heal_villain"
    | "stun_player"
    | "confuse_player"
    | "exhaust_identity"
    | "discard_random_hand"
    | "place_threat"
    | "deal_damage"
    | "deal_encounter";
  amount?: number;
  scope?: "player" | "each_hero" | "each_friendly" | "all_schemes" | "main_scheme" | "each_side_scheme";
  surgeFallback?: boolean;
  summary: string;
}

/**
 * Extracts the form-relevant When Revealed clause for an encounter treachery or minion,
 * returning an automatable EncounterAutoEffect executed when the player clicks
 * "Aplicar efecte i tancar" (preserving the interrupt cancel window!).
 */
export function getEncounterAutoEffect(
  card?: CardData,
  isAlterEgo = false
): EncounterAutoEffect | null {
  if (!card) return null;
  if (card.type_code !== "treachery" && card.type_code !== "minion") return null;

  const code = card.code;
  const rName = (card.real_name || "").toLowerCase();

  // Named high-impact staples (exact rules fidelity!)
  if (code === "01189" || rName === "gang-up") {
    if (isAlterEgo) return null; // Surge button handles AE!
    return { kind: "gang_up", summary: "⚔️ El Vilà i cada sequaç enfrontat t'ataquen!" };
  }
  if (code === "01188" || rName === "caught off guard") {
    return {
      kind: "caught_off_guard",
      surgeFallback: true,
      summary: "🗑️ Descarta 1 millora o suport que controlis (o Onada si no en tens)",
    };
  }
  if (code === "01193" || rName === "under fire") {
    return { kind: "under_fire", summary: "💀 Revela 1 carta addicional del maço d'encontres (+ Onada)!" };
  }
  if (code === "01106" || rName === "stampede") {
    if (isAlterEgo) return null;
    return { kind: "stampede", summary: "🦏 Rino t'ataca! Si fa dany, el defensor queda ATORDIT" };
  }
  if (code === "01122" || rName === "klaw's vengeance") {
    return isAlterEgo
      ? { kind: "klaw_vengeance", summary: "🃏 Descarta 1 carta a l'atzar de la mà" }
      : { kind: "klaw_vengeance", summary: "⚔️ Klaw t'ataca! Si fa dany, +1 amenaça al Pla Principal" };
  }
  if (code === "01124" || rName === "sound manipulation") {
    return isAlterEgo
      ? { kind: "sound_manipulation", summary: "💚 Klaw cura 4 de dany (o Onada si ja està al màxim)" }
      : { kind: "sound_manipulation", summary: "💥 Reps 2 de dany i Klaw cura 2 de dany" };
  }
  if (code === "01123" || rName === "sonic boom") {
    return {
      kind: "sonic_boom",
      summary: "🔊 Tria: gastar ⚡🧠✊ o esgotar tots els teus personatges",
    };
  }
  if (code.startsWith("01144") || rName === "android efficiency") {
    return {
      kind: "android_efficiency",
      summary: "🤖 Cada jugador posa la 1a carta del seu maço com a Dron d'Ultron",
    };
  }
  if (code === "01146" || rName === "repair sequence") {
    return {
      kind: "repair_sequence",
      surgeFallback: true,
      summary: "💚 Ultron cura 2 PV per cada Dron enfrontat (o Onada si 0)",
    };
  }
  if (code === "01147" || rName === "swarm attack") {
    return {
      kind: "swarm_attack",
      summary: "🤖 Cada Dron enfrontat ataca (o entra 1 Dron nou si no n'hi ha)",
    };
  }
  if (code === "01145" || rName === "rage of ultron") {
    return isAlterEgo
      ? { kind: "rage_of_ultron", summary: "📋 Ultron conspira i descartes 1 carta del maço per amenaça" }
      : { kind: "rage_of_ultron", summary: "⚔️ Ultron ataca i descartes 1 carta del maço per dany" };
  }
  if (code === "02029" || rName === "death from above") {
    return isAlterEgo
      ? { kind: "death_from_above", summary: "📋 Duende Verde conspira amb +Fase PLA" }
      : { kind: "death_from_above", summary: "⚔️ Duende Verde ataca amb +Fase ATC" };
  }
  if (code === "02031" || rName === "overconfidence") {
    return isAlterEgo
      ? { kind: "overconfidence", summary: "📋 Conspira (si posa ≥3 amenaça → Onada!)" }
      : { kind: "overconfidence", summary: "⚔️ Ataca (si fa ≥3 dany → Onada!)" };
  }
  if (code === "02030" || rName === "i see you") {
    return {
      kind: "i_see_you",
      summary: isAlterEgo
        ? "⚔️ Duende Verde t'ataca fins i tot en Alter-Ego (sense carta d'impuls)!"
        : "⚔️ Duende Verde t'ataca!",
    };
  }
  if (code === "04068" || rName === "hard as nails") {
    return {
      kind: "hard_as_nails",
      summary: "🛡️ Vilà guanya DUR (si ja en té, cura 3 PV)",
    };
  }
  if (code === "21121" || rName === "deviant syndrome") {
    return {
      kind: "deviant_syndrome",
      summary: "🛡️ Vilà guanya DUR (si ja en té, +2 amenaça al Pla Principal)",
    };
  }
  if (code === "01110" || code === "04066" || rName === "hydra bomber") {
    return {
      kind: "hydra_bomber",
      summary: "💣 Tria: rebre 2 de dany O posar +1 amenaça al Pla Principal",
    };
  }
  if (code === "04136" || rName === "bitter rival") {
    return {
      kind: "bitter_rival",
      summary: "💤 Esgota 1 personatge teu per cada pla secundari en joc",
    };
  }
  if (code === "04137" || rName === "spreading lies") {
    return {
      kind: "spreading_lies",
      summary: "📋 +2 amenaça a CADA pla en joc (principal i secundaris)",
    };
  }
  if (code === "04138" || rName === "infinite power") {
    return {
      kind: "infinite_power",
      summary: isAlterEgo
        ? "🛡️ Vilà guanya DUR i conspira!"
        : "🛡️ Vilà guanya DUR i t'ataca!",
    };
  }
  if (code === "04120" || rName === "mind ray") {
    return isAlterEgo
      ? { kind: "mind_ray", summary: "🌀 Zola conspira i quedes CONFÚS!" }
      : { kind: "mind_ray", summary: "⚡ Zola ataca i quedes ATORDIT!" };
  }
  if (code === "01192" || rName === "masterplan") {
    return {
      kind: "masterplan",
      summary: "📋 +4 amenaça a cada pla secundari (o cerca i revela 1 pla secundari)",
    };
  }
  if (code === "04067" || rName === "full auto") {
    if (isAlterEgo) return null;
    return {
      kind: "full_auto",
      summary: "🔫 Descarta ATC del vilà cartes d'encontre i rep 1 dany per cada ★",
    };
  }
  if (code === "04106" || rName === "hunted by hydra") {
    return {
      kind: "hunted_by_hydra",
      summary: "💥 Cada jugador en Heroi rep 1 dany i descarta 1 carta a l'atzar",
    };
  }
  if (code === "01111" || rName === "explosion") {
    return {
      kind: "explosion",
      surgeFallback: true,
      summary: "💣 Si Amenaza de bomba és en joc, rep dany igual a la seva amenaça (o Onada)",
    };
  }
  if (code === "04069" || rName === "raid the armory") {
    return {
      kind: "raid_armory",
      summary: "🔫 Descarta del maço d'encontres fins trobar un accessori Arma i revela'l",
    };
  }
  if (code === "32070" || rName === "unrelenting savage") {
    return {
      kind: "unrelenting_savage",
      summary: isAlterEgo
        ? "📋 Sabretooth conspira (+1 PLA si no té dany)"
        : "⚔️ Sabretooth ataca (+1 ATC si no té dany)",
    };
  }
  if (code === "04121" || rName === "technological enhancements") {
    return {
      kind: "test_counter",
      amount: 1,
      summary: "🧪 +1 comptador de Prova al Pla Principal",
    };
  }

  // Generic When Revealed parsing (ignoring Boost section after <hr />)
  const beforeBoost = (card.real_text || "").split(/<hr\s*\/?>/i)[0] || "";
  const cleaned = beforeBoost
    .replace(/<\/?(?:b|i|em|strong)>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Extract form-specific clause if present
  let clause = cleaned;
  const aeClause = cleaned.match(/When Revealed \(Alter[-_ ]Ego\)\s*:\s*([^]+?)(?=When Revealed \(Hero\)\s*:|$)/i);
  const heroClause = cleaned.match(/When Revealed \(Hero\)\s*:\s*([^]+?)(?=When Revealed \(Alter[-_ ]Ego\)\s*:|$)/i);
  if (aeClause || heroClause) {
    clause = isAlterEgo ? (aeClause?.[1] ?? "") : (heroClause?.[1] ?? "");
  } else {
    const genClause = cleaned.match(/When Revealed\s*:\s*([^]+)$/i);
    if (!genClause) return null;
    clause = genClause[1];
  }
  if (!clause) return null;

  const low = clause.toLowerCase();
  // Skip pure villain attack/scheme/surge (already handled by dedicated modal buttons!)
  if (
    /^(?:this card gains )?surge\.?$/i.test(clause.trim()) ||
    /^(?:the villain|[A-Z][\w ]+) (?:attacks you|schemes)\.?$/i.test(clause.trim())
  ) {
    return null;
  }

  const surgeFallback = /this card gains surge|gains surge/i.test(low);

  // Generic: Give villain tough
  if (/give (?:the villain|[A-Z][\w ]+?) a tough status card/i.test(clause)) {
    return {
      kind: "give_villain_tough",
      surgeFallback,
      summary: surgeFallback
        ? "🛡️ Vilà guanya DUR (si ja en té → Onada)"
        : "🛡️ Vilà guanya estat DUR!",
    };
  }

  // Generic: Villain heals X damage
  const healM = clause.match(/(?:the villain|[A-Z][\w ]+?) heals (\d+) damage/i);
  if (healM) {
    const amt = parseInt(healM[1], 10);
    return {
      kind: "heal_villain",
      amount: amt,
      surgeFallback,
      summary: surgeFallback
        ? `💚 El Vilà cura ${amt} PV (si 0 → Onada)`
        : `💚 El Vilà cura ${amt} de dany`,
    };
  }

  // Generic: Stun / Confuse player
  if (/you are stunned|stun your (?:hero|identity)/i.test(low)) {
    return {
      kind: "stun_player",
      surgeFallback,
      summary: surgeFallback ? "⚡ Quedes ATORDIT (si ja ho estàs → Onada)" : "⚡ Quedes ATORDIT!",
    };
  }
  if (/you are confused|confuse your (?:hero|identity)/i.test(low)) {
    return {
      kind: "confuse_player",
      surgeFallback,
      summary: surgeFallback ? "🌀 Quedes CONFÚS (si ja ho estàs → Onada)" : "🌀 Quedes CONFÚS!",
    };
  }

  // Generic: Exhaust identity
  if (/exhaust your (?:identity|hero|alter-ego)/i.test(low)) {
    return { kind: "exhaust_identity", summary: "💤 Esgota la teva identitat!" };
  }

  // Generic: Discard X cards at random
  const discM = clause.match(/discard (\d+) cards? at random from your hand/i);
  if (discM) {
    const amt = parseInt(discM[1], 10);
    return {
      kind: "discard_random_hand",
      amount: amt,
      summary: `🃏 Descarta ${amt} carta(es) a l'atzar de la mà`,
    };
  }

  // Generic: Place X threat on main scheme / each scheme
  const thAll = clause.match(/place (\d+) threat on each scheme/i);
  if (thAll) {
    const amt = parseInt(thAll[1], 10);
    return {
      kind: "place_threat",
      amount: amt,
      scope: "all_schemes",
      summary: `📋 +${amt} amenaça a cada pla en joc`,
    };
  }
  const thMain = clause.match(/place (\d+) threat on the main scheme/i);
  if (thMain) {
    const amt = parseInt(thMain[1], 10);
    return {
      kind: "place_threat",
      amount: amt,
      scope: "main_scheme",
      summary: `📋 +${amt} amenaça al Pla Principal`,
    };
  }

  // Generic: Deal X damage to each friendly character / each hero / you
  const dmgAll = clause.match(/deal (\d+) (?:indirect )?damage to each (friendly character|hero|character you control)/i);
  if (dmgAll) {
    const amt = parseInt(dmgAll[1], 10);
    const scope = dmgAll[2].toLowerCase().includes("hero") ? "each_hero" : "each_friendly";
    return {
      kind: "deal_damage",
      amount: amt,
      scope,
      summary:
        scope === "each_hero"
          ? `💥 ${amt} de dany a cada heroi`
          : `💥 ${amt} de dany a cada personatge amic`,
    };
  }
  const dmgSelf = clause.match(/(?:deal (\d+) (?:indirect )?damage to (?:you|your hero|your identity)|take (\d+) (?:indirect )?damage)/i);
  if (dmgSelf) {
    const amt = parseInt(dmgSelf[1] || dmgSelf[2], 10);
    return {
      kind: "deal_damage",
      amount: amt,
      scope: "player",
      summary: `💥 Reps ${amt} de dany`,
    };
  }

  // Generic: Deal X facedown encounter cards
  const encSelf = clause.match(/deal (?:yourself|you|each player) (\d+) facedown encounter cards?/i);
  if (encSelf) {
    const amt = parseInt(encSelf[1], 10);
    return {
      kind: "deal_encounter",
      amount: amt,
      scope: /each player/i.test(encSelf[0]) ? "each_hero" : "player",
      summary: `💀 +${amt} carta(es) d'encontre cap per avall`,
    };
  }

  return null;
}

// ============================================================================
// ONADA C: ALLY & SUPPORT ACTIVE ACTION PARSERS
// ============================================================================

export interface AllyActiveAction {
  id: string;
  label: string;
  tooltip: string;
  kind:
    | "return_to_hand"
    | "aoe_damage"
    | "vision_boost"
    | "ready_self"
    | "heal_identity"
    | "heal_self"
    | "goliath_boost"
    | "damage_enemy"
    | "remove_threat"
    | "draw_card"
    | "boom_add"
    | "boom_detonate"
    | "annabelle_search";
  amount?: number;
  selfDamage?: number;
  requiresExhaust?: boolean;
  consumesCounter?: boolean;
  discardsSelf?: boolean;
  spendResource?: "energy" | "physical" | "mental" | "any";
  formOnly?: "hero" | "alter_ego";
  tone: "rose" | "sky" | "amber" | "emerald" | "purple";
}

export function getAllyActiveActions(card?: CardData): AllyActiveAction[] {
  if (!card || card.type_code !== "ally") return [];
  const tip = cleanCardText(card.text || card.real_text || "");
  const code = card.code;
  const rName = (card.real_name || "").toLowerCase();

  // Named high-impact Allies (including reprints!)
  if (code === "01020" || code === "61025") {
    return [{ id: "hellcat_bounce", label: "↩️ Tornar mà", tooltip: tip, kind: "return_to_hand", tone: "amber" }];
  }
  if (code === "01030" || code === "04020") {
    return [
      {
        id: "wm_aoe",
        label: "💥 1 AoE (-2 PV)",
        tooltip: tip,
        kind: "aoe_damage",
        amount: 1,
        selfDamage: 2,
        requiresExhaust: true,
        tone: "rose",
      },
    ];
  }
  if (code === "01068") {
    return [
      {
        id: "vision_boost",
        label: "⚡ +2 INT/ATC",
        tooltip: tip,
        kind: "vision_boost",
        amount: 2,
        spendResource: "energy",
        tone: "purple",
      },
    ];
  }
  if (code === "15002") {
    return [{ id: "qs_ready", label: "⚡ Preparar (1/fase)", tooltip: tip, kind: "ready_self", tone: "amber" }];
  }
  if (code === "21190") {
    return [
      {
        id: "sif_ready",
        label: "✊ Preparar",
        tooltip: tip,
        kind: "ready_self",
        spendResource: "physical",
        tone: "amber",
      },
    ];
  }
  if (code === "19002") {
    return [
      {
        id: "mantis_heal",
        label: "💚 +3 PV (-1 PV)",
        tooltip: tip,
        kind: "heal_identity",
        amount: 3,
        selfDamage: 1,
        requiresExhaust: true,
        tone: "emerald",
      },
    ];
  }
  if (code === "09002") {
    return [
      {
        id: "wong_heal",
        label: "💚 +1 PV Identitat",
        tooltip: tip,
        kind: "heal_identity",
        amount: 1,
        requiresExhaust: true,
        tone: "emerald",
      },
    ];
  }
  if (code === "14013") {
    return [
      {
        id: "warlock_heal",
        label: "🧠 +2 PV propi",
        tooltip: tip,
        kind: "heal_self",
        amount: 2,
        spendResource: "mental",
        tone: "emerald",
      },
    ];
  }
  if (code === "04013" || code === "23015" || rName === "goliath") {
    return [
      {
        id: "goliath_boost",
        label: "💪 +4 ATC (descart fi)",
        tooltip: tip,
        kind: "goliath_boost",
        amount: 4,
        tone: "rose",
      },
    ];
  }
  if (code === "20011") {
    return [
      {
        id: "jackflag_shot",
        label: "💥 2 Dany (-1 bala)",
        tooltip: tip,
        kind: "damage_enemy",
        amount: 2,
        requiresExhaust: true,
        consumesCounter: true,
        formOnly: "hero",
        tone: "rose",
      },
    ];
  }
  if (code === "43013") {
    return [
      { id: "boom_add", label: "💣 +1 Boom", tooltip: tip, kind: "boom_add", requiresExhaust: true, tone: "amber" },
      { id: "boom_det", label: "💥 Detonar AoE", tooltip: tip, kind: "boom_detonate", discardsSelf: true, tone: "rose" },
    ];
  }
  if (code === "25003") {
    return [
      {
        id: "annabelle_search",
        label: "🔍 Top 5 Valquíria",
        tooltip: tip,
        kind: "annabelle_search",
        requiresExhaust: true,
        formOnly: "alter_ego",
        tone: "sky",
      },
    ];
  }
  if (code === "59008") {
    return [
      {
        id: "cho_draw",
        label: "🃏 +1 Carta",
        tooltip: tip,
        kind: "draw_card",
        amount: 1,
        requiresExhaust: true,
        tone: "sky",
      },
    ];
  }

  // Generic simple Ally Action parsing
  const raw = (card.real_text || "").replace(/<\/?(?:b|i|em|strong)>/gi, "");
  const actM = raw.match(/(Hero Action|Alter-Ego Action|Action)\s*:\s*([^\n]+)/i);
  if (!actM) return [];
  const hdr = actM[1].toLowerCase();
  const body = actM[2].trim();
  const formOnly = hdr.includes("alter-ego") ? "alter_ego" : hdr.includes("hero") ? "hero" : undefined;
  const parts = body.split(/→|->/);
  const pre = parts.length > 1 ? parts[0] : "";
  const post = parts.length > 1 ? parts[1] : body;
  const requiresExhaust = /\bexhaust\b/i.test(pre);

  if (/return (?:this ally|this card|[A-Z][\w ]+) to your hand/i.test(post) && !/end of the phase/i.test(post)) {
    return [{ id: "gen_bounce", label: "↩️ Tornar mà", tooltip: tip, kind: "return_to_hand", requiresExhaust, formOnly, tone: "amber" }];
  }
  const drawM = post.match(/draw (\d+) cards?/i);
  if (drawM && requiresExhaust && !/discard|spend/i.test(pre)) {
    const amt = parseInt(drawM[1], 10);
    return [{ id: "gen_draw", label: `🃏 +${amt} Carta`, tooltip: tip, kind: "draw_card", amount: amt, requiresExhaust, formOnly, tone: "sky" }];
  }
  const healM = post.match(/heal (\d+) damage from (?:an identity|your identity|a friendly character)/i);
  if (healM && requiresExhaust && !/spend/i.test(pre)) {
    const amt = parseInt(healM[1], 10);
    const selfD = pre.match(/deal (\d+) damage to/i);
    return [{ id: "gen_heal", label: `💚 +${amt} PV`, tooltip: tip, kind: "heal_identity", amount: amt, selfDamage: selfD ? parseInt(selfD[1], 10) : 0, requiresExhaust, formOnly, tone: "emerald" }];
  }
  return [];
}

export interface SupportActiveAction {
  id: string;
  label: string;
  tooltip: string;
  kind:
    | "remove_threat"
    | "deal_damage"
    | "heal_friendly"
    | "heal_and_clear_status"
    | "beat_cop_move"
    | "beat_cop_blast"
    | "ready_ally"
    | "hall_of_heroes_draw"
    | "quinjet_deploy"
    | "ronnie_williams"
    | "jessica_apt_search"
    | "agatha_peek"
    | "fertile_ground"
    | "project_rebirth"
    | "safe_house_29"
    | "conditioning_room"
    | "aamir_khan"
    | "sanctum_sanctorum"
    | "serval_industries"
    | "citt_ready"
    | "munitions_load"
    | "munitions_transfer"
    | "soul_world_heal"
    | "defensive_training";
  amount?: number;
  requiresExhaust?: boolean;
  consumesCounter?: number;
  discardsSelf?: boolean;
  formOnly?: "hero" | "alter_ego";
  tone: "rose" | "sky" | "amber" | "emerald" | "purple";
}

export function getSupportActiveActions(card?: CardData): SupportActiveAction[] {
  if (!card || card.type_code !== "support") return [];
  const tip = cleanCardText(card.text || card.real_text || "");
  const code = card.code;
  const rName = (card.real_name || "").toLowerCase();

  if (code === "01064" || code === "08016" || code === "27045" || rName === "surveillance team") {
    return [{ id: "surv_team", label: "📋 -1 Amenaça (-1 ús)", tooltip: tip, kind: "remove_threat", amount: 1, requiresExhaust: true, consumesCounter: 1, tone: "sky" }];
  }
  if (code === "01063" || code === "08015" || code === "04048" || rName === "interrogation room") {
    return [{ id: "interrog_room", label: "📋 -1 Amenaça", tooltip: tip, kind: "remove_threat", amount: 1, requiresExhaust: true, tone: "sky" }];
  }
  if (code === "01080" || code === "09018" || rName === "med team") {
    return [{ id: "med_team", label: "💚 +2 PV amic (-1 ús)", tooltip: tip, kind: "heal_friendly", amount: 2, requiresExhaust: true, consumesCounter: 1, tone: "emerald" }];
  }
  if (code === "09019" || code === "56044" || code === "64017" || rName === "the night nurse") {
    return [{ id: "night_nurse", label: "💚 +1 PV i -1 Estat", tooltip: tip, kind: "heal_and_clear_status", amount: 1, requiresExhaust: true, consumesCounter: 1, tone: "emerald" }];
  }
  if (code === "10029" || rName === "beat cop") {
    return [
      { id: "beat_move", label: "📋 Moure 1 amenaça aquí", tooltip: tip, kind: "beat_cop_move", amount: 1, requiresExhaust: true, tone: "sky" },
      { id: "beat_blast", label: "💥 Descartar → Dany=Amenaça", tooltip: tip, kind: "beat_cop_blast", requiresExhaust: true, discardsSelf: true, tone: "rose" },
    ];
  }
  if (code === "23016" || code === "50016" || rName === "command team") {
    return [{ id: "cmd_team", label: "⚡ Preparar Aliat (-1 ús)", tooltip: tip, kind: "ready_ally", requiresExhaust: true, consumesCounter: 1, tone: "amber" }];
  }
  if (code === "06017" || code === "25016" || rName === "hall of heroes") {
    return [{ id: "hall_heroes", label: "🃏 -3 Glòria → +3 Cartes", tooltip: tip, kind: "hall_of_heroes_draw", amount: 3, requiresExhaust: true, consumesCounter: 3, formOnly: "alter_ego", tone: "amber" }];
  }
  if (code === "03019") {
    return [{ id: "quinjet_play", label: "✈️ Posar Aliat Vengador", tooltip: tip, kind: "quinjet_deploy", discardsSelf: true, tone: "sky" }];
  }
  if (code === "29010") {
    return [{ id: "ronnie_w", label: "💚 +2 PV / ⚡ +1 Progrés", tooltip: tip, kind: "ronnie_williams", requiresExhaust: true, formOnly: "alter_ego", tone: "purple" }];
  }
  if (code === "04034") {
    return [{ id: "jd_apt", label: "🔍 Top 5 carta d'Aspecte", tooltip: tip, kind: "jessica_apt_search", requiresExhaust: true, formOnly: "alter_ego", tone: "sky" }];
  }
  if (code === "15007") {
    return [{ id: "agatha_peek", label: "🔮 Top 3 → 1 a mà", tooltip: tip, kind: "agatha_peek", requiresExhaust: true, formOnly: "alter_ego", tone: "purple" }];
  }
  if (code === "16007") {
    return [{ id: "fertile_g", label: "🌱 +1 Creixement i +1 Carta", tooltip: tip, kind: "fertile_ground", requiresExhaust: true, formOnly: "alter_ego", tone: "emerald" }];
  }
  if (code === "20007") {
    return [{ id: "proj_rebirth", label: "🃏 +1 Carta / 💚 +3 PV", tooltip: tip, kind: "project_rebirth", requiresExhaust: true, formOnly: "alter_ego", tone: "emerald" }];
  }
  if (code === "08005") {
    return [{ id: "safehouse29", label: "♻️ Recuperar Preparació", tooltip: tip, kind: "safe_house_29", requiresExhaust: true, formOnly: "alter_ego", tone: "amber" }];
  }
  if (code === "18008") {
    return [{ id: "cond_room", label: "♻️ Atac/Interv. + 1 PV", tooltip: tip, kind: "conditioning_room", requiresExhaust: true, formOnly: "alter_ego", tone: "emerald" }];
  }
  if (code === "05006") {
    return [{ id: "aamir_k", label: "♻️ Descart→Maço i +1 Carta", tooltip: tip, kind: "aamir_khan", requiresExhaust: true, formOnly: "alter_ego", tone: "sky" }];
  }
  if (code === "09008") {
    return [{ id: "sanctum_s", label: "🔮 Encanteri→Maço i +1 Carta", tooltip: tip, kind: "sanctum_sanctorum", requiresExhaust: true, formOnly: "alter_ego", tone: "purple" }];
  }
  if (code === "14007") {
    return [{ id: "serval_ind", label: "♻️ 2 Mercurio→Maço", tooltip: tip, kind: "serval_industries", requiresExhaust: true, formOnly: "alter_ego", tone: "sky" }];
  }
  if (code === "12007") {
    return [{ id: "army_ants", label: "🐜 1 Dany enemic", tooltip: tip, kind: "deal_damage", amount: 1, requiresExhaust: true, formOnly: "hero", tone: "rose" }];
  }
  if (code === "17021") {
    return [{ id: "citt_r", label: "⚡ 2 rec → Preparar Guardià", tooltip: tip, kind: "citt_ready", requiresExhaust: true, formOnly: "hero", tone: "amber" }];
  }
  if (code === "23003") {
    return [
      { id: "mun_load", label: "🔫 +2 Munició (AE)", tooltip: tip, kind: "munitions_load", requiresExhaust: true, formOnly: "alter_ego", tone: "amber" },
      { id: "mun_xfer", label: "🔫 Passar a Máquina (H)", tooltip: tip, kind: "munitions_transfer", requiresExhaust: true, formOnly: "hero", tone: "rose" },
    ];
  }
  if (code === "21033") {
    return [{ id: "soul_world", label: "💚 Curar TOTS els PV (-1 Ànima)", tooltip: tip, kind: "soul_world_heal", requiresExhaust: true, consumesCounter: 1, formOnly: "alter_ego", tone: "emerald" }];
  }
  if (code === "22034") {
    return [{ id: "def_train", label: "♻️ Esdev. Protecció→Maço", tooltip: tip, kind: "defensive_training", requiresExhaust: true, consumesCounter: 1, formOnly: "alter_ego", tone: "emerald" }];
  }

  // Generic Support Actions (threat removal, damage, ready ally — skip draw/heal/resource already handled!)
  const raw = (card.real_text || "").replace(/<\/?(?:b|i|em|strong)>/gi, "");
  const actM = raw.match(/(Hero Action|Alter-Ego Action|Action)\s*:\s*([^\n]+)/i);
  if (!actM) return [];
  const hdr = actM[1].toLowerCase();
  const body = actM[2].trim();
  const formOnly = hdr.includes("alter-ego") ? "alter_ego" : hdr.includes("hero") ? "hero" : undefined;
  const parts = body.split(/→|->/);
  if (parts.length < 2) return [];
  const pre = parts[0];
  const post = parts[1];
  const requiresExhaust = /\bexhaust\b/i.test(pre);
  const consumesCounter = /remove (\d+) .*counters?/i.test(pre) ? parseInt(pre.match(/remove (\d+) .*counters?/i)![1], 10) : 0;

  if (!requiresExhaust) return [];
  const thwM = post.match(/remove (\d+) threat from a scheme/i);
  if (thwM && !/spend/i.test(pre)) {
    const amt = parseInt(thwM[1], 10);
    return [{ id: "gen_sup_thw", label: `📋 -${amt} Amenaça`, tooltip: tip, kind: "remove_threat", amount: amt, requiresExhaust, consumesCounter: consumesCounter || undefined, formOnly, tone: "sky" }];
  }
  const dmgM = post.match(/deal (\d+) damage to (?:an enemy|a minion|the villain)/i);
  if (dmgM && !/spend/i.test(pre)) {
    const amt = parseInt(dmgM[1], 10);
    return [{ id: "gen_sup_dmg", label: `💥 ${amt} Dany`, tooltip: tip, kind: "deal_damage", amount: amt, requiresExhaust, consumesCounter: consumesCounter || undefined, formOnly, tone: "rose" }];
  }
  if (/ready an ally/i.test(post) && !/spend/i.test(pre)) {
    return [{ id: "gen_sup_ready", label: "⚡ Preparar Aliat", tooltip: tip, kind: "ready_ally", requiresExhaust, consumesCounter: consumesCounter || undefined, formOnly, tone: "amber" }];
  }

  return [];
}
