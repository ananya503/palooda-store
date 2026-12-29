"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { PRODUCTS } from "../../data/catalog";

interface LiveProduct {
  id: number;
  name: string;
  subtitle: string;
  category: string;
  categories?: string[];
  weight: string;
  price: number;
  eggless: boolean;
  tag?: string;
  image: string;
  rawImage?: string;
  permalink?: string;
}

interface ApiOutlet {
  id?: string;
  city: string;
  fullCity?: string;
  since?: string;
  address?: string;
  hours?: string;
  phone?: string;
  services?: string | string[];
  image?: string;
  rawImage?: string;
  backupImage?: string;
}

interface WPMediaItem {
  source_url?: string;
  slug?: string;
  alt_text?: string;
  title?: { rendered?: string };
}

interface WPPageItem {
  slug?: string;
  content?: { rendered?: string };
}

interface StoreLocation {
  id: string;
  city: string;
  district: "Ernakulam" | "Kozhikode" | "Kannur" | "Kasaragod";
  since: string;
  address: string;
  hours: string;
  phone: string;
  whatsapp: string;
  services: string[];
  flagship?: boolean;
  wpKeywords: string[];
  cardHeadingRegex: RegExp;
  image: string;
  rawImage?: string;
  backupImage: string;
}

interface CartEntry {
  product: LiveProduct;
  qty: number;
}

interface BookingRecord {
  refId: string;
  outletId: string;
  outletCity: string;
  mode: "table" | "pickup";
  guestName: string;
  guestCount: string;
  visitTime: string;
  pickupNote: string;
  bagSummary: string;
  createdAt: string;
}

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";
const OUTLETS_CACHE_KEY = "palooda_outlets_wp_v2";
const BOOKINGS_STORAGE_KEY = "palooda_bookings_v1";

const FALLBACK_PRODUCT_IMAGE =
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=80";

const FALLBACK_STORE_IMAGES = [
  "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80",
];

const SAFE_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
      <rect width="800" height="600" fill="#231c18"/>
      <circle cx="400" cy="260" r="85" fill="#332923"/>
      <text x="400" y="400" text-anchor="middle" font-family="sans-serif" font-size="26" font-weight="700" fill="#eab665">PALOODA</text>
    </svg>`
  );

const ALL_KERALA_OUTLETS: StoreLocation[] = [
  {
    id: "kochi",
    city: "Kochi (Kaloor)",
    district: "Ernakulam",
    since: "Since August 2020",
    address: "Baithul Noor, Stadium Link Rd, Kaloor, Ernakulam - 682017",
    hours: "10:30 AM – 11:30 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dessert Lounge", "Cake Cans", "2-Hr Delivery"],
    flagship: true,
    wpKeywords: ["kochi", "kaloor", "ernakulam"],
    cardHeadingRegex: /Kaloor,\s*Kochi|Palooda\s+Kochi/gi,
    image: FALLBACK_STORE_IMAGES[0],
    backupImage: FALLBACK_STORE_IMAGES[0],
  },
  {
    id: "vatakara",
    city: "Vatakara",
    district: "Kozhikode",
    since: "Since January 2023",
    address: "Puthiyappu, NH 66, Vatakara, Kozhikode - 673101",
    hours: "10:00 AM – 11:00 PM",
    phone: "+91 7736 848 333",
    whatsapp: "917736848333",
    services: ["Dessert Lounge", "Continental", "Celebration Cakes"],
    flagship: true,
    wpKeywords: ["vatakara", "vadakara"],
    cardHeadingRegex: /Vatakara/gi,
    image: FALLBACK_STORE_IMAGES[1],
    backupImage: FALLBACK_STORE_IMAGES[1],
  },
  {
    id: "payyanur",
    city: "Payyanur",
    district: "Kannur",
    since: "Since August 2015",
    address: "PMC 6/591, National Highway Perumba, Payyanur, Kannur - 670307",
    hours: "10:00 AM – 10:30 PM",
    phone: "+91 7909 133 777",
    whatsapp: "917909133777",
    services: ["Dine-in Lounge", "Custom Cakes", "Cake Cans"],
    flagship: true,
    wpKeywords: ["payyanur", "payyannur", "perumba"],
    cardHeadingRegex: /Payyann?ur/gi,
    image: FALLBACK_STORE_IMAGES[2],
    backupImage: FALLBACK_STORE_IMAGES[2],
  },
  {
    id: "kanhangad",
    city: "Kanhangad",
    district: "Kasaragod",
    since: "Since 2024",
    address: "Opp. Old Kailas Theatre, Main Road, Kanhangad, Kasaragod",
    hours: "10:30 AM – 11:00 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Vintage Cafe", "Continental", "Takeaway"],
    flagship: true,
    wpKeywords: ["kanhangad", "vintage-cafe", "vintage"],
    cardHeadingRegex: /Kanhangad/gi,
    image: FALLBACK_STORE_IMAGES[3],
    backupImage: FALLBACK_STORE_IMAGES[3],
  },
  {
    id: "kannur",
    city: "Kannur Town",
    district: "Kannur",
    since: "Since January 2022",
    address: "Prabhat Apartments, Prabhat Junction, Kannur - 670001",
    hours: "10:00 AM – 11:00 PM",
    phone: "+91 9567 216 333",
    whatsapp: "919567216333",
    services: ["Dessert Lounge", "Cake Cans", "2-Hr Delivery"],
    flagship: true,
    wpKeywords: ["palooda-kannur", "kannur-town", "kannur", "prabhat"],
    cardHeadingRegex: /Kannur\s+Town|Prabhath\s+junction/gi,
    image: FALLBACK_STORE_IMAGES[4],
    backupImage: FALLBACK_STORE_IMAGES[4],
  },
  {
    id: "thalassery",
    city: "Thalassery",
    district: "Kannur",
    since: "Heritage Parlour",
    address: "Liberty Complex, Opp. Narangapuram Masjid, Thalassery, Kannur",
    hours: "11:00 AM – 11:30 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Signature Faloodas", "Pastries", "Pickup"],
    wpKeywords: ["thalassery", "kallikkandy", "liberty"],
    cardHeadingRegex: /Kallikkandy|Thalassery/gi,
    image: FALLBACK_STORE_IMAGES[5],
    backupImage: FALLBACK_STORE_IMAGES[5],
  },
  {
    id: "pazhayangadi",
    city: "Pazhayangadi",
    district: "Kannur",
    since: "North Malabar Lounge",
    address: "Elgent Plaza, Valapattanam Road, Pazhayangadi, Kannur - 670303",
    hours: "10:30 AM – 11:00 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in", "Celebration Cakes", "Ice Creams"],
    wpKeywords: ["pazhayangadi", "payangadi"],
    cardHeadingRegex: /Pazhayangadi/gi,
    image: FALLBACK_STORE_IMAGES[0],
    backupImage: FALLBACK_STORE_IMAGES[0],
  },
  {
    id: "iritty",
    city: "Iritty",
    district: "Kannur",
    since: "Hill Highway Parlour",
    address: "Opp. Christian Church, Main Road, Iritty, Kannur - 670703",
    hours: "10:00 AM – 10:30 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in", "Fresh Pastries", "Takeaway"],
    wpKeywords: ["iritty", "taliparamba", "kallachi"],
    cardHeadingRegex: /Kallachi|Iritty/gi,
    image: FALLBACK_STORE_IMAGES[1],
    backupImage: FALLBACK_STORE_IMAGES[1],
  },
  {
    id: "cheruvathur",
    city: "Cheruvathur",
    district: "Kasaragod",
    since: "Highway Lounge",
    address: "NH 66, Cheruvathur Town, Kasaragod - 671313",
    hours: "11:00 AM – 11:30 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dessert Parlour", "Cake Cans", "Takeaway"],
    wpKeywords: ["cheruvathur", "cheruvathoor"],
    cardHeadingRegex: /Cheruvath(?:ur|oor)/gi,
    image: FALLBACK_STORE_IMAGES[2],
    backupImage: FALLBACK_STORE_IMAGES[2],
  },
  {
    id: "koyilandi",
    city: "Koyilandi",
    district: "Kozhikode",
    since: "City Bazar Lounge",
    address:
      "Near Federal Bank, Calicut Main Road, City Bazar, Koyilandi - 673305",
    hours: "11:00 AM – 11:00 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in Lounge", "Celebration Cakes", "Delivery"],
    wpKeywords: ["koyilandi", "koyilandy", "quilandy"],
    cardHeadingRegex: /Koyiland[iy]/gi,
    image: FALLBACK_STORE_IMAGES[3],
    backupImage: FALLBACK_STORE_IMAGES[3],
  },
  {
    id: "perambra",
    city: "Perambra",
    district: "Kozhikode",
    since: "Town Parlour",
    address: "Opposite Federal Bank, Main Road, Perambra, Kozhikode - 673525",
    hours: "10:30 AM – 10:30 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in", "Fresh Cakes", "Faloodas"],
    wpKeywords: ["perambra", "poonoor"],
    cardHeadingRegex: /Perambra/gi,
    image: FALLBACK_STORE_IMAGES[4],
    backupImage: FALLBACK_STORE_IMAGES[4],
  },
  {
    id: "ulliyeri",
    city: "Ulliyeri",
    district: "Kozhikode",
    since: "SH-34 Lounge",
    address: "East Mukku, Opp. Federal Bank, SH 34, Ulliyeri - 673620",
    hours: "10:30 AM – 10:30 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dessert Cafe", "Pastries", "Pickup"],
    wpKeywords: ["ulliyeri", "poonoor"],
    cardHeadingRegex: /Ulliyeri|Poonoor/gi,
    image: FALLBACK_STORE_IMAGES[5],
    backupImage: FALLBACK_STORE_IMAGES[5],
  },
  {
    id: "kuttiadi",
    city: "Kuttiadi",
    district: "Kozhikode",
    since: "Town Parlour",
    address:
      "Opp. Sirajul Huda Town Masjid, Maruthonkara Rd, Kuttiadi - 673508",
    hours: "10:30 AM – 10:30 PM",
    phone: "+91 7559 000 008",
    whatsapp: "917559000008",
    services: ["Dine-in", "Celebration Cakes", "Home Delivery"],
    wpKeywords: ["kuttiadi", "orkkatteri", "kallachi"],
    cardHeadingRegex: /Kuttiadi|Orkkatteri/gi,
    image: FALLBACK_STORE_IMAGES[0],
    backupImage: FALLBACK_STORE_IMAGES[0],
  },
];

const DISTRICTS = [
  "All Districts",
  "Kannur",
  "Kozhikode",
  "Kasaragod",
  "Ernakulam",
] as const;

function cleanImageUrl(url?: string | null): string {
  if (!url) return "";
  let trimmed = url.trim().replace(/\\\//g, "/");
  if (!trimmed || trimmed.includes("woocommerce-placeholder")) return "";
  if (trimmed.startsWith("//")) trimmed = `https:${trimmed}`;
  if (trimmed.startsWith("http://")) {
    trimmed = trimmed.replace(/^http:\/\//i, "https://");
  }
  return trimmed;
}

function isPaloodaBackendUpload(url?: string | null): boolean {
  if (!url) return false;
  const cleaned = cleanImageUrl(url).toLowerCase();
  return (
    cleaned.includes("palooda.com/wp-content/uploads") ||
    cleaned.includes("wp.com/palooda.com/wp-content/uploads")
  );
}

function extractWpStoreUploads(htmlChunk: string): string[] {
  const unescaped = htmlChunk.replace(/\\\//g, "/").replace(/&quot;/gi, '"');
  const matches = unescaped.matchAll(
    /(?:https?:\/\/(?:www\.|i\d\.wp\.com\/)?palooda\.com)?\/wp-content\/uploads\/[^"'\s<>()\\]+?\.(?:jpg|jpeg|png|webp|avif)/gi
  );

  const urls: string[] = [];
  for (const m of matches) {
    let raw = m[0];
    if (raw.startsWith("/")) raw = `https://palooda.com${raw}`;
    const lower = raw.toLowerCase();
    if (
      /-(?:32|50|64|80|100|150)x\d+\./i.test(lower) ||
      lower.includes("logo") ||
      lower.includes("icon") ||
      lower.includes("favicon")
    ) {
      continue;
    }
    const cleaned = cleanImageUrl(raw);
    if (cleaned && !urls.includes(cleaned)) {
      urls.push(cleaned);
    }
  }
  return urls;
}

function pickBestWpPhoto(urls: string[]): string {
  if (urls.length === 0) return "";
  const fullRes = urls.filter((u) => !/-\d{2,4}x\d{2,4}\./i.test(u));
  return fullRes.length > 0
    ? fullRes[fullRes.length - 1]
    : urls[urls.length - 1];
}

function expandImageCandidates(
  primary?: string | null,
  secondary?: string | null,
  fallback = FALLBACK_STORE_IMAGES[0],
  kind: "product" | "store" = "store",
  fbIndex = 0
): string[] {
  const candidates: string[] = [];

  const pushVariants = (raw?: string | null) => {
    const cleaned = cleanImageUrl(raw);
    if (!cleaned) return;

    if (cleaned.startsWith("/api/catalog?image=")) {
      try {
        const qs = cleaned.split("?")[1] || "";
        const params = new URLSearchParams(qs);
        const decoded = params.get("image");
        if (decoded && isPaloodaBackendUpload(decoded)) {
          candidates.push(cleanImageUrl(decoded));
          candidates.push(cleaned);
          return;
        }
      } catch {
        // Ignore URLSearchParams error
      }
      candidates.push(cleaned);
    } else if (cleaned.includes("palooda.com")) {
      candidates.push(cleaned);
      candidates.push(
        `/api/catalog?image=${encodeURIComponent(cleaned)}&kind=${kind}&fb=${fbIndex}`
      );
    } else {
      candidates.push(cleaned);
    }
  };

  if (isPaloodaBackendUpload(secondary)) {
    pushVariants(secondary);
    pushVariants(primary);
  } else {
    pushVariants(primary);
    pushVariants(secondary);
  }

  candidates.push(fallback);
  return candidates;
}

function SmartImage({
  sources,
  alt,
  className,
}: {
  sources: (string | undefined)[];
  alt: string;
  className?: string;
}) {
  const validSources = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const s of sources) {
      if (s && s.trim() && !seen.has(s.trim())) {
        seen.add(s.trim());
        list.push(s.trim());
      }
    }
    if (!seen.has(SAFE_SVG_DATA_URI)) list.push(SAFE_SVG_DATA_URI);
    return list;
  }, [sources]);

  const [idx, setIdx] = useState(0);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const signature = validSources.join("|");

  useEffect(() => {
    setIdx(0);
  }, [signature]);

  useEffect(() => {
    const el = imgRef.current;
    if (
      el &&
      el.complete &&
      el.naturalWidth === 0 &&
      idx < validSources.length - 1
    ) {
      setIdx((prev) => Math.min(prev + 1, validSources.length - 1));
    }
  }, [idx, validSources.length]);

  return (
    <img
      ref={imgRef}
      src={validSources[Math.min(idx, validSources.length - 1)]}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        setIdx((prev) => (prev < validSources.length - 1 ? prev + 1 : prev));
      }}
      className={className}
    />
  );
}

export default function OutletsPage() {
  const [outlets, setOutlets] = useState<StoreLocation[]>(ALL_KERALA_OUTLETS);
  const [products, setProducts] = useState<LiveProduct[]>(PRODUCTS);
  const [loading, setLoading] = useState(true);
  const [syncedCount, setSyncedCount] = useState(0);

  const [selectedDistrict, setSelectedDistrict] =
    useState<(typeof DISTRICTS)[number]>("All Districts");
  const [outletQuery, setOutletQuery] = useState("");
  const [headerSearchQuery, setHeaderSearchQuery] = useState("");

  const [bookingStore, setBookingStore] = useState<StoreLocation | null>(null);
  const [bookingMode, setBookingMode] = useState<"table" | "pickup">("table");
  const [guestName, setGuestName] = useState("");
  const [guestCount, setGuestCount] = useState("2 Guests");
  const [visitTime, setVisitTime] = useState("Today · 7:00 PM");
  const [pickupNote, setPickupNote] = useState("");
  const [confirmedBooking, setConfirmedBooking] =
    useState<BookingRecord | null>(null);
  const [recentBookings, setRecentBookings] = useState<BookingRecord[]>([]);
  const [copiedRef, setCopiedRef] = useState(false);

  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const cartRef = useRef<Record<number, CartEntry>>({});

  // Hydrate shared cart, wishlist, cached catalog, & cached store photos
  useEffect(() => {
    const loadFromStorage = () => {
      try {
        const savedCart = localStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          const validCart =
            parsed && typeof parsed === "object" ? parsed : {};
          cartRef.current = validCart;
          setCart(validCart);
        } else {
          cartRef.current = {};
          setCart({});
        }

        const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (savedWish) {
          const parsed = JSON.parse(savedWish);
          if (Array.isArray(parsed)) {
            setWishlist(parsed.map((id) => Number(id)));
          }
        } else {
          setWishlist([]);
        }

        const savedBookings = localStorage.getItem(BOOKINGS_STORAGE_KEY);
        if (savedBookings) {
          const parsedBookings = JSON.parse(savedBookings);
          if (Array.isArray(parsedBookings)) {
            setRecentBookings(parsedBookings);
          }
        }

        const cachedCatalog = localStorage.getItem(CATALOG_CACHE_KEY);
        if (cachedCatalog) {
          const parsed = JSON.parse(cachedCatalog);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setProducts(parsed);
          }
        }

        const cachedOutletsRaw = localStorage.getItem(OUTLETS_CACHE_KEY);
        if (cachedOutletsRaw) {
          const cachedMap = JSON.parse(cachedOutletsRaw) as Record<
            string,
            { rawImage: string }
          >;
          if (cachedMap && typeof cachedMap === "object") {
            let count = 0;
            setOutlets(
              ALL_KERALA_OUTLETS.map((base, idx) => {
                const hit = cachedMap[base.id];
                if (hit?.rawImage && isPaloodaBackendUpload(hit.rawImage)) {
                  count++;
                  return {
                    ...base,
                    rawImage: hit.rawImage,
                    image: `/api/catalog?image=${encodeURIComponent(
                      hit.rawImage
                    )}&kind=store&fb=${idx % FALLBACK_STORE_IMAGES.length}`,
                  };
                }
                return base;
              })
            );
            setSyncedCount(count);
          }
        }
      } catch {
        // Ignore storage errors
      }
    };

    loadFromStorage();
    window.addEventListener("storage", loadFromStorage);
    return () => window.removeEventListener("storage", loadFromStorage);
  }, []);

  // Background WordPress photo sync (no external links exposed on frontend)
  const syncOutletsAndCatalog = useCallback(async () => {
    setLoading(true);

    try {
      const [apiRes, wpStorePageRes, wpMediaRes] = await Promise.allSettled([
        fetch(`/api/catalog?limit=100&t=${Date.now()}`, { cache: "no-store" }),
        fetch(
          "https://palooda.com/wp-json/wp/v2/pages?slug=store-locations&_fields=slug,content",
          { cache: "no-store" }
        ),
        fetch(
          "https://palooda.com/wp-json/wp/v2/media?per_page=100&_fields=slug,alt_text,title,source_url",
          { cache: "no-store" }
        ),
      ]);

      let apiOutlets: ApiOutlet[] = [];

      if (apiRes.status === "fulfilled" && apiRes.value.ok) {
        const data = await apiRes.value.json();

        if (Array.isArray(data.products) && data.products.length > 0) {
          const normalized: LiveProduct[] = data.products.map(
            (p: LiveProduct) => ({
              ...p,
              id: Number(p.id),
              image: cleanImageUrl(p.image) || FALLBACK_PRODUCT_IMAGE,
              rawImage: cleanImageUrl(p.rawImage || p.image),
            })
          );
          setProducts(normalized);
          try {
            localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(normalized));
          } catch {
            // Ignore quota issues
          }
        }

        if (Array.isArray(data.allOutlets) && data.allOutlets.length > 0) {
          apiOutlets = data.allOutlets;
        } else if (Array.isArray(data.outlets) && data.outlets.length > 0) {
          apiOutlets = data.outlets;
        }
      }

      let storeLocationsHtml = "";
      if (wpStorePageRes.status === "fulfilled" && wpStorePageRes.value.ok) {
        const pages = (await wpStorePageRes.value.json()) as WPPageItem[];
        storeLocationsHtml = pages?.[0]?.content?.rendered || "";
      }

      let wpMediaItems: WPMediaItem[] = [];
      if (wpMediaRes.status === "fulfilled" && wpMediaRes.value.ok) {
        const mediaJson = await wpMediaRes.value.json();
        if (Array.isArray(mediaJson)) wpMediaItems = mediaJson;
      }

      const wpStorePhotoPool = extractWpStoreUploads(storeLocationsHtml).concat(
        wpMediaItems
          .filter((m) => {
            const text = `${m.slug || ""} ${m.alt_text || ""} ${
              m.title?.rendered || ""
            }`.toLowerCase();
            return (
              text.includes("store") ||
              text.includes("inside") ||
              text.includes("vibe") ||
              text.includes("kallachi") ||
              text.includes("vatakara") ||
              text.includes("kochi") ||
              text.includes("payyanur") ||
              text.includes("kannur") ||
              text.includes("poonoor") ||
              text.includes("kanhangad")
            );
          })
          .map((m) => cleanImageUrl(m.source_url))
          .filter((u) => isPaloodaBackendUpload(u))
      );

      const uniqueWpStorePool = Array.from(new Set(wpStorePhotoPool));
      const anyCardHeading =
        /Cheruvath(?:ur|oor)|Payyann?ur|Pazhayangadi|Kannur\s+Town|Kallikkandy|Vatakara|Poonoor|Kallachi|Kuttiadi|Orkkatteri|Koyiland[iy]|Perambra|Ulliyeri|Kaloor,\s*Kochi/gi;

      let liveMatched = 0;
      const cacheToSave: Record<string, { rawImage: string }> = {};

      const resolvedOutlets = ALL_KERALA_OUTLETS.map((baseStore, idx) => {
        let wpRawImg = "";

        const fromApi = apiOutlets.find((item) => {
          if (item.id && item.id === baseStore.id) return true;
          const cleanApiCity = (item.city || "")
            .replace(/^palooda\s+/i, "")
            .trim()
            .toLowerCase();
          return (
            cleanApiCity.length > 0 &&
            baseStore.city.toLowerCase().includes(cleanApiCity)
          );
        });

        if (isPaloodaBackendUpload(fromApi?.rawImage)) {
          wpRawImg = cleanImageUrl(fromApi?.rawImage);
        }

        if (!wpRawImg && storeLocationsHtml) {
          const matches = Array.from(
            storeLocationsHtml.matchAll(baseStore.cardHeadingRegex)
          );
          for (const m of matches) {
            const pos = m.index ?? 0;
            let cardBefore = storeLocationsHtml.slice(
              Math.max(0, pos - 2400),
              pos
            );
            const prevHeadings = Array.from(
              cardBefore.matchAll(anyCardHeading)
            );
            if (prevHeadings.length > 0) {
              const lastPrev = prevHeadings[prevHeadings.length - 1];
              cardBefore = cardBefore.slice(
                (lastPrev.index ?? 0) + lastPrev[0].length
              );
            }
            const urlsBefore = extractWpStoreUploads(cardBefore);
            if (urlsBefore.length > 0) {
              wpRawImg = pickBestWpPhoto(urlsBefore);
              break;
            }
          }
        }

        if (!wpRawImg && wpMediaItems.length > 0) {
          const mediaHit = wpMediaItems.find((m) => {
            const hay = `${m.slug || ""} ${m.alt_text || ""} ${
              m.title?.rendered || ""
            } ${m.source_url || ""}`.toLowerCase();
            return (
              isPaloodaBackendUpload(m.source_url) &&
              baseStore.wpKeywords.some((kw) => hay.includes(kw))
            );
          });
          if (mediaHit?.source_url) {
            wpRawImg = cleanImageUrl(mediaHit.source_url);
          }
        }

        if (!wpRawImg && uniqueWpStorePool.length > 0) {
          wpRawImg = uniqueWpStorePool[idx % uniqueWpStorePool.length];
        }

        if (isPaloodaBackendUpload(wpRawImg)) {
          liveMatched++;
          cacheToSave[baseStore.id] = { rawImage: wpRawImg };

          return {
            ...baseStore,
            rawImage: wpRawImg,
            image: `/api/catalog?image=${encodeURIComponent(
              wpRawImg
            )}&kind=store&fb=${idx % FALLBACK_STORE_IMAGES.length}`,
          };
        }

        return baseStore;
      });

      setOutlets(resolvedOutlets);
      setSyncedCount(liveMatched);

      if (liveMatched > 0) {
        try {
          localStorage.setItem(OUTLETS_CACHE_KEY, JSON.stringify(cacheToSave));
        } catch {
          // Ignore storage quota issues
        }
      }
    } catch {
      // Keeps cached or fallback store photos if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncOutletsAndCatalog();
  }, [syncOutletsAndCatalog]);

  const districtCounts = useMemo(() => {
    const counts: Record<string, number> = {
      "All Districts": outlets.length,
    };
    outlets.forEach((o) => {
      counts[o.district] = (counts[o.district] || 0) + 1;
    });
    return counts;
  }, [outlets]);

  const isFiltering =
    selectedDistrict !== "All Districts" || outletQuery.trim().length > 0;

  const filteredOutlets = useMemo(() => {
    const q = outletQuery.trim().toLowerCase();

    return outlets.filter((store) => {
      const matchesDistrict =
        selectedDistrict === "All Districts" ||
        store.district === selectedDistrict;

      if (!q) return matchesDistrict;

      const haystack = [
        store.city,
        store.district,
        store.address,
        store.services.join(" "),
      ]
        .join(" ")
        .toLowerCase();

      return matchesDistrict && haystack.includes(q);
    });
  }, [outlets, selectedDistrict, outletQuery]);

  const updateCartQty = useCallback((product: LiveProduct, delta: number) => {
    const current = cartRef.current;
    const next = (current[product.id]?.qty || 0) + delta;
    let updated: Record<number, CartEntry>;
    if (next <= 0) {
      updated = { ...current };
      delete updated[product.id];
    } else {
      updated = { ...current, [product.id]: { product, qty: next } };
    }
    cartRef.current = updated;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota errors
    }
    setCart(updated);
    window.setTimeout(() => {
      window.dispatchEvent(new Event("storage"));
    }, 0);
  }, []);

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((sum, entry) => sum + entry.qty, 0);
  const cartTotal = cartItems.reduce(
    (sum, entry) => sum + entry.qty * entry.product.price,
    0
  );

  const buildWhatsAppUrl = (record: BookingRecord, whatsappNumber: string) => {
    const message =
      record.mode === "table"
        ? `Hello Palooda ${record.outletCity} [${record.refId}], I'd like to reserve a table for ${record.guestCount} (${record.visitTime}). Name: ${record.guestName}.${
            record.pickupNote ? ` Note: ${record.pickupNote}` : ""
          }`
        : `Hello Palooda ${record.outletCity} [${record.refId}], I'd like to schedule an Express Pickup (${record.visitTime}). Name: ${record.guestName}${
            record.bagSummary ? ` | Items: ${record.bagSummary}` : ""
          }.${record.pickupNote ? ` Order note: ${record.pickupNote}` : ""}`;

    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
  };

  const handleBookingConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingStore) return;

    const bagSummary =
      cartItems.length > 0
        ? ` | Items: ${cartItems
            .map((c) => `${c.product.name} x${c.qty}`)
            .join(", ")}`
        : "";

    const refId = `PLD-${Math.floor(100000 + Math.random() * 900000)}`;
    const record: BookingRecord = {
      refId,
      outletId: bookingStore.id,
      outletCity: bookingStore.city,
      mode: bookingMode,
      guestName: guestName.trim() || "Guest",
      guestCount,
      visitTime,
      pickupNote: pickupNote.trim(),
      bagSummary,
      createdAt: new Date().toISOString(),
    };

    const nextBookings = [record, ...recentBookings].slice(0, 10);
    setRecentBookings(nextBookings);
    setConfirmedBooking(record);
    setCopiedRef(false);

    try {
      localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(nextBookings));
      localStorage.setItem(
        "palooda_selected_pickup_v1",
        JSON.stringify({
          outletId: bookingStore.id,
          outletCity: bookingStore.city,
          address: bookingStore.address,
          phone: bookingStore.phone,
          mode: bookingMode,
          visitTime,
          refId,
        })
      );
    } catch {
      // Ignore quota errors
    }

    window.open(
      buildWhatsAppUrl(record, bookingStore.whatsapp),
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleCopyBookingRef = async (record: BookingRecord) => {
    const summary = `${record.refId} · Palooda ${record.outletCity} · ${
      record.mode === "table" ? `Table (${record.guestCount})` : "Express Pickup"
    } · ${record.visitTime}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const openBookingModal = (
    store: StoreLocation,
    mode: "table" | "pickup"
  ) => {
    setConfirmedBooking(null);
    setCopiedRef(false);
    setBookingMode(mode);
    setBookingStore(store);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#181310]">
      <Header
        cartCount={cartCount}
        cartTotal={cartTotal}
        wishlistCount={wishlist.length}
        searchQuery={headerSearchQuery}
        onSearchChange={setHeaderSearchQuery}
        products={products}
        onQuickAdd={(item) => {
          const matched = products.find((p) => p.id === item.id);
          if (matched) updateCartQty(matched, 1);
        }}
      />

      <main className="flex-1 bg-[#faf8f5]">
        {/* 1. Outlets Page Hero Header */}
        <section className="bg-[#f8f3ec] border-b border-[#ebe3d8]">
          <div className="max-w-7xl mx-auto px-4 md:px-10 py-8 md:py-12">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[#786c61] mb-4"
            >
              <Link href="/" className="hover:text-[#181310] transition">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#181310]">Outlets (13)</span>
            </nav>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#e6dfd5] text-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      loading
                        ? "bg-[#d97706] animate-pulse"
                        : syncedCount > 0
                        ? "bg-[#1f7a3f]"
                        : "bg-[#b45309]"
                    }`}
                  />
                  <span className="font-medium text-[#5c5249]">
                    {loading
                      ? "Syncing outlet photos..."
                      : syncedCount > 0
                      ? `${syncedCount}/${outlets.length} Experience Centers Live`
                      : "13 Experience Centers · Malabar to Kochi"}
                  </span>
                  <button
                    type="button"
                    onClick={syncOutletsAndCatalog}
                    className="inline-flex items-center gap-1 font-bold text-[#a35229] hover:underline ml-1"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${loading ? "animate-spin" : ""}`}
                    />
                    <span>Sync</span>
                  </button>
                </div>

                <h1 className="text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310]">
                  Find Your Nearest Palooda
                </h1>
                <p className="text-sm text-[#5c5249] max-w-2xl">
                  Visit our dessert lounges, vintage cafes, and patisserie
                  counters across Ernakulam, Kozhikode, Kannur, and Kasaragod
                  for dine-in faloodas, custom celebration cakes, or express
                  Lov&apos;u&apos;da pickup.
                </p>
              </div>

              {/* Search City / Locality Input */}
              <div className="w-full md:w-80">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    document
                      .getElementById("all-outlets-grid")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="flex items-center bg-white border border-[#dfd6ca] focus-within:border-[#a35229] rounded-xl px-3.5 py-2.5 shadow-2xs transition"
                >
                  <Search className="w-4 h-4 text-[#85796e] mr-2.5 shrink-0" />
                  <input
                    type="text"
                    value={outletQuery}
                    onChange={(e) => setOutletQuery(e.target.value)}
                    placeholder="Search Kaloor, Kannur, Payyanur..."
                    className="w-full bg-transparent text-xs font-medium text-[#181310] placeholder-[#85796e] focus:outline-none"
                  />
                  {outletQuery && (
                    <button
                      type="button"
                      onClick={() => setOutletQuery("")}
                      aria-label="Clear location search"
                      className="text-[#85796e] hover:text-[#181310] ml-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </form>
              </div>
            </div>

            {/* District Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-6 mt-6 border-t border-[#e8dfd3]">
              {DISTRICTS.map((district) => {
                const active = selectedDistrict === district;
                return (
                  <button
                    key={district}
                    type="button"
                    onClick={() => setSelectedDistrict(district)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 transition ${
                      active
                        ? "bg-[#181310] text-white"
                        : "bg-white text-[#4a413a] border border-[#e3dcd3] hover:border-[#b5a899]"
                    }`}
                  >
                    {district}{" "}
                    <span
                      className={active ? "text-white/75" : "text-[#8a7e72]"}
                    >
                      ({districtCounts[district] || 0})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. Full 13-Outlet Directory Grid (Zero External Website Links) */}
        <section
          id="all-outlets-grid"
          className="max-w-7xl mx-auto px-4 md:px-10 py-12 md:py-16 scroll-mt-24"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.15em] text-[#786c61] font-extrabold">
                STORE DIRECTORY &amp; DIRECTIONS
              </p>
              <h2 className="text-2xl md:text-3xl font-bold tracking-[-0.02em] text-[#181310] mt-1">
                {selectedDistrict === "All Districts"
                  ? `All Kerala Outlets (${filteredOutlets.length})`
                  : `${selectedDistrict} District Outlets (${filteredOutlets.length})`}
              </h2>
            </div>

            {isFiltering && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDistrict("All Districts");
                  setOutletQuery("");
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-white border border-[#dfd6ca] text-[#181310] hover:border-[#a35229] transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          {filteredOutlets.length === 0 ? (
            <div className="bg-white border border-[#ebe5dd] rounded-2xl p-12 text-center space-y-3">
              <p className="text-base font-bold text-[#181310]">
                No outlets matched &ldquo;{outletQuery.trim()}&rdquo;
              </p>
              <p className="text-xs text-[#6e6359]">
                Try searching for Kochi, Kannur, Payyanur, Vatakara, Thalassery,
                or Kanhangad.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedDistrict("All Districts");
                  setOutletQuery("");
                }}
                className="text-xs font-bold text-[#a35229] underline"
              >
                Show all 13 outlets
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredOutlets.map((store, idx) => {
                const sources = expandImageCandidates(
                  store.image,
                  store.rawImage,
                  store.backupImage,
                  "store",
                  idx
                );
                const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `Palooda ${store.city} ${store.address}`
                )}`;

                return (
                  <div
                    key={store.id}
                    className="group bg-white rounded-2xl border border-[#ebe5dd] hover:border-[#cfc4b6] overflow-hidden flex flex-col justify-between transition"
                  >
                    <div>
                      <div className="relative aspect-[16/10] bg-[#231c18] overflow-hidden">
                        <SmartImage
                          sources={sources}
                          alt={`Palooda ${store.city}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />

                        <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs text-[#181310] text-[11px] font-bold px-2.5 py-1 rounded-md border border-[#e6ddd2]">
                          {store.district}
                        </span>

                        {store.flagship && (
                          <span className="absolute top-3 right-3 bg-[#eab665] text-[#181310] text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-md">
                            Experience Center
                          </span>
                        )}

                        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between text-white">
                          <div>
                            <p className="text-[11px] text-white/80 font-medium">
                              {store.since}
                            </p>
                            <h3 className="text-lg font-extrabold tracking-tight leading-snug">
                              Palooda {store.city}
                            </h3>
                          </div>
                        </div>
                      </div>

                      <div className="p-5 space-y-3">
                        <div className="flex items-start gap-2.5 text-xs text-[#5c5249]">
                          <MapPin className="w-4 h-4 text-[#a35229] shrink-0 mt-0.5" />
                          <span className="leading-relaxed">
                            {store.address}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs text-[#5c5249]">
                          <span className="inline-flex items-center gap-2">
                            <Clock className="w-4 h-4 text-[#786c61] shrink-0" />
                            <span className="font-medium text-[#181310]">
                              {store.hours}
                            </span>
                          </span>

                          <a
                            href={`tel:${store.phone.replace(/\s+/g, "")}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#a35229] hover:underline shrink-0"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{store.phone}</span>
                          </a>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {store.services.map((srv) => (
                            <span
                              key={srv}
                              className="text-[11px] font-medium bg-[#f6f1ea] text-[#5c5249] px-2.5 py-0.5 rounded-md"
                            >
                              {srv}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-[#f2ede7] grid grid-cols-2 gap-2.5">
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 bg-[#faf8f5] hover:bg-[#efe8de] text-[#181310] border border-[#dfd6ca] text-xs font-bold py-2.5 px-3 rounded-xl transition"
                      >
                        <Navigation className="w-3.5 h-3.5 text-[#a35229]" />
                        <span>Directions</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setBookingStore(store);
                          setBookingMode("pickup");
                        }}
                        className="inline-flex items-center justify-center gap-1.5 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-2.5 px-3 rounded-xl transition"
                      >
                        <span>Book / Pickup</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Bulk / Celebration Cake Pre-Order Banner */}
        <section className="bg-white border-t border-[#ebe5dd] py-12 md:py-16">
          <div className="max-w-7xl mx-auto px-4 md:px-10">
            <div className="bg-[#f8f3ec] border border-[#e6ddd0] rounded-2xl p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#a35229] font-extrabold">
                  SAME-DAY CHILLED DELIVERY &amp; CUSTOM CAKES
                </p>
                <h2 className="text-2xl md:text-3xl font-extrabold text-[#181310] tracking-tight">
                  Ordering for a birthday, wedding, or office gathering?
                </h2>
                <p className="text-xs sm:text-sm text-[#5c5249] leading-relaxed">
                  Order online from our live patisserie menu for 2-hour chilled
                  delivery across Kannur, Kozhikode, and Kochi, or schedule
                  counter pickup at any of our 13 outlets.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/menu"
                  className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold px-6 py-3.5 rounded-xl transition"
                >
                  <span>Order From Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="tel:+917559000008"
                  className="inline-flex items-center gap-2 bg-white hover:bg-[#efe8de] text-[#181310] border border-[#d8cdbf] text-xs font-bold px-5 py-3.5 rounded-xl transition"
                >
                  <Phone className="w-3.5 h-3.5 text-[#a35229]" />
                  <span>+91 7559 000 008</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Table Booking & Express Pickup Modal */}
      {bookingStore && (
        <div
          onClick={() => setBookingStore(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[#ebe5dd] max-w-md w-full overflow-hidden shadow-2xl"
          >
            <div className="px-6 py-5 bg-[#f8f3ec] border-b border-[#ebe3d8] flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.15em] text-[#a35229] font-extrabold">
                  {bookingStore.district} DISTRICT
                </p>
                <h3 className="text-lg font-extrabold text-[#181310] mt-0.5">
                  Palooda {bookingStore.city}
                </h3>
                <p className="text-xs text-[#6e6359] mt-0.5">
                  {bookingStore.hours}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingStore(null)}
                aria-label="Close booking modal"
                className="p-1 text-[#6e6359] hover:text-[#181310]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmedBooking ? (
              <div className="p-6 space-y-4">
                <div className="p-4 rounded-xl bg-[#eef7f1] border border-[#c6e5d1] space-y-1.5">
                  <div className="flex items-center gap-2 text-[#185e31] font-extrabold text-sm">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Booking Request Saved ({confirmedBooking.refId})</span>
                  </div>
                  <p className="text-xs text-[#2b5239]">
                    {confirmedBooking.mode === "table"
                      ? `Table for ${confirmedBooking.guestCount}`
                      : "Express Cake Pickup"}{" "}
                    at Palooda {confirmedBooking.outletCity} ·{" "}
                    {confirmedBooking.visitTime}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopyBookingRef(confirmedBooking)}
                    className="inline-flex items-center justify-center gap-1.5 bg-[#faf8f5] hover:bg-[#efe8de] text-[#181310] border border-[#dfd6ca] text-xs font-bold py-3 rounded-xl transition"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedRef ? "Copied" : "Copy Ref"}</span>
                  </button>

                  <a
                    href={buildWhatsAppUrl(
                      confirmedBooking,
                      bookingStore.whatsapp
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 bg-[#1f7a3f] hover:bg-[#186332] text-white text-xs font-bold py-3 rounded-xl transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Open WhatsApp</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => setBookingStore(null)}
                  className="w-full bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-3 rounded-xl transition"
                >
                  Done
                </button>
              </div>
            ) : (

            <form onSubmit={handleBookingConfirm} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#f5f0e8] rounded-xl">
                <button
                  type="button"
                  onClick={() => setBookingMode("table")}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    bookingMode === "table"
                      ? "bg-white text-[#181310] shadow-2xs"
                      : "text-[#6e6359] hover:text-[#181310]"
                  }`}
                >
                  Reserve a Table
                </button>
                <button
                  type="button"
                  onClick={() => setBookingMode("pickup")}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    bookingMode === "pickup"
                      ? "bg-white text-[#181310] shadow-2xs"
                      : "text-[#6e6359] hover:text-[#181310]"
                  }`}
                >
                  Express Cake Pickup
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#4a413a] mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-lg px-3.5 py-2.5 text-xs text-[#181310] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {bookingMode === "table" ? (
                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1">
                        Party Size
                      </label>
                      <div className="relative flex items-center">
                        <Users className="w-3.5 h-3.5 text-[#786c61] absolute left-3 pointer-events-none" />
                        <select
                          value={guestCount}
                          onChange={(e) => setGuestCount(e.target.value)}
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] rounded-lg pl-8 pr-3 py-2.5 text-xs font-medium text-[#181310] focus:outline-none focus:border-[#a35229]"
                        >
                          <option>2 Guests</option>
                          <option>4 Guests</option>
                          <option>6 Guests</option>
                          <option>8+ Family Table</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1">
                        Bag Items
                      </label>
                      <div className="bg-[#faf8f5] border border-[#e3dcd3] rounded-lg px-3 py-2.5 text-xs font-semibold text-[#181310] truncate">
                        {cartCount > 0
                          ? `${cartCount} in Bag (₹${cartTotal})`
                          : "Counter Selection"}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-[#4a413a] mb-1">
                      Preferred Time
                    </label>
                    <div className="relative flex items-center">
                      <Calendar className="w-3.5 h-3.5 text-[#786c61] absolute left-3 pointer-events-none" />
                      <select
                        value={visitTime}
                        onChange={(e) => setVisitTime(e.target.value)}
                        className="w-full bg-[#faf8f5] border border-[#e3dcd3] rounded-lg pl-8 pr-3 py-2.5 text-xs font-medium text-[#181310] focus:outline-none focus:border-[#a35229]"
                      >
                        <option>In 30 Mins</option>
                        <option>Today · 1:00 PM</option>
                        <option>Today · 5:00 PM</option>
                        <option>Today · 7:00 PM</option>
                        <option>Today · 9:00 PM</option>
                        <option>Tomorrow</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#4a413a] mb-1">
                    Special Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={pickupNote}
                    onChange={(e) => setPickupNote(e.target.value)}
                    placeholder={
                      bookingMode === "table"
                        ? "Birthday table setup, high chair, etc."
                        : "Cake writing message, 100% eggless, etc."
                    }
                    className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-lg px-3.5 py-2.5 text-xs text-[#181310] focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#1f7a3f] hover:bg-[#186332] text-white text-xs font-bold py-3.5 rounded-xl transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Confirm via Outlet WhatsApp</span>
                </button>

                <a
                  href={`tel:${bookingStore.phone.replace(/\s+/g, "")}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#5c5249] hover:text-[#181310] py-1.5 transition"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Or call store directly: {bookingStore.phone}</span>
                </a>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}