import { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import type { PageSeoConfig } from '../types';

const DEFAULT_ORIGIN = 'https://peace-therapy-lab.vercel.app';
const DEFAULT_OG_IMAGE = '/assets/aistudio/Peace_Therapy_Lab_Brand_Board_1__086a5fa1.png';
const LOGO_PATH = '/assets/peace-therapy-lab-logo-fixed.png';
const SPECIALIST_PHOTO_PATH =
  '/assets/aistudio/923592125_122123056113324377_2819934767729585438_n_9189be7d.jpg';

function isPlaceholderPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits.length < 10) return true;
  if (digits.includes('1700000000') || /^8801700000/.test(digits) || /^01700000/.test(digits)) {
    return true;
  }
  return false;
}

function isPlaceholderAddress(raw: string): boolean {
  const lower = raw.toLowerCase();
  return (
    !raw.trim() ||
    lower.includes('update exact street address') ||
    lower.includes('update address from admin') ||
    raw.includes('অ্যাডমিন প্যানেল থেকে')
  );
}

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string) {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function parsePageSeo(raw?: string): Partial<PageSeoConfig> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PageSeoConfig>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function SeoHead() {
  const { lang, settings, sections, customPages, activePageSlug, activeTelehealth, activeAuthRoute } =
    useApp();

  useEffect(() => {
    const origin =
      typeof window !== 'undefined' && /^https?:\/\//.test(window.location.origin)
        ? window.location.origin
        : DEFAULT_ORIGIN;
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    const canonicalUrl = `${origin}${pathname}`;

    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';

    const clinicName = lang === 'bn' ? settings.clinicNameBn : settings.clinicNameEn;
    let title =
      lang === 'bn'
        ? `${clinicName || 'Peace Therapy Lab'} — নোয়াখালীতে স্পিচ ও চাইল্ড থেরাপি`
        : `${clinicName || 'Peace Therapy Lab'} — Speech & Child Therapy in Noakhali`;
    let description =
      lang === 'bn'
        ? 'Peace Therapy Lab (পিস থেরাপি ল্যাব), নোয়াখালী — শিশু ও বড়দের স্পিচ থেরাপি, অটিজম, ABA, অকুপেশনাল থেরাপি ও অনলাইন ভিডিও কনসালটেশন। আজই অ্যাপয়েন্টমেন্ট নিন।'
        : 'Peace Therapy Lab in Noakhali, Bangladesh offers speech therapy, autism care, ABA, occupational therapy, feeding therapy, and online video consultations. Book today.';
    let ogImage = `${origin}${DEFAULT_OG_IMAGE}`;
    let noIndex = false;

    if (activeAuthRoute === 'patient_login') {
      title =
        lang === 'bn'
          ? 'অভিভাবক লগইন ও রেজিস্ট্রেশন — Peace Therapy Lab'
          : 'Parent Login & Registration — Peace Therapy Lab';
      noIndex = true;
    } else if (activeAuthRoute === 'therapist_login') {
      title =
        lang === 'bn'
          ? 'ডাক্তার ও থেরাপিস্ট লগইন — Peace Therapy Lab'
          : 'Doctor & Therapist Login — Peace Therapy Lab';
      noIndex = true;
    } else if (activeTelehealth) {
      title =
        lang === 'bn'
          ? 'অনলাইন ভিডিও থেরাপি কনসালটেশন — Peace Therapy Lab'
          : 'Online Video Therapy Consultation — Peace Therapy Lab';
      description =
        lang === 'bn'
          ? 'নোয়াখালীর Peace Therapy Lab-এর নিরাপদ অনলাইন ভিডিও কলে নির্ধারিত ডাক্তার ও থেরাপিস্টের সাথে পরামর্শ নিন।'
          : 'Connect with your assigned speech therapist or doctor on Peace Therapy Lab via private online video consultations.';
    } else if (activePageSlug) {
      const page = customPages.find((p) => p.slug === activePageSlug && p.published);
      if (page) {
        const seo = parsePageSeo(page.seoJson);
        const seoTitle = lang === 'bn' ? seo?.metaTitleBn : seo?.metaTitleEn;
        const seoDesc = lang === 'bn' ? seo?.metaDescBn : seo?.metaDescEn;
        title = seoTitle?.trim()
          ? seoTitle.trim()
          : `${lang === 'bn' ? page.titleBn : page.titleEn} — ${settings.clinicNameEn || 'Peace Therapy Lab'}`;
        if (seoDesc?.trim()) {
          description = seoDesc.trim().slice(0, 160);
        } else if (page.subtitleBn || page.subtitleEn) {
          description = (lang === 'bn' ? page.subtitleBn : page.subtitleEn).slice(0, 160);
        }
        if (seo?.ogImageUrl?.startsWith('https://')) {
          ogImage = seo.ogImageUrl;
        } else if (page.imageUrl?.startsWith('https://')) {
          ogImage = page.imageUrl;
        }
        noIndex = Boolean(seo?.noIndex);
      }
    }

    document.title = title;
    setCanonical(canonicalUrl);
    setMetaTag('meta[name="description"]', 'name', 'description', description);
    setMetaTag(
      'meta[name="robots"]',
      'name',
      'robots',
      noIndex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    setMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImage);
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);

    // Build live Schema.org JSON-LD graph from real Firestore settings & visible sections
    const hasRealPhone = !isPlaceholderPhone(settings.phone);
    const hasRealWhatsapp = !isPlaceholderPhone(settings.whatsapp);
    const cleanWaDigits = settings.whatsapp.replace(/\D/g, '');
    const hasRealEmail =
      Boolean(settings.email?.trim()) && settings.email.includes('@');
    const streetAddressEn = !isPlaceholderAddress(settings.addressEn)
      ? settings.addressEn.trim()
      : !isPlaceholderAddress(settings.addressBn)
        ? settings.addressBn.trim()
        : '';

    const serviceSection = sections.find((s) => s.type === 'services' && s.visible);
    const servicesList =
      serviceSection?.items?.length
        ? serviceSection.items.map((item) => ({
            '@type': 'Offer',
            itemOffered: {
              '@type': 'MedicalTherapy',
              name: item.titleEn && item.titleBn ? `${item.titleEn} (${item.titleBn})` : item.titleEn || item.titleBn,
              description: item.descEn || item.descBn || undefined,
            },
          }))
        : [];

    const faqSections = sections.filter((s) => s.type === 'faq' && s.visible);
    const faqEntities: Array<Record<string, unknown>> = [
      {
        '@type': 'Question',
        name: 'নোয়াখালীতে স্পিচ থেরাপি ও অটিজম থেরাপির জন্য কোথায় যোগাযোগ করা যায়?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `নোয়াখালী এবং আশেপাশের অঞ্চলের (মাইজদী, বেগমগঞ্জ, ফেনী, লক্ষ্মীপুর) অভিভাবকরা Peace Therapy Lab (পিস থেরাপি ল্যাব)-এ যোগাযোগ করতে পারেন। সরাসরি ক্লিনিক অ্যাপয়েন্টমেন্ট ছাড়াও অনলাইনে নিরাপদ ভিডিও কনসালটেশন সুবিধা রয়েছে।${
            hasRealPhone ? ` ফোন: ${settings.phone}।` : ''
          }${streetAddressEn ? ` ঠিকানা: ${settings.addressBn || streetAddressEn}।` : ''}`,
        },
      },
    ];
    for (const sec of faqSections) {
      for (const item of sec.items || []) {
        const q = lang === 'bn' ? item.titleBn || item.titleEn : item.titleEn || item.titleBn;
        const a = lang === 'bn' ? item.descBn || item.descEn : item.descEn || item.descBn;
        if (q && a) {
          faqEntities.push({
            '@type': 'Question',
            name: q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: a,
            },
          });
        }
      }
    }

    const specialistSection = sections.find((s) => s.type === 'specialist' && s.visible);
    const clinicNode: Record<string, unknown> = {
      '@type': 'MedicalClinic',
      '@id': `${origin}/#clinic`,
      name: settings.clinicNameEn || 'Peace Therapy Lab',
      alternateName: [
        settings.clinicNameBn || 'পিস থেরাপি ল্যাব',
        'Peace Therapy Lab Noakhali',
      ],
      description:
        'Calming bilingual (Bengali & English) speech therapy, autism care, child development, feeding/swallowing therapy, and adult neuro-rehabilitation center serving Noakhali, Bangladesh and online via secure video consultations.',
      url: `${origin}/`,
      logo: `${origin}${LOGO_PATH}`,
      image: `${origin}${DEFAULT_OG_IMAGE}`,
      medicalSpecialty: ['SpeechPathology', 'Pediatric'],
      availableLanguage: ['Bengali', 'English'],
      address: {
        '@type': 'PostalAddress',
        ...(streetAddressEn ? { streetAddress: streetAddressEn } : {}),
        addressLocality: 'Noakhali',
        addressRegion: 'Chattogram Division',
        addressCountry: 'BD',
      },
      areaServed: [
        { '@type': 'AdministrativeArea', name: 'Noakhali' },
        { '@type': 'AdministrativeArea', name: 'Maijdee' },
        { '@type': 'AdministrativeArea', name: 'Begumganj' },
        { '@type': 'AdministrativeArea', name: 'Feni' },
        { '@type': 'AdministrativeArea', name: 'Laxmipur' },
        { '@type': 'Country', name: 'Bangladesh' },
      ],
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
          opens: '09:00',
          closes: '20:00',
        },
      ],
      founder: { '@id': `${origin}/#specialist` },
      ...(servicesList.length
        ? {
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: 'Therapy & Special Education Services',
              itemListElement: servicesList,
            },
          }
        : {}),
    };

    if (hasRealPhone) {
      clinicNode.telephone = settings.phone.trim();
    }
    if (hasRealEmail) {
      clinicNode.email = settings.email.trim();
    }
    if (hasRealPhone || hasRealWhatsapp) {
      clinicNode.contactPoint = [
        {
          '@type': 'ContactPoint',
          contactType: 'appointments',
          areaServed: 'BD',
          availableLanguage: ['Bengali', 'English'],
          ...(hasRealPhone ? { telephone: settings.phone.trim() } : {}),
          ...(hasRealWhatsapp ? { url: `https://wa.me/${cleanWaDigits}` } : {}),
        },
      ];
    }
    if (hasRealWhatsapp) {
      clinicNode.sameAs = [`https://wa.me/${cleanWaDigits}`];
    }

    const graph: Array<Record<string, unknown>> = [
      clinicNode,
      {
        '@type': 'Person',
        '@id': `${origin}/#specialist`,
        name: specialistSection?.titleEn || 'Ahnaf Hasan Shoham',
        alternateName: specialistSection?.titleBn || 'আহনাফ হাসান সোহাম',
        jobTitle: 'Audiologist & Speech-Language Pathologist',
        description:
          specialistSection?.subtitleEn ||
          'TalkTools USA Certified Oral Placement Therapy (Level 1 & 2). Consultant, Dept. of Speech & Language Therapy, Autism & NDD Service Centre, Ministry of Social Welfare, Bangladesh.',
        worksFor: { '@id': `${origin}/#clinic` },
        knowsLanguage: ['bn', 'en'],
        image: `${origin}${SPECIALIST_PHOTO_PATH}`,
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: `${origin}/`,
        name: `${settings.clinicNameEn || 'Peace Therapy Lab'} — ${settings.clinicNameBn || 'পিস থেরাপি ল্যাব'}`,
        inLanguage: ['bn-BD', 'en'],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqEntities,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${origin}/`,
          },
          ...(activeTelehealth
            ? [
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: 'Online Video Therapy',
                  item: `${origin}/#/telehealth`,
                },
              ]
            : activePageSlug
              ? [
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: title,
                    item: `${origin}/#/page/${activePageSlug}`,
                  },
                ]
              : []),
        ],
      },
    ];

    // Remove static placeholder JSON-LD once dynamic Firestore-hydrated graph mounts
    const staticEl = document.getElementById('ptl-static-jsonld');
    if (staticEl) {
      staticEl.remove();
    }

    let scriptEl = document.getElementById('ptl-dynamic-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'ptl-dynamic-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    // Escape '<' to prevent any HTML script-tag breakout
    scriptEl.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
      /</g,
      '\\u003c',
    );
  }, [lang, settings, sections, customPages, activePageSlug, activeTelehealth, activeAuthRoute]);

  return null;
}
