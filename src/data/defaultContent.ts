import type { CustomPage, NavMenu, SectionType, SiteSection, SiteSettings } from '../types';

export const ASSETS = {
  specialistPortrait:
    '/assets/aistudio/923592125_122123056113324377_2819934767729585438_n_9189be7d.jpg',
  clinicalFlyer:
    '/assets/aistudio/902286050_122121737865324377_3302432697677834036_n_766f3401.jpg',
  brandBoard:
    '/assets/aistudio/Peace_Therapy_Lab_Brand_Board_1__086a5fa1.png',
  logoMark: '/src/assets/images/ptl_logo_mark_1798223539227.jpg',
  logoWhite: '/src/assets/images/ptl_logo_white_1798223539988.jpg',
  logoBadge: '/assets/peace-therapy-lab-logo-fixed.png',
  heroSanctuary: '/src/assets/images/hero_sanctuary_wide_1798227556455.jpg',
  heroJoyfulMoment: '/src/assets/images/hero_joyful_moment_1798227556375.jpg',
};

export const SERVICE_DEFAULT_IMAGES: Record<string, string> = {
  'srv-01': '/src/assets/images/srv_speech_therapy_1798225239614.jpg',
  'srv-02': '/src/assets/images/srv_aba_therapy_1798225239681.jpg',
  'srv-03': '/src/assets/images/srv_occupational_therapy_1798225240325.jpg',
  'srv-04': '/src/assets/images/srv_special_education_1798225241565.jpg',
  'srv-05': '/src/assets/images/srv_behavior_therapy_1798225241615.jpg',
  'srv-06': '/src/assets/images/srv_sensory_integration_1798225240996.jpg',
};

export const DEFAULT_SETTINGS: Omit<SiteSettings, 'updatedAt' | 'updatedBy'> = {
  clinicNameBn: 'পিস থেরাপি ল্যাব',
  clinicNameEn: 'Peace Therapy Lab',
  phone: '+880 1700-000000',
  whatsapp: '8801700000000',
  email: 'contact@peacetherapylab.com',
  addressBn: 'নোয়াখালী, বাংলাদেশ (অ্যাডমিন প্যানেল থেকে পূর্ণাঙ্গ ঠিকানা আপডেট করুন)',
  addressEn: 'Noakhali, Bangladesh (update exact street address in Admin settings)',
  hoursBn: 'শনি – বৃহস্পতি: সকাল ৯:০০ – রাত ৮:০০',
  hoursEn: 'Sat – Thu: 9:00 AM – 8:00 PM',
  defaultLang: 'bn',
  announcementBn: 'প্রতিটি শিশুর একটি নিজস্ব কণ্ঠস্বর আছে — চলুন তাদের শুনতে, বলতে ও যুক্ত হতে সাহায্য করি।',
  announcementEn: 'Every child has a voice — let us support them to hear, speak, and connect.',
  logoUrl: '',
  bnDisplayFont: 'baloo-da-2',
  bnBodyFont: 'mina',
  applyCustomToEnglish: false,
  seeded: false,
};

export const DEFAULT_SECTIONS: SiteSection[] = [
  {
    id: 'hero-main',
    type: 'hero',
    order: 0,
    visible: true,
    accent: 'blue',
    navLabelBn: 'হোম',
    navLabelEn: 'Home',
    titleBn: 'প্রতিটি শিশুর একটি নিজস্ব কণ্ঠস্বর আছে।',
    titleEn: 'Every child has a voice.',
    subtitleBn:
      'পিস থেরাপি ল্যাব — বিশেষ চাহিদা সম্পন্ন শিশু ও তাদের অভিভাবকদের জন্য মানসিক শান্তি, সহানুভূতিশীল স্পিচ থেরাপি এবং বিকাশমূলক সহায়তার একটি নিরাপদ আশ্রয়।',
    subtitleEn:
      'Peace Therapy Lab is a calm, compassionate space offering evidence-based speech therapy, child development support, and peace of mind for families.',
    bodyBn: 'Nurturing Potential, Building a Brighter Future.',
    bodyEn: 'Nurturing Potential, Building a Brighter Future.',
    ctaLabelBn: 'অ্যাপয়েন্টমেন্ট নিন',
    ctaLabelEn: 'Book Appointment',
    ctaTarget: '#booking',
    imageUrl: ASSETS.specialistPortrait,
    items: [
      {
        id: 'stat-1',
        titleBn: '১০+ বিশেষায়িত সেবা',
        titleEn: '10+ Core Therapies',
        descBn: 'স্পিচ, সেন্সরি, অকুপেশনাল ও প্যারেন্ট ট্রেনিং',
        descEn: 'Speech, sensory, occupational & parent coaching',
      },
      {
        id: 'stat-2',
        titleBn: 'TalkTools USA',
        titleEn: 'TalkTools USA',
        descBn: 'ওরাল প্লেসমেন্ট থেরাপি (লেভেল ১ ও ২)',
        descEn: 'Certified Oral Placement Therapy (Level 1 & 2)',
      },
      {
        id: 'stat-3',
        titleBn: 'শিশু ও বয়স্ক সেবা',
        titleEn: 'Children & Adults',
        descBn: 'বিকাশমূলক ও স্নায়ুরোগ-পরবর্তী পুনর্বাসন',
        descEn: 'Developmental and neurological communication care',
      },
      {
        id: 'stat-4',
        titleBn: 'পরিবার-কেন্দ্রিক যত্ন',
        titleEn: 'Family-Centered Care',
        descBn: 'হোম প্রোগ্রাম ও অভিভাবকদের মানসিক প্রশান্তি',
        descEn: 'Guided home programs and emotional reassurance',
      },
    ],
  },
  {
    id: 'core-values',
    type: 'values',
    order: 1,
    visible: true,
    accent: 'sky',
    navLabelBn: 'মূল্যবোধ',
    navLabelEn: 'Values',
    titleBn: 'আমাদের চারটি মূল প্রতিশ্রুতি',
    titleEn: 'Our Four Core Values',
    subtitleBn:
      'থেরাপির প্রতিটি ধাপে আমরা শুধু শিশুর উন্নতি নয়, অভিভাবকের মানসিক প্রশান্তিকেও সমান গুরুত্ব দিই।',
    subtitleEn:
      'At every step of therapy, we nurture both your child’s steady progress and your family’s peace of mind.',
    bodyBn: '',
    bodyEn: '',
    ctaLabelBn: '',
    ctaLabelEn: '',
    ctaTarget: '',
    imageUrl: '',
    items: [
      {
        id: 'val-care',
        titleBn: 'সহানুভূতিশীল যত্ন',
        titleEn: 'Compassionate Care',
        descBn: 'প্রতিটি শিশুর গতি ও অনুভূতিকে সম্মান জানিয়ে ভালোবাসা ও ধৈর্যের সাথে সেশন পরিচালনা।',
        descEn: 'Sessions guided with warmth, patience, and deep respect for every child’s unique pace.',
        accent: 'orange',
      },
      {
        id: 'val-trust',
        titleBn: 'বিশ্বস্ত সহায়তা',
        titleEn: 'Trusted Support',
        descBn: 'বিজ্ঞানসম্মত অ্যাসেসমেন্ট, স্বচ্ছ অগ্রগতির রিপোর্ট এবং বাস্তবসম্মত হোম প্রোগ্রাম।',
        descEn: 'Evidence-based assessment, clear progress tracking, and practical home programs.',
        accent: 'green',
      },
      {
        id: 'val-growth',
        titleBn: 'অন্তর্ভুক্তিমূলক বিকাশ',
        titleEn: 'Inclusive Growth',
        descBn: 'পরিবার, স্কুল ও সমাজের সাথে শিশুকে স্বাভাবিকভাবে যুক্ত হওয়ার আত্মবিশ্বাস তৈরি।',
        descEn: 'Building everyday confidence to connect naturally at home, school, and community.',
        accent: 'blue',
      },
      {
        id: 'val-hope',
        titleBn: 'আগামীর আশা',
        titleEn: 'Hope for Tomorrow',
        descBn: 'ছোট ছোট প্রতিটি সাফল্য উদযাপন করে একটি উজ্জ্বল ভবিষ্যতের পথে একসাথে এগিয়ে চলা।',
        descEn: 'Celebrating every small milestone together toward a brighter, connected future.',
        accent: 'yellow',
      },
    ],
  },
  {
    id: 'therapy-services',
    type: 'services',
    order: 2,
    visible: true,
    accent: 'blue',
    navLabelBn: 'সেবাসমূহ',
    navLabelEn: 'Services',
    titleBn: 'আমাদের থেরাপি ও বিশেষ শিক্ষা সেবাসমূহ',
    titleEn: 'Comprehensive Therapy & Special Education',
    subtitleBn:
      'অ্যাসেসমেন্ট থেকে শুরু করে ব্যক্তিগত থেরাপি পরিকল্পনা ও হোম গাইডলাইন—সবকিছু এক ছাদের নিচে।',
    subtitleEn:
      'From initial assessment to tailored therapy sessions and home programs—coordinated calm care under one roof.',
    bodyBn: '',
    bodyEn: '',
    ctaLabelBn: 'সেবা সম্পর্কে জানুন',
    ctaLabelEn: 'Book a Consultation',
    ctaTarget: '#booking',
    imageUrl: '',
    items: [
      {
        id: 'srv-01',
        titleBn: 'স্পিচ অ্যান্ড ল্যাংগুয়েজ থেরাপি',
        titleEn: 'Speech & Language Therapy',
        descBn: 'কথা বলা, বোঝা, উচ্চারণ, ভয়েস ও যোগাযোগের দক্ষতা বৃদ্ধিতে বিজ্ঞানসম্মত থেরাপি।',
        descEn: 'Structured support for speech clarity, understanding, expression, voice, and communication.',
        accent: 'blue',
        imageUrl: SERVICE_DEFAULT_IMAGES['srv-01'],
      },
      {
        id: 'srv-02',
        titleBn: 'এবিএ থেরাপি (ABA)',
        titleEn: 'ABA Therapy',
        descBn: 'ইতিবাচক আচরণ গঠন, সামাজিক দক্ষতা ও দৈনন্দিন কাজের অভ্যাস তৈরিতে সহায়তা।',
        descEn: 'Applied behavior support building positive routines, focus, and daily living skills.',
        accent: 'green',
        imageUrl: SERVICE_DEFAULT_IMAGES['srv-02'],
      },
      {
        id: 'srv-03',
        titleBn: 'অকুপেশনাল থেরাপি',
        titleEn: 'Occupational Therapy',
        descBn: 'সূক্ষ্ম ও স্থূল মোটর স্কিল, লেখা, খাওয়া ও স্বনির্ভর হওয়ার প্রশিক্ষণ।',
        descEn: 'Enhancing fine motor control, coordination, play, and age-appropriate independence.',
        accent: 'orange',
        imageUrl: SERVICE_DEFAULT_IMAGES['srv-03'],
      },
      {
        id: 'srv-04',
        titleBn: 'বিশেষ শিক্ষা (Special Education)',
        titleEn: 'Special Education',
        descBn: 'শিশুর শেখার ধরন অনুযায়ী ব্যক্তিগত শিক্ষা পরিকল্পনা (IEP) ও স্কুল প্রস্তুতি।',
        descEn: 'Individualized learning plans (IEP) tailored to each child’s strengths and pace.',
        accent: 'sky',
        imageUrl: SERVICE_DEFAULT_IMAGES['srv-04'],
      },
      {
        id: 'srv-05',
        titleBn: 'বিহেভিয়ার থেরাপি',
        titleEn: 'Behavior Therapy',
        descBn: 'অস্থিরতা, জেদ ও আবেগ নিয়ন্ত্রণে শান্তিপূর্ণ ও কার্যকর কৌশল শেখানো।',
        descEn: 'Gentle emotional regulation strategies reducing frustration and challenging behaviors.',
        accent: 'purple',
        imageUrl: SERVICE_DEFAULT_IMAGES['srv-05'],
      },
      {
        id: 'srv-06',
        titleBn: 'সেন্সরি ইন্টিগ্রেশন থেরাপি',
        titleEn: 'Sensory Integration Therapy',
        descBn: 'শব্দ, স্পর্শ ও পরিবেশের প্রতি সংবেদনশীলতা ভারসাম্যে আনার বিশেষ অনুশীলন।',
        descEn: 'Helping children process sound, touch, and movement calmly and comfortably.',
        accent: 'sky',
        imageUrl: SERVICE_DEFAULT_IMAGES['srv-06'],
      },
      {
        id: 'srv-07',
        titleBn: 'আর্লি ইন্টারভেনশন',
        titleEn: 'Early Intervention',
        descBn: 'প্রাথমিক বয়সেই বিকাশগত বিলম্ব শনাক্ত করে দ্রুত ও সঠিক সহায়তা শুরু করা।',
        descEn: 'Proactive early support maximizing communication and cognitive development.',
        accent: 'blue',
      },
      {
        id: 'srv-08',
        titleBn: 'তোতলামি থেরাপি (Stuttering)',
        titleEn: 'Stuttering Therapy',
        descBn: 'কথা আটকে যাওয়া বা পুনরাবৃত্তি কমিয়ে সাবলীল ও আত্মবিশ্বাসীভাবে কথা বলা।',
        descEn: 'Fluency techniques easing speech blocks and strengthening speaking confidence.',
        accent: 'orange',
      },
      {
        id: 'srv-09',
        titleBn: 'ফিডিং ও গিলতে সমস্যা থেরাপি',
        titleEn: 'Feeding Therapy',
        descBn: 'খাবার চিবাতে, গিলতে বা নতুন খাবারে অনীহা দূর করতে ওরাল মোটর ও সেন্সরি প্রশিক্ষণ।',
        descEn: 'Safe oral-motor and sensory support for chewing, swallowing, and picky eating.',
        accent: 'green',
      },
      {
        id: 'srv-10',
        titleBn: 'প্যারেন্ট ট্রেনিং ও কাউন্সেলিং',
        titleEn: 'Parent Training',
        descBn: 'বাড়িতে শিশুর সাথে যোগাযোগ, খেলা ও মানসিক শান্তি বজায় রাখার হাতে-কলমে গাইডলাইন।',
        descEn: 'Practical home coaching empowering parents with calm, repeatable daily strategies.',
        accent: 'yellow',
      },
    ],
  },
  {
    id: 'therapy-guide',
    type: 'therapy_guide',
    order: 3,
    visible: true,
    accent: 'navy',
    navLabelBn: 'থেরাপি গাইড',
    navLabelEn: 'Therapy Guide',
    titleBn: 'যাদের জন্য স্পিচ এ্যান্ড ল্যাংগুয়েজ থেরাপি প্রয়োজন',
    titleEn: 'Who Benefits from Speech & Language Therapy',
    subtitleBn:
      'বয়স উপযোগী ভাষার বিকাশে দেরি হলে, কথা বুঝতে বা বলতে এবং খাবার চিবাতে ও গিলতে সমস্যা থাকলে একজন দক্ষ স্পিচ এ্যান্ড ল্যাংগুয়েজ থেরাপিস্টের পরামর্শ নিন।',
    subtitleEn:
      'When speech, understanding, voice, or swallowing feels difficult, structured assessment, therapy, and home programs help restore everyday connection.',
    bodyBn:
      'একজন স্পিচ এ্যান্ড ল্যাংগুয়েজ থেরাপিস্ট অ্যাসেসমেন্টের মাধ্যমে সমস্যা নির্ণয়, চিকিৎসা প্রদান ও হোম প্রোগ্রামের মাধ্যমে দৈনন্দিন জীবনের প্রয়োজনীয় যোগাযোগ সম্পন্ন করতে এবং সঠিকভাবে খাবার খেতে সাহায্য করেন।',
    bodyEn:
      'A Speech-Language Pathologist evaluates communication and swallowing needs, delivers personalized therapy, and designs practical home routines for daily life.',
    ctaLabelBn: 'বিশেষজ্ঞের পরামর্শ নিন',
    ctaLabelEn: 'Request Assessment',
    ctaTarget: '#booking',
    imageUrl: ASSETS.clinicalFlyer,
    items: [
      { id: 'ped-1', category: 'pediatric', titleBn: 'অটিজম', titleEn: 'Autism Spectrum Disorder', descBn: '', descEn: '' },
      { id: 'ped-2', category: 'pediatric', titleBn: 'ডাউন সিনড্রোম', titleEn: 'Down Syndrome', descBn: '', descEn: '' },
      { id: 'ped-3', category: 'pediatric', titleBn: 'সেরিব্রাল পালসি', titleEn: 'Cerebral Palsy', descBn: '', descEn: '' },
      { id: 'ped-4', category: 'pediatric', titleBn: 'তোতলামি', titleEn: 'Stuttering & Fluency', descBn: '', descEn: '' },
      { id: 'ped-5', category: 'pediatric', titleBn: 'বয়সন্ধিকালে কণ্ঠস্বর পরিবর্তন', titleEn: 'Puberphonia / Voice Change', descBn: '', descEn: '' },
      { id: 'ped-6', category: 'pediatric', titleBn: 'ঠোঁট ও তালু কাটা', titleEn: 'Cleft Lip & Palate', descBn: '', descEn: '' },
      { id: 'ped-7', category: 'pediatric', titleBn: 'উচ্চারণ জনিত সমস্যা', titleEn: 'Articulation Disorders', descBn: '', descEn: '' },
      { id: 'ped-8', category: 'pediatric', titleBn: 'শ্রবণ জনিত সমস্যা', titleEn: 'Hearing Impairment', descBn: '', descEn: '' },
      { id: 'ped-9', category: 'pediatric', titleBn: 'রিসিপটিভ ল্যাংগুয়েজ ডিজঅর্ডার (কথা বোঝার সমস্যা)', titleEn: 'Receptive Language Disorder', descBn: '', descEn: '' },
      { id: 'ped-10', category: 'pediatric', titleBn: 'এক্সপ্রিসিভ ল্যাংগুয়েজ ডিজঅর্ডার (কথা বলার সমস্যা)', titleEn: 'Expressive Language Disorder', descBn: '', descEn: '' },
      { id: 'ped-11', category: 'pediatric', titleBn: 'মস্তিষ্কে আঘাত ও মোটর স্পিচ ডিজঅর্ডার (এপ্রাক্সিয়া, ডিসার্থিয়া)', titleEn: 'Motor Speech (Apraxia, Dysarthria) & TBI', descBn: '', descEn: '' },
      { id: 'ped-12', category: 'pediatric', titleBn: 'খাবার চিবাতে ও গিলতে সমস্যা', titleEn: 'Chewing & Swallowing Difficulties', descBn: '', descEn: '' },
      { id: 'ad-1', category: 'adult-neuro', titleBn: 'স্ট্রোক, মাথায় আঘাত ও মেরুরজ্জু আঘাত', titleEn: 'Stroke, TBI & Spinal Cord Injury', descBn: '', descEn: '' },
      { id: 'ad-2', category: 'adult-neuro', titleBn: 'ডিমেনশিয়া ও আলঝেইমারস ডিজিজ', titleEn: 'Dementia & Alzheimer’s Disease', descBn: '', descEn: '' },
      { id: 'ad-3', category: 'adult-neuro', titleBn: 'মোটর নিউরন ডিজিজ ও হান্টিংটন ডিজিজ', titleEn: 'Motor Neuron & Huntington’s Disease', descBn: '', descEn: '' },
      { id: 'ad-4', category: 'adult-neuro', titleBn: 'মাল্টিপল স্ক্লেরোসিস ও গুলেন বেরি সিনড্রোম', titleEn: 'Multiple Sclerosis & GBS', descBn: '', descEn: '' },
      { id: 'ad-5', category: 'adult-neuro', titleBn: 'বেলস পালসি, তোতলামি ও কণ্ঠস্বরে পরিবর্তন', titleEn: 'Bell’s Palsy, Stuttering & Voice Change', descBn: '', descEn: '' },
      { id: 'ad-6', category: 'adult-neuro', titleBn: 'কণ্ঠনালীর ক্যান্সার ও খাবার গলধঃকরণে সমস্যা', titleEn: 'Laryngeal Cancer & Dysphagia', descBn: '', descEn: '' },
      { id: 'ad-7', category: 'adult-mental', titleBn: 'সিজোফ্রেনিয়া', titleEn: 'Schizophrenia', descBn: '', descEn: '' },
      { id: 'ad-8', category: 'adult-mental', titleBn: 'পার্সোনালিটি ডিজঅর্ডার', titleEn: 'Personality Disorders', descBn: '', descEn: '' },
      { id: 'ad-9', category: 'adult-mental', titleBn: 'অ্যাংজাইটি ডিজঅর্ডার', titleEn: 'Anxiety Disorders', descBn: '', descEn: '' },
      { id: 'ad-10', category: 'adult-mental', titleBn: 'বিষণ্ণতা', titleEn: 'Depression', descBn: '', descEn: '' },
    ],
  },
  {
    id: 'lead-specialist',
    type: 'specialist',
    order: 4,
    visible: true,
    accent: 'sky',
    navLabelBn: 'বিশেষজ্ঞ',
    navLabelEn: 'Specialist',
    titleBn: 'আহনাফ হাসান সোহাম',
    titleEn: 'Ahnaf Hasan Shoham',
    subtitleBn: 'শ্রবণ, বাক ও ভাষা বৈকল্য বিশেষজ্ঞ | Audiologist & Speech Language Pathologist',
    subtitleEn: 'Audiologist & Speech-Language Pathologist · Hearing · Speech · Language · Communication',
    bodyBn:
      'প্রতিটি শিশুর নিজস্ব ভাব প্রকাশের শক্তি আছে। সঠিক অ্যাসেসমেন্ট, সহানুভূতিশীল থেরাপি এবং অভিভাবকদের নিয়মিত প্রশিক্ষণের মাধ্যমে আমরা শিশুদের শুনতে, কথা বলতে এবং পৃথিবীর সাথে সুন্দরভাবে যুক্ত হতে সাহায্য করি।',
    bodyEn:
      'Every child carries the potential to connect with the world. Through accurate assessment, warm therapy sessions, and structured parent guidance, we walk beside families toward lasting confidence.',
    ctaLabelBn: 'সরাসরি অ্যাপয়েন্টমেন্ট নিন',
    ctaLabelEn: 'Schedule with Ahnaf Hasan',
    ctaTarget: '#booking',
    imageUrl: ASSETS.specialistPortrait,
    items: [
      {
        id: 'cred-1',
        titleBn: 'ওরাল প্লেসমেন্ট থেরাপি (লেভেল ১ ও ২)',
        titleEn: 'Oral Placement Therapy (Level 1 & 2)',
        descBn: 'টকটুলস ইউএসএ (TalkTools USA)',
        descEn: 'TalkTools USA Certified',
      },
      {
        id: 'cred-2',
        titleBn: 'কনসালট্যান্ট, স্পিচ ও ল্যাংগুয়েজ থেরাপি বিভাগ',
        titleEn: 'Consultant, Dept. of Speech & Language Therapy',
        descBn: 'অটিজম ও নিউরোডেভেলপমেন্টাল ডিজঅ্যাবিলিটিজ (এনডিডি) সেবা কেন্দ্র, সমাজকল্যাণ মন্ত্রণালয়, বাংলাদেশ',
        descEn: 'Autism & NDD Service Centre, Ministry of Social Welfare, Bangladesh',
      },
      {
        id: 'cred-3',
        titleBn: 'বিশেষ ক্ষেত্রসমূহ',
        titleEn: 'Areas of Clinical Focus',
        descBn: 'অটিজম, স্পিচ ডিলে, এপ্রাক্সিয়া, তোতলামি, ফিডিং থেরাপি ও বয়স্কদের স্নায়ুরোগ-পরবর্তী বাক পুনর্বাসন।',
        descEn: 'Autism, speech delay, apraxia, stuttering, feeding therapy, and adult neuro-rehabilitation.',
      },
    ],
  },
  {
    id: 'parent-calm',
    type: 'breathing',
    order: 5,
    visible: true,
    accent: 'sky',
    navLabelBn: 'মানসিক শান্তি',
    navLabelEn: 'Calm Space',
    titleBn: 'অভিভাবকের জন্য একটু শান্তির শ্বাস',
    titleEn: 'A Quiet Moment to Breathe',
    subtitleBn:
      'বিশেষ চাহিদা সম্পন্ন শিশুর যত্ন নেওয়া সহজ নয়। দিনের যেকোনো ব্যস্ত বা ক্লান্ত মুহূর্তে ১ মিনিট থামুন এবং ছন্দের সাথে ধীরে শ্বাস নিন।',
    subtitleEn:
      'Caring for a child with unique needs takes immense heart. Pause here for one calm minute and follow the gentle rhythm below.',
    bodyBn:
      'আপনি একা নন। আপনার ধৈর্য ও ভালোবাসাই আপনার শিশুর সবচেয়ে বড় শক্তি। শান্ত মন নিয়ে শুরু করলে প্রতিটি ছোট অগ্রগতি আরও সহজ হয়ে ওঠে।',
    bodyEn:
      'You are not alone. Your calm presence is your child’s strongest anchor—taking a breath for yourself helps the whole family.',
    ctaLabelBn: '',
    ctaLabelEn: '',
    ctaTarget: '',
    imageUrl: '',
    items: [],
  },
  {
    id: 'speech-checklist',
    type: 'checklist',
    order: 6,
    visible: true,
    accent: 'green',
    navLabelBn: 'চেকলিস্ট',
    navLabelEn: 'Checklist',
    titleBn: 'শিশুর স্পিচ ও যোগাযোগ চেকলিস্ট',
    titleEn: 'Gentle Speech & Communication Checklist',
    subtitleBn:
      'এটি কোনো রোগ নির্ণয় নয়—শুধুমাত্র শিশুর বয়স অনুযায়ী যোগাযোগের সাধারণ মাইলস্টোনগুলো শান্তভাবে মিলিয়ে দেখার একটি সহায়ক গাইড।',
    subtitleEn:
      'This is not a diagnosis—just a gentle parent guide to reflect on everyday communication milestones by age.',
    bodyBn: '',
    bodyEn: '',
    ctaLabelBn: 'ফলাফল নিয়ে কথা বলুন',
    ctaLabelEn: 'Discuss with Our Specialist',
    ctaTarget: '#booking',
    imageUrl: '',
    items: [
      { id: 'chk-1-1', category: '1-2', titleBn: 'নাম ধরে ডাকলে তাকায় বা সাড়া দেয়?', titleEn: 'Looks or responds when called by name?', descBn: '', descEn: '' },
      { id: 'chk-1-2', category: '1-2', titleBn: 'আঙুল দিয়ে পছন্দের জিনিস দেখায় বা হাত বাড়ায়?', titleEn: 'Points or reaches to show wants and interests?', descBn: '', descEn: '' },
      { id: 'chk-1-3', category: '1-2', titleBn: '‘মা’, ‘বাবা’ বা সহজ কিছু শব্দ বলে?', titleEn: 'Says simple words like mama, baba, or familiar labels?', descBn: '', descEn: '' },
      { id: 'chk-1-4', category: '1-2', titleBn: '‘দাও’ বা ‘বাই-বাই’-এর মতো সহজ নির্দেশ বোঝে?', titleEn: 'Understands simple gestures or requests like “give” or “bye-bye”?', descBn: '', descEn: '' },
      { id: 'chk-1-5', category: '1-2', titleBn: 'নতুন শব্দ বা আওয়াজ নকল করার চেষ্টা করে?', titleEn: 'Tries to imitate playful sounds or words?', descBn: '', descEn: '' },
      { id: 'chk-2-1', category: '2-3', titleBn: 'অন্তত ৫০টি শব্দ বুঝতে বা ব্যবহার করতে পারে?', titleEn: 'Uses or clearly understands 50+ everyday words?', descBn: '', descEn: '' },
      { id: 'chk-2-2', category: '2-3', titleBn: 'দুটি শব্দ মিলিয়ে ছোট বাক্য বলে (যেমন: “জল দাও”)?', titleEn: 'Combines two words (e.g., “more water”, “go park”)?', descBn: '', descEn: '' },
      { id: 'chk-2-3', category: '2-3', titleBn: 'পরিচিত জিনিস বা শরীরের অঙ্গ চিনে দেখাতে পারে?', titleEn: 'Identifies familiar objects or body parts when asked?', descBn: '', descEn: '' },
      { id: 'chk-2-4', category: '2-3', titleBn: 'কথার সময় চোখের যোগাযোগ (eye contact) বজায় রাখে?', titleEn: 'Shares eye contact and back-and-forth play with you?', descBn: '', descEn: '' },
      { id: 'chk-2-5', category: '2-3', titleBn: 'খাবার চিবাতে বা গিলতে তেমন অসুবিধা হয় না?', titleEn: 'Chews and swallows age-appropriate foods comfortably?', descBn: '', descEn: '' },
      { id: 'chk-3-1', category: '3-5', titleBn: '৩–৪ শব্দের সহজ বাক্যে নিজের প্রয়োজন জানায়?', titleEn: 'Speaks in 3–4 word sentences to share needs and feelings?', descBn: '', descEn: '' },
      { id: 'chk-3-2', category: '3-5', titleBn: 'পরিবারের বাইরেও অনেকে শিশুর কথা বুঝতে পারেন?', titleEn: 'People outside the family understand most of their speech?', descBn: '', descEn: '' },
      { id: 'chk-3-3', category: '3-5', titleBn: 'সহজ গল্প, ছড়া বা প্রশ্ন (‘কী’, ‘কোথায়’) বোঝে ও উত্তর দেয়?', titleEn: 'Answers simple “what” or “where” questions and enjoys short stories?', descBn: '', descEn: '' },
      { id: 'chk-3-4', category: '3-5', titleBn: 'কথা বলার সময় বারবার আটকে যাওয়া বা তোতলামি দেখা যায় না?', titleEn: 'Speaks smoothly without frequent tension or blocks?', descBn: '', descEn: '' },
      { id: 'chk-3-5', category: '3-5', titleBn: 'অন্য শিশুদের সাথে খেলা বা ভাব বিনিময়ে আগ্রহ দেখায়?', titleEn: 'Shows interest in playing and sharing turns with peers?', descBn: '', descEn: '' },
    ],
  },
  {
    id: 'faq-section',
    type: 'faq',
    order: 7,
    visible: true,
    accent: 'blue',
    navLabelBn: 'প্রশ্নোত্তর',
    navLabelEn: 'FAQ',
    titleBn: 'অভিভাবকদের সাধারণ প্রশ্নোত্তর',
    titleEn: 'Frequently Asked Questions',
    subtitleBn: 'প্রথম অ্যাপয়েন্টমেন্ট নেওয়ার আগে মনে আসা কিছু সাধারণ প্রশ্নের সহজ উত্তর।',
    subtitleEn: 'Calm, straightforward answers to questions families often ask before their first visit.',
    bodyBn: '',
    bodyEn: '',
    ctaLabelBn: '',
    ctaLabelEn: '',
    ctaTarget: '',
    imageUrl: '',
    items: [
      {
        id: 'faq-1',
        titleBn: 'কত বছর বয়স থেকে স্পিচ থেরাপি শুরু করা যায়?',
        titleEn: 'How early can speech therapy begin?',
        descBn:
          'বিকাশে কোনো বিলম্ব লক্ষ্য করলে ১৮ মাস থেকে ২ বছর বয়সের মধ্যেই অ্যাসেসমেন্ট করানো উত্তম। যত দ্রুত সহায়তা শুরু হয়, শিশুর যোগাযোগ দক্ষতা তত স্বাভাবিকভাবে গড়ে ওঠে।',
        descEn:
          'If you notice delayed gestures, response, or words, an assessment can start as early as 18–24 months. Gentle early intervention brings the strongest long-term comfort.',
      },
      {
        id: 'faq-2',
        titleBn: 'প্রথম সেশনে কী কী করা হয়?',
        titleEn: 'What happens during the first session?',
        descBn:
          'খেলনা ও বন্ধুত্বপূর্ণ পরিবেশে শিশুর শ্রবণ, ভাষা বোঝা, বলা, খাবার খাওয়া ও সেন্সরি প্রতিক্রিয়া পর্যবেক্ষণ করা হয়। এরপর অভিভাবকের সাথে বসে সহজ ভাষায় পরবর্তী পরিকল্পনা আলোচনা করা হয়।',
        descEn:
          'In a relaxed, play-friendly setting, we observe hearing response, understanding, speech, play, and feeding comfort—then walk parents through a clear, realistic plan.',
      },
      {
        id: 'faq-3',
        titleBn: 'অভিভাবকদের কি বাড়িতে অনুশীলন করতে হয়?',
        titleEn: 'Will parents receive home guidance?',
        descBn:
          'হ্যাঁ। প্রতিটি থেরাপি পরিকল্পনার সাথে দৈনন্দিন রুটিনে সহজে করা যায় এমন ছোট ছোট হোম প্রোগ্রাম দেওয়া হয়, যাতে শিশু দ্রুত ও আনন্দ নিয়ে শিখতে পারে।',
        descEn:
          'Yes. Every therapy plan includes simple, pressure-free activities you can blend naturally into daily routines at home.',
      },
    ],
  },
  {
    id: 'appointment-booking',
    type: 'booking',
    order: 8,
    visible: true,
    accent: 'blue',
    navLabelBn: 'বুকিং',
    navLabelEn: 'Booking',
    titleBn: 'অ্যাপয়েন্টমেন্ট ও সরাসরি পরামর্শ',
    titleEn: 'Book an Appointment',
    subtitleBn:
      'নিচের ফর্মটি পূরণ করুন অথবা সরাসরি হোয়াটসঅ্যাপ ও ফোনে যোগাযোগ করুন। আপনার দেওয়া ব্যক্তিগত তথ্য সম্পূর্ণ নিরাপদ রাখা হবে।',
    subtitleEn:
      'Share a few details below or reach us directly via WhatsApp or phone. Your family’s contact information stays strictly private.',
    bodyBn: '',
    bodyEn: '',
    ctaLabelBn: 'বুকিং অনুরোধ পাঠান',
    ctaLabelEn: 'Send Appointment Request',
    ctaTarget: '',
    imageUrl: '',
    items: [],
  },
];

export function createSectionTemplate(type: SectionType, nextOrder: number): SiteSection {
  const uid = `${type}-${Date.now()}`;
  const base: SiteSection = {
    id: uid,
    type,
    order: nextOrder,
    visible: true,
    accent: 'blue',
    navLabelBn: '',
    navLabelEn: '',
    titleBn: 'নতুন সেকশন শিরোনাম',
    titleEn: 'New Section Heading',
    subtitleBn: 'এখানে সংক্ষিপ্ত বিবরণ লিখুন।',
    subtitleEn: 'Write a short calming subtitle here.',
    bodyBn: '',
    bodyEn: '',
    ctaLabelBn: '',
    ctaLabelEn: '',
    ctaTarget: '#booking',
    imageUrl: '',
    items: [],
  };

  switch (type) {
    case 'custom_text':
      return {
        ...base,
        accent: 'sky',
        titleBn: 'অভিভাবকদের জন্য নতুন টিপস বা ঘোষণা',
        titleEn: 'Helpful Note for Families',
        bodyBn:
          'এখানে আপনার পছন্দের বাংলা ও ইংরেজি তথ্য, আর্টিকেল, ওয়ার্কশপ ঘোষণা অথবা ক্লিনিকের নতুন সেবার বিবরণ লিখতে পারেন।',
        bodyEn:
          'Add your own Bengali and English article, workshop announcement, or program details right here.',
        ctaLabelBn: 'আরও জানুন',
        ctaLabelEn: 'Book Now',
      };
    case 'faq':
      return {
        ...base,
        accent: 'blue',
        titleBn: 'নতুন প্রশ্নোত্তর সেকশন',
        titleEn: 'Helpful Questions & Answers',
        items: [
          {
            id: `q-${Date.now()}`,
            titleBn: 'নতুন প্রশ্ন এখানে লিখুন',
            titleEn: 'Enter a common parent question',
            descBn: 'সহজ ও শান্তিপূর্ণ উত্তর এখানে লিখুন।',
            descEn: 'Write a calm, clear answer here.',
          },
        ],
      };
    case 'testimonials':
      return {
        ...base,
        accent: 'green',
        titleBn: 'অভিভাবকদের মতামত ও অভিজ্ঞতা',
        titleEn: 'Family Reflections',
        subtitleBn: 'যারা আমাদের সাথে যাত্রা করেছেন, তাদের অনুভূতি ও অগ্রগতির গল্প।',
        subtitleEn: 'Honest reflections from parents walking this journey with us.',
        items: [
          {
            id: `t-${Date.now()}`,
            titleBn: 'অভিভাবকের নাম (শিশুর বয়সসহ)',
            titleEn: 'Parent Name (Child’s Age)',
            descBn: 'এখানে অভিভাবকের বাস্তব অভিজ্ঞতা ও পরিবর্তনের গল্প লিখুন।',
            descEn: 'Share the family’s real experience and progress story here.',
            extraBn: 'নোয়াখালী',
            extraEn: 'Noakhali',
          },
        ],
      };
    case 'cta_banner':
      return {
        ...base,
        accent: 'navy',
        titleBn: 'আমরা আপনার পাশে আছি — আজই কথা বলুন',
        titleEn: 'We Are Here for Your Family',
        subtitleBn: 'কোনো দ্বিধা ছাড়াই প্রাথমিক পরামর্শের জন্য সময় নির্ধারণ করুন।',
        subtitleEn: 'Reach out anytime for a calm, pressure-free first conversation.',
        ctaLabelBn: 'অ্যাপয়েন্টমেন্ট নিন',
        ctaLabelEn: 'Book Appointment',
        ctaTarget: '#booking',
      };
    case 'services':
      return {
        ...base,
        accent: 'blue',
        titleBn: 'অতিরিক্ত সেবাসমূহ',
        titleEn: 'Additional Services',
        items: [
          {
            id: `srv-${Date.now()}`,
            titleBn: 'নতুন থেরাপি সেবা',
            titleEn: 'New Therapy Service',
            descBn: 'সেবার সংক্ষিপ্ত বিবরণ এখানে লিখুন।',
            descEn: 'Describe how this service helps children and families.',
            accent: 'sky',
          },
        ],
      };
    default: {
      const existing = DEFAULT_SECTIONS.find((s) => s.type === type);
      if (existing) {
        return {
          ...existing,
          id: uid,
          order: nextOrder,
          visible: true,
        };
      }
      return base;
    }
  }
}

export const DEFAULT_NAV_MENUS: NavMenu[] = [
  {
    id: 'menu-values',
    order: 0,
    visible: true,
    labelBn: 'মূল্যবোধ',
    labelEn: 'Values',
    linkType: 'section',
    target: 'core-values',
    children: [],
  },
  {
    id: 'menu-services',
    order: 1,
    visible: true,
    labelBn: 'সেবাসমূহ',
    labelEn: 'Services',
    linkType: 'section',
    target: 'therapy-services',
    children: [
      {
        id: 'sub-guide',
        labelBn: 'থেরাপি গাইড (শিশু ও বয়স্ক)',
        labelEn: 'Therapy Guide (Child & Adult)',
        linkType: 'section',
        target: 'therapy-guide',
      },
      {
        id: 'sub-checklist',
        labelBn: 'বিকাশ চেকলিস্ট',
        labelEn: 'Development Checklist',
        linkType: 'section',
        target: 'speech-checklist',
      },
    ],
  },
  {
    id: 'menu-specialist',
    order: 2,
    visible: true,
    labelBn: 'বিশেষজ্ঞ',
    labelEn: 'Specialist',
    linkType: 'section',
    target: 'lead-specialist',
    children: [],
  },
  {
    id: 'menu-calm',
    order: 3,
    visible: true,
    labelBn: 'মানসিক শান্তি',
    labelEn: 'Calm Space',
    linkType: 'section',
    target: 'parent-calm',
    children: [],
  },
  {
    id: 'menu-faq',
    order: 4,
    visible: true,
    labelBn: 'প্রশ্নোত্তর',
    labelEn: 'FAQ',
    linkType: 'section',
    target: 'faq-section',
    children: [],
  },
];

export function createEmptyNavMenu(order: number): NavMenu {
  return {
    id: `menu-${Date.now()}`,
    order,
    visible: true,
    labelBn: 'নতুন মেনু',
    labelEn: 'New Menu',
    linkType: 'section',
    target: 'therapy-services',
    children: [],
  };
}

export function createEmptyCustomPage(): CustomPage {
  const ts = Date.now();
  return {
    id: `page-${ts}`,
    slug: `new-page-${String(ts).slice(-5)}`,
    published: true,
    titleBn: 'নতুন পেইজ',
    titleEn: 'New Page',
    subtitleBn: 'এই পেইজের সংক্ষিপ্ত বিবরণ এখানে লিখুন।',
    subtitleEn: 'Write a short calm overview for this page.',
    bodyBn: '',
    bodyEn: '',
    imageUrl: '',
    ctaLabelBn: 'অ্যাপয়েন্টমেন্ট নিন',
    ctaLabelEn: 'Book Appointment',
    ctaTarget: '#booking',
    items: [],
  };
}
