/**
 * Static content for the "construction cost per square metre" guide.
 *
 * The price bands are BuilTHAI's own working reference bands (the same ones the
 * estimate engine uses, see the API `TH_REGIONAL_CATALOG`). They are ranges, not
 * quotes — the page says so explicitly. External sources are listed separately
 * for market context and are never presented as the platform's numbers.
 */

export interface CostTradeBand {
  slug: string;
  unit: 'sqm' | 'point' | 'unit';
  min: number;
  max: number;
  label: { en: string; th: string };
  note?: { en: string; th: string };
}

export interface CostSource {
  name: string;
  url: string;
  lang: 'en' | 'th';
  dated: string;
}

/** Main shell trades priced per square metre (subset of the estimate catalog). */
export const COST_SQM_TRADES: CostTradeBand[] = [
  { slug: 'structural', unit: 'sqm', min: 2500, max: 5500, label: { en: 'Structural works', th: 'โครงสร้าง' } },
  { slug: 'roofing', unit: 'sqm', min: 1200, max: 3500, label: { en: 'Roofing', th: 'หลังคา' } },
  { slug: 'electrical', unit: 'sqm', min: 2200, max: 6500, label: { en: 'Electrical works', th: 'ระบบไฟฟ้า' } },
  { slug: 'finishing', unit: 'sqm', min: 1500, max: 4500, label: { en: 'General finishing', th: 'งานเก็บงาน / ตกแต่ง' } },
  { slug: 'painting', unit: 'sqm', min: 120, max: 350, label: { en: 'Painting', th: 'ทาสี' } },
  { slug: 'flooring', unit: 'sqm', min: 800, max: 3500, label: { en: 'Flooring', th: 'พื้น' } },
  { slug: 'tiling', unit: 'sqm', min: 900, max: 2800, label: { en: 'Tiling', th: 'กระเบื้อง' } },
  { slug: 'carpentry', unit: 'sqm', min: 2000, max: 6000, label: { en: 'Carpentry & joinery', th: 'งานไม้ / เฟอร์นิเจอร์บิลต์อิน' } },
];

/** Items priced per point / unit rather than per square metre. */
export const COST_ITEM_TRADES: CostTradeBand[] = [
  {
    slug: 'plumbing',
    unit: 'point',
    min: 8000,
    max: 28000,
    label: { en: 'Plumbing (per point)', th: 'ระบบประปา (ต่อจุด)' },
    note: {
      en: 'Water-supply points, utility tie-in and basic treatment.',
      th: 'จุดจ่ายน้ำ การเชื่อมมิเตอร์ และระบบบำบัดพื้นฐาน',
    },
  },
  {
    slug: 'hvac',
    unit: 'unit',
    min: 18000,
    max: 45000,
    label: { en: 'Air conditioning (per split unit)', th: 'เครื่องปรับอากาศ (ต่อเครื่องแบบแยกส่วน)' },
    note: {
      en: 'Supply and install of one split AC unit.',
      th: 'จัดหาและติดตั้งแอร์แบบแยกส่วนหนึ่งเครื่อง',
    },
  },
  {
    slug: 'demolition',
    unit: 'sqm',
    min: 450,
    max: 900,
    label: { en: 'Demolition & strip-out (per sqm)', th: 'รื้อถอน (ต่อตร.ม.)' },
  },
];

/** Sum of the per-sqm shell bands above — our derived reference range. */
export const COST_SQM_TOTAL = { min: 11200, max: 32700 } as const;

export const COST_EXTERNAL_SOURCES: CostSource[] = [
  {
    name: 'ProProperty — House construction budget (EN)',
    url: 'https://www.proproperty-th.com/en/blog/11701/house-construction-budget-6-things-you-should-know',
    lang: 'en',
    dated: '2026',
  },
  {
    name: 'Baanlaesuan — ค่าแรงช่างตามมาตรฐาน',
    url: 'https://www.baanlaesuan.com/101530/home-maintenance/cost-technician/',
    lang: 'th',
    dated: '2026',
  },
  {
    name: 'REIC — ตลาดรับสร้างบ้าน (อีสาน-ใต้แซงกรุงเทพฯ)',
    url: 'https://reic.or.th/News/RealEstate/471267',
    lang: 'th',
    dated: '2026',
  },
  {
    name: 'Landy Grand — ราคาวัสดุก่อสร้าง 2569',
    url: 'https://www.landygrand.co.th/th/guides-and-tips/construction-material-prices-2026',
    lang: 'th',
    dated: '2026',
  },
];

export const COST_PAGE_UI = {
  en: {
    title: 'Construction Cost per m² in Thailand (2026) | BuilTHAI',
    description:
      'Reference construction costs per square metre in Thailand, by trade: structure, roofing, electrical, finishing and more. Ranges, not quotes.',
    h1: 'Construction cost per square metre in Thailand',
    lead:
      'Exact costs depend on design, materials, site conditions and finish level. Below are BuilTHAI\u2019s working reference bands — the same bands that power our estimate — for the main trades. They are ranges, not quotes.',
    totalHeading: 'Typical build cost per m² (our reference range)',
    totalNote:
      'Sum of the per-square-metre shell bands below, rounded. Excludes plumbing points, air-conditioning units, foundations, demolition and site-specific costs, which are priced separately.',
    totalPerSqm: 'THB per m²',
    tradesHeading: 'Cost by trade',
    perSqmLabel: 'per m²',
    perPointLabel: 'per point',
    perUnitLabel: 'per unit',
    disclaimerHeading: 'About these numbers',
    disclaimer:
      'These are reference bands used by BuilTHAI\u2019s estimate, not a quotation. Final prices always come from the contractors who submit proposals for your specific project.',
    sourcesHeading: 'Market context',
    sourcesLead:
      'Independent guides and market reports we consult. They are external sources, listed for context only.',
    cta: 'Get an estimate for your project',
    ctaSub: 'Describe your scope and receive a ballpark estimate, then compare contractor quotes.',
    faq: [
      {
        question: 'How much does it cost to build a house per square metre in Thailand?',
        answer:
          'For the main shell trades, BuilTHAI\u2019s reference range is roughly 11,000–33,000 THB per m², depending on specification. Plumbing, air conditioning, foundations and demolition are priced separately.',
      },
      {
        question: 'Why is the range so wide?',
        answer:
          'Structure, roofing, electrical and finishing all vary a lot with design complexity, material quality and location. A basic build sits at the lower end; custom finishes and site challenges push it higher.',
      },
      {
        question: 'Are these prices guaranteed?',
        answer:
          'No. They are reference bands, not quotes. The final price is set by the contractors who bid on your project.',
      },
    ],
  },
  th: {
    title: 'ค่าก่อสร้างต่อตารางเมตรในประเทศไทย (2569) | BuilTHAI',
    description:
      'อ้างอิงค่าก่อสร้างต่อตารางเมตรในประเทศไทย แยกตามประเภทงาน ทั้งโครงสร้าง หลังคา ระบบไฟฟ้า งานเก็บงาน และอื่น ๆ (เป็นช่วงราคา ไม่ใช่ใบเสนอราคา)',
    h1: 'ค่าก่อสร้างต่อตารางเมตรในประเทศไทย',
    lead:
      'ราคาที่แท้จริงขึ้นอยู่กับดีไซน์ วัสดุ สภาพหน้างาน และระดับการตกแต่ง ด้านล่างคือช่วงราคาอ้างอิงของ BuilTHAI ซึ่งเป็นช่วงเดียวกับที่ใช้คำนวณราคาประเมินของเรา โดยเป็นช่วงราคา ไม่ใช่ใบเสนอราคา',
    totalHeading: 'ค่าก่อสร้างต่อตร.ม. โดยทั่วไป (ช่วงอ้างอิงของเรา)',
    totalNote:
      'รวมช่วงราคางานต่อตารางเมตรด้านล่างแล้วปัดเศษ ไม่รวมจุดประปา เครื่องปรับอากาศ ฐานราก งานรื้อถอน และค่าใช้จ่ายเฉพาะหน้างาน ซึ่งคิดแยกต่างหาก',
    totalPerSqm: 'บาท / ตร.ม.',
    tradesHeading: 'ค่าใช้จ่ายแยกตามประเภทงาน',
    perSqmLabel: 'ต่อ ตร.ม.',
    perPointLabel: 'ต่อจุด',
    perUnitLabel: 'ต่อเครื่อง',
    disclaimerHeading: 'เกี่ยวกับตัวเลขเหล่านี้',
    disclaimer:
      'ตัวเลขเหล่านี้เป็นช่วงราคาอ้างอิงที่ BuilTHAI ใช้ในการประเมิน ไม่ใช่ใบเสนอราคา ราคาสุดท้ายมาจากผู้รับเหมาที่ส่งข้อเสนอสำหรับโครงการของคุณโดยเฉพาะ',
    sourcesHeading: 'ข้อมูลตลาด',
    sourcesLead:
      'คู่มือและรายงานตลาดอิสระที่เราอ้างอิง เป็นแหล่งข้อมูลภายนอก แสดงไว้เพื่อประกอบการพิจารณาเท่านั้น',
    cta: 'ขอราคาประเมินสำหรับโครงการของคุณ',
    ctaSub: 'อธิบายขอบเขตงาน รับราคาประเมินเบื้องต้น แล้วเปรียบเทียบข้อเสนอจากผู้รับเหมา',
    faq: [
      {
        question: 'ค่าสร้างบ้านต่อตารางเมตรในไทยเท่าไหร่?',
        answer:
          'สำหรับงานโครงสร้างหลัก ช่วงอ้างอิงของ BuilTHAI อยู่ที่ประมาณ 11,000–33,000 บาทต่อตร.ม. ขึ้นอยู่กับสเปก โดยจุดประปา แอร์ ฐานราก และงานรื้อถอนคิดแยกต่างหาก',
      },
      {
        question: 'ทำไมช่วงราคากว้างจัง?',
        answer:
          'โครงสร้าง หลังคา ระบบไฟฟ้า และงานเก็บงานล้วนแปรผันตามความซับซ้อนของดีไซน์ คุณภาพวัสดุ และทำเล งานมาตรฐานอยู่ช่วงล่าง ส่วนงานตกแต่งพิเศษและข้อจำกัดหน้างานดันราคาสูงขึ้น',
      },
      {
        question: 'ราคาเหล่านี้รับประกันไหม?',
        answer:
          'ไม่รับประกัน เพราะเป็นช่วงราคาอ้างอิง ไม่ใช่ใบเสนอราคา ราคาสุดท้ายกำหนดโดยผู้รับเหมาที่ประมูลงานของคุณ',
      },
    ],
  },
};

export type CostPageLang = 'en' | 'th';
