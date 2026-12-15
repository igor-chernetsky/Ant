import { ProjectBriefV1 } from '../projects/project-brief';
import { EstimateLine } from './estimates.types';
import { dismissTinyEstimateLines } from './estimate-line-anomalies';
import { TH_REGIONAL_CATALOG } from './regional-catalog';

export const ALLOWED_ESTIMATE_TRADES = new Set(
  TH_REGIONAL_CATALOG.map((item) => item.trade),
);

const ELEVATOR_PATTERN =
  /\b(elevator|elevators|lift|lifts|лифт|лифты|passenger\s+lift)\b/i;

function estimateLineIdentity(trade: string, description: string): string {
  const normalizedDescription = description
    .replace(/^Design:\s*/i, '')
    .trim()
    .toLowerCase();
  return `${trade.trim().toLowerCase()}::${normalizedDescription}`;
}

/** Core trades that should not vanish after an additive scope change. */
const CORE_SCOPE_TRADES = new Set([
  'structural',
  'finishing',
  'electrical',
  'plumbing',
  'roofing',
  'demolition',
  'hvac',
  'windows-doors',
  'tiling',
  'flooring',
  'painting',
  'fire-suppression',
  'piling',
  'earthwork',
  'low-voltage',
  'built-in-furniture',
  'plastering',
  'ceilings',
  // Installed devices: keep them when a regeneration forgets one.
  'solar',
  'ev-charger',
  'water-heater',
  'generator',
]);

/**
 * A real suppression system (sprinklers, extinguishing, standpipe, fire pump) —
 * priced at the warehouse/production scale. A generic "fire protection" must NOT
 * land here (see FIRE_DETECTION_PATTERN).
 */
export const FIRE_SUPPRESSION_PATTERN = new RegExp(
  '(?:fire[\\s-]?(?:suppress[\\p{L}\\p{M}]*|extinguish[\\p{L}\\p{M}]*)|sprinkler[\\p{L}\\p{M}]*|standpipe[\\p{L}\\p{M}]*|fire[\\s-]?pump[\\p{L}\\p{M}]*|спринклер[\\p{L}\\p{M}]*|пожаротушен[\\p{L}\\p{M}]*|систем[\\p{L}\\p{M}]*\\s+пожаротушен[\\p{L}\\p{M}]*|ระบบดับเพลิง[\\p{L}\\p{M}]*|เครื่องสูบน้ำดับเพลิง[\\p{L}\\p{M}]*)',
  'iu',
);

/**
 * Fire alarm / smoke detectors / generic "fire protection" or "fire safety" —
 * the cheap, residential/commercial detection tier, not a sprinkler system.
 */
export const FIRE_DETECTION_PATTERN = new RegExp(
  '(?:fire[\\s-]?(?:alarm[\\p{L}\\p{M}]*|detect[\\p{L}\\p{M}]*|protect[\\p{L}\\p{M}]*|safety[\\p{L}\\p{M}]*)|smoke[\\s-]?detect[\\p{L}\\p{M}]*|пожарн[\\p{L}\\p{M}]*\\s*(?:сигнализ[\\p{L}\\p{M}]*|безопаснос[\\p{L}\\p{M}]*)|пожарозащит[\\p{L}\\p{M}]*|дымов[\\p{L}\\p{M}]*\\s*извещ[\\p{L}\\p{M}]*|ระบบป้องกันอัคคีภัย[\\p{L}\\p{M}]*|แจ้งเตือนอัคคีภัย[\\p{L}\\p{M}]*)',
  'iu',
);

export const INDUSTRIAL_VENTILATION_PATTERN =
  /\b(supply[\s\-/]*exhaust|приточн\w*\s*-?\s*вытяж|приточно-вытяж|industrial\s*ventil|warehouse\s*ventil|вентиляц(ия|ии|ионн)|exhaust\s*ventil|механическ\w*\s*вентиляц)\b/i;

const WAREHOUSE_OR_PRODUCTION_PATTERN =
  /\b(warehouse|склад|factory|завод|производств|woodwork|деревообработ|furniture\s*product|мебельн\w*\s*производ|industrial|промышленн)\b/i;

const HEAVY_ELECTRICAL_LOAD_PATTERN =
  /\b(cnc|heavy\s*machin|high[- ]?voltage|process\s*equipment|промышленн\w*\s*(нагруз|электр)|силовое\s*оборуд|станок|substation|трансформатор)\b/i;

/** Industrial supply/exhaust ventilation priced per sqm (THB). */
export const INDUSTRIAL_HVAC_SQM_MIN = 1200;
export const INDUSTRIAL_HVAC_SQM_MAX = 3200;

/**
 * Warehouse / light-industrial electrical (lighting, sockets, small boards)
 * without heavy process equipment — far below residential fit-out bands.
 */
export const WAREHOUSE_ELECTRICAL_SQM_MIN = 550;
export const WAREHOUSE_ELECTRICAL_SQM_MAX = 1600;

/** New-build electrical must not exceed this share of all other line mids. */
export const NEW_BUILD_ELECTRICAL_MAX_SHARE_OF_OTHERS = 0.1;

function estimateLineMid(line: EstimateLine): number {
  return (Math.max(0, line.lineMin) + Math.max(0, line.lineMax)) / 2;
}

function scaleEstimateLineByFactor(
  line: EstimateLine,
  factor: number,
): EstimateLine {
  if (factor >= 1) {
    return line;
  }
  if (!(factor > 0)) {
    return {
      ...line,
      unitPriceMin: 0,
      unitPriceMax: 0,
      lineMin: 0,
      lineMax: 0,
    };
  }
  const unitPriceMin = Math.max(0, Math.round(line.unitPriceMin * factor));
  const unitPriceMax = Math.max(
    unitPriceMin,
    Math.round(line.unitPriceMax * factor),
  );
  const lineMin = Math.max(0, Math.round(line.lineMin * factor));
  const lineMax = Math.max(lineMin, Math.round(line.lineMax * factor));
  return {
    ...line,
    unitPriceMin,
    unitPriceMax,
    lineMin,
    lineMax,
  };
}

/** Shell trades that must be priced on GFA, never as qty=1 catalog lumps. */
const SQM_SHELL_TRADES = new Set(['structural', 'roofing', 'flooring']);

/**
 * Service / maintenance wording: an intervention on something that already
 * exists (fix a leaking toilet, service an air conditioner, patch plaster),
 * as opposed to installing or replacing it.
 *
 * The catalog prices equipment and building elements at *installation* scale —
 * a residential AC band is 18,000–45,000 THB per unit, which is the price of a
 * new unit, not of a repair visit. Without this distinction a cheap job was
 * repriced through the installation bands (or scaled to the whole building) and
 * an AC repair came back at 80,000–230,000 THB.
 */
const SERVICE_OR_REPAIR_VERB_PATTERN =
  /\b(fix|fixing|repairs?|repairing|service|servicing|maintain|maintenance|clean|cleaning|unblock|unclog|patch|patching|troubleshoot|leak|leaks|leaking|not\s+(cool|cooling|working|draining|heating)|broken|faulty|adjust|adjustment|re-?gas|refill|top\s*-?up|почин\w*|ремонт\w*|обслужив\w*|чистк\w*|прочист\w*|протечк\w*|течёт|течет|не\s+работает|ซ่อม|ล้าง|บำรุง|ตรวจเช็ค)\b/i;

/** Replacing or installing — installation pricing applies, not repair pricing. */
const INSTALL_OR_REPLACE_PATTERN =
  /\b(replace|replacement|replacing|install|installation|installing|new|renew|rebuild|renovat\w*|remodel\w*|refit|refurbish\w*|overhaul|замен\w*|установ\w*|реконструкц\w*|модернизац\w*|нов(ый|ая|ое|ые|ую)|เปลี่ยน|ติดตั้ง|สร้างใหม่|ปรับปรุงใหม่)\b/i;

/**
 * Real facilities, as opposed to the loose `industrial` / `промышленн` wording
 * that an AI scope summary can attach to a house. Only these justify pricing an
 * air-conditioning mention as industrial supply/exhaust ventilation.
 */
const EXPLICIT_INDUSTRIAL_FACILITY_PATTERN =
  /\b(warehouse|factory|production\s*(hall|floor|line|area|building)|склад\w*|завод\w*|производственн\w*\s*(цех|помещен|здан|корпус)|woodwork\w*|деревообработ\w*|furniture\s*product\w*)\b/i;

/** The thing being repaired, with an explicit count in front of it. */
const SCOPE_UNIT_COUNT_PATTERN =
  /\b(\d{1,3})\s*(?:x\s*)?(units?|acs?|a\/c|air\s*con(?:ditioners?)?|fans?|windows?|doors?|toilets?|taps?|sinks?|basins?|sockets?|lights?|points?|cameras?|pumps?|motors?|блок\w*|кондиц\w*|окн\w*|двер\w*|точк\w*|светильник\w*|насос\w*|เครื่อง|จุด)/i;

/** The whole building is in scope, so element-level pricing does not apply. */
const WHOLE_BUILDING_PATTERN =
  /(\b(whole|entire)\s+(house|home|building|property)\b)|(\ball\s+rooms\b)|(весь\s+(дом|коттедж))|(вся\s+квартира)|(всё\s+здание)|(ทั้งหลัง|ทั้งบ้าน|ทุกห้อง)/i;

/**
 * A repair costs a fraction of replacing the item. Derived from the installation
 * band rather than invented, so every trade gets a repair band consistently.
 */
export const REPAIR_BAND_MIN_SHARE = 0.08;
export const REPAIR_BAND_MAX_SHARE = 0.3;

/**
 * A small job whose size the client never stated is treated as a patch of this
 * size — never as the whole floor area, and never as a single square metre
 * either (which would price a roof leak at the cost of one tile).
 */
export const UNSTATED_SMALL_SCOPE_AREA_SQM = 20;

export interface EstimateScopeVolume {
  /** "whole house", "all rooms" — element-level reasoning does not apply. */
  whole: boolean;
  /** Area stated by the client, if any. */
  areaSqm: number | null;
  /** Units/fixtures the client counted, if any. */
  count: number | null;
  /** One item or a small job, with no area and no whole-building wording. */
  minor: boolean;
}

/**
 * How much work the client actually described, for pricing proportionally.
 *
 * `minor` is what decides whether building-wide scope may be assumed at all:
 * with no stated area and at most a handful of units, there is nothing that
 * justifies pricing a building. New construction, extensions, fit-outs and any
 * install/replace wording are building-scale work by definition, so they never
 * count as minor — a house without a floor area is a house, not a small job.
 */
export function describeScopeVolume(
  narrative: string,
  projectType?: string,
): EstimateScopeVolume {
  const whole = WHOLE_BUILDING_PATTERN.test(narrative);
  const areaSqm = parseExplicitSqm(narrative) ?? parseAreaFromDimensions(narrative);
  const countMatch = narrative.match(SCOPE_UNIT_COUNT_PATTERN);
  const parsedCount = countMatch ? Number(countMatch[1]) : null;
  const count =
    parsedCount != null && Number.isFinite(parsedCount) && parsedCount > 0
      ? parsedCount
      : null;
  const buildingScale =
    projectType === 'new_build' ||
    projectType === 'extension' ||
    projectType === 'commercial_fitout' ||
    INSTALL_OR_REPLACE_PATTERN.test(narrative);

  return {
    whole,
    areaSqm,
    count,
    minor:
      !whole &&
      !buildingScale &&
      areaSqm == null &&
      (count == null || count <= 3),
  };
}

/**
 * True when the scope is an intervention on existing equipment or elements.
 *
 * Everything in the catalog is priced for new work, so this is the flag that
 * keeps a repair visit out of installation bands and off the building area.
 */
export function isServiceOrRepairScope(
  narrative: string,
  projectType?: string,
): boolean {
  const scope = describeScopeVolume(narrative, projectType);
  if (scope.whole) {
    return false;
  }
  if (INSTALL_OR_REPLACE_PATTERN.test(narrative)) {
    return false;
  }
  if (SERVICE_OR_REPAIR_VERB_PATTERN.test(narrative)) {
    return true;
  }
  return projectType === 'repair';
}

/** Repair-scale band for a trade: a fraction of its installation band. */
export function repairBandForTrade(
  trade: string,
): { unit: string; priceMinThb: number; priceMaxThb: number } | null {
  const catalog = TH_REGIONAL_CATALOG.find((item) => item.trade === trade);
  if (!catalog) {
    return null;
  }
  const priceMinThb = Math.max(
    1,
    Math.round(catalog.priceMinThb * REPAIR_BAND_MIN_SHARE),
  );
  const priceMaxThb = Math.max(
    priceMinThb,
    Math.round(catalog.priceMaxThb * REPAIR_BAND_MAX_SHARE),
  );
  return { unit: catalog.unit, priceMinThb, priceMaxThb };
}

/**
 * Price a service/repair scope at repair scale.
 *
 * Caps both sides: unit prices stay inside the trade's repair band (the model's
 * lower value is kept — this only stops inflation), and quantity is the number
 * of units the client described (one when they described none), never the
 * building area.
 */
export function capServiceRepairLines(input: {
  lines: EstimateLine[];
  narrative: string;
  projectType?: string;
}): EstimateLine[] {
  if (!isServiceOrRepairScope(input.narrative, input.projectType)) {
    return input.lines;
  }

  const scope = describeScopeVolume(input.narrative, input.projectType);

  return input.lines.map((line) => {
    const band = repairBandForTrade(line.trade);
    if (!band) {
      return line;
    }
    // Area-based trades are labour + material per square metre already: a repair
    // of a painted wall or a tiled floor costs roughly the same rate, not 8–30 %
    // of a new finish. Applying the repair fraction there under-priced the work,
    // so those trades are left to the model and to the minor-scope anchor.
    if (band.unit === 'sqm') {
      return line;
    }

    let quantity = line.quantity;
    if (band.unit === 'sqm') {
      // Square metres per visit mean nothing for servicing equipment, and an
      // unstated area is a patch rather than a floor plate.
      quantity = scope.areaSqm ?? UNSTATED_SMALL_SCOPE_AREA_SQM;
    } else if (DIMENSION_UNIT_SET.has(band.unit)) {
      // kWp / running metres: the described dimension is the quantity.
      quantity = quantity > 0 ? quantity : 1;
    } else {
      quantity = Math.min(quantity > 0 ? quantity : 1, scope.count ?? 1);
    }

    const unitPriceMin = Math.min(
      line.unitPriceMin > 0 ? line.unitPriceMin : band.priceMinThb,
      band.priceMinThb,
    );
    const unitPriceMax = Math.max(
      unitPriceMin,
      Math.min(
        line.unitPriceMax > 0 ? line.unitPriceMax : band.priceMaxThb,
        band.priceMaxThb,
      ),
    );

    return {
      ...line,
      quantity,
      unitPriceMin,
      unitPriceMax,
      lineMin: Math.round(unitPriceMin * quantity),
      lineMax: Math.round(unitPriceMax * quantity),
    };
  });
}

/**
 * Absolute anchor for a small job: the estimate may not exceed what replacing
 * the items in scope would cost.
 *
 * Band shares and GFA rules only compare lines with each other, so a small job
 * priced across several inflated lines stayed expensive. This is the one check
 * that looks at the size of the work instead of the shape of the estimate.
 */
export function capMinorScopeTotal(input: {
  lines: EstimateLine[];
  narrative: string;
  projectType?: string;
}): EstimateLine[] {
  const scope = describeScopeVolume(input.narrative, input.projectType);
  if (!scope.minor || input.lines.length === 0) {
    return input.lines;
  }

  const serviceRepair = isServiceOrRepairScope(
    input.narrative,
    input.projectType,
  );
  const multiplier = scope.count ?? 1;

  let namedCeiling = 0;
  let hasCatchAll = false;
  for (const line of input.lines) {
    const catalog = TH_REGIONAL_CATALOG.find((item) => item.trade === line.trade);
    if (!catalog || line.trade === 'other') {
      hasCatchAll = true;
      continue;
    }
    const band = serviceRepair
      ? repairBandForTrade(line.trade) ?? catalog
      : catalog;
    namedCeiling +=
      catalog.unit === 'sqm'
        ? band.priceMaxThb * (scope.areaSqm ?? UNSTATED_SMALL_SCOPE_AREA_SQM)
        : band.priceMaxThb * multiplier;
  }

  let ceiling = namedCeiling;
  if (hasCatchAll) {
    // A catch-all line is only as trustworthy as the named trades beside it.
    const otherFloor =
      TH_REGIONAL_CATALOG.find((item) => item.trade === 'other')?.priceMinThb ??
      40000;
    ceiling = namedCeiling > 0 ? namedCeiling : otherFloor;
  }
  if (!(ceiling > 0)) {
    return input.lines;
  }

  const mids = input.lines.map((line) => estimateLineMid(line));
  const totalMid = mids.reduce((sum, value) => sum + value, 0);
  if (!(totalMid > ceiling)) {
    return input.lines;
  }

  const factor = ceiling / totalMid;
  return input.lines.map((line) => scaleEstimateLineByFactor(line, factor));
}

const APPROX_AREA_BUCKET_SQM: Record<string, number> = {
  'under-30': 25,
  '30-80': 55,
  '80-150': 115,
  '150-plus': 220,
};

/** Explicitly requested extras that are not a dedicated catalog trade → `other`. */
const REQUESTED_OTHER_SYSTEMS: Array<{
  id: string;
  pattern: RegExp;
  description: string;
  /** Catalog trade to price the line under; defaults to `other`. */
  trade?: string;
}> = [
  {
    id: 'fire-alarm',
    pattern: FIRE_DETECTION_PATTERN,
    description: 'Fire detection / alarm system',
    trade: 'fire-detection',
  },
];

export function catalogTradeSlugs(): string[] {
  return TH_REGIONAL_CATALOG.map((item) => item.trade);
}

export function formatIntakeAnswersForEstimate(
  brief: ProjectBriefV1,
): Array<{ questionId: string; answer: string }> {
  const answers = brief.ai?.intake?.answers ?? [];
  return answers
    .filter((entry) => !entry.skipped)
    .map((entry) => {
      const base = Array.isArray(entry.value)
        ? entry.value.join(', ')
        : String(entry.value ?? '');
      const answer = entry.customText
        ? `${base}${base ? ': ' : ''}${entry.customText}`
        : base;
      return { questionId: entry.questionId, answer: answer.trim() };
    })
    .filter((entry) => entry.answer.length > 0);
}

export function intakeConfirmsSpecialSystem(
  brief: ProjectBriefV1,
  description: string | null,
  pattern: RegExp,
): boolean {
  const text = [
    description ?? '',
    brief.summary ?? '',
    ...formatIntakeAnswersForEstimate(brief).map((row) => row.answer),
  ].join(' ');

  if (pattern.test(text)) {
    return true;
  }

  const specialAnswer = brief.ai?.intake?.answers?.find(
    (entry) => entry.questionId === 'special-systems' && !entry.skipped,
  );
  if (!specialAnswer) {
    return false;
  }

  const values = Array.isArray(specialAnswer.value)
    ? specialAnswer.value
    : [String(specialAnswer.value ?? '')];

  if (values.includes('none')) {
    return false;
  }

  if (pattern === ELEVATOR_PATTERN && values.includes('elevator')) {
    return true;
  }

  const combined = [...values, specialAnswer.customText ?? ''].join(' ');

  return pattern.test(combined);
}

export function buildEstimateScopeRules(
  projectType: string,
  propertyType: string | null,
  hasPreviousEstimate: boolean,
  options?: {
    landscapingOrCivilAmenityOnly?: boolean;
    /** Service/repair of existing items — priced at repair scale, not install. */
    serviceRepair?: boolean;
    /** One item or a small job: no building-wide scope at all. */
    minorScope?: boolean;
  },
): string {
  const allowed = catalogTradeSlugs().join(', ');
  const landscapingOnly = options?.landscapingOrCivilAmenityOnly === true;
  const serviceRepair = options?.serviceRepair === true;
  const minorScope = options?.minorScope === true;
  const lines = [
    `trade on each line MUST be one of: ${allowed}. Do not invent new trade slugs.`,
    'Only include scope that is explicitly stated or clearly implied by project data and intake answers.',
    landscapingOnly
      ? 'Primary scope is landscaping / civil amenity (path, paving, fence, yard works). Price confirmed outdoor civil/landscaping work only — do NOT invent building shell, indoor MEP, sanitary wet points, or storeys.'
      : 'If a major system (elevator, pool, basement, facade access equipment) is uncertain, omit it from lines — it should be clarified in intake instead.',
    landscapingOnly
      ? 'improvementQuestions must address amenity gaps only (dimensions/width, base/site prep, materials/finish, drainage/edging, outdoor lighting if relevant). NEVER ask about building storeys, sanitary wet points, foundations of a house, or indoor plumbing.'
      : 'MEP must be priced in depth when confirmed: prefer separate lines for (1) base electrical / plumbing, (2) external utility connections, (3) specialty lighting fixtures, (4) premium water treatment / filtration — not one shallow aggregate.',
  ];

  if (!landscapingOnly) {
    lines.push(
      'Price lighting fixtures and water-supply utility connection realistically for Thailand — prefer mid-to-high of catalog bands; do not underprice networks.',
      'Quality upgrades mentioned in description, intake answers, or amendments (chlorine-free / UV / ozone / salt treatment; specialty / underwater / designer lights) MUST increase unit prices and/or add dedicated lines. Changing only the line description without changing amounts is incorrect.',
      'Civil / landscaping additions (paths, umbrella footings, concrete pads) and MEP quality upgrades must BOTH move totals — never ignore MEP notes while pricing concrete.',
      'Cover confirmed MEP (electrical, plumbing) whenever wiring, lighting, fixtures, water supply, sanitary, filtration, or utility connection works are in scope.',
      'When the client (description, amendments, intake) requests a new system — fire sprinklers/extinguishing, specialty MEP, or other named equipment — ADD a separate priced estimate line. Use trade fire-suppression only for sprinkler / extinguishing / suppression systems; use trade fire-detection for fire alarms, smoke detectors or generic "fire protection"; use trade other for explicitly requested systems that are not a catalog trade. Never only mention them in description text.',
      'Do not remap fire-suppression or other lines into finishing.',
      'Supply/exhaust or industrial/warehouse ventilation must be priced as HVAC per sqm (roughly 1,200–3,200 THB/sqm), not as a single residential AC unit (18–45k).',
      'Prefer a single consolidated electrical line for base wiring/board/lighting; avoid duplicate electrical rows that inflate totals.',
    );
  } else {
    lines.push(
      'Prefer civil/landscaping trades (and finishing only when paving/tile finishes are confirmed). Include site preparation when the ground is unprepared.',
      'Do not add electrical/plumbing lines unless lighting or utilities are explicitly in scope.',
    );
  }

  if (serviceRepair) {
    lines.push(
      'The scope is SERVICE / REPAIR / MAINTENANCE of existing items. Price the described intervention — labour, parts and consumables for that visit — NOT new installation and NOT replacement of the whole system.',
      'For service/repair scope: quantity is the number of units, points or fixtures actually being serviced (default 1). NEVER use building GFA, floor area or storey count as quantity, and never add shell or MEP network lines that are not part of the intervention.',
      'A repair must not cost more than replacing the item: keep every line at repair scale (a residential air-conditioner repair is thousands, not tens of thousands of THB; a faulty tap or toilet is a small part-and-labour job).',
      'Catalog bands are installation prices — do NOT copy them into a repair estimate.',
    );
  }

  if (minorScope) {
    lines.push(
      'The described scope is a single item or a small job. Return 1–3 lines covering exactly that intervention: no building-wide structural, electrical, plumbing, finishing or design scope, and no whole-area quantities.',
    );
  }

  if (hasPreviousEstimate) {
    lines.push(
      'A previousEstimate is provided. REVISE it for the updated scope: keep still-relevant trades, adjust quantities/prices as needed, and ADD lines for new work. Do NOT drop construction, finishing, or electrical lines just because newer items (tiling, furniture, umbrellas) were added.',
      'When an amendment adds premium equipment/systems (treatment, specialty lighting, fire suppression, or other named systems), INCREASE related previous line amounts or add new dedicated lines — do not leave totals unchanged.',
      'Only remove a previous trade if the updated scope clearly cancels that work.',
    );
  }

  if (!landscapingOnly && propertyType === 'residential') {
    lines.push(
      'For residential projects: do NOT include elevators, lifts, podium works, or commercial-scale building services unless intake answers or description explicitly require them.',
    );
  }

  if (
    !landscapingOnly &&
    projectType === 'new_build' &&
    propertyType === 'residential'
  ) {
    lines.push(
      'Typical single-family new build: structural, roofing, MEP (electrical, plumbing, hvac), windows-doors, finishing — not passenger elevators unless confirmed.',
    );
  }

  if (
    !landscapingOnly &&
    (projectType === 'new_build' || projectType === 'extension')
  ) {
    lines.push(
      'For new build / extension: if intake foundation-type is set (slab, strip, piles, undecided) and is not already_exists, include foundation works in structural scope (dedicated structural line or clear foundation quantity) — do not omit foundations because they were not repeated in the free-text description.',
    );
  }

  return lines.map((line) => `- ${line}`).join('\n');
}

/**
 * Roof details that are routinely filed under "structural" or "finishing" by the
 * model: flashing, gutters, downpipes, chimneys, eaves. They are roofing work, and a
 * repair of a couple of details must not read as a building-wide structural job.
 */
const ROOF_DETAIL_PATTERN =
  /(?:\b(?:roof|roofing|flashing|gutters?|downpipes?|downspouts?|chimneys?|eaves?|soffits?|ridge|roof\s*leak|leaking\s*roof)\b)|(?:кровл|крыш|желоб|водосток|дымоход|дымар|карниз)|(?:หลังคา|รางน้ำ|ท่อน้ำฝน|ปล่องไฟ|ชายคา)/i;

const TRADE_KEYWORD_MAP: Array<{ pattern: RegExp; trade: string }> = [
  { pattern: ROOF_DETAIL_PATTERN, trade: 'roofing' },
  { pattern: ELEVATOR_PATTERN, trade: 'structural' },
  { pattern: /\b(pool|swimming|бассейн)\b/i, trade: 'structural' },
  // Installed devices get their own catalog trade; they must be matched before
  // the generic electrical entry below, otherwise a solar system becomes
  // "electrical works".
  {
    pattern:
      /(\b(solar|photovoltaic|pv\s*(system|panel|array))\b)|(солнечн\w*|фотоэлектр\w*|โซล่า|โซลาร์|พลังงานแสงอาทิตย์)/i,
    trade: 'solar',
  },
  {
    pattern:
      /(\b(ev\s*charg\w*|wallbox|car\s*charger)\b)|(зарядк\w*\s*(авто|электромоб)|เครื่องชาร์จ)/i,
    trade: 'ev-charger',
  },
  {
    pattern: /(\b(water\s*heater|boiler)\b)|(водонагрев\w*|бойлер\w*|เครื่องทำน้ำอุ่น)/i,
    trade: 'water-heater',
  },
  {
    pattern: /(\b(generator|genset)\b)|(генератор\w*|เครื่องปั่นไฟ)/i,
    trade: 'generator',
  },
  {
    pattern:
      /\b(foundation|footing|pile|structural|civil|строительн|конструкц|каркас|бетон|фундамент)\b/i,
    trade: 'structural',
  },
  {
    pattern: FIRE_DETECTION_PATTERN,
    trade: 'fire-detection',
  },
  {
    pattern: FIRE_SUPPRESSION_PATTERN,
    trade: 'fire-suppression',
  },
  {
    pattern: /\b(pil(e|ing)|bored\s*pile|micropile|свай|เสาเข็ม)\b/i,
    trade: 'piling',
  },
  {
    pattern:
      /\b(excavation|earthwork|digging|котлован|земляны|ขุดดิน)\b/i,
    trade: 'earthwork',
  },
  {
    pattern:
      /\b(low[-\s]?voltage|weak\s*current|cctv|access\s*control|data\s*cabl|скуд|видео.?наблюд|слаботоч)\b/i,
    trade: 'low-voltage',
  },
  {
    pattern:
      /\b(built[-\s]?in\s*furnitur|cabinet|встроенн\w*\s*мебел|ตู้บิ้วอิน)\b/i,
    trade: 'built-in-furniture',
  },
  {
    pattern: /\b(plaster|render(ing)?|штукатур|ฉาบปูน)\b/i,
    trade: 'plastering',
  },
  {
    pattern:
      /\b(ceilings?|false\s*ceiling|suspended\s*ceiling|потолк|ฝ้าเพดาน)\b/i,
    trade: 'ceilings',
  },
  { pattern: ROOF_DETAIL_PATTERN, trade: 'roofing' },
  {
    pattern:
      /\b(electric|wiring|lighting|свет|освещ|электро|электрик|проводк|светильник|underwater\s*light)\b/i,
    trade: 'electrical',
  },
  {
    pattern:
      /\b(plumb|sanitary|pipe|water\s*supply|водоснаб|водопровод|сантех|канализ|chlorine|без\s*хлор|filtration|фильтр|uv\s*treat|озон)\b/i,
    trade: 'plumbing',
  },
  { pattern: /\b(hvac|air\s*con|a\/c|кондиц|ventil|вентиляц)\b/i, trade: 'hvac' },
  { pattern: /\b(paint|покраск|маляр)\b/i, trade: 'painting' },
  { pattern: /\b(tile|tiling|плитк|кафель)\b/i, trade: 'tiling' },
  { pattern: /\b(floor|напольн|покрыт.*пол)\b/i, trade: 'flooring' },
  {
    pattern: /\b(window|door|окон|двер)\b/i,
    trade: 'windows-doors',
  },
  { pattern: /\b(design|architect|проектн|дизайн)\b/i, trade: 'design' },
  {
    pattern: /\b(demolition|strip|демонтаж|разборк)\b/i,
    trade: 'demolition',
  },
  {
    pattern:
      /\b(finish|fitout|fit-out|отделк|чистовая|черновая|отделочн)\b/i,
    trade: 'finishing',
  },
  {
    pattern: /\b(landscape|umbrella|зонтик|зонт|благоустрой)\b/i,
    trade: 'landscaping',
  },
  { pattern: /\b(carpent|joinery|столяр)\b/i, trade: 'carpentry' },
  { pattern: /\b(insulat|утеплен|теплоизоляц)\b/i, trade: 'insulation' },
];

export function mapLineToCatalogTrade(line: EstimateLine): EstimateLine | null {
  const trade = line.trade.trim().toLowerCase().replace(/\s+/g, '-');

  /**
   * The early return below trusted the model's own trade slug, so a line it filed as
   * "structural" with the description "Repair of flashing around the chimney" stayed
   * structural forever. The description is the evidence: when it names a roof detail,
   * the line is roofing regardless of the slug the model picked.
   */
  if (trade !== 'roofing' && ROOF_DETAIL_PATTERN.test(line.description)) {
    return { ...line, trade: 'roofing', description: line.description };
  }

  if (ALLOWED_ESTIMATE_TRADES.has(trade)) {
    return { ...line, trade };
  }

  const description = `${line.trade} ${line.description}`;

  for (const mapping of TRADE_KEYWORD_MAP) {
    if (mapping.pattern.test(description)) {
      const catalog = TH_REGIONAL_CATALOG.find(
        (item) => item.trade === mapping.trade,
      );
      if (!catalog) continue;
      return {
        ...line,
        trade: mapping.trade,
        description: line.description || catalog.label,
      };
    }
  }

  // Soft fallback: keep priced unknown trades as `other` rather than folding into finishing.
  if (line.lineMin > 0 || line.lineMax > 0) {
    return {
      ...line,
      trade: 'other',
      description: line.description || line.trade,
    };
  }

  return null;
}

function isElevatorLine(line: EstimateLine): boolean {
  return ELEVATOR_PATTERN.test(`${line.trade} ${line.description}`);
}

export function filterEstimateLines(input: {
  lines: EstimateLine[];
  projectType: string;
  propertyType: string | null;
  description: string | null;
  brief: ProjectBriefV1;
}): EstimateLine[] {
  const filtered: EstimateLine[] = [];

  for (const rawLine of input.lines) {
    const line = mapLineToCatalogTrade(rawLine);
    if (!line) {
      continue;
    }

    if (
      isElevatorLine(line) &&
      !intakeConfirmsSpecialSystem(input.brief, input.description, ELEVATOR_PATTERN)
    ) {
      continue;
    }

    if (
      input.propertyType === 'residential' &&
      isElevatorLine(line) &&
      input.projectType !== 'commercial_fitout'
    ) {
      continue;
    }

    filtered.push(line);
  }

  return filtered;
}

/**
 * Collapse duplicate catalog trades into one line each.
 * Same-trade paraphrases (e.g. window replacement + installation) otherwise
 * double-count the same catalog band in ballpark totals.
 */
/**
 * N6: this used to merge every line of a trade into one row and join the
 * descriptions with "; ". A roof repair therefore came back as a single "Roofing"
 * line ("Demolition…; Replacement…; Repair of flashing…"), which hid the individual
 * works and made the per-line share meaningless.
 *
 * Now only genuine duplicates (same trade, same description) are dropped; distinct
 * works of the same trade stay separate lines with their own ranges.
 */
/**
 * E-content: lines the model adds "just in case" ("Structural repairs as needed for
 * roof support", "if required") inflate a simple repair into a six-figure job and
 * destroy trust. They are not part of the described scope, so they are dropped
 * rather than silently priced into the total.
 */
const SPECULATIVE_LINE_PATTERN =
  /(\bas\s+(?:needed|required|necessary)\b|\bif\s+(?:needed|required|necessary|applicable)\b|\bto\s+be\s+(?:confirmed|determined)\b|\bpossibly\b|\bmaybe\b|\boptional\b|\bпри\s+необходимости\b|\bвозможно\b|\bопционально\b)/i;

export function dropSpeculativeEstimateLines(
  lines: EstimateLine[],
): EstimateLine[] {
  return lines.filter((line) => !SPECULATIVE_LINE_PATTERN.test(line.description));
}

export function dedupeSameTradeLines(lines: EstimateLine[]): EstimateLine[] {
  const seen = new Set<string>();
  const result: EstimateLine[] = [];

  for (const line of lines) {
    const trade = line.trade.trim();
    if (!trade) {
      continue;
    }
    const key = `${trade.toLowerCase()}::${normalizeLineDescription(line.description)}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push({ ...line, trade });
  }

  return result;
}

function normalizeLineDescription(description: string): string {
  return description
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Falls back to splitting an already-concatenated description ("Repair tiles;
 * replace flashing; clean gutters") into separate priced rows, so the table shows
 * the works even when the model returned them in one cell. The total range is kept:
 * each part gets an equal share and the last one absorbs the rounding remainder.
 */
export function splitConcatenatedEstimateLines(
  lines: EstimateLine[],
): EstimateLine[] {
  const result: EstimateLine[] = [];

  for (const line of lines) {
    const parts = line.description
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);

    if (parts.length < 2) {
      result.push(line);
      continue;
    }

    const share = 1 / parts.length;
    let allocatedMin = 0;
    let allocatedMax = 0;

    parts.forEach((part, index) => {
      const isLast = index === parts.length - 1;
      const lineMin = isLast
        ? Math.max(0, line.lineMin - allocatedMin)
        : Math.round(line.lineMin * share);
      const lineMax = isLast
        ? Math.max(lineMin, line.lineMax - allocatedMax)
        : Math.round(line.lineMax * share);
      allocatedMin += lineMin;
      allocatedMax += lineMax;

      result.push({
        ...line,
        description: part.charAt(0).toUpperCase() + part.slice(1),
        lineMin,
        lineMax,
      });
    });
  }

  return result;
}

function mergeSameTradeGroup(group: EstimateLine[]): EstimateLine {
  if (group.length === 1) {
    return group[0];
  }

  const descriptions = [
    ...new Set(
      group
        .map((line) => line.description.trim())
        .filter((text) => text.length > 0),
    ),
  ];

  const unit =
    group.find((line) => line.unit?.trim())?.unit?.trim() || group[0].unit;

  const quantity = Math.max(
    1,
    ...group.map((line) =>
      Number.isFinite(line.quantity) && line.quantity > 0 ? line.quantity : 1,
    ),
  );

  const unitPriceMin = Math.min(
    ...group.map((line) =>
      Number.isFinite(line.unitPriceMin) && line.unitPriceMin > 0
        ? line.unitPriceMin
        : Number.POSITIVE_INFINITY,
    ),
  );
  const unitPriceMax = Math.max(
    ...group.map((line) =>
      Number.isFinite(line.unitPriceMax) && line.unitPriceMax > 0
        ? line.unitPriceMax
        : 0,
    ),
  );

  const safeMin =
    Number.isFinite(unitPriceMin) && unitPriceMin > 0
      ? unitPriceMin
      : Math.min(...group.map((line) => line.unitPriceMin || 0));
  const safeMax = Math.max(
    safeMin,
    Number.isFinite(unitPriceMax) && unitPriceMax > 0
      ? unitPriceMax
      : Math.max(...group.map((line) => line.unitPriceMax || 0)),
  );

  const lineMin = Math.round(safeMin * quantity);
  const lineMax = Math.round(safeMax * quantity);

  return {
    trade: group[0].trade,
    description:
      descriptions.length > 0
        ? descriptions.join('; ').slice(0, 500)
        : group[0].description,
    quantity,
    unit,
    unitPriceMin: safeMin,
    unitPriceMax: safeMax,
    lineMin: Math.min(lineMin, lineMax),
    lineMax: Math.max(lineMin, lineMax),
  };
}

/**
 * When regenerating after additive scope changes, keep earlier core trades
 * that the model dropped even though the scope did not cancel them.
 */
export function mergePreviousEstimateLines(input: {
  nextLines: EstimateLine[];
  previousLines: EstimateLine[];
  description: string | null;
  brief: ProjectBriefV1;
  tagSlugs: string[];
  /** Client-excluded lines must not be reintroduced from the previous snapshot. */
  excludedLines?: Array<{ trade: string; description: string }>;
}): EstimateLine[] {
  if (input.previousLines.length === 0) {
    return input.nextLines;
  }

  const merged = [...input.nextLines];
  const presentTrades = new Set(merged.map((line) => line.trade));
  const narrative = [
    input.description ?? '',
    input.brief.summary ?? '',
    ...(input.brief.packages ?? []).map((pkg) => pkg.description ?? ''),
    ...input.tagSlugs,
  ]
    .join(' ')
    .toLowerCase();

  for (const previous of input.previousLines) {
    const mapped = mapLineToCatalogTrade(previous);
    if (!mapped || presentTrades.has(mapped.trade)) {
      continue;
    }

    if (
      input.excludedLines?.some(
        (excluded) =>
          estimateLineIdentity(excluded.trade, excluded.description) ===
          estimateLineIdentity(mapped.trade, mapped.description),
      )
    ) {
      continue;
    }

    const stillRelevant =
      CORE_SCOPE_TRADES.has(mapped.trade) ||
      input.tagSlugs.includes(mapped.trade) ||
      narrative.includes(mapped.trade) ||
      TRADE_KEYWORD_MAP.some(
        (entry) =>
          entry.trade === mapped.trade && entry.pattern.test(narrative),
      );

    if (!stillRelevant) {
      continue;
    }

    // Do not reintroduce elevator rows without confirmation.
    if (isElevatorLine(mapped)) {
      continue;
    }

    merged.push(mapped);
    presentTrades.add(mapped.trade);
  }

  return merged;
}

function catalogLumpLine(
  trade: string,
  description: string,
): EstimateLine | null {
  const catalog = TH_REGIONAL_CATALOG.find((item) => item.trade === trade);
  if (!catalog) {
    return null;
  }
  return {
    trade,
    description,
    quantity: 1,
    unit: catalog.unit,
    unitPriceMin: catalog.priceMinThb,
    unitPriceMax: catalog.priceMaxThb,
    lineMin: catalog.priceMinThb,
    lineMax: catalog.priceMaxThb,
  };
}

function lineCoversTradeOrPattern(
  lines: EstimateLine[],
  trade: string,
  pattern: RegExp,
): boolean {
  return lines.some(
    (line) =>
      line.trade === trade ||
      pattern.test(`${line.trade} ${line.description}`),
  );
}

/**
 * After AI/fallback generation, ensure explicitly requested specialty systems
 * appear as dedicated priced lines (not description-only notes).
 */
export function ensureRequestedExtraLines(input: {
  lines: EstimateLine[];
  narrative: string;
  tagSlugs: string[];
}): EstimateLine[] {
  const next = [...input.lines];
  const narrative = input.narrative;
  const wantsFire =
    input.tagSlugs.includes('fire-suppression') ||
    FIRE_SUPPRESSION_PATTERN.test(narrative);

  if (
    wantsFire &&
    !lineCoversTradeOrPattern(next, 'fire-suppression', FIRE_SUPPRESSION_PATTERN)
  ) {
    const line = catalogLumpLine(
      'fire-suppression',
      'Automatic fire suppression / sprinkler system',
    );
    if (line) {
      next.push(line);
    }
  }

  for (const system of REQUESTED_OTHER_SYSTEMS) {
    if (!system.pattern.test(narrative)) {
      continue;
    }
    if (lineCoversTradeOrPattern(next, 'other', system.pattern)) {
      continue;
    }
    // Skip if already covered under another trade with matching description.
    if (next.some((line) => system.pattern.test(line.description))) {
      continue;
    }
    const line = catalogLumpLine(system.trade ?? 'other', system.description);
    if (line) {
      next.push(line);
    }
  }

  return next;
}

/** Resolve GFA for pricing: brief → WxH dimensions → intake buckets → default. */
export function resolveEstimateAreaSqm(
  brief: ProjectBriefV1,
  narrative: string,
): number {
  const fromBrief = brief.property?.areaSqm;
  if (typeof fromBrief === 'number' && fromBrief > 0) {
    return Math.round(fromBrief);
  }

  const fromPackage = brief.packages?.find(
    (pkg) => typeof pkg.areaSqm === 'number' && (pkg.areaSqm ?? 0) > 0,
  )?.areaSqm;
  if (typeof fromPackage === 'number' && fromPackage > 0) {
    return Math.round(fromPackage);
  }

  const fromDimensions = parseAreaFromDimensions(narrative);
  if (fromDimensions) {
    return fromDimensions;
  }

  const fromExplicit = parseExplicitSqm(narrative);
  if (fromExplicit) {
    return fromExplicit;
  }

  const approxAnswer = brief.ai?.intake?.answers?.find(
    (entry) => entry.questionId === 'approx-area' && !entry.skipped,
  );
  if (approxAnswer) {
    const raw = Array.isArray(approxAnswer.value)
      ? String(approxAnswer.value[0] ?? '')
      : String(approxAnswer.value ?? '');
    const bucket = APPROX_AREA_BUCKET_SQM[raw];
    if (bucket) {
      return bucket;
    }
    const custom = parseExplicitSqm(approxAnswer.customText ?? '');
    if (custom) {
      return custom;
    }
  }

  return 50;
}

function parseAreaFromDimensions(text: string): number | null {
  const match = text.match(
    /(\d+(?:[.,]\d+)?)\s*[x×х]\s*(\d+(?:[.,]\d+)?)\s*(?:m|м|meter|metre|meters|metres)?/i,
  );
  if (!match) {
    return null;
  }
  const a = Number(match[1].replace(',', '.'));
  const b = Number(match[2].replace(',', '.'));
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    return null;
  }
  const area = Math.round(a * b);
  // Ignore tiny product dimensions (e.g. 2x4 lumber) and absurd values.
  if (area < 20 || area > 20000) {
    return null;
  }
  return area;
}

/**
 * A square-metre unit as people actually write it, including Thai (the platform's
 * main market) — `ตารางเมตร`, `ตร.ม.`, `ตรม`.
 */
const SQM_UNIT =
  String.raw`(?:sqm|sq\.?\s*m\.?|m2|m²|square\s*met(?:er|re)s?|кв\.?\s*м|м\s*2|ตารางเมตร|ตารางม\.?|ตร\.?\s*ม\.?|ตรม\.?)`;

/** Separators used for a stated range: "80-150", "80–150", "80 to 150", "80 ถึง 150". */
const SQM_RANGE_SEPARATOR = String.raw`(?:\s*[-–—~]\s*|\s+to\s+|\s+ถึง\s+|\s+до\s+)`;

function parseSqmNumber(raw: string): number | null {
  const value = Number(raw.replace(',', '.'));
  if (!Number.isFinite(value) || value < 10 || value > 20000) {
    return null;
  }
  return Math.round(value);
}

function parseExplicitSqm(text: string): number | null {
  /**
   * A stated range ("80-150 ตารางเมตร") is priced at its midpoint: the lower bound
   * would ignore the upper one, and the upper bound would charge the client for
   * space they did not ask for. Before this, the Thai unit was not recognised at
   * all and the area silently fell back to 50 m².
   */
  const range = text.match(
    new RegExp(
      String.raw`(\d+(?:[.,]\d+)?)${SQM_RANGE_SEPARATOR}(\d+(?:[.,]\d+)?)\s*${SQM_UNIT}`,
      'i',
    ),
  );
  if (range) {
    const low = parseSqmNumber(range[1]);
    const high = parseSqmNumber(range[2]);
    if (low != null && high != null) {
      return Math.round((Math.min(low, high) + Math.max(low, high)) / 2);
    }
    if (low != null) {
      return low;
    }
    if (high != null) {
      return high;
    }
  }

  const single = text.match(
    new RegExp(String.raw`(\d+(?:[.,]\d+)?)\s*${SQM_UNIT}`, 'i'),
  );
  if (!single) {
    return null;
  }
  return parseSqmNumber(single[1]);
}

/**
 * Floors as stated in the narrative ("1 ชั้น", "2 storeys", "3 floors").
 * Null when it does not say, so callers can fall back to one level.
 */
export function parseStatedFloors(text: string): number | null {
  const match = text.match(
    /(\d+)[\s-]*(?:ชั้น|storeys?|stories|story|floors?|levels?|этаж\w*)/i,
  );
  if (!match) {
    return null;
  }
  const value = Number(match[1]);
  if (!Number.isInteger(value) || value < 1 || value > 60) {
    return null;
  }
  return value;
}

/** Trades whose quantity is square metres of the building. */
const AREA_SCOPED_TRADES = new Set([
  'structural',
  'roofing',
  'finishing',
  'flooring',
  'tiling',
  'ceilings',
  'painting',
  'plastering',
  'insulation',
  'demolition',
  'electrical',
  'hvac',
]);

/** Trades measured over the footprint, not over every floor. */
const FOOTPRINT_TRADES = new Set(['roofing']);

/**
 * Never price more square metres than the narrative says the building has.
 *
 * A 80–150 m² coffee shop came back at 1,500,000–3,600,000 THB after several
 * estimates because the model priced every trade over 150 m² while the client
 * described "about 80–150" — a specialist quoted ~1,300,000. A stated area now
 * bounds the per-sqm quantities: interior trades by area × floors, roof by the
 * footprint.
 */
export function capAreaQuantitiesToStatedArea(input: {
  lines: EstimateLine[];
  narrative: string;
}): EstimateLine[] {
  const areaSqm = parseExplicitSqm(input.narrative);
  if (!areaSqm) {
    return input.lines;
  }
  const floors = parseStatedFloors(input.narrative) ?? 1;
  const interiorLimit = areaSqm * floors;

  let changed = false;
  const capped = input.lines.map((line) => {
    if (line.unit !== 'sqm' || !AREA_SCOPED_TRADES.has(line.trade)) {
      return line;
    }
    const limit = FOOTPRINT_TRADES.has(line.trade) ? areaSqm : interiorLimit;
    if (!(line.quantity > limit)) {
      return line;
    }
    changed = true;
    return {
      ...line,
      quantity: limit,
      lineMin: Math.round(line.unitPriceMin * limit),
      lineMax: Math.round(line.unitPriceMax * limit),
    };
  });

  return changed ? capped : input.lines;
}

export function wantsIndustrialVentilation(narrative: string): boolean {
  if (INDUSTRIAL_VENTILATION_PATTERN.test(narrative)) {
    return true;
  }
  // Warehouse/production + generic ventilation / HVAC mention.
  return (
    WAREHOUSE_OR_PRODUCTION_PATTERN.test(narrative) &&
    /\b(ventil|вентиляц|hvac|air\s*con|кондиц)\b/i.test(narrative)
  );
}

function warehouseLikeForPricing(narrative: string): boolean {
  return (
    WAREHOUSE_OR_PRODUCTION_PATTERN.test(narrative) &&
    !HEAVY_ELECTRICAL_LOAD_PATTERN.test(narrative)
  );
}

/**
 * Reprice under-costed unit HVAC when industrial supply/exhaust ventilation is in scope.
 */
export function normalizeIndustrialHvacLines(input: {
  lines: EstimateLine[];
  narrative: string;
  areaSqm: number;
  /** Repair visit: never reprice it as an industrial ventilation system. */
  serviceRepair?: boolean;
  /** Residential job: only an explicit facility mention justifies industrial HVAC. */
  residential?: boolean;
}): EstimateLine[] {
  if (input.serviceRepair) {
    return input.lines;
  }
  if (!wantsIndustrialVentilation(input.narrative)) {
    return input.lines;
  }
  if (
    input.residential &&
    !EXPLICIT_INDUSTRIAL_FACILITY_PATTERN.test(input.narrative)
  ) {
    return input.lines;
  }

  const areaSqm = Math.max(20, input.areaSqm);
  const targetMin = Math.round(INDUSTRIAL_HVAC_SQM_MIN * areaSqm);
  const targetMax = Math.round(INDUSTRIAL_HVAC_SQM_MAX * areaSqm);
  const description =
    'Supply and exhaust industrial ventilation system';

  const next = [...input.lines];
  const hvacIndexes = next
    .map((line, index) => (line.trade === 'hvac' ? index : -1))
    .filter((index) => index >= 0);

  if (hvacIndexes.length === 0) {
    next.push({
      trade: 'hvac',
      description,
      quantity: areaSqm,
      unit: 'sqm',
      unitPriceMin: INDUSTRIAL_HVAC_SQM_MIN,
      unitPriceMax: INDUSTRIAL_HVAC_SQM_MAX,
      lineMin: targetMin,
      lineMax: targetMax,
    });
    return next;
  }

  // Keep one HVAC line; reprice if still at residential unit scale.
  const primaryIndex = hvacIndexes[0];
  const primary = next[primaryIndex];
  const underpriced =
    primary.unit === 'unit' ||
    primary.lineMax < Math.round(areaSqm * INDUSTRIAL_HVAC_SQM_MIN * 0.5);

  next[primaryIndex] = {
    ...primary,
    description:
      INDUSTRIAL_VENTILATION_PATTERN.test(primary.description) || underpriced
        ? description
        : primary.description,
    quantity: underpriced ? areaSqm : primary.quantity,
    unit: underpriced ? 'sqm' : primary.unit,
    unitPriceMin: underpriced
      ? INDUSTRIAL_HVAC_SQM_MIN
      : Math.max(primary.unitPriceMin, INDUSTRIAL_HVAC_SQM_MIN),
    unitPriceMax: underpriced
      ? INDUSTRIAL_HVAC_SQM_MAX
      : Math.max(primary.unitPriceMax, INDUSTRIAL_HVAC_SQM_MAX),
    lineMin: underpriced
      ? targetMin
      : Math.max(primary.lineMin, targetMin),
    lineMax: underpriced
      ? targetMax
      : Math.max(primary.lineMax, targetMax),
  };

  // Drop duplicate HVAC rows after consolidating.
  for (let i = hvacIndexes.length - 1; i >= 1; i -= 1) {
    next.splice(hvacIndexes[i], 1);
  }

  return next;
}

/**
 * AI sometimes returns shell trades as qty=1 × catalog unit rates after a
 * height/geometry answer (e.g. structural 2,500–5,500 THB total). Rescale to GFA.
 */
export function normalizeUnderpricedSqmShellLines(input: {
  lines: EstimateLine[];
  areaSqm: number;
  /**
   * A small job: a 5 sqm patch must not be rescaled to the whole building, which
   * is what turned a repair into a full-area shell line.
   */
  skipGfaRescale?: boolean;
}): EstimateLine[] {
  if (input.skipGfaRescale) {
    return input.lines;
  }

  const areaSqm = Math.max(20, input.areaSqm);

  return input.lines.map((line) => {
    if (!SQM_SHELL_TRADES.has(line.trade)) {
      return line;
    }

    const catalog = TH_REGIONAL_CATALOG.find((item) => item.trade === line.trade);
    if (!catalog || catalog.unit !== 'sqm') {
      return line;
    }

    const catalogMin = catalog.priceMinThb;
    const catalogMax = catalog.priceMaxThb;
    const floorTotal = Math.round(catalogMin * areaSqm * 0.45);
    const looksLikeUnitLump =
      line.quantity <= 5 ||
      (line.unit !== 'sqm' && line.quantity < areaSqm * 0.25) ||
      line.lineMax < floorTotal ||
      (line.unit === 'sqm' &&
        line.quantity < areaSqm * 0.25 &&
        line.lineMax <= catalogMax * 3);

    if (!looksLikeUnitLump) {
      // Still enforce quantity ≈ area when unit is sqm but qty drifted to height (e.g. 6–12).
      if (
        line.unit === 'sqm' &&
        line.quantity > 0 &&
        line.quantity < areaSqm * 0.25 &&
        line.quantity <= 30
      ) {
        const unitPriceMin = Math.min(
          catalogMax,
          Math.max(catalogMin, line.unitPriceMin || catalogMin),
        );
        const unitPriceMax = Math.max(
          unitPriceMin,
          Math.min(catalogMax * 1.15, line.unitPriceMax || catalogMax),
        );
        return {
          ...line,
          quantity: areaSqm,
          unit: 'sqm',
          unitPriceMin,
          unitPriceMax,
          lineMin: Math.round(unitPriceMin * areaSqm),
          lineMax: Math.round(unitPriceMax * areaSqm),
        };
      }
      return line;
    }

    const unitPriceMin = Math.min(
      catalogMax,
      Math.max(catalogMin, line.unitPriceMin || catalogMin),
    );
    const unitPriceMax = Math.max(
      unitPriceMin,
      Math.min(catalogMax * 1.15, line.unitPriceMax || catalogMax),
    );

    return {
      ...line,
      quantity: areaSqm,
      unit: 'sqm',
      unitPriceMin,
      unitPriceMax,
      lineMin: Math.round(unitPriceMin * areaSqm),
      lineMax: Math.round(unitPriceMax * areaSqm),
    };
  });
}

/**
 * Merge duplicate electrical rows and apply band caps.
 * Warehouse/light-industrial without heavy process load uses a much lower
 * ฿/sqm band than residential fit-out (catalog 2,200–6,500).
 */
/**
 * Electrical lines that describe an installed *device* rather than building-wide
 * electrical works.
 *
 * The electrical merge below rewrites its input as "whole floor area × THB/sqm",
 * which is right for wiring, boards and lighting circuits and catastrophic for a
 * device: a 5 kW solar system written as one unit was re-expressed as 50 sqm of
 * electrical works (284,375–406,250 THB). Device lines keep their own quantity,
 * unit and price, and are banded by their own catalog trade when it exists.
 */
const ELECTRICAL_DEVICE_PATTERN =
  /(\b(solar|photovoltaic|pv\s*(system|array|panel)|inverter|battery|ev\s*charg|wallbox|charger|water\s*heater|boiler|generator|ups|pump|air\s*con\w*|a\/c|hvac|fan|socket|switch|light\s*fixture|luminaire|downlight|chandelier|smart\s*home|gate\s*motor|garage\s*door)\b)|(солнечн\w*|фотоэлектр\w*|инвертор\w*|аккумулятор\w*|зарядк\w*|водонагрев\w*|бойлер\w*|генератор\w*|насос\w*|кондиц\w*|вентилятор\w*|розетк\w*|светильник\w*|умн\w*\s*дом|рольворота)/i;

export function isElectricalDeviceLine(line: {
  trade: string;
  description: string;
}): boolean {
  return (
    line.trade === 'electrical' && ELECTRICAL_DEVICE_PATTERN.test(line.description)
  );
}

/**
 * Device trades the catalog prices per installed unit or per kWp.
 *
 * A line for one of these must not be re-expressed as building-area work, and its
 * price is clamped to the documented band — that is what keeps the number
 * sourced instead of invented.
 */
const DEVICE_TRADE_MATCHERS: Array<{ trade: string; pattern: RegExp }> = [
  {
    trade: 'solar',
    pattern:
      /(\b(solar|photovoltaic|pv\s*(system|panel|array)|солнечн\w*|фотоэлектр\w*|โซล่า|โซลาร์))\b|(พลังงานแสงอาทิตย์)/i,
  },
  {
    trade: 'ev-charger',
    pattern:
      /(\b(ev\s*charg\w*|wallbox|car\s*charger)\b)|(зарядк\w*\s*(авто|электромоб)|เครื่องชาร์จ)/i,
  },
  {
    trade: 'water-heater',
    pattern:
      /(\b(water\s*heater|boiler)\b)|(водонагрев\w*|бойлер\w*|เครื่องทำน้ำอุ่น)/i,
  },
  {
    trade: 'generator',
    pattern: /(\b(generator|genset)\b)|(генератор\w*|เครื่องปั่นไฟ)/i,
  },
];

/** Units that measure the work itself, so the described quantity is the price driver. */
const DIMENSION_UNIT_SET = new Set(['sqm', 'kwp', 'cum', 'm', 'm2']);

/**
 * Turn a generic `electrical` / `other` line for an installed device into its own
 * catalog trade and clamp the price to that trade's band.
 *
 * This runs before the electrical merge, so a solar or water-heater line is no
 * longer rewritten as "floor area × electrical rate", and it gives the client the
 * right work name in the breakdown.
 */
export function normalizeDeviceTradeLines(lines: EstimateLine[]): EstimateLine[] {
  return lines.map((line) => {
    const matcher =
      DEVICE_TRADE_MATCHERS.find((item) => item.trade === line.trade) ??
      // A generic line that describes a device becomes that device's trade.
      (line.trade === 'electrical' || line.trade === 'other'
        ? DEVICE_TRADE_MATCHERS.find((item) =>
            item.pattern.test(line.description),
          )
        : undefined);
    if (!matcher) {
      return line;
    }
    const catalog = TH_REGIONAL_CATALOG.find(
      (item) => item.trade === matcher.trade,
    );
    if (!catalog) {
      return line;
    }

    const bandMin = catalog.priceMinThb;
    const bandMax = Math.round(catalog.priceMaxThb * 1.15);
    let quantity = line.quantity > 0 ? line.quantity : 1;
    let unit = line.unit || catalog.unit;

    /**
     * The model sometimes prices a solar system per square metre of roof, which is
     * not a catalog unit: 40 m² × 10,866–18,768 THB/sqm produced 434,000–750,000
     * THB in production. Convert the area to kWp with a documented panel ratio and
     * take the price from the band instead of the invented per-sqm rate.
     */
    const pricedPerArea =
      matcher.trade === 'solar' &&
      catalog.unit === 'kwp' &&
      (unit === 'sqm' || unit === 'm2' || unit === 'm²');
    if (pricedPerArea) {
      quantity = Math.max(
        1,
        Math.round(quantity * SOLAR_KWP_PER_SQM * 10) / 10,
      );
      unit = 'kwp';
    }

    let unitPriceMin: number;
    let unitPriceMax: number;
    if (pricedPerArea || line.unitPriceMin > bandMax) {
      // Either the unit changed (so the old unit price is meaningless) or the model
      // priced the whole device above the documented band: use the band itself
      // instead of collapsing to a single point.
      unitPriceMin = bandMin;
      unitPriceMax = bandMax;
    } else {
      unitPriceMax = Math.min(
        bandMax,
        Math.max(line.unitPriceMax, bandMin),
      );
      unitPriceMin = Math.min(unitPriceMax, Math.max(line.unitPriceMin, bandMin));
    }

    return {
      ...line,
      trade: catalog.trade,
      quantity,
      unit,
      unitPriceMin,
      unitPriceMax,
      lineMin: Math.round(unitPriceMin * quantity),
      lineMax: Math.round(unitPriceMax * quantity),
    };
  });
}

/** Wording that means real building work next to the device, not its support. */
const CONSTRUCTION_AROUND_DEVICE_PATTERN =
  /(\b(build|construct|extension|new\s+(roof|house|villa|building)|replace\s+(the\s+)?(roof|structure)|renovat\w*|reconstruct\w*|rebuild)\b)|(строительств\w*|реконструкц\w*|пристройк\w*|замен\w*\s*кровл\w*|ремонт\w*\s*(кровл|фасад)\w*)|(สร้างใหม่|ต่อเติม|เปลี่ยนหลังคา)/i;

/** Trades that appear as *support* works around an installed device. */
const DEVICE_SUPPORT_TRADES = new Set([
  'structural',
  'roofing',
  'finishing',
  'plastering',
  'ceilings',
  'painting',
  'tiling',
  'flooring',
  'insulation',
  'carpentry',
  'demolition',
  'landscaping',
]);

/**
 * Roughly 200 W peak per m² of modern panel, so 40 m² of roof ≈ 8 kWp. Used only
 * to convert an area-priced solar line into the catalog unit (kWp); the price
 * itself always comes from the band.
 */
export const SOLAR_KWP_PER_SQM = 0.2;

const DEVICE_TRADE_SET = new Set(DEVICE_TRADE_MATCHERS.map((item) => item.trade));

/**
 * Cap support works around a device installation at repair scale.
 *
 * A rooftop PV install added "structural support works" (40 m² × 2,500–5,500 =
 * 100,000–220,000) and "roofing works" (48,000–140,000) at full new-build rates,
 * which more than doubled a system's price. Mounting, reinforcement and sealing
 * around an installation are small works — unless the client asked for real
 * building work in the same project, in which case nothing is capped.
 */
export function capDeviceSupportLines(input: {
  lines: EstimateLine[];
  narrative: string;
  projectType?: string;
}): EstimateLine[] {
  if (!input.lines.some((line) => DEVICE_TRADE_SET.has(line.trade))) {
    return input.lines;
  }
  if (CONSTRUCTION_AROUND_DEVICE_PATTERN.test(input.narrative)) {
    return input.lines;
  }

  return input.lines.map((line) => {
    if (!DEVICE_SUPPORT_TRADES.has(line.trade)) {
      return line;
    }
    const band = repairBandForTrade(line.trade);
    if (!band) {
      return line;
    }
    const quantity = line.quantity > 0 ? line.quantity : 1;
    const unitPriceMin = Math.min(
      line.unitPriceMin > 0 ? line.unitPriceMin : band.priceMinThb,
      band.priceMinThb,
    );
    const unitPriceMax = Math.max(
      unitPriceMin,
      Math.min(
        line.unitPriceMax > 0 ? line.unitPriceMax : band.priceMaxThb,
        band.priceMaxThb,
      ),
    );
    return {
      ...line,
      unitPriceMin,
      unitPriceMax,
      lineMin: Math.round(unitPriceMin * quantity),
      lineMax: Math.round(unitPriceMax * quantity),
    };
  });
}

/** Wording that means the electrical *package* of a building, not one circuit. */
const BUILDING_ELECTRICAL_SCOPE_PATTERN =
  /(\b(re-?wir\w*|wiring|switchboard|distribution\s*board|board\s*upgrade|whole\s*(house|home)|entire\s*(house|home)|fit[- ]?out|new\s*(build|house|villa|office)|электропроводк\w*|проводк\w*|электрощит\w*|щит\w*|весь\s*дом|вся\s*квартира|реконструкц\w*))\b|(เดินสาย|ตู้ไฟ)/i;

/**
 * Should electrical work be priced per floor area?
 *
 * Only when the scope really is the building's electrical package: a new build, an
 * extension or fit-out, a whole-house job, or wording about re-wiring and boards.
 * A single circuit, socket or appliance supply is priced by its own quantity —
 * spreading it over 50 sqm was what turned "one socket" into 110,000–325,000 THB.
 */
export function shouldPriceElectricalByArea(
  narrative: string,
  projectType?: string,
): boolean {
  if (
    projectType === 'new_build' ||
    projectType === 'extension' ||
    projectType === 'commercial_fitout'
  ) {
    return true;
  }
  if (describeScopeVolume(narrative, projectType).whole) {
    return true;
  }
  return BUILDING_ELECTRICAL_SCOPE_PATTERN.test(narrative);
}

export function dedupeAndCapElectricalLines(input: {
  lines: EstimateLine[];
  narrative: string;
  areaSqm: number;
  projectType?: string;
  /**
   * Building-wide electrical scope. A small job keeps its own quantity instead of
   * being charged over the whole floor area.
   */
  forceAreaQuantity?: boolean;
}): EstimateLine[] {
  const isPackageElectrical = (line: EstimateLine) =>
    line.trade === 'electrical' && !isElectricalDeviceLine(line);
  const electrical = input.lines.filter(isPackageElectrical);
  const others = input.lines.filter((line) => !isPackageElectrical(line));
  if (electrical.length === 0) {
    // Only devices are in scope: nothing to merge, nothing to spread over an area.
    return input.lines;
  }

  const forceAreaQuantity = input.forceAreaQuantity !== false;
  const areaSqm = Math.max(20, input.areaSqm);
  const catalog = TH_REGIONAL_CATALOG.find((item) => item.trade === 'electrical');
  const catalogMax = catalog?.priceMaxThb ?? 6500;
  const catalogMin = catalog?.priceMinThb ?? 2200;

  const heavyLoad = HEAVY_ELECTRICAL_LOAD_PATTERN.test(input.narrative);
  const warehouseLike =
    WAREHOUSE_OR_PRODUCTION_PATTERN.test(input.narrative) && !heavyLoad;

  const bandMin = warehouseLike ? WAREHOUSE_ELECTRICAL_SQM_MIN : catalogMin;
  const bandMax = warehouseLike
    ? WAREHOUSE_ELECTRICAL_SQM_MAX
    : heavyLoad
      ? catalogMax * 1.5
      : catalogMax * 1.25;

  const descriptions = [
    ...new Set(
      electrical
        .map((line) => line.description.trim())
        .filter((text) => text.length > 0),
    ),
  ];
  const quantity = forceAreaQuantity
    ? Math.max(
        areaSqm,
        ...electrical.map((line) =>
          line.unit === 'sqm' && line.quantity > 0 ? line.quantity : areaSqm,
        ),
      )
    : Math.max(
        1,
        ...electrical.map((line) => (line.quantity > 0 ? line.quantity : 1)),
      );

  const modelMin = Math.min(...electrical.map((line) => line.unitPriceMin));
  const modelMax = Math.max(...electrical.map((line) => line.unitPriceMax));

  let unitPriceMin: number;
  let unitPriceMax: number;

  if (warehouseLike) {
    // Pull residential-scale model rates down into the warehouse band.
    const rawMin = Number.isFinite(modelMin) ? modelMin : bandMin;
    const rawMax = Number.isFinite(modelMax) ? modelMax : bandMax;
    unitPriceMin = Math.max(bandMin, Math.min(bandMax, rawMin));
    unitPriceMax = Math.max(unitPriceMin, Math.min(bandMax, rawMax));
    if (rawMin > bandMax * 1.2 || rawMax > bandMax * 1.2) {
      unitPriceMin = bandMin;
      unitPriceMax = bandMax;
    }
  } else {
    unitPriceMin = Math.max(bandMin, Number.isFinite(modelMin) ? modelMin : bandMin);
    unitPriceMax = Math.max(
      unitPriceMin,
      Math.min(bandMax, Number.isFinite(modelMax) ? modelMax : bandMax),
    );
  }

  let lineMin = Math.round(unitPriceMin * quantity);
  let lineMax = Math.round(unitPriceMax * quantity);
  // Band caps follow the priced quantity: on a small job that is the job itself,
  // not the floor area, otherwise the area band floors the line back up.
  const capScale = forceAreaQuantity ? areaSqm : quantity;
  const capMax = Math.round(bandMax * capScale);
  const capMin = Math.round(bandMin * capScale);

  if (lineMax > capMax) {
    lineMax = capMax;
    unitPriceMax = Math.round(capMax / quantity);
  }
  if (lineMin < capMin) {
    lineMin = capMin;
    unitPriceMin = Math.round(lineMin / quantity);
  }
  if (lineMin > lineMax) {
    lineMin = Math.round(lineMax * 0.7);
    unitPriceMin = Math.round(lineMin / quantity);
  }

  const merged = [
    ...others,
    {
      trade: 'electrical',
      description:
        descriptions.length > 0
          ? descriptions.join('; ').slice(0, 500)
          : 'Electrical works (wiring, panel, lighting)',
      quantity,
      unit: 'sqm',
      unitPriceMin,
      unitPriceMax: Math.max(unitPriceMin, unitPriceMax),
      lineMin: Math.min(lineMin, lineMax),
      lineMax: Math.max(lineMin, lineMax),
    },
  ];

  return capElectricalShareForNewBuild(merged, input.projectType);
}

/**
 * Keeps lighting/electrical from dominating new-build ballparks.
 * Cap = 10% of the sum of all other line mids.
 */
export function capElectricalShareForNewBuild(
  lines: EstimateLine[],
  projectType?: string,
): EstimateLine[] {
  if (projectType !== 'new_build') {
    return lines;
  }

  const electricalIndex = lines.findIndex((line) => line.trade === 'electrical');
  if (electricalIndex < 0) {
    return lines;
  }

  const electrical = lines[electricalIndex];
  const otherMid = lines.reduce((sum, line, index) => {
    if (index === electricalIndex) {
      return sum;
    }
    return sum + estimateLineMid(line);
  }, 0);
  if (!(otherMid > 0)) {
    return lines;
  }

  const electricalMid = estimateLineMid(electrical);
  const maxElectricalMid =
    otherMid * NEW_BUILD_ELECTRICAL_MAX_SHARE_OF_OTHERS;
  if (electricalMid <= maxElectricalMid) {
    return lines;
  }

  const factor = maxElectricalMid / electricalMid;
  const cappedElectrical = scaleEstimateLineByFactor(electrical, factor);
  return lines.map((line, index) =>
    index === electricalIndex ? cappedElectrical : line,
  );
}

/**
 * Shared post-processing after filter/merge for OpenAI and fallback paths.
 */
/**
 * Detailed finish trades. When one of these is priced, the general `finishing`
 * band must not be charged over the same square metres as well.
 */
const DETAILED_FINISH_TRADES = new Set([
  'flooring',
  'tiling',
  'ceilings',
  'painting',
  'plastering',
]);

/**
 * Keep the detailed finish lines, remove the general one.
 *
 * The catalog's `finishing` band (1,500–4,500 THB/sqm) is an umbrella rate: it
 * already covers plaster, paint, floors and ceilings. Charging it *next to*
 * `flooring`/`tiling`/`ceilings`/`painting`/`plastering` over the same area counted
 * the same square metres twice — one of the reasons an 80–150 m² coffee shop came
 * back at 1,500,000–3,600,000 THB.
 *
 * The general line keeps only the area the detailed lines do not cover: a
 * `finishing` line over 150 sqm with 40 sqm of detailed flooring is billed for the
 * remaining 110 sqm, and disappears when the details cover the whole area.
 */
export function foldGeneralFinishingLines(lines: EstimateLine[]): EstimateLine[] {
  const detailed = lines.filter(
    (line) =>
      DETAILED_FINISH_TRADES.has(line.trade) &&
      line.unit === 'sqm' &&
      line.quantity > 0,
  );
  if (detailed.length === 0) {
    return lines;
  }
  if (!lines.some((line) => line.trade === 'finishing')) {
    return lines;
  }

  const coveredSqm = Math.max(...detailed.map((line) => line.quantity));

  const folded: EstimateLine[] = [];
  for (const line of lines) {
    if (line.trade !== 'finishing') {
      folded.push(line);
      continue;
    }

    // A lump "interior finishing" next to detailed works is the same double count.
    if (line.unit !== 'sqm') {
      continue;
    }

    const remaining = line.quantity - coveredSqm;
    if (remaining <= 0.5) {
      continue;
    }

    folded.push({
      ...line,
      quantity: Math.round(remaining * 10) / 10,
      lineMin: Math.round(line.unitPriceMin * remaining),
      lineMax: Math.round(line.unitPriceMax * remaining),
    });
  }

  return folded;
}

export function finalizeEstimateLines(input: {
  lines: EstimateLine[];
  narrative: string;
  tagSlugs: string[];
  brief: ProjectBriefV1;
  projectType?: string;
  propertyType?: string | null;
  allowTinyShare?: boolean;
}): EstimateLine[] {
  const areaSqm = resolveEstimateAreaSqm(input.brief, input.narrative);
  /**
   * How big the described job is. Everything below either applies building-wide
   * pricing (new build, fit-out) or stays at the scale of the intervention — an
   * AC repair must not come back priced as works for the whole house.
   */
  const scope = describeScopeVolume(input.narrative, input.projectType);
  const serviceRepair = isServiceOrRepairScope(
    input.narrative,
    input.projectType,
  );
  const ensured = ensureRequestedExtraLines({
    lines: input.lines,
    narrative: input.narrative,
    tagSlugs: input.tagSlugs,
  });
  // Device lines (solar, EV charger, water heater, generator) become their own
  // catalog trade with a banded price before anything can spread them over the
  // floor area.
  const devicesNormalized = normalizeDeviceTradeLines(ensured);
  const hvacNormalized = normalizeIndustrialHvacLines({
    lines: devicesNormalized,
    narrative: input.narrative,
    areaSqm,
    serviceRepair,
    residential: input.propertyType === 'residential',
  });
  const shellNormalized = normalizeUnderpricedSqmShellLines({
    lines: hvacNormalized,
    areaSqm,
    // A repair is priced for the intervention; only confirmed building work may
    // be rescaled to the floor area.
    skipGfaRescale: serviceRepair,
  });
  // A stated area bounds the per-sqm quantities (area × floors) — the model must
  // not price 150 m² of every trade for a client who said "about 80–150".
  const areaCapped = capAreaQuantitiesToStatedArea({
    lines: shellNormalized,
    narrative: input.narrative,
  });
  const signals = detectPremiumScopeSignals(input.narrative);
  const premiumAdjusted = applyPremiumScopePriceAdjustments(
    areaCapped,
    signals,
  );
  // One priced row per catalog trade — stops replacement/install paraphrases
  // (and similar) from double-counting the same band.
  const deduped = dedupeSameTradeLines(
    dropSpeculativeEstimateLines(premiumAdjusted),
  );
  // Support works around an installed device (mounting, sealing, reinforcement)
  // are small works, not new construction over the whole roof.
  const supportCapped = capDeviceSupportLines({
    lines: deduped,
    narrative: input.narrative,
    projectType: input.projectType,
  });
  // Detailed finishes win over the general `finishing` band: the same square
  // metres must not be charged twice.
  const finishesFolded = foldGeneralFinishingLines(supportCapped);
  const electricalCapped = dedupeAndCapElectricalLines({
    lines: finishesFolded,
    narrative: input.narrative,
    areaSqm,
    projectType: input.projectType,
    forceAreaQuantity: shouldPriceElectricalByArea(
      input.narrative,
      input.projectType,
    ),
  });
  const repairCapped = capServiceRepairLines({
    lines: electricalCapped,
    narrative: input.narrative,
    projectType: input.projectType,
  });
  const anchored = capMinorScopeTotal({
    lines: repairCapped,
    narrative: input.narrative,
    projectType: input.projectType,
  });
  return splitConcatenatedEstimateLines(
    dismissTinyEstimateLines(anchored, {
      allowTinyShare: input.allowTinyShare,
    }),
  );
}

export function buildEstimateUserContext(input: {
  title: string;
  description: string | null;
  projectType: string;
  propertyType: string | null;
  district: string | null;
  regionCode: string;
  tagSlugs: string[];
  brief: ProjectBriefV1;
  previousLines?: EstimateLine[];
  clarificationQa?: Array<{ question: string; answer: string }>;
  clarificationSummary?: string | null;
  scopeSummary?: string | null;
  estimateRefinementQa?: Array<{ question: string; answer: string }>;
  clientScopePreferences?: {
    excludedLines: Array<{ trade: string; description: string }>;
    addedLines: Array<{ trade: string; description: string }>;
  };
}) {
  const narrative = collectEstimateNarrative(input);
  const premiumSignals = detectPremiumScopeSignals(narrative);
  const areaSqm = resolveEstimateAreaSqm(input.brief, narrative);
  const hasClarifications =
    (input.clarificationQa?.length ?? 0) > 0 ||
    Boolean(input.clarificationSummary?.trim());
  const hasRefinement =
    (input.estimateRefinementQa?.length ?? 0) > 0;
  const clientExcluded = input.clientScopePreferences?.excludedLines ?? [];
  const clientAdded = input.clientScopePreferences?.addedLines ?? [];

  const pricingDirectives = buildPricingDirectives(premiumSignals);
  if (wantsIndustrialVentilation(narrative)) {
    pricingDirectives.push(
      `Supply/exhaust or industrial ventilation is in scope — price HVAC per sqm (~${INDUSTRIAL_HVAC_SQM_MIN}–${INDUSTRIAL_HVAC_SQM_MAX} THB/sqm × ~${areaSqm} sqm), not as a single residential AC unit.`,
    );
  }
  pricingDirectives.push(
    `Use resolvedAreaSqm=${areaSqm} as quantity for structural, roofing, flooring, and other sqm shell trades. Never use building height (metres) or quantity=1 for those trades.`,
  );
  if (warehouseLikeForPricing(narrative)) {
    pricingDirectives.push(
      `Warehouse/light-industrial electrical without heavy process equipment: price ~${WAREHOUSE_ELECTRICAL_SQM_MIN}–${WAREHOUSE_ELECTRICAL_SQM_MAX} THB/sqm (lighting/sockets/boards), not residential fit-out rates.`,
    );
  }
  if (input.projectType === 'new_build') {
    pricingDirectives.push(
      `New construction: keep the consolidated electrical line (lighting, wiring, switchgear) at or below ~10% of the sum of all other trades — do not let MEP lighting dominate the ballpark.`,
    );
  }

  return {
    project: {
      title: input.title,
      description: input.description,
      projectType: input.projectType,
      propertyType: input.propertyType,
      district: input.district,
      regionCode: input.regionCode,
      tags: input.tagSlugs,
      scopeSummary: input.scopeSummary ?? null,
      resolvedAreaSqm: areaSqm,
    },
    brief: {
      summary: input.brief.summary,
      packages: input.brief.packages,
      property: input.brief.property,
      materials: input.brief.materials,
      design: input.brief.design,
      timeline: input.brief.timeline,
      constraints: input.brief.constraints,
      documentInsights: input.brief.ai?.documentInsights,
    },
    intakeAnswers: formatIntakeAnswersForEstimate(input.brief),
    clarificationQa: input.clarificationQa ?? [],
    clarificationSummary: input.clarificationSummary ?? null,
    estimateRefinementQa: input.estimateRefinementQa ?? [],
    premiumScopeSignals: premiumSignals,
    pricingDirectives,
    ...(clientExcluded.length > 0 || clientAdded.length > 0
      ? {
          clientScopePreferences: {
            excludedLines: clientExcluded,
            addedLines: clientAdded,
            guidance:
              'The client edited the ballpark before recalculation. excludedLines are OUT OF SCOPE — do not price or reintroduce them unless new refinement answers explicitly require them. addedLines are REQUIRED scope — include and recalculate amounts using current facts; do not omit them.',
          },
        }
      : {}),
    ...(input.previousLines && input.previousLines.length > 0
      ? {
          previousEstimate: {
            lines: input.previousLines,
            guidance:
              hasClarifications || hasRefinement
                ? 'Scope was clarified or refined after the previous estimate. RECALCULATE amounts for affected trades. Do not drop still-confirmed lines. Do not copy previous amounts unchanged when new facts were added.'
                : 'Revise this estimate for the current scope. Keep still-relevant trades; add new ones; do not collapse to only the newest items. Premium MEP notes must raise electrical/plumbing amounts.',
          },
        }
      : {}),
  };
}

export function collectEstimateNarrative(input: {
  title: string;
  description: string | null;
  tagSlugs: string[];
  brief: ProjectBriefV1;
  clarificationQa?: Array<{ question: string; answer: string }>;
  clarificationSummary?: string | null;
  scopeSummary?: string | null;
  estimateRefinementQa?: Array<{ question: string; answer: string }>;
}): string {
  const insightText = (input.brief.ai?.documentInsights ?? [])
    .map((insight) =>
      [
        insight.fileName,
        insight.summary,
        ...(insight.keyFacts ?? []),
        insight.omittedNote ?? '',
      ].join(' '),
    )
    .join(' ');

  return [
    input.title,
    input.description ?? '',
    input.scopeSummary ?? '',
    input.brief.summary ?? '',
    input.brief.constraints ?? '',
    input.clarificationSummary ?? '',
    insightText,
    ...(input.brief.packages ?? []).map((pkg) => pkg.description ?? ''),
    ...input.tagSlugs,
    ...formatIntakeAnswersForEstimate(input.brief).map(
      (row) => `${row.questionId} ${row.answer}`,
    ),
    ...(input.clarificationQa ?? []).map(
      (row) => `${row.question} ${row.answer}`,
    ),
    ...(input.estimateRefinementQa ?? []).map(
      (row) => `${row.question} ${row.answer}`,
    ),
  ]
    .join(' ')
    .trim();
}

export interface PremiumScopeSignals {
  chlorineFreeOrAltTreatment: boolean;
  specialtyOrUnderwaterLighting: boolean;
  externalUtilityConnection: boolean;
  saltTreatment: boolean;
}

export function detectPremiumScopeSignals(
  narrative: string,
): PremiumScopeSignals {
  const text = narrative.toLowerCase();
  const chlorineFreeOrAltTreatment =
    /chlorine[- ]?free|без\s*хлор|uv(\s|\/|-)?(treat|ozone|систем)|озон|ultraviolet|ультрафиолет|pool-water-treatment\s*(uv-ozone|salt)|uv-ozone/.test(
      text,
    );
  const saltTreatment =
    /\bsalt(\s|-)?(water|chlorin|system)|солев|pool-water-treatment\s*salt\b/.test(
      text,
    );
  const specialtyOrUnderwaterLighting =
    /specialty[- ]?lighting|подводн|underwater\s*light|designer\s*(light|fixture|светильник)|специальн\w*\s*светильник|rgb\s*(light|pool)|pool-lighting\s*(specialty|basic)|electrical-scope[^\n]*specialty/.test(
      text,
    );
  const externalUtilityConnection =
    /utility-connections[^\n]*(power|water|sewer)|подключен\w*\s*(к\s*)?(сет|электр|вод|канал)|mains\s*(water|sewer|power)|внешн\w*\s*(сет|ввод)|grid\s*connection/.test(
      text,
    );

  return {
    chlorineFreeOrAltTreatment,
    specialtyOrUnderwaterLighting,
    externalUtilityConnection,
    saltTreatment,
  };
}

function buildPricingDirectives(signals: PremiumScopeSignals): string[] {
  const directives: string[] = [];
  if (signals.chlorineFreeOrAltTreatment) {
    directives.push(
      'Chlorine-free / UV / ozone treatment is confirmed — add or raise a plumbing (or dedicated filtration) line by roughly 80,000–250,000 THB; do not leave plumbing totals unchanged.',
    );
  }
  if (signals.saltTreatment && !signals.chlorineFreeOrAltTreatment) {
    directives.push(
      'Salt chlorination is confirmed — price above basic chlorine filtration (typically +40,000–120,000 THB on plumbing).',
    );
  }
  if (signals.specialtyOrUnderwaterLighting) {
    directives.push(
      'Specialty / underwater / designer lighting is confirmed — raise electrical fixtures to upper catalog band or add a dedicated lighting lump (+40,000–180,000 THB); wording-only updates are invalid.',
    );
  }
  if (signals.externalUtilityConnection) {
    directives.push(
      'External utility connections are confirmed — include connection lumps for power and/or water/sewer near upper plumbing/electrical guidance, not just internal points.',
    );
  }
  return directives;
}

/**
 * Deterministic floors so premium MEP notes cannot be ignored the way concrete path notes raise civil lines.
 */
export function applyPremiumScopePriceAdjustments(
  lines: EstimateLine[],
  signals: PremiumScopeSignals,
): EstimateLine[] {
  if (
    !signals.chlorineFreeOrAltTreatment &&
    !signals.saltTreatment &&
    !signals.specialtyOrUnderwaterLighting &&
    !signals.externalUtilityConnection
  ) {
    return lines;
  }

  let next = lines.map((line) => ({ ...line }));

  /**
   * Relative premium uplift only.
   *
   * This used to add an absolute minimum bump (60k–120k THB) per trade, so a
   * small job that merely mentioned "salt", "UV" or a mains connection jumped by
   * tens of thousands regardless of its size. The multiplier keeps the premium
   * proportional; how much a small job may cost in total is bounded separately by
   * `capMinorScopeTotal`.
   */
  const bumpTrade = (trade: string, factorMin: number, factorMax: number) => {
    const indexes = next
      .map((line, index) => (line.trade === trade ? index : -1))
      .filter((index) => index >= 0);
    if (indexes.length === 0) {
      return;
    }
    for (const index of indexes) {
      const line = next[index];
      const unitPriceMin = Math.max(
        line.unitPriceMin,
        Math.round(line.unitPriceMin * factorMin),
      );
      const unitPriceMax = Math.max(
        line.unitPriceMax,
        Math.round(line.unitPriceMax * factorMax),
        unitPriceMin,
      );
      const lineMin = Math.max(
        line.lineMin,
        Math.round(unitPriceMin * line.quantity),
        Math.round(line.lineMin * factorMin),
      );
      const lineMax = Math.max(
        line.lineMax,
        Math.round(unitPriceMax * line.quantity),
        Math.round(line.lineMax * factorMax),
        lineMin,
      );
      next[index] = {
        ...line,
        unitPriceMin,
        unitPriceMax,
        lineMin,
        lineMax,
      };
    }
  };

  if (signals.specialtyOrUnderwaterLighting) {
    bumpTrade('electrical', 1.35, 1.55);
  }

  if (signals.chlorineFreeOrAltTreatment) {
    bumpTrade('plumbing', 1.45, 1.7);
  } else if (signals.saltTreatment) {
    bumpTrade('plumbing', 1.25, 1.4);
  }

  if (signals.externalUtilityConnection) {
    bumpTrade('electrical', 1.15, 1.25);
    bumpTrade('plumbing', 1.2, 1.35);
  }

  // If premium treatment exists but no plumbing line, synthesize a lump.
  if (
    (signals.chlorineFreeOrAltTreatment || signals.saltTreatment) &&
    !next.some((line) => line.trade === 'plumbing')
  ) {
    const lumpMin = signals.chlorineFreeOrAltTreatment ? 90000 : 45000;
    const lumpMax = signals.chlorineFreeOrAltTreatment ? 220000 : 120000;
    next.push({
      trade: 'plumbing',
      description: signals.chlorineFreeOrAltTreatment
        ? 'Premium water treatment (chlorine-free / UV / ozone)'
        : 'Salt chlorination / enhanced filtration',
      quantity: 1,
      unit: 'lump',
      unitPriceMin: lumpMin,
      unitPriceMax: lumpMax,
      lineMin: lumpMin,
      lineMax: lumpMax,
    });
  }

  if (
    signals.specialtyOrUnderwaterLighting &&
    !next.some((line) => line.trade === 'electrical')
  ) {
    next.push({
      trade: 'electrical',
      description: 'Specialty / underwater lighting fixtures',
      quantity: 1,
      unit: 'lump',
      unitPriceMin: 50000,
      unitPriceMax: 160000,
      lineMin: 50000,
      lineMax: 160000,
    });
  }

  return next;
}

const IMPROVEMENT_QUESTION_STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'of',
  'to',
  'for',
  'in',
  'on',
  'at',
  'is',
  'are',
  'any',
  'what',
  'which',
  'how',
  'with',
  'from',
  'about',
  'exact',
  'additional',
  'requirements',
  'requirement',
  'required',
  'please',
  'need',
  'needed',
  'type',
  'types',
  'каковы',
  'какой',
  'какая',
  'какие',
  'есть',
  'ли',
  'для',
  'к',
  'и',
  'в',
  'на',
  'по',
  'с',
  'от',
  'из',
  'это',
  'эти',
  'нужно',
  'нужны',
  'требуется',
  'требуются',
  'точные',
  'точный',
  'дополнительные',
  'дополнительный',
  'требования',
  'требование',
  'тип',
  'типы',
]);

/**
 * Topic groups: a candidate is redundant if it and an answered question
 * both match every pattern in the same group (e.g. office finishing).
 * Space-qualified finishing is split so office ≠ warehouse.
 */
const IMPROVEMENT_TOPIC_GROUPS: RegExp[][] = [
  [/отделк|finish(?:ing)?|fit[- ]?out|interior\s*fit/i, /офис|office/i],
  [
    /отделк|finish(?:ing)?|fit[- ]?out|interior\s*fit/i,
    /склад|warehouse|storage|остальн/i,
  ],
  [
    /сантехн|plumbing|водоснаб|канализ|drainage|sewer|wet\s*point|сануз|bathroom|toilet/i,
  ],
  [
    /электр|electrical|освещен|lighting|wiring|socket|розет|проводк|fluorescent|светильник/i,
  ],
  [/hvac|вентил|кондиц|ventilation|air[- ]?cond|климат/i],
  [/пожарн|fire[- ]?suppress|sprinkler|fire[- ]?alarm/i],
  [/крыш|roof|кровл/i],
  [/пол|floor(?:ing)?|стяжк/i],
  [/фасад|facade|façade|exterior\s*wall/i],
];

const IMPROVEMENT_SPACE_MARKERS: Array<{ id: string; pattern: RegExp }> = [
  { id: 'office', pattern: /офис|office/i },
  { id: 'warehouse', pattern: /склад|warehouse|storage|остальн/i },
];

function improvementSpaceIds(question: string): string[] {
  return IMPROVEMENT_SPACE_MARKERS.filter((marker) =>
    marker.pattern.test(question),
  ).map((marker) => marker.id);
}

/** True when both questions name distinct spaces (office vs warehouse). */
function improvementQuestionsConflictOnSpace(a: string, b: string): boolean {
  const spacesA = improvementSpaceIds(a);
  const spacesB = improvementSpaceIds(b);
  if (spacesA.length === 0 || spacesB.length === 0) {
    return false;
  }
  return !spacesA.some((id) => spacesB.includes(id));
}

function stemImprovementToken(token: string): string {
  return token
    .replace(
      /(иями|ями|ами|иях|ях|ием|ем|ов|ев|ах|ям|ом|ой|ый|ий|ая|ое|ые|ие|ию|ью|ии|ыми|ими|ы|и|а|у|е|о|я|ю)$/u,
      '',
    )
    .replace(/(ings|ing|tions|tion|ments|ment|ies|ied|es|s)$/i, '');
}

function improvementQuestionTokens(question: string): Set<string> {
  const normalized = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = new Set<string>();
  for (const raw of normalized.split(' ')) {
    if (!raw || raw.length < 3 || IMPROVEMENT_QUESTION_STOPWORDS.has(raw)) {
      continue;
    }
    const stemmed = stemImprovementToken(raw);
    if (stemmed.length >= 3 && !IMPROVEMENT_QUESTION_STOPWORDS.has(stemmed)) {
      tokens.add(stemmed);
    }
  }
  return tokens;
}

function improvementTokenOverlap(
  a: Set<string>,
  b: Set<string>,
): { jaccard: number; recall: number } {
  if (a.size === 0 || b.size === 0) {
    return { jaccard: 0, recall: 0 };
  }
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return {
    jaccard: union === 0 ? 0 : intersection / union,
    recall: intersection / Math.min(a.size, b.size),
  };
}

function matchesImprovementTopicGroup(
  question: string,
  patterns: RegExp[],
): boolean {
  return patterns.every((pattern) => pattern.test(question));
}

function sharesImprovementTopic(a: string, b: string): boolean {
  if (improvementQuestionsConflictOnSpace(a, b)) {
    return false;
  }
  return IMPROVEMENT_TOPIC_GROUPS.some(
    (patterns) =>
      matchesImprovementTopicGroup(a, patterns) &&
      matchesImprovementTopicGroup(b, patterns),
  );
}

/**
 * Drop improvement questions that repeat already-answered topics,
 * including paraphrases ("exact requirements", "additional…", etc.).
 */
/**
 * A question that asks for a specification ("which brand", "what colour") is a repeat
 * when the client already gave that specification in an answer, even when the wording
 * differs — "Which tile brand?" vs "Concrete tiles, match existing colour".
 */
const SPECIFICATION_INTENT_PATTERN =
  /\b(which|what|whats|type|kind|brand|make|colour|color|size|material|finish|model)\b|како[йеия]|бренд|марк|цвет|размер|материал|ยี่ห้อ|สี|ขนาด|ชนิด/i;

/**
 * W3: intake questions have semantic ids, so a covered id can rule out a whole
 * follow-up topic. "When would you like to start? — As soon as possible" made the
 * estimate ask about the timeline again, because the answer text ("as soon as
 * possible") shares no words with "Is there a specific timeline…".
 */
const INTAKE_TOPIC_PATTERNS: Record<string, RegExp> = {
  timeline:
    /\b(timeline|schedule|start|deadline|completion|finish|when|duration|срок|начал|оконч|таймлайн|дата|กำหนดการ|เริ่ม|เสร็จ|ระยะเวลา)\b|начал|срок/i,
  'approx-area':
    /\b(area|sqm|m2|square|size|площад|кв\s?м|พื้นที่|ตร\s?ม)\b|площад|кв\.?\s?м/i,
  'storey-count': /\b(storey|storeys|stories|floors|этаж|ชั้น)\b|этаж/i,
  'property-type':
    /\b(property type|commercial|residential|industrial|public|тип недвижим|ประเภท)\b/i,
  'foundation-type': /\b(foundation|footing|piles|фундамент|ฐานราก|เสาเข็ม)\b/i,
  'materials-notes':
    /\b(material|tile|tiles|paint|finish|brand|colour|color|grade|материал|плитк|краск|бренд|цвет|วัสดุ|กระเบื้อง|สี)\b/i,
  'electrical-scope': /\b(electrical|wiring|lighting|socket|panel|электр|светильник|Щит|ไฟ|ปลั๊ก)\b/i,
  'sanitary-points':
    /\b(plumbing|sanitary|bathroom|water point|drain|сантех|санузел|вод|น้ำ|สุขภัณฑ์)\b/i,
  'special-systems':
    /\b(pool|elevator|lift|basement|smart home|бассейн|лифт|подвал|สระ|ลิฟต์)\b/i,
  'utility-connections':
    /\b(utility|meter|connection|sewer|supply|подключ|счётчик|канализ|มิเตอร์|ไฟฟ้า|ประปา)\b/i,
};

/** Topic patterns for the intake questions the client has already answered. */
export function intakeTopicPatterns(questionIds: string[]): RegExp[] {
  const patterns: RegExp[] = [];
  for (const id of questionIds) {
    const pattern = INTAKE_TOPIC_PATTERNS[id.trim().toLowerCase()];
    if (pattern) patterns.push(pattern);
  }
  return patterns;
}

export function filterImprovementQuestionsAgainstAnswers(
  candidates: string[],
  answeredQuestions: string[],
  answeredValues: string[] = [],
  intakeQuestionIds: string[] = [],
): string[] {
  if (candidates.length === 0) {
    return [];
  }

  const answeredExact = new Set(
    answeredQuestions
      .map((q) => q.trim().toLowerCase())
      .filter((q) => q.length > 0),
  );
  const answeredTokens = answeredQuestions
    .map((q) => ({ question: q, tokens: improvementQuestionTokens(q) }))
    .filter((row) => row.tokens.size > 0);
  const answeredValueTokens = answeredValues
    .map((value) => ({
      value,
      tokens: improvementQuestionTokens(value),
    }))
    .filter((row) => row.tokens.size > 0);

  const coveredTopics = intakeTopicPatterns(intakeQuestionIds);
  const kept: string[] = [];
  const keptTokens: Array<Set<string>> = [];

  for (const raw of candidates) {
    const question = raw.trim();
    if (!question) continue;

    const lower = question.toLowerCase();
    if (answeredExact.has(lower)) continue;

    // W3: the client already answered this topic in the intake wizard.
    if (coveredTopics.some((pattern) => pattern.test(question))) continue;

    /**
     * Intake answers are facts, not questions: compare against them by topic. Two
     * shared terms, or one shared term in a "which/what" question, means the topic is
     * already answered.
     */
    const questionTokensForValues = improvementQuestionTokens(question);
    const coveredByAnswer = answeredValueTokens.some((row) => {
      let shared = 0;
      for (const token of questionTokensForValues) {
        if (row.tokens.has(token) && token.length >= 4) shared += 1;
      }
      if (shared === 0) return false;
      return shared >= 2 || SPECIFICATION_INTENT_PATTERN.test(question);
    });
    if (coveredByAnswer) continue;

    const tokens = improvementQuestionTokens(question);
    const overlapsAnswered = answeredTokens.some((row) => {
      if (improvementQuestionsConflictOnSpace(question, row.question)) {
        return false;
      }
      if (sharesImprovementTopic(question, row.question)) {
        return true;
      }
      const { jaccard, recall } = improvementTokenOverlap(tokens, row.tokens);
      return jaccard >= 0.45 || recall >= 0.75;
    });
    if (overlapsAnswered) continue;

    const overlapsKept = kept.some((prior, index) => {
      if (improvementQuestionsConflictOnSpace(question, prior)) {
        return false;
      }
      if (sharesImprovementTopic(question, prior)) {
        return true;
      }
      const { jaccard, recall } = improvementTokenOverlap(
        tokens,
        keptTokens[index]!,
      );
      return jaccard >= 0.45 || recall >= 0.75;
    });
    if (overlapsKept) continue;

    kept.push(question);
    keptTokens.push(tokens);
    answeredExact.add(lower);
  }

  return kept;
}
