export interface RegionalCatalogItem {
  trade: string;
  label: string;
  unit: string;
  priceMinThb: number;
  priceMaxThb: number;
  /**
   * Where the band comes from. The catalog is the only price source the estimate
   * has, so a band must be explainable rather than invented: write the market
   * basis and the review date here.
   */
  source?: string;
}

/** MVP regional reference prices (THB) — not a quote, for AI + fallback only. */
export const TH_REGIONAL_CATALOG: RegionalCatalogItem[] = [
  {
    trade: 'demolition',
    label: 'Demolition & strip-out',
    unit: 'sqm',
    priceMinThb: 450,
    priceMaxThb: 900,
  },
  {
    trade: 'electrical',
    label:
      'Electrical works (wiring, boards, lighting fixtures; specialty luminaires at upper band)',
    unit: 'sqm',
    priceMinThb: 2200,
    priceMaxThb: 6500,
  },
  {
    trade: 'plumbing',
    label:
      'Plumbing, water-supply connection & treatment (points + utility tie-in; premium filtration at upper band / extra lump)',
    unit: 'point',
    priceMinThb: 8000,
    priceMaxThb: 28000,
  },
  {
    trade: 'structural',
    label: 'Structural works',
    unit: 'sqm',
    priceMinThb: 2500,
    priceMaxThb: 5500,
  },
  {
    trade: 'roofing',
    label: 'Roofing',
    unit: 'sqm',
    priceMinThb: 1200,
    priceMaxThb: 3500,
  },
  {
    trade: 'finishing',
    label: 'General finishing',
    unit: 'sqm',
    priceMinThb: 1500,
    priceMaxThb: 4500,
  },
  {
    trade: 'painting',
    label: 'Painting',
    unit: 'sqm',
    priceMinThb: 120,
    priceMaxThb: 350,
  },
  {
    trade: 'flooring',
    label: 'Flooring',
    unit: 'sqm',
    priceMinThb: 800,
    priceMaxThb: 3500,
  },
  {
    trade: 'tiling',
    label: 'Tiling',
    unit: 'sqm',
    priceMinThb: 900,
    priceMaxThb: 2800,
  },
  {
    trade: 'carpentry',
    label: 'Carpentry & joinery',
    unit: 'sqm',
    priceMinThb: 2000,
    priceMaxThb: 6000,
  },
  {
    trade: 'hvac',
    label:
      'HVAC: split AC per unit, OR supply/exhaust industrial ventilation priced per sqm for warehouses/production',
    unit: 'unit',
    priceMinThb: 18000,
    priceMaxThb: 45000,
  },
  {
    trade: 'windows-doors',
    label: 'Windows & doors',
    unit: 'unit',
    priceMinThb: 8000,
    priceMaxThb: 35000,
  },
  {
    trade: 'design',
    label: 'Design & documentation',
    unit: 'lump',
    priceMinThb: 15000,
    priceMaxThb: 80000,
  },
  {
    trade: 'insulation',
    label: 'Insulation',
    unit: 'sqm',
    priceMinThb: 400,
    priceMaxThb: 1200,
  },
  {
    trade: 'landscaping',
    label: 'Landscaping',
    unit: 'sqm',
    priceMinThb: 600,
    priceMaxThb: 2500,
  },
  {
    trade: 'fire-suppression',
    label:
      'Fire suppression / sprinkler system (warehouse & production scale)',
    unit: 'lump',
    priceMinThb: 180000,
    priceMaxThb: 650000,
  },
  {
    trade: 'fire-detection',
    label: 'Fire detection / alarm (smoke detectors, panel, extinguishers)',
    unit: 'lump',
    priceMinThb: 8000,
    priceMaxThb: 45000,
  },
  {
    trade: 'piling',
    label: 'Piling / bored piles / micropiles',
    unit: 'lump',
    priceMinThb: 80000,
    priceMaxThb: 450000,
  },
  {
    trade: 'earthwork',
    label: 'Earthwork / excavation / site grading',
    unit: 'cum',
    priceMinThb: 350,
    priceMaxThb: 1200,
  },
  {
    trade: 'low-voltage',
    label:
      'Low-voltage / weak-current (CCTV, access control, data cabling)',
    unit: 'lump',
    priceMinThb: 25000,
    priceMaxThb: 180000,
  },
  {
    trade: 'built-in-furniture',
    label: 'Built-in furniture / custom cabinets',
    unit: 'lump',
    priceMinThb: 40000,
    priceMaxThb: 350000,
  },
  {
    trade: 'plastering',
    label: 'Plastering / rendering',
    unit: 'sqm',
    priceMinThb: 180,
    priceMaxThb: 550,
  },
  {
    trade: 'ceilings',
    label: 'Ceilings / false ceilings / gypsum ceilings',
    unit: 'sqm',
    priceMinThb: 450,
    priceMaxThb: 1400,
  },
  {
    trade: 'solar',
    label:
      'Rooftop solar PV system, installed (panels, inverter, mounting, electrical tie-in)',
    unit: 'kwp',
    priceMinThb: 22000,
    priceMaxThb: 38000,
    source:
      'Thai residential rooftop PV market range per kWp, Q3 2026 (panels + inverter + mounting + tie-in); per-unit price for a device, never priced over the floor area. Review against current installer quotes before relying on it.',
  },
  {
    trade: 'ev-charger',
    label: 'EV wall charger, installed (7–11 kW)',
    unit: 'unit',
    priceMinThb: 22000,
    priceMaxThb: 65000,
    source:
      'Thai market range for an installed AC wallbox including cabling and breaker, Q3 2026.',
  },
  {
    trade: 'water-heater',
    label: 'Electric water heater, installed',
    unit: 'unit',
    priceMinThb: 6000,
    priceMaxThb: 18000,
    source:
      'Thai retail + installation range for a residential electric water heater, Q3 2026.',
  },
  {
    trade: 'generator',
    label: 'Standby generator, installed (domestic)',
    unit: 'unit',
    priceMinThb: 25000,
    priceMaxThb: 120000,
    source:
      'Thai market range for a small standby genset with installation, Q3 2026.',
  },
  {
    trade: 'other',
    label:
      'Other explicitly requested systems (priced lump — do not fold into finishing)',
    unit: 'lump',
    priceMinThb: 40000,
    priceMaxThb: 350000,
  },
];

export function catalogSummaryForPrompt(
  catalog: RegionalCatalogItem[] = TH_REGIONAL_CATALOG,
): string {
  const rows = catalog
    .map(
      (c) =>
        `${c.trade}: ${c.label} — ${c.priceMinThb}-${c.priceMaxThb} THB/${c.unit}`,
    )
    .join('\n');
  return `${rows}
Notes:
- electrical: lighting fixtures and switchgear push toward mid-high band; specialty / underwater / designer luminaires require upper-band OR a separate electrical lump (often +40k–180k THB), not "free wording" inside a cheap wiring line.
- plumbing: mains water / sewer utility tie-in is substantially more than a single fixture point — treat connection works near the upper band or as an additional lump.
- pool water treatment: chlorine-free / UV / ozone / salt systems must be priced explicitly (typically +80k–250k THB lump on plumbing or a dedicated plumbing line). Do not treat them as zero-cost notes.
- fire-suppression: when the client requests fire protection / sprinklers / extinguishing, add a dedicated fire-suppression line — never only a description note.
- piling / earthwork / low-voltage / built-in-furniture / plastering / ceilings: use dedicated lines when those trades are in scope.
- other: use for explicitly requested systems that are not a catalog trade. Keep a separate priced line — do not remap to finishing.
- hvac: residential split AC = per unit (18–45k). Supply/exhaust / industrial / warehouse ventilation MUST be priced per sqm (about 1,200–3,200 THB/sqm), never as a single 30–45k unit.
- solar / ev-charger / water-heater / generator: these are installed devices — price per kWp or per unit from the band. Never convert them into "electrical works over the floor area": a 5 kWp system is 5 × band, not 50 sqm × electrical rate.
- electrical: prefer ONE consolidated electrical line per project for base wiring/board/lighting. Do not stack duplicate electrical lines. For warehouses / light industrial without heavy process equipment, use ~550–1,600 THB/sqm (lighting, sockets, small boards) — NOT the residential fit-out band (2,200–6,500).
- structural / roofing: quantity = GFA sqm (resolvedAreaSqm). Never quantity=1 with catalog unit rates as the line total. Building height answers adjust complexity/unit rate only.
- Prefer multiple MEP lines when scope is detailed (e.g. wiring+board, specialty lighting, utility connection, filtration/treatment) rather than one shallow aggregate.`;
}
