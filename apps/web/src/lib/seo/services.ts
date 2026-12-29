import type { Locale } from '@/lib/i18n';
import type { CreateProjectInput, ProjectType } from '@/lib/projects';

/**
 * Static content for the service landing pages, plus the "create project"
 * pre-fill each page's CTA applies to the create form.
 *
 * The pre-fill carries the service topic into the create modal (`/?create=1&topic=…`)
 * so the description and project type start from a sensible default; the visitor
 * still edits everything before submitting.
 */
export interface ServicePage {
  slug: string;
  name: { en: string; th: string };
  title: { en: string; th: string };
  description: { en: string; th: string };
  h1: { en: string; th: string };
  intro: { en: string; th: string };
  draftProjectType: ProjectType;
  draftDescription: { en: string; th: string };
}

export const SERVICE_SLUGS = [
  'house-construction',
  'renovation-extension',
  'pool-construction',
  'interior-fitout',
] as const;

export type ServiceSlug = (typeof SERVICE_SLUGS)[number];

export const SERVICES: Record<ServiceSlug, ServicePage> = {
  'house-construction': {
    slug: 'house-construction',
    name: { en: 'House construction', th: 'รับสร้างบ้าน' },
    title: {
      en: 'House Construction in Thailand | BuilTHAI',
      th: 'รับสร้างบ้านทั่วประเทศไทย | BuilTHAI',
    },
    description: {
      en: 'Find vetted contractors for house construction in Thailand. Compare quotes for new builds, villas and townhouses.',
      th: 'หาผู้รับเหมาสร้างบ้านที่ผ่านการตรวจสอบทั่วประเทศไทย เปรียบเทียบราคาสร้างบ้านใหม่ วิลล่า และทาวน์เฮาส์',
    },
    h1: { en: 'House construction', th: 'รับสร้างบ้าน' },
    intro: {
      en: 'From a first home to a custom villa, BuilTHAI connects you with contractors who build houses across Thailand. Describe your plot and requirements, get a ballpark estimate, and compare structured quotes.',
      th: 'ตั้งแต่บ้านหลังแรกไปจนถึงวิลล่าแบบกำหนดเอง BuilTHAI ช่วยเชื่อมคุณกับผู้รับเหมาสร้างบ้านทั่วประเทศไทย อธิบายที่ดินและความต้องการ รับราคาประเมินเบื้องต้น แล้วเปรียบเทียบข้อเสนอราคา',
    },
    draftProjectType: 'new_build',
    draftDescription: {
      en: 'Build a new house',
      th: 'สร้างบ้านใหม่',
    },
  },
  'renovation-extension': {
    slug: 'renovation-extension',
    name: { en: 'Renovation & extension', th: 'ต่อเติมและรีโนเวท' },
    title: {
      en: 'Home Renovation & Extension in Thailand | BuilTHAI',
      th: 'ต่อเติมบ้านและรีโนเวททั่วประเทศไทย | BuilTHAI',
    },
    description: {
      en: 'Compare renovation and extension contractors in Thailand for home makeovers, additions and structural upgrades.',
      th: 'เปรียบเทียบผู้รับเหมาต่อเติมและรีโนเวทในประเทศไทย สำหรับปรับปรุงบ้าน ต่อเติม และเสริมโครงสร้าง',
    },
    h1: { en: 'Renovation & extension', th: 'ต่อเติมและรีโนเวท' },
    intro: {
      en: 'Renovations and extensions need contractors who can work with existing structures. BuilTHAI helps you scope the work, estimate the cost and compare quotes from local teams.',
      th: 'งานต่อเติมและรีโนเวทต้องใช้ผู้รับเหมาที่คุ้นเคยกับโครงสร้างเดิม BuilTHAI ช่วยคุณกำหนดขอบเขตงาน ประเมินราคา และเปรียบเทียบข้อเสนอจากทีมในพื้นที่',
    },
    draftProjectType: 'renovation',
    draftDescription: {
      en: 'Renovate or extend an existing home',
      th: 'ต่อเติมหรือรีโนเวทบ้าน',
    },
  },
  'pool-construction': {
    slug: 'pool-construction',
    name: { en: 'Pool construction', th: 'สร้างสระว่ายน้ำ' },
    title: {
      en: 'Swimming Pool Construction in Thailand | BuilTHAI',
      th: 'รับสร้างสระว่ายน้ำทั่วประเทศไทย | BuilTHAI',
    },
    description: {
      en: 'Find pool construction contractors in Thailand for residential pools, villas and resort pools with equipment and finishing.',
      th: 'หาผู้รับเหมาสร้างสระว่ายน้ำในประเทศไทย ทั้งสระบ้าน วิลล่า และรีสอร์ท พร้อมอุปกรณ์และงานเก็บงาน',
    },
    h1: { en: 'Swimming pool construction', th: 'สร้างสระว่ายน้ำ' },
    intro: {
      en: 'A pool is a specialist build — structure, waterproofing, filtration and finishing all have to be right. BuilTHAI matches you with pool contractors and lets you compare quotes for the full scope.',
      th: 'สระว่ายน้ำเป็นงานเฉพาะทาง ทั้งโครงสร้าง กันซึม ระบบกรองน้ำ และงานเก็บงานต้องถูกต้อง BuilTHAI ช่วยจับคู่ผู้รับเหมาสระว่ายน้ำ และให้คุณเปรียบเทียบราคาแบบครอบคลุมงานทั้งหมด',
    },
    draftProjectType: 'new_build',
    draftDescription: {
      en: 'Build a swimming pool',
      th: 'สร้างสระว่ายน้ำ',
    },
  },
  'interior-fitout': {
    slug: 'interior-fitout',
    name: { en: 'Interior fit-out', th: 'ตกแต่งภายใน' },
    title: {
      en: 'Interior Fit-out & Decoration in Thailand | BuilTHAI',
      th: 'ตกแต่งภายในทั่วประเทศไทย | BuilTHAI',
    },
    description: {
      en: 'Compare interior fit-out and decoration contractors in Thailand for condos, homes and commercial spaces.',
      th: 'เปรียบเทียบผู้รับเหมาตกแต่งภายในในประเทศไทย สำหรับคอนโด บ้าน และพื้นที่เชิงพาณิชย์',
    },
    h1: { en: 'Interior fit-out', th: 'ตกแต่งภายใน' },
    intro: {
      en: 'Interior fit-out covers finishes, built-in furniture, lighting and decoration. BuilTHAI connects you with fit-out specialists and gives you comparable quotes before you commit.',
      th: 'งานตกแต่งภายในครอบคลุมงานเก็บงาน เฟอร์นิเจอร์บิลต์อิน แสงสว่าง และการตกแต่ง BuilTHAI ช่วยเชื่อมคุณกับผู้เชี่ยวชาญ และให้ข้อเสนอราคาที่เปรียบเทียบได้ก่อนตัดสินใจ',
    },
    draftProjectType: 'renovation',
    draftDescription: {
      en: 'Interior fit-out and decoration',
      th: 'ตกแต่งภายใน',
    },
  },
};

export interface ServiceUi {
  cta: string;
  ctaSub: string;
  faqHeading: string;
  otherServicesHeading: string;
}

export const SERVICE_UI: Record<'en' | 'th', ServiceUi> = {
  en: {
    cta: 'Start a project — it\u2019s free',
    ctaSub: 'The form opens with this service pre-selected.',
    faqHeading: 'Frequently asked questions',
    otherServicesHeading: 'Other services',
  },
  th: {
    cta: 'เริ่มโครงการ — ฟรี',
    ctaSub: 'แบบฟอร์มจะเปิดพร้อมบริการนี้ที่เลือกไว้ล่วงหน้า',
    faqHeading: 'คำถามที่พบบ่อย',
    otherServicesHeading: 'บริการอื่น ๆ',
  },
};

export const SERVICES_HUB: Record<'en' | 'th', {
  title: string;
  description: string;
  h1: string;
}> = {
  en: {
    title: 'Construction Services in Thailand | BuilTHAI',
    description:
      'Find contractors for house construction, renovation, pool building and interior fit-out across Thailand.',
    h1: 'Construction services',
  },
  th: {
    title: 'บริการรับเหมาก่อสร้างในประเทศไทย | BuilTHAI',
    description:
      'หาผู้รับเหมาสร้างบ้าน ต่อเติม สร้างสระว่ายน้ำ และตกแต่งภายในทั่วประเทศไทย',
    h1: 'บริการรับเหมาก่อสร้าง',
  },
};

export function servicePage(slug: string): ServicePage | undefined {
  return SERVICES[slug as ServiceSlug];
}

function faqItems(
  service: ServicePage,
  locale: Locale,
): Array<{ question: string; answer: string }> {
  if (locale === 'th') {
    return [
      {
        question: `${service.name.th}ราคาเท่าไหร่?`,
        answer:
          'ราคาขึ้นอยู่กับขนาดและสเปก ส่งรายละเอียดโครงการเพื่อรับราคาประเมินเบื้องต้น แล้วเปรียบเทียบข้อเสนอจริงจากผู้รับเหมา',
      },
      {
        question: 'เริ่มโครงการบน BuilTHAI ยังไง?',
        answer:
          'กดปุ่มเริ่มโครงการ อธิบายงานที่ต้องการ แล้ว BuilTHAI จะประเมินราคาเบื้องต้นและประกาศให้ผู้รับเหมาที่ตรงเงื่อนไขส่งข้อเสนอ',
      },
      {
        question: 'มีค่าใช้จ่ายไหม?',
        answer:
          'การโพสต์โครงการและรับข้อเสนอราคาฟรี คุณจ่ายเฉพาะเมื่อตอบรับข้อเสนอและเซ็นสัญญาเท่านั้น',
      },
    ];
  }
  return [
    {
      question: `How much does ${service.name.en.toLowerCase()} cost in Thailand?`,
      answer:
        'Costs depend on size and specification. Describe your project to get a ballpark estimate, then compare real quotes from local contractors.',
    },
    {
      question: 'How do I start a project on BuilTHAI?',
      answer:
        'Press the start button, describe the work, and BuilTHAI generates a ballpark estimate and publishes it so matched contractors can send proposals.',
    },
    {
      question: 'Is it free?',
      answer:
        'Posting a project and receiving proposals is free. You only commit when you accept a proposal and sign.',
    },
  ];
}

export function serviceFaq(
  service: ServicePage,
  locale: Locale,
): Array<{ question: string; answer: string }> {
  return faqItems(service, locale);
}

/**
 * Pre-fill for the create-project form, keyed by the `?topic=` slug carried by a
 * service page's CTA link. `title` is intentionally empty — the visitor writes
 * their own — so the form opens with the topic description and project type set.
 */
export function serviceTopicDraft(
  slug: string,
  locale: Locale,
): CreateProjectInput | null {
  const service = SERVICES[slug as ServiceSlug];
  if (!service) {
    return null;
  }
  const lang = locale === 'th' ? 'th' : 'en';
  return {
    title: '',
    projectType: service.draftProjectType,
    description: service.draftDescription[lang],
  };
}
