import type { Locale } from '@/lib/i18n';

/**
 * Static content for the SEO service-area landing pages.
 *
 * These pages target high-intent construction queries ("รับเหมาก่อสร้าง + city"
 * and "construction contractor in …"). Content is authored here rather than
 * fetched so crawlers receive fully rendered Thai/English HTML with no runtime
 * dependency on the API.
 */
export interface SeoAreaDistrict {
  en: string;
  th: string;
}

export interface SeoArea {
  slug: string;
  name: { en: string; th: string };
  title: { en: string; th: string };
  description: { en: string; th: string };
  h1: { en: string; th: string };
  intro: { en: string; th: string };
  districts: SeoAreaDistrict[];
}

/** Order is the internal-linking and hub order, not ranking. */
export const SEO_AREA_SLUGS = [
  'bangkok',
  'nonthaburi',
  'samut_prakan',
  'pathum_thani',
  'pattaya',
  'hua_hin',
  'chiang_mai',
  'phuket',
  'krabi',
  'koh_samui',
] as const;

export type SeoAreaSlug = (typeof SEO_AREA_SLUGS)[number];

export const SEO_AREA_SERVICES: Record<'en' | 'th', string[]> = {
  en: [
    'House construction',
    'Villa construction',
    'Renovation & extensions',
    'Foundation & structure',
    'Roofing',
    'Electrical systems',
    'Plumbing',
    'Air conditioning / HVAC',
    'Painting & finishing',
    'Landscaping',
    'Swimming pools',
  ],
  th: [
    'รับสร้างบ้าน',
    'รับสร้างวิลล่า',
    'ต่อเติมและรีโนเวท',
    'ฐานรากและโครงสร้าง',
    'งานหลังคา',
    'ระบบไฟฟ้า',
    'ระบบประปา',
    'ระบบปรับอากาศ',
    'ทาสีและเก็บงาน',
    'จัดสวน',
    'สระว่ายน้ำ',
  ],
};

export const SEO_AREAS: Record<SeoAreaSlug, SeoArea> = {
  bangkok: {
    slug: 'bangkok',
    name: { en: 'Bangkok', th: 'กรุงเทพมหานคร' },
    title: {
      en: 'Construction Contractors in Bangkok | BuilTHAI',
      th: 'รับเหมาก่อสร้างกรุงเทพฯ ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Find vetted construction contractors in Bangkok. Compare quotes for houses, villas and renovations across every Bangkok district.',
      th: 'หา ผู้รับเหมาก่อสร้างกรุงเทพฯ ที่ผ่านการตรวจสอบ เปรียบเทียบราคารับสร้างบ้าน วิลล่า และรีโนเวททุกเขตในกรุงเทพฯ',
    },
    h1: { en: 'Construction contractors in Bangkok', th: 'รับเหมาก่อสร้างกรุงเทพมหานคร' },
    intro: {
      en: 'Bangkok is Thailand\u2019s largest construction market, from central-city renovations and condominium fit-outs to new houses in the outer suburbs. BuilTHAI connects you with local contractors who know the city\u2019s building permits, transport constraints and labour market.',
      th: 'กรุงเทพฯ เป็นตลาดก่อสร้างที่ใหญ่ที่สุดในประเทศไทย ตั้งแต่รีโนเวทใจกลางเมือง ตกแต่งคอนโด ไปจนถึงสร้างบ้านใหม่ในเขตชานเมือง BuilTHAI ช่วยเชื่อมคุณกับผู้รับเหมาในพื้นที่ที่เข้าใจข้อจำกัดเรื่องใบอนุญาต การขนส่ง และแรงงานในเมือง',
    },
    districts: [
      { en: 'Sukhumvit', th: 'สุขุมวิท' },
      { en: 'Sathorn', th: 'สาทร' },
      { en: 'Silom / Bang Rak', th: 'สีลม / บางรัก' },
      { en: 'Thong Lo / Ekkamai', th: 'ทองหล่อ / เอกมัย' },
      { en: 'Ari / Phaya Thai', th: 'อารีย์ / พญาไท' },
      { en: 'Lat Phrao / Chatuchak', th: 'ลาดพร้าว / จตุจักร' },
      { en: 'Bang Na / On Nut', th: 'บางนา / อ่อนนุช' },
      { en: 'Riverside / Charoen Krung', th: 'ริเวอร์ไซด์ / เจริญกรุง' },
      { en: 'Old City / Rattanakosin', th: 'เมืองเก่า / รัตนโกสินทร์' },
      { en: 'Huai Khwang', th: 'ห้วยขวาง' },
      { en: 'Bang Kapi / Ramkhamhaeng', th: 'บางกะปิ / รามคำแหง' },
      { en: 'Suan Luang', th: 'สวนหลวง' },
    ],
  },
  nonthaburi: {
    slug: 'nonthaburi',
    name: { en: 'Nonthaburi', th: 'นนทบุรี' },
    title: {
      en: 'Construction Contractors in Nonthaburi | BuilTHAI',
      th: 'รับเหมาก่อสร้างนนทบุรี ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Compare quotes from construction contractors in Nonthaburi for houses, townhomes and renovations across Pak Kret, Bang Yai and more.',
      th: 'เปรียบเทียบราคาผู้รับเหมาก่อสร้างนนทบุรี รับสร้างบ้าน ทาวน์โฮม และรีโนเวท ครอบคลุมปากเกร็ด บางใหญ่ และอีกหลายพื้นที่',
    },
    h1: { en: 'Construction contractors in Nonthaburi', th: 'รับเหมาก่อสร้างนนทบุรี' },
    intro: {
      en: 'Nonthaburi is Bangkok\u2019s fastest-growing satellite province, popular for new houses and townhome projects on land that is more affordable than the capital. Local contractors here are experienced with housing-estate builds and suburban utilities.',
      th: 'นนทบุรีเป็นจังหวัดปริมณฑลที่เติบโตเร็วที่สุด เหมาะสำหรับการสร้างบ้านและทาวน์โฮมบนที่ดินที่ราคาถูกกว่าในกรุงเทพฯ ผู้รับเหมาในพื้นที่ชำนาญงานสร้างบ้านจัดสรรและระบบสาธารณูปโภคชานเมือง',
    },
    districts: [
      { en: 'Nonthaburi City', th: 'เมืองนนทบุรี' },
      { en: 'Pak Kret', th: 'ปากเกร็ด' },
      { en: 'Bang Bua Thong', th: 'บางบัวทอง' },
      { en: 'Bang Yai', th: 'บางใหญ่' },
      { en: 'Muang Thong Thani', th: 'เมืองทองธานี' },
    ],
  },
  samut_prakan: {
    slug: 'samut_prakan',
    name: { en: 'Samut Prakan', th: 'สมุทรปราการ' },
    title: {
      en: 'Construction Contractors in Samut Prakan | BuilTHAI',
      th: 'รับเหมาก่อสร้างสมุทรปราการ ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Find construction contractors in Samut Prakan for houses, factories and renovations near the airport and Bang Na corridor.',
      th: 'หาผู้รับเหมาก่อสร้างสมุทรปราการ รับสร้างบ้าน โรงงาน และรีโนเวท ใกล้สนามบินและย่านบางนา-ตราด',
    },
    h1: { en: 'Construction contractors in Samut Prakan', th: 'รับเหมาก่อสร้างสมุทรปราการ' },
    intro: {
      en: 'Samut Prakan spans Bangkok\u2019s industrial east, the airport corridor and growing residential areas along the Bang Na–Trad road. Contractors here balance housing work with light-industrial builds and warehouses.',
      th: 'สมุทรปราการครอบคลุมเขตอุตสาหกรรมฝั่งตะวันออกของกรุงเทพฯ ย่านสนามบิน และแหล่งที่อยู่อาศัยที่ขยายตัวตามถนนบางนา-ตราด ผู้รับเหมาในพื้นที่รับงานทั้งที่อยู่อาศัยและอาคารอุตสาหกรรมขนาดเบา',
    },
    districts: [
      { en: 'Samut Prakan City', th: 'เมืองสมุทรปราการ' },
      { en: 'Bang Phli / Airport Link', th: 'บางพลี' },
      { en: 'Bang Na–Trad Corridor', th: 'บางนา-ตราด' },
      { en: 'Phra Pradaeng', th: 'พระประแดง' },
      { en: 'Bang Bo', th: 'บางบ่อ' },
    ],
  },
  pathum_thani: {
    slug: 'pathum_thani',
    name: { en: 'Pathum Thani', th: 'ปทุมธานี' },
    title: {
      en: 'Construction Contractors in Pathum Thani | BuilTHAI',
      th: 'รับเหมาก่อสร้างปทุมธานี ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Compare construction contractors in Pathum Thani for houses, dorms and renovations around Rangsit and Thammasat.',
      th: 'เปรียบเทียบผู้รับเหมาก่อสร้างปทุมธานี รับสร้างบ้าน หอพัก และรีโนเวท ย่านรังสิตและธรรมศาสตร์',
    },
    h1: { en: 'Construction contractors in Pathum Thani', th: 'รับเหมาก่อสร้างปทุมธานี' },
    intro: {
      en: 'Pathum Thani is a Bangkok satellite province with strong demand for housing, student dormitories and commercial builds around Rangsit and the Thammasat corridor. It is also home to several large industrial estates.',
      th: 'ปทุมธานีเป็นจังหวัดปริมณฑลที่มีความต้องการสร้างบ้าน หอพักนักศึกษา และอาคารพาณิชย์รอบรังสิตและย่านธรรมศาสตร์ อีกทั้งยังมีนิคมอุตสาหกรรมขนาดใหญ่หลายแห่ง',
    },
    districts: [
      { en: 'Pathum Thani City', th: 'เมืองปทุมธานี' },
      { en: 'Rangsit', th: 'รังสิต' },
      { en: 'Thammasat / Khlong Luang', th: 'ธรรมศาสตร์ / คลองหลวง' },
      { en: 'Lam Luk Ka', th: 'ลำลูกกา' },
    ],
  },
  pattaya: {
    slug: 'pattaya',
    name: { en: 'Pattaya / Chonburi', th: 'พัทยา / ชลบุรี' },
    title: {
      en: 'Construction Contractors in Pattaya | BuilTHAI',
      th: 'รับเหมาก่อสร้างพัทยา ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Find construction contractors in Pattaya for villas, condos, pools and resorts across Jomtien, Naklua and Si Racha.',
      th: 'หาผู้รับเหมาก่อสร้างพัทยา รับสร้างวิลล่า คอนโด สระว่ายน้ำ และรีสอร์ท ครอบคลุมจอมเทียน นาเกลือ และศรีราชา',
    },
    h1: { en: 'Construction contractors in Pattaya', th: 'รับเหมาก่อสร้างพัทยา' },
    intro: {
      en: 'Pattaya\u2019s construction market is driven by villas, condominiums, pools and hospitality fit-outs for owners from Thailand and abroad. Contractors here specialise in coastal builds that cope with sandy soil and salt air.',
      th: 'ตลาดก่อสร้างพัทยาขับเคลื่อนด้วยวิลล่า คอนโดมิเนียม สระว่ายน้ำ และงานตกแต่งธุรกิจท่องเที่ยว ผู้รับเหมาในพื้นที่เชี่ยวชาญงานก่อสร้างชายฝั่งที่ต้องรับมือกับดินทรายและอากาศเค็ม',
    },
    districts: [
      { en: 'Pattaya Central', th: 'พัทยากลาง' },
      { en: 'Jomtien', th: 'จอมเทียน' },
      { en: 'Naklua / North Pattaya', th: 'นาเกลือ' },
      { en: 'Pratumnak Hill', th: 'เขาพระตำหนัก' },
      { en: 'Bang Saray', th: 'บางเสร่' },
      { en: 'Si Racha', th: 'ศรีราชา' },
      { en: 'Bang Lamung', th: 'บางละมุง' },
    ],
  },
  hua_hin: {
    slug: 'hua_hin',
    name: { en: 'Hua Hin', th: 'หัวหิน' },
    title: {
      en: 'Construction Contractors in Hua Hin | BuilTHAI',
      th: 'รับเหมาก่อสร้างหัวหิน ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Find construction contractors in Hua Hin for villas, pools and resort renovations along the coast and in Cha-am.',
      th: 'หาผู้รับเหมาก่อสร้างหัวหิน รับสร้างวิลล่า สระว่ายน้ำ และรีโนเวทรีสอร์ท ริมหาดและชะอำ',
    },
    h1: { en: 'Construction contractors in Hua Hin', th: 'รับเหมาก่อสร้างหัวหิน' },
    intro: {
      en: 'Hua Hin is a long-established seaside market where retirees and Bangkok families build second homes. Local contractors are experienced with beachfront villas, private pools and renovations of older holiday houses.',
      th: 'หัวหินเป็นเมืองชายทะเลที่ได้รับความนิยมมายาวนาน ทั้งชาวต่างชาติและครอบครัวจากกรุงเทพฯ นิยมสร้างบ้านพักตากอากาศ ผู้รับเหมาในพื้นที่ชำนาญงานวิลล่าริมทะเล สระว่ายน้ำ และรีโนเวทบ้านพักเก่า',
    },
    districts: [
      { en: 'Hua Hin Town', th: 'ตัวเมืองหัวหิน' },
      { en: 'Hua Hin Beachfront', th: 'ริมหาดหัวหิน' },
      { en: 'Cha-am', th: 'ชะอำ' },
      { en: 'Khao Takiab', th: 'เขาตะเกียบ' },
      { en: 'Pran Buri', th: 'ปราณบุรี' },
    ],
  },
  chiang_mai: {
    slug: 'chiang_mai',
    name: { en: 'Chiang Mai', th: 'เชียงใหม่' },
    title: {
      en: 'Construction Contractors in Chiang Mai | BuilTHAI',
      th: 'รับเหมาก่อสร้างเชียงใหม่ ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Compare construction contractors in Chiang Mai for houses, villas and renovations across the city and Hang Dong.',
      th: 'เปรียบเทียบผู้รับเหมาก่อสร้างเชียงใหม่ รับสร้างบ้าน วิลล่า และรีโนเวท ครอบคลุมตัวเมืองและหางดง',
    },
    h1: { en: 'Construction contractors in Chiang Mai', th: 'รับเหมาก่อสร้างเชียงใหม่' },
    intro: {
      en: 'Chiang Mai is northern Thailand\u2019s building hub, from modern houses in the city to mountain villas in Hang Dong and San Sai. Many clients build homes for year-round living or as rental investments.',
      th: 'เชียงใหม่เป็นศูนย์กลางการก่อสร้างของภาคเหนือ ตั้งแต่บ้านสมัยใหม่ในเมืองไปจนถึงวิลล่าภูเขาในหางดงและสันทราย ลูกค้าจำนวนมากสร้างบ้านเพื่ออยู่อาศัยตลอดปีหรือลงทุนปล่อยเช่า',
    },
    districts: [
      { en: 'Chiang Mai City', th: 'เมืองเชียงใหม่' },
      { en: 'Nimman / Old City', th: 'นิมมาน / เมืองเก่า' },
      { en: 'Hang Dong', th: 'หางดง' },
      { en: 'San Sai', th: 'สันทราย' },
      { en: 'Mae Rim', th: 'แม่ริม' },
      { en: 'Doi Saket', th: 'ดอยสะเก็ด' },
      { en: 'Saraphi', th: 'สารภี' },
    ],
  },
  phuket: {
    slug: 'phuket',
    name: { en: 'Phuket', th: 'ภูเก็ต' },
    title: {
      en: 'Construction Contractors in Phuket | BuilTHAI',
      th: 'รับเหมาก่อสร้างภูเก็ต ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Find construction contractors in Phuket for villas, pools and resort builds across Patong, Bang Tao, Rawai and more.',
      th: 'หาผู้รับเหมาก่อสร้างภูเก็ต รับสร้างวิลล่า สระว่ายน้ำ และรีสอร์ท ครอบคลุมป่าตอง บางเทา ราไวย์ และอีกหลายพื้นที่',
    },
    h1: { en: 'Construction contractors in Phuket', th: 'รับเหมาก่อสร้างภูเก็ต' },
    intro: {
      en: 'Phuket is Thailand\u2019s busiest island construction market, dominated by luxury villas, pools, resorts and long-stay apartments. Contractors here handle hillside plots, slope engineering and year-round coastal conditions.',
      th: 'ภูเก็ตเป็นตลาดก่อสร้างบนเกาะที่คึกคักที่สุดของไทย เน้นวิลล่าหรู สระว่ายน้ำ รีสอร์ท และอพาร์ตเมนต์พักระยะยาว ผู้รับเหมาในพื้นที่ชำนาญงานบนที่ดินเชิงเขา วิศวกรรมลาดชัน และสภาพชายฝั่งตลอดปี',
    },
    districts: [
      { en: 'Phuket Town', th: 'เมืองภูเก็ต' },
      { en: 'Patong', th: 'ป่าตอง' },
      { en: 'Karon', th: 'กะรน' },
      { en: 'Kata', th: 'กะตะ' },
      { en: 'Bang Tao / Laguna', th: 'บางเทา / ลากูน่า' },
      { en: 'Kamala', th: 'กมลา' },
      { en: 'Rawai / Nai Harn', th: 'ราไวย์ / ในหาน' },
      { en: 'Chalong', th: 'ฉลอง' },
      { en: 'Thalang / Airport Area', th: 'ถลาง' },
      { en: 'Surin Beach', th: 'หาดสุรินทร์' },
    ],
  },
  krabi: {
    slug: 'krabi',
    name: { en: 'Krabi', th: 'กระบี่' },
    title: {
      en: 'Construction Contractors in Krabi | BuilTHAI',
      th: 'รับเหมาก่อสร้างกระบี่ ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Find construction contractors in Krabi for villas, resorts and coastal builds in Ao Nang, Klong Muang and Tubkaek.',
      th: 'หาผู้รับเหมาก่อสร้างกระบี่ รับสร้างวิลล่า รีสอร์ท และอาคารชายฝั่ง ในอ่าวนาง คลองม่วง และทับแขก',
    },
    h1: { en: 'Construction contractors in Krabi', th: 'รับเหมาก่อสร้างกระบี่' },
    intro: {
      en: 'Krabi\u2019s construction demand centres on resorts, villas and pool projects along its limestone coast. Contractors work with remote site logistics and land that often borders national park or coastal zones.',
      th: 'ความต้องการก่อสร้างในกระบี่เน้นรีสอร์ท วิลล่า และสระว่ายน้ำตามแนวชายฝั่งหินปูน ผู้รับเหมาต้องบริหารโลจิสติกส์พื้นที่ห่างไกลและที่ดินที่มักติดเขตอุทยานหรือแนวชายฝั่ง',
    },
    districts: [
      { en: 'Krabi Town', th: 'เมืองกระบี่' },
      { en: 'Ao Nang', th: 'อ่าวนาง' },
      { en: 'Railay', th: 'ไร่เลย์' },
      { en: 'Klong Muang', th: 'คลองม่วง' },
      { en: 'Tubkaek Beach', th: 'หาดทับแขก' },
    ],
  },
  koh_samui: {
    slug: 'koh_samui',
    name: { en: 'Koh Samui', th: 'เกาะสมุย' },
    title: {
      en: 'Construction Contractors in Koh Samui | BuilTHAI',
      th: 'รับเหมาก่อสร้างเกาะสมุย ราคาโปร่งใส | BuilTHAI',
    },
    description: {
      en: 'Find construction contractors in Koh Samui for villas, pools and resort builds in Chaweng, Lamai and Choeng Mon.',
      th: 'หาผู้รับเหมาก่อสร้างเกาะสมุย รับสร้างวิลล่า สระว่ายน้ำ และรีสอร์ท ในเฉวง ละไม และเชิงมน',
    },
    h1: { en: 'Construction contractors in Koh Samui', th: 'รับเหมาก่อสร้างเกาะสมุย' },
    intro: {
      en: 'Koh Samui is a leading island destination for villa and resort construction. Building on an island adds logistics costs for materials and labour, so choosing an established local contractor matters.',
      th: 'เกาะสมุยเป็นจุดหมายชั้นนำสำหรับการสร้างวิลล่าและรีสอร์ท การก่อสร้างบนเกาะมีต้นทุนขนส่งวัสดุและแรงงานเพิ่มขึ้น การเลือกผู้รับเหมาท้องถิ่นที่มีประสบการณ์จึงสำคัญ',
    },
    districts: [
      { en: 'Chaweng', th: 'เฉวง' },
      { en: 'Lamai', th: 'ละไม' },
      { en: 'Maenam', th: 'แม่น้ำ' },
      { en: 'Choeng Mon', th: 'เชิงมน' },
      { en: 'Nathon', th: 'หน้าทอน' },
      { en: 'Lipa Noi', th: 'ลิปะน้อย' },
    ],
  },
};

export interface SeoAreaUi {
  servicesHeading: string;
  districtsHeading: string;
  faqHeading: string;
  otherAreasHeading: string;
  cta: string;
  ctaSub: string;
  costGuide: string;
}

export const SEO_AREA_UI: Record<'en' | 'th', SeoAreaUi> = {
  en: {
    servicesHeading: 'Services',
    districtsHeading: 'Districts we cover',
    faqHeading: 'Frequently asked questions',
    otherAreasHeading: 'Other areas we serve',
    cta: 'Post your project — it\u2019s free',
    ctaSub: 'Get matched with local contractors and compare quotes.',
    costGuide: 'See construction costs per m\u00B2',
  },
  th: {
    servicesHeading: 'บริการ',
    districtsHeading: 'พื้นที่ให้บริการ',
    faqHeading: 'คำถามที่พบบ่อย',
    otherAreasHeading: 'พื้นที่อื่น ๆ ที่ให้บริการ',
    cta: 'โพสต์โครงการของคุณ — ฟรี',
    ctaSub: 'จับคู่ผู้รับเหมาในพื้นที่และเปรียบเทียบราคา',
    costGuide: 'ดูค่าก่อสร้างต่อตารางเมตร',
  },
};

export const SEO_AREA_HUB: Record<'en' | 'th', {
  title: string;
  description: string;
  h1: string;
}> = {
  en: {
    title: 'Construction Contractors in Thailand | BuilTHAI',
    description:
      'Find vetted construction contractors across Thailand\u2019s major cities and island destinations. Compare quotes for houses, villas and renovations.',
    h1: 'Construction contractors across Thailand',
  },
  th: {
    title: 'ผู้รับเหมาก่อสร้างทั่วประเทศไทย | BuilTHAI',
    description:
      'ค้นหาผู้รับเหมาก่อสร้างที่ผ่านการตรวจสอบทั่วเมืองหลักและแหล่งท่องเที่ยวของไทย เปรียบเทียบราคารับสร้างบ้าน วิลล่า และรีโนเวท',
    h1: 'ผู้รับเหมาก่อสร้างทั่วประเทศไทย',
  },
};

export function seoArea(slug: string): SeoArea | undefined {
  return SEO_AREAS[slug as SeoAreaSlug];
}

function faqItems(
  area: SeoArea,
  locale: 'en' | 'th',
): Array<{ question: string; answer: string }> {
  if (locale === 'en') {
    return [
      {
        question: `How much does it cost to build a house in ${area.name.en}?`,
        answer:
          'Costs vary by size, design and specification, but a standard build typically ranges from roughly 15,000 to 30,000 THB per square metre. Submit your brief and compare real quotes from local contractors to get an accurate number.',
      },
      {
        question: `Do BuilTHAI contractors cover ${area.name.en} and the surrounding districts?`,
        answer: `Yes. Contractors on BuilTHAI list the districts they serve, including ${area.districts.slice(0, 4).map((d) => d.en).join(', ')} and nearby areas, so you only receive offers from teams that can actually reach your site.`,
      },
      {
        question: 'Can I get an estimate before choosing a contractor?',
        answer:
          'Yes. Describe your project and BuilTHAI generates a ballpark estimate for your scope, then publishes it so matched contractors can send priced proposals.',
      },
      {
        question: 'Is BuilTHAI free for clients?',
        answer:
          'Posting a project and receiving proposals is free. You only commit when you accept a contractor\u2019s proposal and sign.',
      },
    ];
  }
  return [
    {
      question: `ค่าสร้างบ้านใน${area.name.th}เท่าไหร่?`,
      answer:
        'ราคาขึ้นอยู่กับขนาด ดีไซน์ และสเปก แต่บ้านมาตรฐานมักอยู่ที่ประมาณ 15,000–30,000 บาทต่อตารางเมตร ส่งรายละเอียดโครงการเพื่อเปรียบเทียบราคาจริงจากผู้รับเหมาในพื้นที่',
      },
    {
      question: `ผู้รับเหมาบน BuilTHAI รับงาน${area.name.th}และพื้นที่ใกล้เคียงไหม?`,
      answer: `รับครับ ผู้รับเหมาบน BuilTHAI ระบุพื้นที่ให้บริการของตัวเอง เช่น ${area.districts.slice(0, 4).map((d) => d.th).join(' ')} และพื้นที่ใกล้เคียง คุณจึงได้รับข้อเสนอเฉพาะจากทีมที่เข้าถึงหน้างานได้จริง`,
    },
    {
      question: 'ขอราคาประเมินก่อนเลือกผู้รับเหมาได้ไหม?',
      answer:
        'ได้ครับ อธิบายโครงการของคุณ แล้ว BuilTHAI จะประเมินราคาเบื้องต้นตามขอบเขตงาน จากนั้นประกาศให้ผู้รับเหมาที่ตรงเงื่อนไขส่งข้อเสนอราคามาให้',
    },
    {
      question: 'BuilTHAI คิดค่าบริการกับลูกค้าไหม?',
      answer:
        'การโพสต์โครงการและรับข้อเสนอราคาฟรี คุณจ่ายเฉพาะเมื่อตอบรับข้อเสนอและเซ็นสัญญากับผู้รับเหมาเท่านั้น',
    },
  ];
}

export function seoAreaFaq(
  area: SeoArea,
  locale: Locale,
): Array<{ question: string; answer: string }> {
  return faqItems(area, locale === 'th' ? 'th' : 'en');
}
