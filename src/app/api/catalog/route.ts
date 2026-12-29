import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";

interface WCImage {
  id: number;
  src: string;
  alt?: string;
}

interface WCCategoryTerm {
  id: number;
  name: string;
  slug: string;
  count?: number;
  image?: { src?: string } | null;
}

interface WCStoreProduct {
  id: number;
  name: string;
  permalink: string;
  short_description?: string;
  description?: string;
  on_sale?: boolean;
  prices?: {
    price: string;
    regular_price: string;
    currency_minor_unit?: number;
  };
  images?: WCImage[];
  categories?: WCCategoryTerm[];
}

interface WCV3Product {
  id: number;
  name: string;
  permalink: string;
  short_description?: string;
  description?: string;
  on_sale?: boolean;
  price?: string;
  regular_price?: string;
  weight?: string;
  images?: WCImage[];
  categories?: WCCategoryTerm[];
}

interface NormalizedProduct {
  id: number;
  name: string;
  subtitle: string;
  category: string;
  categories: string[];
  weight: string;
  price: number;
  eggless: boolean;
  tag?: string;
  rawImage: string;
  image: string;
  permalink: string;
}

interface WPMediaRecord {
  source_url?: string;
  slug?: string;
  alt_text?: string;
  title?: { rendered?: string };
}

const SAFE_SVG_PLACEHOLDER = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <rect width="800" height="600" fill="#231c18"/>
  <circle cx="400" cy="260" r="95" fill="#332923"/>
  <text x="400" y="405" text-anchor="middle" font-family="sans-serif" font-size="26" font-weight="700" fill="#eab665">PALOODA</text>
</svg>`;

const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1550617931-e17a7b70dce2?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
];

const FALLBACK_STORE_IMAGES = [
  "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=800&q=80",
];

const CRAVING_CARDS_CONFIG = [
  {
    id: "signature-cakes",
    title: "Signature Cakes",
    count: "Shop Cakes",
    filterKey: "All Cakes",
    regex: /Signature\s+Cakes/gi,
    productKeyword: "cake",
    fbIdx: 0,
  },
  {
    id: "grab-go-cans",
    title: "Grab & Go Cans",
    count: "Shop Lov'u'da",
    filterKey: "Lov u da",
    regex: /Grab\s*(?:&amp;|&#038;|&)\s*Go\s+Cans/gi,
    productKeyword: "lov",
    fbIdx: 1,
  },
  {
    id: "premium-pastries",
    title: "Premium Pastries",
    count: "Learn More",
    filterKey: "Chocolate",
    regex: /Premium\s+Pastries/gi,
    productKeyword: "choco",
    fbIdx: 2,
  },
  {
    id: "continental-dishes",
    title: "Continental Dishes",
    count: "Explore Our Menu",
    filterKey: "All",
    regex: /Continental\s+Dishes/gi,
    productKeyword: "",
    fbIdx: 3,
  },
];

// First 5 are the Flagship Experience Centers (used on Homepage + Outlets Page); all 13 power /outlets
const DIRECTORY_OUTLETS_CONFIG = [
  {
    id: "kochi",
    city: "Kochi",
    fullCity: "Kochi (Kaloor)",
    district: "Ernakulam",
    since: "Since August 2020",
    homeAnchor: /Since\s+August\s+2020/gi,
    pageRegex: /Kaloor,\s*Kochi|Palooda\s+Kochi/gi,
    address: "Baithul Noor, Stadium Link Rd, Kaloor, Ernakulam - 682017",
    hours: "10:30 am - 11:30 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dessert Lounge", "Cake Cans", "2-Hr Delivery"],
    flagship: true,
    storeSlug: "palooda-kochi",
    keywords: ["kochi", "kaloor", "ernakulam"],
    fbIdx: 0,
  },
  {
    id: "vatakara",
    city: "Vatakara",
    fullCity: "Vatakara",
    district: "Kozhikode",
    since: "Since January 2023",
    homeAnchor: /Since\s+January\s+2023/gi,
    pageRegex: /Vatakara/gi,
    address: "Puthiyappu, NH 66, Vatakara, Kozhikode - 673101",
    hours: "10:00 am - 11:00 pm",
    phone: "+91 7736 848 333",
    whatsapp: "917736848333",
    services: ["Dessert Lounge", "Continental", "Celebration Cakes"],
    flagship: true,
    storeSlug: "palooda-vatakara",
    keywords: ["vatakara", "vadakara"],
    fbIdx: 1,
  },
  {
    id: "payyanur",
    city: "Payyanur",
    fullCity: "Payyanur",
    district: "Kannur",
    since: "Since August 2015",
    homeAnchor: /Since\s+August\s+2015/gi,
    pageRegex: /Payyann?ur/gi,
    address: "PMC 6/591, National Highway Perumba, Payyanur, Kannur - 670307",
    hours: "10:00 am - 10:30 pm",
    phone: "+91 7909 133 777",
    whatsapp: "917909133777",
    services: ["Dine-in Lounge", "Custom Cakes", "Cake Cans"],
    flagship: true,
    storeSlug: "payyannur",
    keywords: ["payyanur", "payyannur", "perumba"],
    fbIdx: 2,
  },
  {
    id: "kanhangad",
    city: "Kanhangad",
    fullCity: "Kanhangad",
    district: "Kasaragod",
    since: "Since 2024",
    homeAnchor: /Since\s+2024/gi,
    pageRegex: /Kanhangad/gi,
    address: "Opp. Old Kailas Theatre, Main Road, Kanhangad, Kasaragod",
    hours: "10:30 am - 11:00 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Vintage Cafe", "Continental", "Takeaway"],
    flagship: true,
    storeSlug: "palooda-vintage-cafe-kanhangad",
    keywords: ["kanhangad", "vintage"],
    fbIdx: 3,
  },
  {
    id: "kannur",
    city: "Kannur",
    fullCity: "Kannur Town",
    district: "Kannur",
    since: "Since January 2022",
    homeAnchor: /Since\s+January\s+2022/gi,
    pageRegex: /Kannur\s+Town|Prabhath\s+junction/gi,
    address: "Prabhat Apartments, Prabhat Junction, Kannur - 670001",
    hours: "10:00 am - 11:00 pm",
    phone: "+91 9567 216 333",
    whatsapp: "919567216333",
    services: ["Dessert Lounge", "Cake Cans", "2-Hr Delivery"],
    flagship: true,
    storeSlug: "palooda-kannur",
    keywords: ["palooda-kannur", "kannur", "prabhat"],
    fbIdx: 4,
  },
  {
    id: "thalassery",
    city: "Thalassery",
    fullCity: "Thalassery",
    district: "Kannur",
    since: "Heritage Parlour",
    pageRegex: /Thalassery|Kallikkandy/gi,
    address: "Liberty Complex, Opp. Narangapuram Masjid, Thalassery, Kannur",
    hours: "11:00 am - 11:30 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Signature Faloodas", "Pastries", "Pickup"],
    flagship: false,
    storeSlug: "palooda-kallikkandy",
    keywords: ["thalassery", "kallikkandy", "liberty"],
    fbIdx: 0,
  },
  {
    id: "pazhayangadi",
    city: "Pazhayangadi",
    fullCity: "Pazhayangadi",
    district: "Kannur",
    since: "North Malabar Lounge",
    pageRegex: /Pazhayangadi/gi,
    address: "Elgent Plaza, Valapattanam Road, Pazhayangadi, Kannur - 670303",
    hours: "11:00 am - 11:30 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in", "Celebration Cakes", "Ice Creams"],
    flagship: false,
    storeSlug: "palooda-pazhayangadi",
    keywords: ["pazhayangadi", "payangadi"],
    fbIdx: 1,
  },
  {
    id: "iritty",
    city: "Iritty",
    fullCity: "Iritty",
    district: "Kannur",
    since: "Hill Highway Parlour",
    pageRegex: /Iritty|Taliparamba/gi,
    address: "Opp. Christian Church, Main Road, Iritty, Kannur - 670703",
    hours: "11:00 am - 11:30 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in", "Fresh Pastries", "Takeaway"],
    flagship: false,
    storeSlug: "palooda-taliparamba",
    keywords: ["iritty", "taliparamba", "kallachi"],
    fbIdx: 2,
  },
  {
    id: "cheruvathur",
    city: "Cheruvathur",
    fullCity: "Cheruvathur",
    district: "Kasaragod",
    since: "Highway Lounge",
    pageRegex: /Cheruvath(?:ur|oor)/gi,
    address: "NH 66, Cheruvathur Town, Kasaragod - 671313",
    hours: "11:00 am - 11:30 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dessert Parlour", "Cake Cans", "Takeaway"],
    flagship: false,
    storeSlug: "palooda-cheruvathur",
    keywords: ["cheruvathur", "cheruvathoor"],
    fbIdx: 3,
  },
  {
    id: "koyilandi",
    city: "Koyilandi",
    fullCity: "Koyilandi",
    district: "Kozhikode",
    since: "City Bazar Lounge",
    pageRegex: /Koyiland[iy]/gi,
    address:
      "Near Federal Bank, Calicut Main Road, City Bazar, Koyilandi - 673305",
    hours: "11:00 am - 11:30 pm",
    phone: "+91 7909 133 444",
    whatsapp: "917909133444",
    services: ["Dine-in Lounge", "Celebration Cakes", "Delivery"],
    flagship: false,
    storeSlug: "palooda-koyilandi",
    keywords: ["koyilandi", "koyilandy", "quilandy"],
    fbIdx: 4,
  },
  {
    id: "perambra",
    city: "Perambra",
    fullCity: "Perambra",
    district: "Kozhikode",
    since: "Town Parlour",
    pageRegex: /Perambra/gi,
    address: "Opposite Federal Bank, Main Road, Perambra, Kozhikode - 673525",
    hours: "11:00 am - 11:30 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in", "Fresh Cakes", "Faloodas"],
    flagship: false,
    storeSlug: "palooda-perambra",
    keywords: ["perambra", "poonoor"],
    fbIdx: 0,
  },
  {
    id: "ulliyeri",
    city: "Ulliyeri",
    fullCity: "Ulliyeri",
    district: "Kozhikode",
    since: "SH-34 Lounge",
    pageRegex: /Ulliyeri/gi,
    address: "East Mukku, Opp. Federal Bank, SH 34, Ulliyeri - 673620",
    hours: "11:00 am - 11:30 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dessert Cafe", "Pastries", "Pickup"],
    flagship: false,
    storeSlug: "palooda-ulliyeri",
    keywords: ["ulliyeri", "poonoor"],
    fbIdx: 1,
  },
  {
    id: "kuttiadi",
    city: "Kuttiadi",
    fullCity: "Kuttiadi",
    district: "Kozhikode",
    since: "Town Parlour",
    pageRegex: /Kuttiadi/gi,
    address:
      "Opp. Sirajul Huda Town Masjid, Maruthonkara Rd, Kuttiadi - 673508",
    hours: "11:00 am - 11:30 pm",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in", "Celebration Cakes", "Home Delivery"],
    flagship: false,
    storeSlug: "palooda-kuttiadi",
    keywords: ["kuttiadi", "kallachi", "orkkatteri"],
    fbIdx: 2,
  },
];

// Reads .env.local even if placed inside src/app/.env.local instead of project root
function readEnvConfig(): Record<string, string> {
  const values: Record<string, string> = {};
  const candidatePaths = [
    path.join(process.cwd(), ".env.local"),
    path.join(process.cwd(), "src", "app", ".env.local"),
    path.join(process.cwd(), "app", ".env.local"),
  ];

  for (const filePath of candidatePaths) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const content = fs.readFileSync(filePath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx < 1) continue;
        const key = line.slice(0, eqIdx).trim();
        const val = line
          .slice(eqIdx + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
        if (key && val && !values[key]) {
          values[key] = val;
        }
      }
    } catch {
      // Ignore fs read errors
    }
  }

  return values;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, "&")
    .replace(/&#038;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#8217;/g, "'")
    .replace(/&#8216;/g, "'")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function stripHtml(html?: string): string {
  if (!html) return "";
  return decodeEntities(html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "));
}

function cleanWpBaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/wp-admin.*$/i, "")
    .replace(/\/+$/, "");
}

function normalizeImageUrl(
  rawUrl?: string | null,
  baseUrl = "https://palooda.com",
  excludeIcons = false
): string {
  if (!rawUrl) return "";
  let clean = decodeEntities(rawUrl.replace(/\\\//g, "/")).trim();
  const lower = clean.toLowerCase();

  if (
    !clean ||
    clean.startsWith("data:") ||
    lower.endsWith(".svg") ||
    lower.includes("woocommerce-placeholder") ||
    lower.includes("logo") ||
    lower.includes("favicon") ||
    lower.includes("gravatar")
  ) {
    return "";
  }

  if (
    excludeIcons &&
    (lower.includes("icon") ||
      lower.includes("payment") ||
      lower.includes("avatar") ||
      lower.includes("badge") ||
      lower.includes("loader") ||
      lower.includes("spinner"))
  ) {
    return "";
  }

  if (clean.startsWith("//")) {
    clean = `https:${clean}`;
  } else if (clean.startsWith("http://")) {
    clean = clean.replace(/^http:\/\//i, "https://");
  }

  try {
    return new URL(clean, baseUrl).toString();
  } catch {
    return "";
  }
}

function toProxiedUrl(
  remoteUrl: string,
  fbIdx = 0,
  kind: "product" | "store" = "product"
): string {
  const pool = kind === "store" ? FALLBACK_STORE_IMAGES : FALLBACK_IMAGES;
  const fallback = pool[fbIdx % pool.length];
  const target = remoteUrl || fallback;
  return `/api/catalog?image=${encodeURIComponent(target)}&kind=${kind}&fb=${fbIdx}`;
}

function extractUploadUrls(
  chunk: string,
  baseUrl: string,
  excludeIcons = false
): string[] {
  const unescaped = chunk.replace(/\\\//g, "/").replace(/&quot;/gi, '"');
  const candidates: string[] = [];

  const attrRegex =
    /(?:data-lazy-src|data-src|data-orig-file|data-large-file|src)\s*=\s*["']([^"']+?\.(?:jpg|jpeg|png|webp|avif)(?:\?[^"']*)?)["']/gi;
  for (const m of unescaped.matchAll(attrRegex)) {
    candidates.push(m[1]);
  }

  const srcsetRegex = /(?:data-srcset|srcset)\s*=\s*["']([^"']+)["']/gi;
  for (const m of unescaped.matchAll(srcsetRegex)) {
    const parts = m[1]
      .split(",")
      .map((entry) => entry.trim().split(/\s+/)[0])
      .filter(Boolean);
    if (parts.length > 0) {
      candidates.push(parts[parts.length - 1]);
    }
  }

  const cssUrlRegex =
    /url\(\s*["']?([^"')]+\.(?:jpg|jpeg|png|webp|avif)(?:\?[^"')]*)?)["']?\s*\)/gi;
  for (const m of unescaped.matchAll(cssUrlRegex)) {
    candidates.push(m[1]);
  }

  const jsonUrlRegex =
    /"url"\s*:\s*"([^"]+\.(?:jpg|jpeg|png|webp|avif)(?:\?[^"]*)?)"/gi;
  for (const m of unescaped.matchAll(jsonUrlRegex)) {
    candidates.push(m[1]);
  }

  const rawUploadRegex =
    /(?:https?:\/\/(?:www\.|i\d\.wp\.com\/)?palooda\.com)?\/wp-content\/uploads\/[^"'\s<>()\\]+?\.(?:jpg|jpeg|png|webp|avif)/gi;
  for (const m of unescaped.matchAll(rawUploadRegex)) {
    candidates.push(m[0]);
  }

  const unique: string[] = [];
  for (const raw of candidates) {
    if (/-(?:32|50|64|80|100|150)x\d+\./i.test(raw)) continue;
    const normalized = normalizeImageUrl(raw, baseUrl, excludeIcons);
    if (normalized && !unique.includes(normalized)) {
      unique.push(normalized);
    }
  }
  return unique;
}

function pickSharpestImage(urls: string[]): string {
  if (urls.length === 0) return "";
  const fullRes = urls.filter((u) => !/-\d{2,4}x\d{2,4}\./i.test(u));
  if (fullRes.length > 0) return fullRes[fullRes.length - 1];
  return urls[urls.length - 1];
}

function findElementorBgUrl(
  htmlChunk: string,
  combinedCss: string,
  baseUrl: string,
  maxDepth = 8
): string {
  if (!combinedCss) return "";
  const dataIds = Array.from(
    htmlChunk.matchAll(/data-id=["']([a-z0-9]+)["']/gi)
  ).map((m) => m[1]);

  for (
    let i = dataIds.length - 1;
    i >= Math.max(0, dataIds.length - maxDepth);
    i--
  ) {
    const elId = dataIds[i];
    const blockRegex = new RegExp(
      `elementor-element-${elId}[^{]*\\{([^}]*)\\}`,
      "gi"
    );
    for (const cssBlock of combinedCss.matchAll(blockRegex)) {
      const urlsInCss = extractUploadUrls(cssBlock[1], baseUrl, true);
      if (urlsInCss.length > 0) {
        return pickSharpestImage(urlsInCss);
      }
    }
  }
  return "";
}

async function fetchPageHtmlAndCss(
  pageUrl: string,
  baseUrl: string,
  authHeaders: HeadersInit
): Promise<{ html: string; combinedCss: string }> {
  let html = "";
  let combinedCss = "";

  try {
    const pageRes = await fetch(pageUrl, {
      cache: "no-store",
      headers: {
        ...authHeaders,
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (pageRes.ok) {
      html = await pageRes.text();

      const inlineStyles = Array.from(
        html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)
      ).map((m) => m[1]);

      const cssUrls = Array.from(
        html.matchAll(
          /href=["']([^"']*\/wp-content\/uploads\/elementor\/css\/[^"']+\.css[^"']*)["']/gi
        )
      )
        .map((m) => normalizeImageUrl(m[1], baseUrl))
        .filter(Boolean);

      const externalCss = await Promise.all(
        cssUrls.slice(0, 6).map((url) =>
          fetch(url, { cache: "no-store" })
            .then((r) => (r.ok ? r.text() : ""))
            .catch(() => "")
        )
      );

      combinedCss = [...inlineStyles, ...externalCss].join("\n");
    }
  } catch {
    // Handled by WP REST API fallbacks below
  }

  return { html, combinedCss };
}

async function buildHeroFromHtml(
  html: string,
  combinedCss: string,
  baseUrl: string,
  products: NormalizedProduct[],
  authHeaders: HeadersInit
) {
  const lower = html.toLowerCase();
  const meetIdx = lower.indexOf("meet lovuda");
  const heroWindow =
    meetIdx >= 0
      ? html.slice(Math.max(0, meetIdx - 4500), meetIdx + 14000)
      : "";

  let rawBannerImg = "";
  let rawReviewImg = "";

  if (heroWindow) {
    const localMeetIdx = heroWindow.toLowerCase().indexOf("meet lovuda");
    const beforeMeet = heroWindow.slice(0, Math.max(0, localMeetIdx));
    const verifiedIdx = heroWindow.toLowerCase().indexOf("verified buyer");

    rawBannerImg = findElementorBgUrl(beforeMeet, combinedCss, baseUrl, 10);
    if (!rawBannerImg) {
      const beforeUrls = extractUploadUrls(beforeMeet, baseUrl);
      if (beforeUrls.length > 0) rawBannerImg = pickSharpestImage(beforeUrls);
    }

    const joinIdx = heroWindow.toLowerCase().indexOf("join the club");
    const reviewRegion = heroWindow.slice(
      verifiedIdx >= 0
        ? Math.max(0, verifiedIdx - 900)
        : Math.max(0, localMeetIdx + 400),
      joinIdx > 0 ? joinIdx : undefined
    );
    const reviewUrls = extractUploadUrls(reviewRegion, baseUrl).filter(
      (u) => u !== rawBannerImg
    );
    if (reviewUrls.length > 0) {
      rawReviewImg = pickSharpestImage(reviewUrls);
    }
  }

  if (!rawBannerImg) {
    try {
      const mediaRes = await fetch(
        `${baseUrl}/wp-json/wp/v2/media?search=lovuda&per_page=8`,
        { cache: "no-store", headers: authHeaders }
      );
      if (mediaRes.ok) {
        const mediaList = (await mediaRes.json()) as { source_url?: string }[];
        const found = mediaList
          .map((m) => normalizeImageUrl(m.source_url, baseUrl))
          .find(Boolean);
        if (found) rawBannerImg = found;
      }
    } catch {
      // Ignore media error
    }
  }

  const cheesyBiscoProduct =
    products.find(
      (p) => p.rawImage && p.name.toLowerCase().includes("cheesybisco")
    ) ||
    products.find((p) => p.rawImage && p.name.toLowerCase().includes("lov"));

  const cakeProduct =
    products.find(
      (p) =>
        p.rawImage &&
        p.rawImage !== rawBannerImg &&
        p.category.toLowerCase().includes("cake")
    ) || products.find((p) => p.rawImage && p.rawImage !== rawBannerImg);

  const finalBannerRaw = rawBannerImg || cheesyBiscoProduct?.rawImage || "";
  const finalReviewRaw = rawReviewImg || cakeProduct?.rawImage || "";

  return {
    eyebrow: "MEET LOVUDA",
    heading: "DISCOVER OUR GRAB-AND-GO DESSERT CANS",
    subtitle: "The New Ready-to-eat Cake Cans | Lov'u' Da In Every Bite.",
    ctaText: "Explore Lovuda",
    ctaUrl: `${baseUrl}/lovuda-by-palooda/`,
    rawBannerImage: finalBannerRaw,
    bannerImage: toProxiedUrl(finalBannerRaw, 1, "product"),
    rawReviewImage: finalReviewRaw,
    reviewImage: toProxiedUrl(finalReviewRaw, 0, "product"),
  };
}

function buildCravingCategoriesFromHtml(
  html: string,
  combinedCss: string,
  baseUrl: string,
  products: NormalizedProduct[]
) {
  const cravingStart = html.toLowerCase().indexOf("what are you craving");
  const sectionHtml =
    cravingStart >= 0 ? html.slice(cravingStart, cravingStart + 45000) : "";

  const anyCardTitleRegex =
    /Signature\s+Cakes|Grab\s*(?:&amp;|&#038;|&)\s*Go\s+Cans|Premium\s+Pastries|Continental\s+Dishes/gi;

  const usedImages = new Set<string>();

  return CRAVING_CARDS_CONFIG.map((card) => {
    let scrapedImg = "";

    if (sectionHtml) {
      const matches = Array.from(sectionHtml.matchAll(card.regex));
      const chosenMatch =
        matches.find((m) => {
          const idx = m.index ?? 0;
          const lead = sectionHtml.slice(Math.max(0, idx - 700), idx);
          return !lead.includes("swiper-slide-duplicate");
        }) || matches[0];

      if (chosenMatch && typeof chosenMatch.index === "number") {
        const pos = chosenMatch.index;

        let rawBefore = sectionHtml.slice(Math.max(0, pos - 2600), pos);
        const prevTitles = Array.from(rawBefore.matchAll(anyCardTitleRegex));
        if (prevTitles.length > 0) {
          const lastPrev = prevTitles[prevTitles.length - 1];
          rawBefore = rawBefore.slice(
            (lastPrev.index ?? 0) + lastPrev[0].length
          );
        }

        let rawAfter = sectionHtml.slice(
          pos + chosenMatch[0].length,
          pos + 1600
        );
        const nextTitle = anyCardTitleRegex.exec(rawAfter);
        anyCardTitleRegex.lastIndex = 0;
        if (nextTitle && typeof nextTitle.index === "number") {
          rawAfter = rawAfter.slice(0, nextTitle.index);
        }

        const beforeUrls = extractUploadUrls(rawBefore, baseUrl);
        const afterUrls = extractUploadUrls(rawAfter, baseUrl);
        if (beforeUrls.length > 0) {
          scrapedImg = pickSharpestImage(beforeUrls);
        } else if (afterUrls.length > 0) {
          scrapedImg = pickSharpestImage(afterUrls);
        }

        if (!scrapedImg) {
          scrapedImg = findElementorBgUrl(rawBefore, combinedCss, baseUrl);
        }
      }
    }

    if (!scrapedImg) {
      const matchedProduct = card.productKeyword
        ? products.find(
            (p) =>
              p.rawImage &&
              !usedImages.has(p.rawImage) &&
              (p.name.toLowerCase().includes(card.productKeyword) ||
                p.categories.some((c) =>
                  c.toLowerCase().includes(card.productKeyword)
                ))
          )
        : products.find((p) => p.rawImage && !usedImages.has(p.rawImage));

      scrapedImg = matchedProduct?.rawImage || "";
    }

    if (scrapedImg) usedImages.add(scrapedImg);

    return {
      id: card.id,
      title: card.title,
      count: card.count,
      filterKey: card.filterKey,
      image: toProxiedUrl(scrapedImg, card.fbIdx, "product"),
      backupImage: FALLBACK_IMAGES[card.fbIdx],
    };
  });
}

// Syncs all 13 Kerala outlets from palooda.com/store-locations/, homepage Our Stores, & WP Media API
async function buildAllStoreOutlets(
  homeHtml: string,
  homeCss: string,
  baseUrl: string,
  authHeaders: HeadersInit
) {
  const [storeLocPage, wpMediaPool] = await Promise.all([
    fetchPageHtmlAndCss(`${baseUrl}/store-locations/`, baseUrl, authHeaders),
    fetch(`${baseUrl}/wp-json/wp/v2/media?per_page=100`, {
      cache: "no-store",
      headers: authHeaders,
    })
      .then((r) => (r.ok ? (r.json() as Promise<WPMediaRecord[]>) : []))
      .catch(() => [] as WPMediaRecord[]),
  ]);

  let locHtml = storeLocPage.html;
  const locCss = storeLocPage.combinedCss;

  if (!locHtml) {
    try {
      const wpPageRes = await fetch(
        `${baseUrl}/wp-json/wp/v2/pages?slug=store-locations`,
        { cache: "no-store", headers: authHeaders }
      );
      if (wpPageRes.ok) {
        const pages = (await wpPageRes.json()) as {
          content?: { rendered?: string };
        }[];
        if (pages[0]?.content?.rendered) {
          locHtml = pages[0].content.rendered;
        }
      }
    } catch {
      // Ignore WP page fallback error
    }
  }

  const lowerLoc = locHtml.toLowerCase();
  const mainStartIdx = Math.max(
    lowerLoc.indexOf("kasaragod"),
    lowerLoc.indexOf("where sweet dreams come true")
  );
  const locBodyHtml =
    mainStartIdx > 200
      ? locHtml.slice(Math.max(0, mainStartIdx - 2500))
      : locHtml;

  const lowerHome = homeHtml.toLowerCase();
  let homeStoresStart = lowerHome.indexOf("find your nearest palooda");
  if (homeStoresStart < 0) homeStoresStart = lowerHome.lastIndexOf("our stores");
  const homeStoresSection =
    homeStoresStart >= 0
      ? homeHtml.slice(homeStoresStart, homeStoresStart + 55000)
      : "";

  const anyHomeSinceRegex =
    /Since\s+August\s+2020|Since\s+January\s+2023|Since\s+August\s+2015|Since\s+2024|Since\s+January\s+2022/gi;

  const anyLocCardRegex =
    /Cheruvath(?:ur|oor)|Payyann?ur|Pazhayangadi|Kannur\s+Town|Kallikkandy|Vatakara|Poonoor|Kallachi|Kuttiadi|Orkkatteri|Koyiland[iy]|Perambra|Ulliyeri|Kaloor,\s*Kochi/gi;

  // Pool of genuine Palooda store photos extracted from /store-locations/ & WP Media
  const verifiedStorePhotos = extractUploadUrls(locBodyHtml, baseUrl, true)
    .concat(
      wpMediaPool
        .filter((m) => {
          const meta = `${m.slug || ""} ${m.alt_text || ""} ${
            m.title?.rendered || ""
          }`.toLowerCase();
          return (
            meta.includes("store") ||
            meta.includes("inside") ||
            meta.includes("vibe") ||
            meta.includes("kallachi") ||
            meta.includes("vatakara") ||
            meta.includes("kochi") ||
            meta.includes("payyanur") ||
            meta.includes("kannur") ||
            meta.includes("poonoor") ||
            meta.includes("kanhangad")
          );
        })
        .map((m) => normalizeImageUrl(m.source_url, baseUrl, true))
        .filter(Boolean)
    )
    .filter((u, i, arr) => arr.indexOf(u) === i);

  return Promise.all(
    DIRECTORY_OUTLETS_CONFIG.map(async (store, idx) => {
      let scrapedImg = "";

      // 1. Homepage "Our Stores" section for flagship 5 stores
      if (store.homeAnchor && homeStoresSection) {
        const matches = Array.from(
          homeStoresSection.matchAll(store.homeAnchor)
        );
        const chosen =
          matches.find((m) => {
            const i = m.index ?? 0;
            return !homeStoresSection
              .slice(Math.max(0, i - 900), i)
              .includes("swiper-slide-duplicate");
          }) || matches[0];

        if (chosen && typeof chosen.index === "number") {
          const pos = chosen.index;
          let before = homeStoresSection.slice(Math.max(0, pos - 3200), pos);
          const prevs = Array.from(before.matchAll(anyHomeSinceRegex));
          if (prevs.length > 0) {
            const last = prevs[prevs.length - 1];
            before = before.slice((last.index ?? 0) + last[0].length);
          }

          const urls = extractUploadUrls(before, baseUrl, true);
          if (urls.length > 0) {
            scrapedImg = pickSharpestImage(urls);
          } else {
            scrapedImg = findElementorBgUrl(before, homeCss, baseUrl);
          }
        }
      }

      // 2. /store-locations/ card HTML & Elementor CSS
      if (!scrapedImg && locBodyHtml) {
        const locMatches = Array.from(locBodyHtml.matchAll(store.pageRegex));
        const validLocMatch = locMatches.find((m) => {
          const pos = m.index ?? 0;
          const snippet = locBodyHtml.slice(
            Math.max(0, pos - 1800),
            pos + 400
          );
          return (
            snippet.includes("wp-content/uploads") ||
            snippet.includes("elementor-element")
          );
        });

        if (validLocMatch && typeof validLocMatch.index === "number") {
          const pos = validLocMatch.index;
          let cardBefore = locBodyHtml.slice(Math.max(0, pos - 2600), pos);
          const prevCards = Array.from(cardBefore.matchAll(anyLocCardRegex));
          if (prevCards.length > 0) {
            const lastPrev = prevCards[prevCards.length - 1];
            cardBefore = cardBefore.slice(
              (lastPrev.index ?? 0) + lastPrev[0].length
            );
          }

          const cardUrls = extractUploadUrls(cardBefore, baseUrl, true);
          if (cardUrls.length > 0) {
            scrapedImg = pickSharpestImage(cardUrls);
          } else {
            scrapedImg = findElementorBgUrl(cardBefore, locCss, baseUrl);
          }
        }
      }

      // 3. WP Media Library match by branch keyword
      if (!scrapedImg && wpMediaPool.length > 0) {
        const matchedMedia = wpMediaPool.find((m) => {
          const hay = `${m.slug || ""} ${m.alt_text || ""} ${
            m.title?.rendered || ""
          } ${m.source_url || ""}`.toLowerCase();
          return store.keywords.some((kw) => hay.includes(kw));
        });
        if (matchedMedia?.source_url) {
          scrapedImg = normalizeImageUrl(
            matchedMedia.source_url,
            baseUrl,
            true
          );
        }
      }

      // 4. Individual /store-locations/<slug>/ page
      if (!scrapedImg && store.storeSlug) {
        try {
          const subRes = await fetch(
            `${baseUrl}/store-locations/${store.storeSlug}/`,
            { cache: "no-store", headers: authHeaders }
          );
          if (subRes.ok) {
            const subHtml = await subRes.text();
            const subMainIdx = subHtml.toLowerCase().indexOf("<main");
            const subBody =
              subMainIdx >= 0 ? subHtml.slice(subMainIdx) : subHtml.slice(3000);
            const subUrls = extractUploadUrls(subBody, baseUrl, true);
            if (subUrls.length > 0) {
              scrapedImg = pickSharpestImage(subUrls.slice(0, 5));
            }
          }
        } catch {
          // Ignore subpage timeout
        }
      }

      // 5. Verified Palooda interior store photo from palooda.com/store-locations/
      if (!scrapedImg && verifiedStorePhotos.length > 0) {
        scrapedImg = verifiedStorePhotos[idx % verifiedStorePhotos.length];
      }

      return {
        id: store.id,
        city: store.city,
        shortCity: store.city,
        fullCity: store.fullCity,
        district: store.district,
        since: store.since,
        address: store.address,
        hours: store.hours,
        phone: store.phone,
        whatsapp: store.whatsapp,
        services: store.services,
        flagship: store.flagship,
        featured: false,
        rawImage: scrapedImg,
        image: toProxiedUrl(scrapedImg, store.fbIdx, "store"),
        backupImage: FALLBACK_STORE_IMAGES[store.fbIdx],
        storeUrl: `${baseUrl}/store-locations/${store.storeSlug}/`,
      };
    })
  );
}

async function fetchImageBytes(url: string): Promise<{
  buffer: ArrayBuffer;
  contentType: string;
} | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Referer: "https://palooda.com/",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      signal: controller.signal,
    });

    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || !contentType.startsWith("image/")) {
      return null;
    }

    return {
      buffer: await res.arrayBuffer(),
      contentType,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: NextRequest) {
  // 1. Server Image Proxy (/api/catalog?image=...)
  const imageParam = request.nextUrl.searchParams.get("image");
  if (imageParam) {
    const fbIdx = Number(request.nextUrl.searchParams.get("fb") || "0");
    const kind = request.nextUrl.searchParams.get("kind");
    const pool = kind === "store" ? FALLBACK_STORE_IMAGES : FALLBACK_IMAGES;
    const fallbackRemote = pool[fbIdx % pool.length];

    try {
      const targetUrl = new URL(imageParam);
      const allowedHost =
        targetUrl.hostname.endsWith("palooda.com") ||
        targetUrl.hostname.endsWith("wp.com") ||
        targetUrl.hostname.endsWith("unsplash.com");

      if (allowedHost) {
        const primary = await fetchImageBytes(targetUrl.toString());
        if (primary) {
          return new NextResponse(primary.buffer, {
            status: 200,
            headers: {
              "Content-Type": primary.contentType,
              "Cache-Control": "public, max-age=86400",
            },
          });
        }
      }

      const backup = await fetchImageBytes(fallbackRemote);
      if (backup) {
        return new NextResponse(backup.buffer, {
          status: 200,
          headers: {
            "Content-Type": backup.contentType,
            "Cache-Control": "public, max-age=3600",
          },
        });
      }
    } catch {
      // Fall through to SVG placeholder
    }

    return new NextResponse(SAFE_SVG_PLACEHOLDER, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "no-cache",
      },
    });
  }

  // Load credentials from process.env OR src/app/.env.local fallback
  const fileEnv = readEnvConfig();
  const baseUrl = cleanWpBaseUrl(
    process.env.NEXT_PUBLIC_WP_URL ||
      fileEnv.NEXT_PUBLIC_WP_URL ||
      "https://palooda.com"
  );

  const ck = (process.env.WC_CONSUMER_KEY || fileEnv.WC_CONSUMER_KEY)?.trim();
  const cs = (
    process.env.WC_CONSUMER_SECRET || fileEnv.WC_CONSUMER_SECRET
  )?.trim();
  const wpUser = (process.env.WP_USERNAME || fileEnv.WP_USERNAME)?.trim();
  const wpAppPass = (
    process.env.WP_APP_PASSWORD || fileEnv.WP_APP_PASSWORD
  )?.trim();

  const headers: HeadersInit = {
    Accept: "application/json",
    "User-Agent": "PaloodaNextStorefront/1.0",
  };

  if (wpUser && wpAppPass) {
    const token = Buffer.from(`${wpUser}:${wpAppPass}`).toString("base64");
    headers.Authorization = `Basic ${token}`;
  }

  // 2. Fast Outlets-Only Endpoint (/api/catalog?section=outlets)
  const section = request.nextUrl.searchParams.get("section");
  if (section === "outlets") {
    try {
      const homePage = await fetchPageHtmlAndCss(baseUrl, baseUrl, headers);
      const allOutlets = await buildAllStoreOutlets(
        homePage.html,
        homePage.combinedCss,
        baseUrl,
        headers
      );
      return NextResponse.json({
        source: wpUser && wpAppPass ? "wp-authenticated" : "wp-public",
        baseUrl,
        outlets: allOutlets,
        allOutlets,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to sync outlets";
      return NextResponse.json(
        { source: "error", baseUrl, error: message, outlets: [], allOutlets: [] },
        { status: 502 }
      );
    }
  }

  // 3. Full Storefront Sync (Hero + Craving Cards + Products + All 13 Store Outlets)
  const limit = request.nextUrl.searchParams.get("limit") || "100";

  try {
    const homepagePromise = fetchPageHtmlAndCss(baseUrl, baseUrl, headers);
    let products: NormalizedProduct[] = [];

    if (ck && cs) {
      const authQuery = `consumer_key=${encodeURIComponent(
        ck
      )}&consumer_secret=${encodeURIComponent(cs)}`;

      const prodRes = await fetch(
        `${baseUrl}/wp-json/wc/v3/products?status=publish&per_page=${limit}&${authQuery}`,
        { cache: "no-store", headers }
      );

      if (!prodRes.ok) {
        throw new Error(`WC v3 responded with status ${prodRes.status}`);
      }

      const rawProducts = (await prodRes.json()) as WCV3Product[];
      products = rawProducts.map((item, idx) => {
        const categoryNames =
          item.categories?.map((c) => decodeEntities(c.name)) || [];
        const primaryCategory = categoryNames[0] || "Desserts";
        const cleanDesc = stripHtml(item.short_description || item.description);
        const combinedText = `${item.name} ${cleanDesc}`.toLowerCase();
        const rawImage = normalizeImageUrl(item.images?.[0]?.src, baseUrl);

        return {
          id: item.id,
          name: decodeEntities(item.name),
          subtitle:
            cleanDesc || "Freshly prepared daily at Palooda Dessert Club",
          category: primaryCategory,
          categories: categoryNames,
          weight: item.weight ? `${item.weight} g` : "Fresh Pack",
          price: Number(item.price || item.regular_price || 0),
          eggless: !combinedText.includes("contains egg"),
          tag: item.on_sale ? "Offer" : undefined,
          rawImage,
          image: toProxiedUrl(rawImage, idx, "product"),
          permalink: item.permalink || baseUrl,
        };
      });
    } else {
      const storeProdRes = await fetch(
        `${baseUrl}/wp-json/wc/store/v1/products?per_page=${limit}`,
        { cache: "no-store", headers }
      );

      if (!storeProdRes.ok) {
        throw new Error(
          `WooCommerce Store API responded with ${storeProdRes.status}`
        );
      }

      const storeProducts = (await storeProdRes.json()) as WCStoreProduct[];
      products = storeProducts.map((item, idx) => {
        const minorUnit = item.prices?.currency_minor_unit ?? 2;
        const rawPrice = Number(
          item.prices?.price || item.prices?.regular_price || 0
        );
        const computedPrice = Math.round(rawPrice / Math.pow(10, minorUnit));

        const categoryNames =
          item.categories?.map((c) => decodeEntities(c.name)) || [];
        const primaryCategory = categoryNames[0] || "Desserts";
        const cleanDesc = stripHtml(item.short_description || item.description);
        const combinedText = `${item.name} ${cleanDesc}`.toLowerCase();
        const rawImage = normalizeImageUrl(item.images?.[0]?.src, baseUrl);

        return {
          id: item.id,
          name: decodeEntities(item.name),
          subtitle:
            cleanDesc || "Freshly prepared daily at Palooda Dessert Club",
          category: primaryCategory,
          categories: categoryNames,
          weight: primaryCategory.toLowerCase().includes("lov")
            ? "Cake Can"
            : "Fresh Pack",
          price: computedPrice,
          eggless: !combinedText.includes("contains egg"),
          tag: item.on_sale ? "Special" : undefined,
          rawImage,
          image: toProxiedUrl(rawImage, idx, "product"),
          permalink: item.permalink || baseUrl,
        };
      });
    }

    const { html, combinedCss } = await homepagePromise;
    const [hero, allOutlets] = await Promise.all([
      buildHeroFromHtml(html, combinedCss, baseUrl, products, headers),
      buildAllStoreOutlets(html, combinedCss, baseUrl, headers),
    ]);
    const categories = buildCravingCategoriesFromHtml(
      html,
      combinedCss,
      baseUrl,
      products
    );

    return NextResponse.json({
      source: ck && cs ? "wc-v3" : "wc-store-v1",
      baseUrl,
      hero,
      products,
      categories,
      outlets: allOutlets,
      allOutlets,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reach WordPress backend";
    return NextResponse.json(
      {
        source: "error",
        baseUrl,
        error: message,
        products: [],
        categories: [],
        outlets: [],
        allOutlets: [],
      },
      { status: 502 }
    );
  }
}