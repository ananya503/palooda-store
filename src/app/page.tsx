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
  Heart,
  Plus,
  Minus,
  X,
  RefreshCw,
  Search,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { PRODUCTS } from "../data/catalog";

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

interface LiveCategoryCard {
  id: string;
  title: string;
  count: string;
  filterKey: string;
  image: string;
  backupImage?: string;
  sources?: string[];
}

interface LiveOutlet {
  city: string;
  since?: string;
  address: string;
  hours: string;
  phone: string;
  services: string;
  featured?: boolean;
  image: string;
  rawImage?: string;
  backupImage?: string;
  storeUrl?: string;
}

interface WPMediaItem {
  source_url?: string;
  slug?: string;
  title?: { rendered?: string };
  media_details?: { width?: number; height?: number };
}

interface CartEntry {
  product: LiveProduct;
  qty: number;
}

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";

const FALLBACK_CATEGORY_IMAGES = [
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1550617931-e17a7b70dce2?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
];

const FALLBACK_STORE_IMAGES = [
  "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=800&q=80",
];

const FALLBACK_PRODUCT_IMAGE =
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=80";

const FALLBACK_HERO_IMAGE =
  "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=1100&q=85";

const SAFE_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
      <rect width="800" height="1000" fill="#231c18"/>
      <circle cx="400" cy="430" r="120" fill="#332923"/>
      <text x="400" y="610" text-anchor="middle" font-family="sans-serif" font-size="28" font-weight="700" fill="#eab665">PALOODA</text>
    </svg>`
  );

const DEFAULT_CRAVING_CARDS: LiveCategoryCard[] = [
  {
    id: "signature-cakes",
    title: "Signature Cakes",
    count: "Shop Cakes",
    filterKey: "All Cakes",
    image: FALLBACK_CATEGORY_IMAGES[0],
    sources: [FALLBACK_CATEGORY_IMAGES[0]],
  },
  {
    id: "grab-go-cans",
    title: "Grab & Go Cans",
    count: "Shop Lov'u'da",
    filterKey: "Lov u da",
    image: FALLBACK_CATEGORY_IMAGES[1],
    sources: [FALLBACK_CATEGORY_IMAGES[1]],
  },
  {
    id: "premium-pastries",
    title: "Premium Pastries",
    count: "Learn More",
    filterKey: "Chocolate",
    image: FALLBACK_CATEGORY_IMAGES[2],
    sources: [FALLBACK_CATEGORY_IMAGES[2]],
  },
  {
    id: "continental-dishes",
    title: "Continental Dishes",
    count: "Explore Our Menu",
    filterKey: "All",
    image: FALLBACK_CATEGORY_IMAGES[3],
    sources: [FALLBACK_CATEGORY_IMAGES[3]],
  },
];

const DEFAULT_FIVE_OUTLETS: LiveOutlet[] = [
  {
    city: "Kochi",
    since: "Since August 2020",
    address: "Stadium Link Rd, Kaloor, Ernakulam",
    hours: "10:30 am - 11:30 pm",
    phone: "+91 7559 000 008",
    services: "Dine-in & Pickup",
    featured: false,
    image: FALLBACK_STORE_IMAGES[0],
    storeUrl: "https://palooda.com/store-locations/palooda-kochi/",
  },
  {
    city: "Vatakara",
    since: "Since January 2023",
    address: "Puthiyappu, Vatakara, Calicut",
    hours: "10:00 am - 11:00 pm",
    phone: "+91 7736 848 333",
    services: "Dessert Lounge",
    featured: false,
    image: FALLBACK_STORE_IMAGES[1],
    storeUrl: "https://palooda.com/store-locations/palooda-vatakara/",
  },
  {
    city: "Payyanur",
    since: "Since August 2015",
    address: "NH, Perumba, Payyanur, Kannur",
    hours: "10:00 am - 10:30 pm",
    phone: "+91 7559 000 008",
    services: "Dine-in & Cakes",
    featured: false,
    image: FALLBACK_STORE_IMAGES[2],
    storeUrl: "https://palooda.com/store-locations/palooda-payyanur/",
  },
  {
    city: "Kanhangad",
    since: "Since 2024",
    address: "OPST. Old Kailas Theatre, Kanhangad",
    hours: "10:30 am - 11:00 pm",
    phone: "+91 7559 000 008",
    services: "Dine-in & Takeaway",
    featured: false,
    image: FALLBACK_STORE_IMAGES[3],
    storeUrl:
      "https://palooda.com/store-locations/palooda-vintage-cafe-kanhangad/",
  },
  {
    city: "Kannur",
    since: "Since January 2022",
    address: "Prabhat Apartments, Kannur",
    hours: "10:00 am - 11:00 pm",
    phone: "+91 9567 216 333",
    services: "Dessert Lounge",
    featured: false,
    image: FALLBACK_STORE_IMAGES[4],
    storeUrl: "https://palooda.com/store-locations/palooda-kannur/",
  },
];

function cleanImageUrl(url?: string | null): string {
  if (!url) return "";
  let trimmed = url.trim();
  if (!trimmed || trimmed.includes("woocommerce-placeholder")) return "";
  if (trimmed.startsWith("//")) trimmed = `https:${trimmed}`;
  if (trimmed.startsWith("http://")) {
    trimmed = trimmed.replace(/^http:\/\//i, "https://");
  }
  return trimmed;
}

function expandImageCandidates(
  primary?: string | null,
  secondary?: string | null,
  fallback?: string,
  kind: "product" | "store" = "product",
  fbIndex = 0
): string[] {
  const candidates: string[] = [];

  const pushWithProxyVariants = (raw?: string | null) => {
    const cleaned = cleanImageUrl(raw);
    if (!cleaned) return;

    if (cleaned.startsWith("/api/catalog?image=")) {
      candidates.push(cleaned);
      try {
        const qs = cleaned.split("?")[1] || "";
        const params = new URLSearchParams(qs);
        const decoded = params.get("image");
        if (decoded) candidates.push(cleanImageUrl(decoded));
      } catch {
        // Ignore URLSearchParams parse errors
      }
    } else if (cleaned.includes("palooda.com")) {
      candidates.push(
        `/api/catalog?image=${encodeURIComponent(cleaned)}&kind=${kind}&fb=${fbIndex}`
      );
      candidates.push(cleaned);
    } else {
      candidates.push(cleaned);
    }
  };

  pushWithProxyVariants(primary);
  pushWithProxyVariants(secondary);
  if (fallback) candidates.push(fallback);

  return candidates;
}

function stripHtml(html?: string): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8217;/g, "'")
    .replace(/&#8211;/g, "–")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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
    if (!seen.has(SAFE_SVG_DATA_URI)) {
      list.push(SAFE_SVG_DATA_URI);
    }
    return list;
  }, [sources]);

  const [idx, setIdx] = useState(0);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const sourceSignature = validSources.join("|");

  useEffect(() => {
    setIdx(0);
  }, [sourceSignature]);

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

  const currentSrc = validSources[Math.min(idx, validSources.length - 1)];

  return (
    <img
      ref={imgRef}
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        setIdx((prev) => (prev < validSources.length - 1 ? prev + 1 : prev));
      }}
      className={className}
    />
  );
}

function DietaryIndicator({ eggless }: { eggless: boolean }) {
  return (
    <span
      title={eggless ? "100% Eggless" : "Contains Egg"}
      className={`inline-flex items-center justify-center w-3.5 h-3.5 border rounded-[2px] shrink-0 ${
        eggless ? "border-[#1f7a3f]" : "border-[#9e3a26]"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          eggless ? "bg-[#1f7a3f]" : "bg-[#9e3a26]"
        }`}
      />
    </span>
  );
}

export default function PaloodaHomePage() {
  // Hero image state ONLY (all hero text remains untouched below)
  const [heroImage, setHeroImage] = useState<string>("");
  const [heroBackupImage, setHeroBackupImage] = useState<string>("");

  const [products, setProducts] = useState<LiveProduct[]>(PRODUCTS);
  const [categoryCards, setCategoryCards] = useState<LiveCategoryCard[]>(
    DEFAULT_CRAVING_CARDS
  );
  const [outlets, setOutlets] = useState<LiveOutlet[]>(DEFAULT_FIVE_OUTLETS);
  const [wpBaseUrl, setWpBaseUrl] = useState("https://palooda.com");
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [syncMessage, setSyncMessage] = useState("Connecting to palooda.com...");

  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<string>("All");
  const [egglessOnly, setEgglessOnly] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // Hydrate saved cart & wishlist from localStorage so /, /menu, and /wishlist stay synced
  useEffect(() => {
    const loadSavedState = () => {
      try {
        const savedCart = localStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) {
          const parsedCart = JSON.parse(savedCart);
          if (parsedCart && typeof parsedCart === "object") {
            setCart(parsedCart);
          }
        }
        const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (savedWish) {
          const parsedWish = JSON.parse(savedWish);
          if (Array.isArray(parsedWish)) {
            setWishlist(parsedWish);
          }
        }
      } catch {
        // Ignore storage parse errors
      }
    };

    loadSavedState();
    window.addEventListener("storage", loadSavedState);
    return () => window.removeEventListener("storage", loadSavedState);
  }, []);

  const buildCravingCards = useCallback(
    (apiCategories: LiveCategoryCard[], liveProducts: LiveProduct[]) => {
      const availableCats = new Set<string>();
      liveProducts.forEach((p) => {
        (p.categories?.length ? p.categories : [p.category]).forEach((c) => {
          if (c) availableCats.add(c);
        });
      });

      const findTabName = (regex: RegExp, fallbackTab: string) => {
        for (const cat of availableCats) {
          if (regex.test(cat)) return cat;
        }
        return fallbackTab;
      };

      const usedProductIds = new Set<number>();
      const pickProductPhoto = (
        matcher: (p: LiveProduct) => boolean
      ): string => {
        const found = liveProducts.find((p) => {
          const img = cleanImageUrl(p.rawImage || p.image);
          return img && !usedProductIds.has(p.id) && matcher(p);
        });
        if (found) {
          usedProductIds.add(found.id);
          return cleanImageUrl(found.rawImage || found.image);
        }
        return "";
      };

      const cakeProductImg = pickProductPhoto((p) => {
        const cats = (p.categories || [p.category]).join(" ").toLowerCase();
        return cats.includes("cake") && !cats.includes("lov");
      });

      const canProductImg = pickProductPhoto((p) => {
        const text =
          `${p.name} ${(p.categories || [p.category]).join(" ")}`.toLowerCase();
        return text.includes("lov");
      });

      const pastryProductImg = pickProductPhoto((p) => {
        const cats = (p.categories || [p.category]).join(" ").toLowerCase();
        return (
          cats.includes("choco") ||
          cats.includes("ganache") ||
          cats.includes("pastr")
        );
      });

      const findScrapedCard = (id: string, titleRegex: RegExp) =>
        apiCategories.find(
          (c) => c.id === id || titleRegex.test(c.title || "")
        );

      const scrapedCakes = findScrapedCard(
        "signature-cakes",
        /signature\s+cakes/i
      );
      const scrapedCans = findScrapedCard(
        "grab-go-cans",
        /grab\s*(&|and)\s*go/i
      );
      const scrapedPastries = findScrapedCard(
        "premium-pastries",
        /premium\s+pastries/i
      );
      const scrapedContinental = findScrapedCard(
        "continental-dishes",
        /continental\s+dishes/i
      );

      const blueprint = [
        {
          id: "signature-cakes",
          title: "Signature Cakes",
          count: scrapedCakes?.count || "Shop Cakes",
          filterKey: findTabName(/all cakes|^cakes?$/i, "All"),
          scrapedImg: scrapedCakes?.image,
          productImg: cakeProductImg,
          fallback: FALLBACK_CATEGORY_IMAGES[0],
          fbIdx: 0,
        },
        {
          id: "grab-go-cans",
          title: "Grab & Go Cans",
          count: scrapedCans?.count || "Shop Lov'u'da",
          filterKey: findTabName(/lov/i, "All"),
          scrapedImg: scrapedCans?.image,
          productImg: canProductImg,
          fallback: FALLBACK_CATEGORY_IMAGES[1],
          fbIdx: 1,
        },
        {
          id: "premium-pastries",
          title: "Premium Pastries",
          count: scrapedPastries?.count || "Learn More",
          filterKey: findTabName(/choco|pastr|ganache/i, "All"),
          scrapedImg: scrapedPastries?.image,
          productImg: pastryProductImg,
          fallback: FALLBACK_CATEGORY_IMAGES[2],
          fbIdx: 2,
        },
        {
          id: "continental-dishes",
          title: "Continental Dishes",
          count: scrapedContinental?.count || "Explore Our Menu",
          filterKey: "All",
          scrapedImg: scrapedContinental?.image,
          productImg: "",
          fallback: FALLBACK_CATEGORY_IMAGES[3],
          fbIdx: 3,
        },
      ];

      return blueprint.map((card) => {
        const sources = expandImageCandidates(
          card.scrapedImg,
          card.productImg,
          card.fallback,
          "product",
          card.fbIdx
        );
        return {
          id: card.id,
          title: card.title,
          count: card.count,
          filterKey: card.filterKey,
          image: sources[0] || card.fallback,
          backupImage: card.fallback,
          sources,
        };
      });
    },
    []
  );

  // Connects ONLY the right-side hero image to palooda.com's Lov'u'da banner / product photo
  const resolveHeroImageFromWp = useCallback(
    async (
      base: string,
      apiHero: { bannerImage?: string; rawBannerImage?: string } | undefined,
      liveProducts: LiveProduct[]
    ) => {
      const cheesyCan =
        liveProducts.find((p) =>
          p.name.toLowerCase().includes("cheesybisco")
        ) ||
        liveProducts.find((p) => p.name.toLowerCase().includes("lov"));

      const canPhoto = cleanImageUrl(cheesyCan?.rawImage || cheesyCan?.image);
      let bannerPhoto = cleanImageUrl(
        apiHero?.bannerImage || apiHero?.rawBannerImage
      );

      if (!bannerPhoto) {
        try {
          const mediaRes = await fetch(
            `${base}/wp-json/wp/v2/media?per_page=30`,
            { cache: "no-store" }
          );
          if (mediaRes.ok) {
            const media = (await mediaRes.json()) as WPMediaItem[];
            const wideBanner = media.find((m) => {
              const text = `${m.slug || ""} ${
                m.title?.rendered || ""
              } ${m.source_url || ""}`.toLowerCase();
              const w = m.media_details?.width || 0;
              const h = m.media_details?.height || 1;
              return (
                (text.includes("lov") ||
                  text.includes("banner") ||
                  text.includes("hero") ||
                  text.includes("can")) &&
                w >= h
              );
            });
            if (wideBanner?.source_url) {
              bannerPhoto = cleanImageUrl(wideBanner.source_url);
            }
          }
        } catch {
          // Ignore media lookup error; WooCommerce product photo handles backup
        }
      }

      setHeroImage(bannerPhoto || canPhoto);
      setHeroBackupImage(canPhoto);
    },
    []
  );

  const syncCatalog = useCallback(async () => {
    setLoading(true);
    setSyncMessage("Syncing live menu & stores from palooda.com...");

    try {
      const res = await fetch(`/api/catalog?limit=100&t=${Date.now()}`, {
        cache: "no-store",
      });

      if (res.ok) {
        const data = await res.json();
        const resolvedBase = data.baseUrl || "https://palooda.com";
        setWpBaseUrl(resolvedBase);

        if (Array.isArray(data.outlets) && data.outlets.length > 0) {
          setOutlets(data.outlets);
        }

        if (Array.isArray(data.products) && data.products.length > 0) {
          const normalizedProducts: LiveProduct[] = data.products.map(
            (p: LiveProduct) => ({
              ...p,
              image: cleanImageUrl(p.image) || FALLBACK_PRODUCT_IMAGE,
              rawImage: cleanImageUrl(p.rawImage || p.image),
            })
          );

          setProducts(normalizedProducts);
          setCategoryCards(
            buildCravingCards(
              Array.isArray(data.categories) ? data.categories : [],
              normalizedProducts
            )
          );
          await resolveHeroImageFromWp(
            resolvedBase,
            data.hero,
            normalizedProducts
          );

          setIsLive(true);
          setSyncMessage(
            `Live from palooda.com · ${normalizedProducts.length} products`
          );
          setLoading(false);
          return;
        }
      }

      const directRes = await fetch(
        "https://palooda.com/wp-json/wc/store/v1/products?per_page=80",
        { cache: "no-store" }
      );

      if (directRes.ok) {
        const raw = await directRes.json();
        if (Array.isArray(raw) && raw.length > 0) {
          const mapped: LiveProduct[] = raw.map(
            (item: Record<string, unknown>) => {
              const prices = item.prices as
                | {
                    currency_minor_unit?: number;
                    price?: string;
                    regular_price?: string;
                  }
                | undefined;
              const minor = prices?.currency_minor_unit ?? 2;
              const rawPrice = Number(
                prices?.price || prices?.regular_price || 0
              );
              const catNames = Array.isArray(item.categories)
                ? (item.categories as { name: string }[]).map((c) => c.name)
                : [];
              const desc = stripHtml(
                String(item.short_description || item.description || "")
              );
              const imgs = item.images as { src?: string }[] | undefined;
              const rawImg = cleanImageUrl(imgs?.[0]?.src);

              return {
                id: Number(item.id),
                name: stripHtml(String(item.name || "")),
                subtitle:
                  desc || "Freshly prepared daily at Palooda Dessert Club",
                category: catNames[0] || "Desserts",
                categories: catNames,
                weight: "Fresh Pack",
                price: Math.round(rawPrice / Math.pow(10, minor)),
                eggless: !`${item.name} ${desc}`
                  .toLowerCase()
                  .includes("contains egg"),
                tag: item.on_sale ? "Special" : undefined,
                rawImage: rawImg,
                image: rawImg || FALLBACK_PRODUCT_IMAGE,
                permalink: String(item.permalink || ""),
              };
            }
          );

          setProducts(mapped);
          setCategoryCards(buildCravingCards([], mapped));
          await resolveHeroImageFromWp("https://palooda.com", undefined, mapped);
          setIsLive(true);
          setSyncMessage(`Live from palooda.com · ${mapped.length} products`);
          setLoading(false);
          return;
        }
      }

      throw new Error("API route not configured or blocked by CORS");
    } catch {
      setProducts(PRODUCTS);
      setCategoryCards(DEFAULT_CRAVING_CARDS);
      setOutlets(DEFAULT_FIVE_OUTLETS);
      setIsLive(false);
      setSyncMessage("Showing local preview menu");
    } finally {
      setLoading(false);
    }
  }, [buildCravingCards, resolveHeroImageFromWp]);

  useEffect(() => {
    syncCatalog();
  }, [syncCatalog]);

  const heroImageSources = useMemo(
    () =>
      expandImageCandidates(
        heroImage,
        heroBackupImage,
        FALLBACK_HERO_IMAGE,
        "product",
        1
      ),
    [heroImage, heroBackupImage]
  );

  const filterTabs = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      const list = p.categories?.length ? p.categories : [p.category];
      list.forEach((c) => {
        if (c) counts.set(c, (counts.get(c) || 0) + 1);
      });
    });

    const sorted = Array.from(counts.entries())
      .sort((a, b) => {
        const aLov = a[0].toLowerCase().includes("lov");
        const bLov = b[0].toLowerCase().includes("lov");
        if (aLov && !bLov) return -1;
        if (!aLov && bLov) return 1;
        return b[1] - a[1];
      })
      .map(([name]) => name);

    return ["All", ...sorted.slice(0, 6)];
  }, [products]);

  const updateCartQty = useCallback((product: LiveProduct, delta: number) => {
    setCart((prev) => {
      const next = (prev[product.id]?.qty || 0) + delta;
      let updated: Record<number, CartEntry>;
      if (next <= 0) {
        updated = { ...prev };
        delete updated[product.id];
      } else {
        updated = { ...prev, [product.id]: { product, qty: next } };
      }
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage write errors
      }
      return updated;
    });
  }, []);

  const toggleWishlist = useCallback((id: number) => {
    setWishlist((prev) => {
      const updated = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage write errors
      }
      return updated;
    });
  }, []);

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((sum, entry) => sum + entry.qty, 0);
  const cartTotal = cartItems.reduce(
    (sum, entry) => sum + entry.qty * entry.product.price,
    0
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    if (value.trim().length > 0) {
      setActiveTab("All");
    }
  }, []);

  const isSearching = searchQuery.trim().length > 0;

  const filteredProducts = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    const queryTokens = trimmed ? trimmed.split(/\s+/) : [];

    return products.filter((p) => {
      const allCats = p.categories?.length ? p.categories : [p.category];
      const matchesTab =
        queryTokens.length > 0 ||
        activeTab === "All" ||
        allCats.some((c) => c.toLowerCase().includes(activeTab.toLowerCase())) ||
        p.name.toLowerCase().includes(activeTab.toLowerCase());

      const matchesDiet = !egglessOnly || p.eggless;

      const searchableText = [
        p.name,
        p.subtitle,
        p.category,
        ...allCats,
        p.weight,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        queryTokens.length === 0 ||
        queryTokens.every((token) => searchableText.includes(token));

      return matchesTab && matchesDiet && matchesSearch;
    });
  }, [products, activeTab, egglessOnly, searchQuery]);

  const handleCheckout = () => {
    if (cartItems.length === 0) return;
    const first = cartItems[0];
    window.location.href = `${wpBaseUrl}/checkout/?add-to-cart=${first.product.id}&quantity=${first.qty}`;
  };

  function onResetSearch() {
    setSearchQuery("");
  }

  const renderProductCard = (product: LiveProduct, idx: number) => {
    const qty = cart[product.id]?.qty || 0;
    const liked = wishlist.includes(product.id);
    const productSources = expandImageCandidates(
      product.image,
      product.rawImage,
      FALLBACK_PRODUCT_IMAGE,
      "product",
      idx
    );

    return (
      <div
        key={product.id}
        className="group bg-white rounded-xl border border-[#ebe5dd] hover:border-[#cfc4b6] overflow-hidden flex flex-col justify-between transition"
      >
        <div>
          <div className="relative aspect-square bg-[#f2ede6] overflow-hidden">
            <SmartImage
              sources={productSources}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-103 transition duration-500"
            />
            {product.tag && (
              <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm text-[#181310] text-[11px] font-bold px-2.5 py-1 rounded-md border border-[#e6ddd2]">
                {product.tag}
              </span>
            )}
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center text-[#3d342e] transition"
            >
              <Heart
                className={`w-4 h-4 ${
                  liked ? "fill-[#c93b2b] text-[#c93b2b]" : ""
                }`}
              />
            </button>
          </div>

          <div className="p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#786c61]">
              <span className="truncate pr-2">
                {product.category} · {product.weight}
              </span>
              <DietaryIndicator eggless={product.eggless} />
            </div>

            <h3 className="text-[15px] font-bold text-[#181310] leading-snug">
              {product.permalink ? (
                <a
                  href={product.permalink}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#a35229] transition"
                >
                  {product.name}
                </a>
              ) : (
                product.name
              )}
            </h3>

            <p className="text-xs text-[#6e6359] line-clamp-2 leading-relaxed">
              {product.subtitle}
            </p>
          </div>
        </div>

        <div className="px-4 pb-4 pt-3 mt-1 border-t border-[#f2ede7] flex items-center justify-between">
          <span className="text-base font-extrabold text-[#181310] tabular-nums">
            ₹{product.price.toLocaleString("en-IN")}
          </span>

          {qty > 0 ? (
            <div className="inline-flex items-center gap-3 bg-[#181310] text-white text-xs font-bold px-3 py-2 rounded-lg tabular-nums">
              <button
                type="button"
                onClick={() => updateCartQty(product, -1)}
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span>{qty}</span>
              <button
                type="button"
                onClick={() => updateCartQty(product, 1)}
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => updateCartQty(product, 1)}
              className="bg-[#f5efe8] hover:bg-[#181310] text-[#181310] hover:text-white text-xs font-bold px-4 py-2 rounded-lg transition"
            >
              + Add
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#181310]">
      <Header
        cartCount={cartCount}
        cartTotal={cartTotal}
        wishlistCount={wishlist.length}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onOpenCart={() => setCartDrawerOpen(true)}
        products={products}
        onQuickAdd={(item) => {
          const matched = products.find((p) => p.id === item.id);
          if (matched) updateCartQty(matched, 1);
        }}
      />

      <main className="flex-1">
        {/* Instant Top Search Results Band (Appears immediately when typing in Header) */}
        {isSearching && (
          <section className="bg-[#faf8f5] border-b border-[#ebe5dd] py-10">
            <div className="max-w-7xl mx-auto px-4 md:px-10">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-[#f3ece2] text-[#a35229] flex items-center justify-center shrink-0">
                    <Search className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-lg md:text-xl font-bold text-[#181310]">
                      Search results for &ldquo;{searchQuery.trim()}&rdquo;
                    </h2>
                    <p className="text-xs text-[#6e6359]">
                      {filteredProducts.length}{" "}
                      {filteredProducts.length === 1 ? "item" : "items"} found
                      across your menu
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEgglessOnly((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
                      egglessOnly
                        ? "bg-[#eef7f1] border-[#1f7a3f] text-[#185e31]"
                        : "bg-white border-[#e3dcd3] text-[#4a413a] hover:border-[#b5a899]"
                    }`}
                  >
                    <DietaryIndicator eggless={true} />
                    <span>Eggless Only</span>
                  </button>

                  <button
                    type="button"
                    onClick={onResetSearch}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-white border border-[#e3dcd3] text-[#181310] hover:border-[#a35229] transition"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear Search</span>
                  </button>
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white border border-[#ebe5dd] rounded-xl p-10 text-center space-y-2">
                  <p className="text-sm font-semibold text-[#181310]">
                    No desserts matched &ldquo;{searchQuery.trim()}&rdquo;
                  </p>
                  <p className="text-xs text-[#6e6359]">
                    Try searching for &ldquo;Lov u da&rdquo;, &ldquo;Choco&rdquo;,
                    &ldquo;Vancho&rdquo;, or &ldquo;Butterscotch&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEgglessOnly(false);
                      onResetSearch();
                    }}
                    className="pt-1 text-xs font-bold text-[#a35229] underline"
                  >
                    Clear search &amp; show all items
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {filteredProducts.map((product, idx) =>
                    renderProductCard(product, idx)
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 1. Editorial Hero Band (Original Text Kept — Image Connected to palooda.com) */}
        <section className="bg-[#f8f3ec] border-b border-[#ebe3d8]">
          <div className="max-w-7xl mx-auto px-4 md:px-10 py-10 md:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-[2px] bg-[#a35229]" />
                  <p className="text-xs uppercase tracking-[0.16em] text-[#a35229] font-extrabold">
                    LOV&apos;U&apos;DA • GRAB-AND-GO SERIES
                  </p>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold leading-[1.06] tracking-[-0.03em]">
                  <span className="block text-[#181310]">Small Can,</span>
                  <span className="block text-[#a35229] mt-1">
                    Big Indulgence.
                  </span>
                </h1>

                <p className="text-sm sm:text-base text-[#5c5249] max-w-lg leading-relaxed">
                  Three tiers of soaked sponge, Belgian couverture ganache, and
                  fresh dairy cream sealed inside pull-tab cans. Chilled in our
                  kitchens so you can spoon straight from the fridge.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <Link
                    href="/menu"
                    className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-sm font-semibold px-6 py-3.5 rounded-lg transition"
                  >
                    <span>Shop Cake Cans</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href="#outlets"
                    className="inline-flex items-center gap-2 bg-white hover:bg-[#efe8de] text-[#181310] border border-[#dcd2c5] text-sm font-semibold px-6 py-3.5 rounded-lg transition"
                  >
                    <span>Find an Outlet</span>
                  </a>
                </div>

                <div className="pt-6 border-t border-[#e5dccf] grid grid-cols-3 gap-4 max-w-md">
                  <div>
                    <p className="text-base font-extrabold text-[#181310]">
                      Fresh Daily
                    </p>
                    <p className="text-xs text-[#6e6359]">
                      10 AM &amp; 4 PM batches
                    </p>
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-[#181310]">
                      Zero Premix
                    </p>
                    <p className="text-xs text-[#6e6359]">
                      Pure dairy &amp; cocoa
                    </p>
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-[#181310]">
                      13 Outlets
                    </p>
                    <p className="text-xs text-[#6e6359]">Across Kerala</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#eae0d3] border border-[#e3d8c8]">
                  <SmartImage
                    sources={heroImageSources}
                    alt="Lov'u'da Grab-and-Go Dessert Cans"
                    className="w-full h-full object-cover object-right"
                  />
                  <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur-sm px-4 py-2.5 rounded-lg border border-[#e6ddd2] flex items-center gap-3">
                    <DietaryIndicator eggless={true} />
                    <div className="text-xs">
                      <p className="font-bold text-[#181310]">
                        100% Eggless Options Available
                      </p>
                      <p className="text-[#6e6359]">
                        Starting at ₹199 · Stays fresh 5 days chilled
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. What Are You Craving? */}
        <section
          id="categories"
          className="max-w-7xl mx-auto px-4 md:px-10 py-14 md:py-16"
        >
          <div className="flex items-end justify-between mb-7">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-[-0.02em] text-[#181310]">
                What are you craving?
              </h2>
              <p className="text-sm text-[#6e6359] mt-1">
                Handcrafted daily across our central patisserie kitchens
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            {categoryCards.map((item, idx) => {
              const fallbackUrl =
                FALLBACK_CATEGORY_IMAGES[idx % FALLBACK_CATEGORY_IMAGES.length];
              const candidateList =
                item.sources && item.sources.length > 0
                  ? item.sources
                  : expandImageCandidates(
                      item.image,
                      item.backupImage,
                      fallbackUrl,
                      "product",
                      idx
                    );

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveTab(item.filterKey);
                    document
                      .getElementById("menu")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="group text-left block focus:outline-none"
                >
                  <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-[#efe8de] border border-[#ebe5dd]">
                    <SmartImage
                      sources={candidateList}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 text-white flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-white/80">
                          {item.count}
                        </p>
                        <h3 className="text-base md:text-lg font-bold tracking-[-0.01em] leading-snug">
                          {item.title}
                        </h3>
                      </div>
                      <span className="w-8 h-8 rounded-full bg-white/95 text-[#181310] flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Best Sellers & New Arrivals */}
        <section
          id="menu"
          className="bg-[#faf8f5] border-y border-[#ebe5dd] py-14 md:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 md:px-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
              <div>
                <div className="inline-flex items-center gap-2 mb-2 px-3 py-1 rounded-full bg-white border border-[#e6dfd5] text-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      loading
                        ? "bg-[#d97706] animate-pulse"
                        : isLive
                        ? "bg-[#1f7a3f]"
                        : "bg-[#b45309]"
                    }`}
                  />
                  <span className="font-medium text-[#5c5249]">
                    {syncMessage}
                  </span>
                  <button
                    type="button"
                    onClick={syncCatalog}
                    className="inline-flex items-center gap-1 font-bold text-[#a35229] hover:underline ml-1"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${loading ? "animate-spin" : ""}`}
                    />
                    <span>Sync</span>
                  </button>
                </div>

                <h2 className="text-2xl md:text-3xl font-bold tracking-[-0.02em] text-[#181310]">
                  New Arrivals &amp; Best Sellers
                </h2>
                <p className="text-sm text-[#6e6359] mt-1">
                  {searchQuery
                    ? `Filtered by "${searchQuery}"`
                    : "Prepared in small batches for same-day delivery"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {filterTabs.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setActiveTab(tab);
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                      activeTab === tab && !isSearching
                        ? "bg-[#181310] text-white"
                        : "bg-white text-[#4a413a] border border-[#e3dcd3] hover:border-[#b5a899]"
                    }`}
                  >
                    {tab}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setEgglessOnly((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
                    egglessOnly
                      ? "bg-[#eef7f1] border-[#1f7a3f] text-[#185e31]"
                      : "bg-white border-[#e3dcd3] text-[#4a413a] hover:border-[#b5a899]"
                  }`}
                >
                  <DietaryIndicator eggless={true} />
                  <span>Eggless Only</span>
                </button>

                <Link
                  href="/wishlist"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
                    wishlist.length > 0
                      ? "bg-[#fdf3f1] border-[#e4b8b2] text-[#9e2a1c] hover:border-[#c93b2b]"
                      : "bg-white border-[#e3dcd3] text-[#4a413a] hover:border-[#b5a899]"
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      wishlist.length > 0
                        ? "fill-[#c93b2b] text-[#c93b2b]"
                        : "text-[#786c61]"
                    }`}
                  />
                  <span>Wishlist ({wishlist.length})</span>
                </Link>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="bg-white rounded-xl border border-[#ebe5dd] overflow-hidden animate-pulse"
                  >
                    <div className="aspect-square bg-[#efe9e1]" />
                    <div className="p-4 space-y-2.5">
                      <div className="h-3 w-24 bg-[#efe9e1] rounded" />
                      <div className="h-4 w-3/4 bg-[#e6dfd5] rounded" />
                      <div className="h-3 w-full bg-[#efe9e1] rounded" />
                      <div className="pt-3 flex justify-between items-center">
                        <div className="h-5 w-16 bg-[#e6dfd5] rounded" />
                        <div className="h-8 w-16 bg-[#efe9e1] rounded-lg" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-white border border-[#ebe5dd] rounded-xl p-12 text-center">
                <p className="text-sm text-[#6e6359]">
                  No desserts matched your current filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("All");
                    setEgglessOnly(false);
                    onResetSearch();
                  }}
                  className="mt-3 text-xs font-bold text-[#a35229] underline"
                >
                  Reset all filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {filteredProducts.map((product, idx) =>
                    renderProductCard(product, idx)
                  )}
                </div>

                <div className="mt-10 flex justify-center">
                  <Link
                    href="/menu"
                    className="inline-flex items-center gap-2 rounded-full border border-[#dcd2c5] bg-white px-7 py-3 text-xs font-bold text-[#181310] shadow-2xs transition hover:border-[#181310] hover:bg-[#181310] hover:text-white"
                  >
                    <span>
                      View All {products.length} Desserts in Menu
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>

        {/* 4. Our Kitchen Standard & Heritage */}
        <section
          id="standard"
          className="max-w-7xl mx-auto px-4 md:px-10 py-16 md:py-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[16/11] rounded-2xl overflow-hidden bg-[#efe8de] border border-[#e6ddd2]">
                <img
                  src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=85"
                  alt="Palooda Dessert Lounge Interior"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs uppercase tracking-[0.16em] text-[#a35229] font-extrabold">
                SINCE 2012 • MALABAR TO KOCHI
              </p>

              <h2 className="text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310] leading-[1.12]">
                Real dairy cream and couverture chocolate — never cake premixes.
              </h2>

              <p className="text-sm sm:text-base text-[#5c5249] leading-relaxed">
                What started as a neighbourhood falooda and dessert parlour in
                North Kerala has grown into 13 experience centers. Every sponge,
                fruit compote, and tender coconut reduction is still made from
                scratch each morning.
              </p>

              <div className="grid grid-cols-3 gap-6 pt-4 border-t border-[#ebe5dd]">
                <div>
                  <p className="text-2xl md:text-3xl font-extrabold text-[#181310] tabular-nums">
                    1.4M+
                  </p>
                  <p className="text-xs text-[#6e6359] mt-1">
                    Customers served
                  </p>
                </div>
                <div>
                  <p className="text-2xl md:text-3xl font-extrabold text-[#181310] tabular-nums">
                    13
                  </p>
                  <p className="text-xs text-[#6e6359] mt-1">Kerala outlets</p>
                </div>
                <div>
                  <p className="text-2xl md:text-3xl font-extrabold text-[#181310] tabular-nums">
                    50K+
                  </p>
                  <p className="text-xs text-[#6e6359] mt-1">
                    Instagram community
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Palooda Experience Centers (5 Horizontal Cards — Hover Only CTA) */}
        <section
          id="outlets"
          className="bg-white border-t border-[#ebe5dd] py-14"
        >
          <div className="max-w-7xl mx-auto px-4 md:px-10">
            <div className="flex items-center justify-between mb-6">
              <h2
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                className="text-2xl md:text-[30px] font-normal text-[#181310] tracking-tight"
              >
                Palooda Experience Centers
              </h2>
              <Link
                href="/outlets"
                className="text-xs md:text-sm font-medium text-[#6e6359] hover:text-[#181310] transition"
              >
                View All
              </Link>
            </div>

            <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-4 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible">
              {outlets.slice(0, 5).map((outlet, idx) => {
                const cleanCity = outlet.city.replace(/^Palooda\s+/i, "");
                const outletSlug = cleanCity
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/(^-|-$)/g, "");
                const storeFallback =
                  outlet.backupImage ||
                  FALLBACK_STORE_IMAGES[idx % FALLBACK_STORE_IMAGES.length];
                const storeSources = expandImageCandidates(
                  outlet.image,
                  outlet.rawImage,
                  storeFallback,
                  "store",
                  idx
                );

                return (
                  <div
                    key={outlet.city}
                    className="group relative min-w-[220px] lg:min-w-0 h-44 xl:h-48 rounded-2xl overflow-hidden bg-[#181310] text-white flex flex-col items-center justify-center text-center p-4"
                  >
                    <SmartImage
                      sources={storeSources}
                      alt={`Palooda ${cleanCity}`}
                      className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-black/45 group-hover:bg-black/60 transition" />

                    <div className="relative z-10 flex flex-col items-center">
                      <h3
                        style={{
                          fontFamily: "Georgia, 'Times New Roman', serif",
                        }}
                        className="text-xl xl:text-2xl font-normal tracking-tight text-white"
                      >
                        {cleanCity}
                      </h3>

                      <p className="text-[11px] text-white/80 mt-1 leading-snug">
                        {outlet.since || "Open Daily"}
                        <span className="block text-white/95 font-medium">
                          {outlet.hours}
                        </span>
                      </p>

                      <Link
                        href={`/outlets?outlet=${encodeURIComponent(
                          outletSlug
                        )}#all-outlets-grid`}
                        className="mt-0 max-h-0 py-0 opacity-0 overflow-hidden group-hover:mt-2.5 group-hover:max-h-10 group-hover:py-1.5 group-hover:opacity-100 bg-[#eab665] hover:bg-[#dfa44d] text-[#181310] text-[10px] font-bold px-3.5 rounded-full transition-all duration-300"
                      >
                        Book A Table / Pickup
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Slide-Out Bag Drawer */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between">
            <div className="px-6 py-5 border-b border-[#ebe5dd] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#181310]">
                Your Bag ({cartCount})
              </h3>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close bag"
                className="p-1.5 text-[#6e6359] hover:text-[#181310]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cartCount === 0 ? (
                <div className="text-center py-16 space-y-2">
                  <p className="text-sm font-semibold text-[#181310]">
                    Your bag is currently empty
                  </p>
                  <p className="text-xs text-[#6e6359]">
                    Add a chilled Lov&apos;u&apos;da cake can or signature cake
                    from the menu.
                  </p>
                </div>
              ) : (
                cartItems.map(({ product: item, qty }, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3.5 p-3 rounded-xl border border-[#ebe5dd]"
                  >
                    <SmartImage
                      sources={expandImageCandidates(
                        item.image,
                        item.rawImage,
                        FALLBACK_PRODUCT_IMAGE,
                        "product",
                        idx
                      )}
                      alt={item.name}
                      className="w-16 h-16 rounded-lg object-cover shrink-0 bg-[#f4efe9]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <DietaryIndicator eggless={item.eggless} />
                        <h4 className="text-xs font-bold text-[#181310] truncate">
                          {item.name}
                        </h4>
                      </div>
                      <p className="text-xs text-[#6e6359] mt-0.5 tabular-nums">
                        ₹{item.price} × {qty}
                      </p>
                      <div className="inline-flex items-center gap-2.5 mt-2 bg-[#f7f4f0] px-2.5 py-1 rounded-md text-xs font-bold tabular-nums">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item, -1)}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span>{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item, 1)}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs font-extrabold text-[#181310] tabular-nums">
                      ₹{(item.price * qty).toLocaleString("en-IN")}
                    </p>
                  </div>
                ))
              )}
            </div>

            {cartCount > 0 && (
              <div className="p-6 border-t border-[#ebe5dd] bg-[#faf8f5] space-y-3.5">
                <p className="text-xs text-[#5c5249]">
                  {cartTotal >= 500
                    ? "Complimentary chilled delivery unlocked."
                    : `Add ₹${500 - cartTotal} more for free chilled delivery.`}
                </p>
                <div className="flex items-center justify-between text-sm font-extrabold text-[#181310] tabular-nums">
                  <span>Subtotal</span>
                  <span>₹{cartTotal.toLocaleString("en-IN")}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-3.5 rounded-lg transition"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}