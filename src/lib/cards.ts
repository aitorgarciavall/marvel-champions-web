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
  packName: string;
  cardCount: number;
  previewImage?: string | null;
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

/**
 * Calculates how many resources `paymentCard` generates when paying for `targetCard`.
 * Handles double-resource cards (Energy, Genius, Strength, Vibranium) AND
 * "The Power of Justice/Aggression/Leadership/Protection/All of Us" aspect doubling!
 */
export function getResourceValueForTarget(
  paymentCard?: CardData,
  targetCard?: CardData
): { count: number; doubledByAspect: boolean } {
  const base = getCardResources(paymentCard);
  if (!paymentCard || !targetCard) {
    return { count: base.total, doubledByAspect: false };
  }
  const realName = (paymentCard.real_name || paymentCard.name).toLowerCase();
  const isPowerOfAspect =
    realName.startsWith("the power of ") &&
    paymentCard.faction_code === targetCard.faction_code;
  const isPowerInAll =
    realName === "the power in all of us" && targetCard.faction_code === "basic";

  if ((isPowerOfAspect || isPowerInAll) && base.total > 0) {
    return { count: base.total * 2, doubledByAspect: true };
  }
  return { count: base.total, doubledByAspect: false };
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
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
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

export function hasSurgeKeyword(card?: CardData): boolean {
  const txt = `${card?.real_text ?? ""} ${card?.text ?? ""}`;
  return /\bSurge\b|\bOleada\b/i.test(txt);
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
  return m ? parseInt(m[1], 10) : 0;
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
