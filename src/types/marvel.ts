export interface CardData {
  code: string;
  name: string;
  real_name?: string | null;
  subname?: string | null;
  pack_code: string;
  pack_name: string;
  type_code: string;
  type_name: string;
  faction_code: string;
  faction_name: string;
  card_set_code?: string | null;
  card_set_name?: string | null;
  card_set_type_name_code?: string | null;
  linked_to_code?: string | null;
  linked_to_name?: string | null;
  position?: number;
  set_position?: number | null;
  cost?: number | null;
  quantity: number;
  deck_limit?: number | null;
  hand_size?: number | null;
  health?: number | null;
  health_per_hero?: boolean;
  thwart?: number | null;
  thwart_cost?: number | null;
  attack?: number | null;
  attack_cost?: number | null;
  defense?: number | null;
  recover?: number | null;
  scheme?: number | null;
  boost?: number | null;
  threat?: number | null;
  base_threat?: number | null;
  base_threat_fixed?: boolean;
  escalation_threat?: number | null;
  escalation_threat_fixed?: boolean;
  stage?: string | null;
  resource_energy?: number | null;
  resource_physical?: number | null;
  resource_mental?: number | null;
  resource_wild?: number | null;
  traits?: string | null;
  real_traits?: string | null;
  text?: string | null;
  real_text?: string | null;
  back_text?: string | null;
  flavor?: string | null;
  double_sided?: boolean;
  is_unique?: boolean;
  permanent?: boolean;
  imagesrc?: string | null;
  backimagesrc?: string | null;
  colors?: string[];
}

export interface StatusTokens {
  stunned: boolean;
  confused: boolean;
  tough: boolean;
  stunnedCount?: number; // 0, 1, or 2 (for Steady characters)
  confusedCount?: number; // 0, 1, or 2 (for Steady characters)
}

export interface CardInstance {
  uid: string;
  code: string;
  exhausted: boolean;
  faceDown: boolean;
  flipped?: boolean; // e.g., Hero <-> Alter-Ego or Main Scheme A <-> B
  damage: number;
  threat: number;
  counters: number;
  status: StatusTokens;
  ownerId?: string;
  attachedToKind?: "villain" | "minion" | "sideScheme" | "mainScheme" | "ally";
  attachedToUid?: string;
  tempAtkBonus?: number;
  tempThwBonus?: number;
  discardAtEndOfPhase?: boolean;
}

export type PlayerAspect = "justice" | "aggression" | "leadership" | "protection" | "pool";

export type StandardSetCode = "standard" | "standard_ii" | "standard_iii" | "standard_pvp";
export type ExpertSetCode = "none" | "expert" | "expert_ii";

export interface SpecialHeroDeck {
  title: string;
  mode: "deck" | "weather"; // Doctor Strange invocation deck vs Storm weather selector
  cards: CardInstance[];
  activeCard: CardInstance | null;
  discard: CardInstance[];
}

export interface ExtraVillainUnit {
  id: string;
  code: string;
  hp: number;
  maxHp: number;
  status: StatusTokens;
  active: boolean;
}

export interface CampaignState {
  enabled: boolean;
  campaignName: string;
  scenarioNumber: number;
  creditsOrReputation: number;
  notes: string;
  selectedEvidenceCodes: string[]; // Agents of S.H.I.E.L.D. Evidence board
}

export interface PlayerDeckChoice {
  heroCode: string; // e.g. "01001a"
  aspect: PlayerAspect;
  deckName: string;
  marvelcdbId?: number;
  slots?: Record<string, number>; // explicit card code -> qty
}

export interface ResourcePool {
  energy: number;
  physical: number;
  mental: number;
  wild: number;
}

export interface PlayerState {
  id: string;
  name: string;
  isHost?: boolean;
  connected: boolean;
  heroCode: string;
  alterEgoCode: string;
  isAlterEgo: boolean;
  identityForms?: string[]; // Ordered list of all forms for 3+ form heroes (Ant-Man, Wasp, Angel, Ironheart)
  currentFormIndex?: number;
  specialDeck?: SpecialHeroDeck | null; // Doctor Strange Invocation deck, Storm Weather deck, etc.
  areaLabel?: string; // Epic / Kang split area label ("Àrea A", "Àrea B"...)
  flippedThisRound: boolean;
  identityAbilityUsedThisRound?: boolean; // e.g., Peter Parker (+1 mental), Venom (+1 wild), Steve Rogers (-1 ally)
  identityPhaseFlags?: Record<string, boolean>; // once-per-phase identity triggers (Thor, Gamora, X-23, Cable, etc.)
  basicReadyUsedThisPhase?: boolean; // e.g., Quicksilver (ready once per phase after basic power)
  identityCounters?: number; // Groot growth, Drax vengeance, War Machine ammo, Ironheart progress, Spider-Ham toon, Gambit charge, Iron Fist chi
  identityCounterLabel?: string;
  roundAspectBonuses?: string[]; // Spider-Woman: unique aspects played this round (+1 THW/ATK/DEF each)
  roundHeroStatBonus?: number; // Adam Warlock Leadership (+1 THW/ATK/DEF until end of round)
  phaseAttackBonus?: number; // Fluid Motion (+1 ATK until end of phase)
  nextBasicAttackBonus?: {
    atk: number;
    overkill?: boolean;
    piercing?: boolean;
    label?: string;
  } | null; // Hand Cannon, Godslayer, Sharp Claws, Super-Charged
  tuckedCards?: CardInstance[]; // Silk, Echo tucked cards under identity
  setAsideCards?: CardInstance[]; // Valkyrie Death-Glow, Rogue Touched, Iceman Frostbite x6
  nextCardCostDiscount?: number; // pending cost discount from Helicarrier, Deft Focus, Steve Rogers, etc.
  tempHandSizeBonus?: number; // Assess the Situation (+1 hand size until end of phase)
  nemesisTriggered?: boolean;
  identityExhausted: boolean;
  hp: number;
  maxHp: number;
  status: StatusTokens;
  resourcePool: ResourcePool;
  deck: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  playArea: CardInstance[]; // allies, supports, upgrades
  engagedMinions: CardInstance[]; // minions engaged with this player
  dealtEncounter: CardInstance[]; // facedown encounter cards dealt to this player
  obligations: CardInstance[];
  deckName: string;
  aspect: PlayerAspect;
}

export interface VillainState {
  setCode: string;
  setName: string;
  isLeaderScenario?: boolean; // Civil War leader
  difficulty: "standard" | "expert";
  standardSetCode?: StandardSetCode;
  expertSetCode?: ExpertSetCode;
  pursuedCounters?: number; // Standard III Pursued tracker
  modularCode: string;
  modularName: string;
  villainStages: string[]; // ordered card codes e.g. ["01094", "01095"]
  currentStageIndex: number;
  hp: number;
  maxHp: number;
  status: StatusTokens;
  extraVillains?: ExtraVillainUnit[]; // Multi-villain scenarios (Tower Defense, Sinister Six, Four Horsemen)
  attachments: CardInstance[];
  boostCards: CardInstance[];
  mainSchemeStages: string[]; // ordered card codes
  currentMainSchemeIndex: number;
  mainSchemeFlipped: boolean; // false = 1B (front play side), true = 1A (setup side)
  mainSchemeThreat: number;
  mainSchemeThreshold: number;
  mainSchemeCounters?: number; // Zola Test Counters, etc.
  accelerationTokens: number;
  sideSchemes: CardInstance[];
  environments: CardInstance[];
  encounterDeck: CardInstance[];
  encounterDiscard: CardInstance[];
  victoryDisplay?: CardInstance[];
}

export interface GameLogEntry {
  id: string;
  timestamp: number;
  actor: string;
  message: string;
  kind: "action" | "chat" | "phase" | "system";
}

export interface LobbyPlayer {
  id: string;
  name: string;
  isHost: boolean;
  ready: boolean;
  deckChoice: PlayerDeckChoice;
}

export interface ScenarioConfig {
  villainSetCode: string;
  difficulty: "standard" | "expert";
  standardSetCode?: StandardSetCode;
  expertSetCode?: ExpertSetCode;
  modularSetCode: string;
}

export interface VillainActivationState {
  id: string;
  targetPlayerId: string;
  kind: "attack" | "scheme";
  baseValue: number;
  boostCardUids: string[];
  defenseMode: "undefended" | "hero" | "ally";
  defenderPlayerId?: string;
  defenderAllyUid?: string;
  extraModifier: number; // manual +/- adjustment for attachments/cards
  preventAllDamage?: boolean; // Backflip, Shield Block...
  damageReduction?: number; // Defensive Stance (-3), Energy Barrier (-1)...
  threatReduction?: number; // Emergency (-1), Jennifer Walters (-1), Great Responsibility...
  boostCancelledUids?: string[]; // Preemptive Strike, Attacrobatics, Northstar...
  attackInterruptUsed?: boolean; // Spider-Man Spider-Sense (+1 card)...
  boostEffectLogs?: Record<string, string>; // Resolved ★ Boost: summaries per boost card uid
  boostPutInPlayUids?: string[]; // Boost cards that moved into play (minion/attachment/sideScheme) so they aren't discarded
  boostShuffledUids?: string[]; // Boost cards that shuffle back into encounter deck after activation
  postActivationEffects?: {
    stunOnDamage?: boolean;
    exhaustHeroOnDamage?: boolean;
    threatOnDamage?: number;
    threatOnAllyDefeat?: number;
    millDeckPerDamage?: boolean;
    millDeckPerThreat?: boolean;
    surgeIfAtLeast3?: boolean;
    discardUpgradeIfUndefended?: boolean;
    threatIfUndefended?: number;
  };
}

export interface GamePromptOption {
  id: string;
  label: string;
  cardCode?: string;
  cardUid?: string;
  playerId: string;
  effect:
    | "draw_1"
    | "draw_3"
    | "draw_all_1"
    | "ready_hero"
    | "stun_villain"
    | "confuse_villain"
    | "damage_villain_1"
    | "damage_villain_4"
    | "counter_punch"
    | "remove_threat_1"
    | "remove_threat_2"
    | "remove_threat_3"
    | "heal_hero_1"
    | "tough_hero"
    | "discard_card"
    | "exhaust_and_draw"
    | "exhaust_and_thwart_1"
    | "grant_discount"
    | "return_event_to_hand"
    | "flip_psi_energy"
    | "rapid_response_ally"
    | "counterattack_villain"
    | "exhaust_and_draw_all_1"
    | "exhaust_and_tough"
    | "info_only";
  source?: "hand" | "playArea" | "identity";
  cost?: number;
  amount?: number;
}

export interface GamePromptAlert {
  id: string;
  title: string;
  subtitle: string;
  tone: "defense" | "defeat" | "ally" | "flip" | "resource";
  options: GamePromptOption[];
}

export interface RevealedEncounterAlert {
  id: string;
  code: string;
  cardUid?: string;
  playerId: string;
  playerName: string;
  playerWasAlterEgo?: boolean;
  isShadowOfThePast?: boolean;
  hasSurge?: boolean;
  hasPeril?: boolean;
  triggersVillainAttack?: boolean;
  triggersVillainScheme?: boolean;
  quickstrikeMinionUid?: string;
  hasAutoEffect?: boolean;
  autoEffectSummary?: string;
}

export interface CustomSavedDeck {
  id: string;
  name: string;
  heroCode: string;
  aspect: PlayerAspect;
  slots: Record<string, number>;
  updatedAt: number;
}

export interface PendingEventTargetState {
  id: string;
  playerId: string;
  cardCode: string;
  cardName: string;
  kind: "attack" | "thwart";
  targetScope: "enemy" | "minion" | "villain" | "scheme" | "mainScheme" | "sideScheme";
  amount: number;
  isAttack?: boolean;
  isThwart?: boolean;
  overkill?: boolean;
  piercing?: boolean;
  ranged?: boolean;
  ignoresCrisis?: boolean;
  stunTarget?: boolean;
  confuseTarget?: boolean;
  bonusDraw?: number;
  onDefeatRemoveThreat?: number;
  onDefeatDraw?: number;
  note?: string;
}

export interface PendingFriendlyTargetState {
  id: string;
  actorPlayerId: string;
  cardCode: string;
  cardName: string;
  kind: "heal" | "player_aoe" | "play_under_control";
  amount: number;
  allowAllies?: boolean;
  alterEgoOnly?: boolean;
  ranged?: boolean;
  discardToughFirst?: boolean;
  /** Used when a 0-cost "Play under any player's control" card is played directly in multiplayer */
  playCardUid?: string;
}

export interface PendingIdentityModalState {
  id: string;
  playerId: string;
  cardCode: string;
  cardName: string;
  title: string;
  subtitle: string;
  mode:
    | "peek_choose_deck"
    | "peek_view"
    | "peek_pick_one"
    | "peek_encounter_thwart"
    | "search_zone"
    | "discard_hand_for_effect"
    | "select_play_card"
    | "choose_option";
  sourceZone?: "deck" | "discard" | "deck_and_discard" | "hand" | "playArea" | "encounterDeck" | "catalog";
  targetPlayerId?: string;
  cardUids?: string[];
  catalogCodes?: string[]; // for set-aside catalog picks (e.g. Specialized Training)
  cardOriginByUid?: Record<string, "deck" | "discard" | "setAside" | "encounterDeck" | "hand" | "playArea">;
  sourceSummary?: string; // e.g., "Origen: Maço (2) + Descart (1) → En joc"
  minSelect?: number;
  maxSelect?: number;
  destination?:
    | "hand"
    | "playArea"
    | "deck_shuffle"
    | "deck_top"
    | "discard"
    | "swap_deck_top"
    | "swap_discard_top"
    | "effect";
  effectKey?: string;
  spendResource?: "any" | "energy" | "mental" | "wild_bonus";
  options?: { id: string; label: string; description?: string; disabled?: boolean }[];
  extraNote?: string;
}

export interface GameState {
  roomId: string;
  status: "lobby" | "playing";
  outcome: "ongoing" | "victory" | "defeat";
  outcomeReason?: string;
  round: number;
  phase: "player" | "villain";
  firstPlayerIndex: number;
  playerSideSchemePlayedThisRound?: boolean;
  epicAreasEnabled?: boolean;
  campaign?: CampaignState;
  scenario: ScenarioConfig;
  lobbyPlayers: LobbyPlayer[];
  players: PlayerState[];
  villain: VillainState | null;
  pendingActivation?: VillainActivationState | null;
  pendingEventTarget?: PendingEventTargetState | null;
  pendingFriendlyTarget?: PendingFriendlyTargetState | null;
  pendingIdentityModal?: PendingIdentityModalState | null;
  queuedIdentityModals?: PendingIdentityModalState[];
  lastRevealedEncounter?: RevealedEncounterAlert | null;
  pendingPrompt?: GamePromptAlert | null;
  pendingHandTrim?: string[];
  log: GameLogEntry[];
  updatedAt: number;
}
