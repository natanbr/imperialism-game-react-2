// The Council of Governors (M10, FR-290 to FR-294; rules 01 sections 4 and 4a). Imp1 meets about every 10 years over 100
// years and hides its nomination weights and the governors' rule (gaps E1); these are the remake's defaults, decision
// cards Q50 to Q56.
export const COUNCIL = {
  /** FR-290 (Q50): the first meeting turn (Summer 1817), then one every `interval` turns up to the turn limit. */
  firstTurn: 10,
  interval: 10,
  /** FR-503 (Q121): a winner must exceed the share, with abstaining governors included in the denominator. */
  twoPowerVoteShare: { numerator: 1, denominator: 2 },
  standardVoteShare: { numerator: 2, denominator: 3 },
  /** FR-293 (Q52): the relation floor at meetings before the forced final vote. */
  minRelationPoints: 50,
  /** FR-291 (Q54): standing = score + provinceWeight x provinces + floor(militaryWeight x military strength). */
  provinceWeight: 100,
  militaryWeight: 10,
  /**
   * FR-1159 (J5, OC-47): the original's calendar for a game begun with `originalCouncil`. Rules 01 §2: the Council meets
   * at the start of Spring in 1825, 1835, ... 1915; Spring 1815 is turn 1 at 4 turns a year, so Spring 1825 is turn 41.
   * The interval is inferred [?] from those years (ten years = 40 turns); live 2026-12-10 the first meeting came ten years in.
   */
  original: { firstTurn: 41, interval: 40 },
  /**
   * FR-1156, FR-1157 (J5, OC-06; rules 01 §4, 4a; gaps E1): the Council Projection. Every weight is inferred [?]: the three
   * strengths count equally, each as its share among the Great Powers holding a province; an alliance adds this many
   * relation levels to diplomatic strength; a colony counts the top level (rules 07 §4: "your relationship counts as
   * maximum").
   */
  projection: { scale: 1000, allianceLevels: 4, colonyLevel: 8 },
} as const;
