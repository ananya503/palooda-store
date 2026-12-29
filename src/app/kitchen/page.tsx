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
  ChevronRight,
  Clock,
  ExternalLink,
  Flame,
  Heart,
  Leaf,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  ThermometerSnowflake,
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

interface CartEntry {
  product: LiveProduct;
  qty: number;
}

interface KitchenStoreMeta {
  backendUrl: string;
  adminProfileUrl: string;
  siteName: string;
  bio: string;
  profileName: string;
  connected: boolean;
}

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";

const DEFAULT_STORE_META: KitchenStoreMeta = {
  backendUrl: "https://palooda.com",
  adminProfileUrl: "https://palooda.com/wp-admin/profile.php",
  siteName: "PALOODA",
  bio: "Every celebration gateau, fruit compote, tender coconut reduction, and chilled Lov'u'da cake can begins from raw dairy, unbleached flour, and tempered chocolate each morning across our Kerala patisserie kitchens.",
  profileName: "",
  connected: false,
};

const FALLBACK_PRODUCT_IMAGE =
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=80";

const SAFE_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <rect width="800" height="800" fill="#efe7dc"/>
      <circle cx="400" cy="360" r="110" fill="#e2d3c0"/>
      <text x="400" y="530" text-anchor="middle" font-family="sans-serif" font-size="28" font-weight="700" fill="#6e5a47">PALOODA</text>
    </svg>`
  );

const KITCHEN_PILLARS = [
  {
    title: "Zero Commercial Premixes",
    description:
      "Every vanilla, chocolate, and nut sponge is whisked from scratch using unbleached flour, farm butter, and pure cocoa — never industrial cake mixes.",
    icon: Flame,
  },
  {
    title: "Belgian Couverture & Pure Dairy",
    description:
      "We temper real couverture chocolate for silky ganaches and whip fresh dairy cream each morning for a clean, light melt on the palate.",
    icon: Sparkles,
  },
  {
    title: "Dedicated 100% Eggless Line",
    description:
      "Eggless celebration cakes and Lov'u'da cans are prepared on segregated prep tables with dedicated mixers, tins, and spatulas.",
    icon: Leaf,
  },
  {
    title: "2°C–4°C Cold-Chain Sealing",
    description:
      "Layered cakes and pull-tab dessert cans are blast-chilled immediately after assembly and dispatched in insulated 2-hour delivery boxes.",
    icon: ThermometerSnowflake,
  },
];

const BATCH_TIMELINE = [
  {
    time: "05:30 AM",
    stage: "Morning Sponge & Compote Prep",
    detail:
      "Ovens fire up across our central kitchens. Fresh tender coconut pulp, roasted nuts, fig-honey reductions, and berry compotes are simmered in small copper-bottom batches.",
  },
  {
    time: "08:00 AM",
    stage: "Couverture Ganache & Can Sealing",
    detail:
      "Three tiers of soaked sponge, ganache, and whipped dairy cream are layered by hand. Lov'u'da cans are hermetically sealed with pull-tab lids to lock in moisture.",
  },
  {
    time: "10:00 AM",
    stage: "Batch 01 Chilled Dispatch",
    detail:
      "First morning batch reaches display counters across Kannur, Kozhikode, Vatakara, Payyanur, Kanhangad, and Kochi for dine-in and same-day delivery.",
  },
  {
    time: "04:00 PM",
    stage: "Batch 02 Evening Restock",
    detail:
      "Afternoon pastry bake and fresh falooda/cake restock leaves the kitchen so evening celebrations and late-night orders taste freshly frosted.",
  },
];

const HERITAGE_MILESTONES = [
  {
    year: "2012",
    title: "North Kerala Beginnings",
    text: "Started as an artisanal neighbourhood falooda and dessert parlour focused on honest dairy ingredients.",
  },
  {
    year: "2015 – 2020",
    title: "Malabar to Kochi Expansion",
    text: "Opened signature dessert lounges in Payyanur and Kaloor, Kochi, introducing scratch-baked celebration gateaux.",
  },
  {
    year: "2022 – 2024",
    title: "Experience Centers & Vintage Cafes",
    text: "Expanded across Kannur, Vatakara, and Kanhangad with full patisserie counters and continental dining.",
  },
  {
    year: "Today",
    title: "Lov'u'da Series & 13 Outlets",
    text: "Serving 1.4M+ dessert lovers across Kerala with grab-and-go pull-tab cake cans and 2-hour chilled delivery.",
  },
];

function broadcastStorageChange() {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    window.dispatchEvent(new Event("storage"));
  }, 0);
}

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
  fallback = FALLBACK_PRODUCT_IMAGE,
  fbIndex = 0
): string[] {
  const candidates: string[] = [];

  const pushVariants = (raw?: string | null) => {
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
        // Ignore parse error
      }
    } else if (cleaned.includes("palooda.com")) {
      candidates.push(
        `/api/catalog?image=${encodeURIComponent(cleaned)}&kind=product&fb=${fbIndex}`
      );
      candidates.push(cleaned);
    } else {
      candidates.push(cleaned);
    }
  };

  pushVariants(primary);
  pushVariants(secondary);
  candidates.push(fallback);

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

export default function OurKitchenPage() {
  const [products, setProducts] = useState<LiveProduct[]>(PRODUCTS);
  const [storeMeta, setStoreMeta] =
    useState<KitchenStoreMeta>(DEFAULT_STORE_META);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // Hydrate shared cart, wishlist & cached catalog from localStorage
  useEffect(() => {
    const loadFromStorage = () => {
      try {
        const savedCart = localStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          setCart(parsed && typeof parsed === "object" ? parsed : {});
        } else {
          setCart({});
        }

        const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (savedWish) {
          const parsed = JSON.parse(savedWish);
          setWishlist(
            Array.isArray(parsed) ? parsed.map((id) => Number(id)) : []
          );
        } else {
          setWishlist([]);
        }

        const cachedCatalog = localStorage.getItem(CATALOG_CACHE_KEY);
        if (cachedCatalog) {
          const parsed = JSON.parse(cachedCatalog);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setProducts(parsed);
          }
        }
      } catch {
        // Ignore storage read errors
      }
    };

    loadFromStorage();
    window.addEventListener("storage", loadFromStorage);
    return () => window.removeEventListener("storage", loadFromStorage);
  }, []);

  // Sync WordPress / WooCommerce store & profile metadata (/api/store-meta)
  const syncStoreMeta = useCallback(async () => {
    try {
      const res = await fetch(`/api/store-meta?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === "object") {
          setStoreMeta((prev) => ({
            ...prev,
            backendUrl: data.backendUrl || prev.backendUrl,
            adminProfileUrl: data.adminProfileUrl || prev.adminProfileUrl,
            siteName: data.siteName || prev.siteName,
            profileName: data.profileName || prev.profileName,
            connected: Boolean(data.connected),
          }));
        }
      }
    } catch {
      // Keep DEFAULT_STORE_META fallback
    }
  }, []);

  const syncCatalog = useCallback(async () => {
    setLoading(true);
    syncStoreMeta();

    try {
      const res = await fetch(`/api/catalog?limit=100&t=${Date.now()}`, {
        cache: "no-store",
      });

      if (res.ok) {
        const data = await res.json();
        if (data.baseUrl) {
          setStoreMeta((prev) => ({
            ...prev,
            backendUrl: data.baseUrl,
            adminProfileUrl: `${String(data.baseUrl).replace(
              /\/+$/,
              ""
            )}/wp-admin/profile.php`,
          }));
        }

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
          setIsLive(true);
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
                weight: catNames.join(" ").toLowerCase().includes("lov")
                  ? "Cake Can"
                  : "Fresh Pack",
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
          setIsLive(true);
          setLoading(false);
          return;
        }
      }
    } catch {
      setIsLive(false);
    } finally {
      setLoading(false);
    }
  }, [syncStoreMeta]);

  useEffect(() => {
    syncCatalog();
  }, [syncCatalog]);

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
        // Ignore quota errors
      }
      broadcastStorageChange();
      return updated;
    });
  }, []);

  const toggleWishlist = useCallback((id: number) => {
    setWishlist((prev) => {
      const numId = Number(id);
      const updated = prev.includes(numId)
        ? prev.filter((item) => Number(item) !== numId)
        : [...prev, numId];
      try {
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota errors
      }
      broadcastStorageChange();
      return updated;
    });
  }, []);

  // Curate 4 signature scratch-made items from the live catalog
  const kitchenShowcaseProducts = useMemo(() => {
    if (products.length <= 4) return products;

    const picked: LiveProduct[] = [];
    const seen = new Set<number>();

    const pickMatch = (regex: RegExp) => {
      const match = products.find(
        (p) =>
          !seen.has(p.id) &&
          regex.test(`${p.name} ${p.category} ${(p.categories || []).join(" ")}`)
      );
      if (match) {
        seen.add(match.id);
        picked.push(match);
      }
    };

    pickMatch(/lov/i);
    pickMatch(/choco|belgium|ferrero|truffle/i);
    pickMatch(/coconut|honey|fig|nut/i);
    pickMatch(/biscoff|cheese|red|vanilla/i);

    for (const p of products) {
      if (picked.length >= 4) break;
      if (!seen.has(p.id)) {
        seen.add(p.id);
        picked.push(p);
      }
    }

    return picked.slice(0, 4);
  }, [products]);

  // Support instant header search filtering if shopper searches while on /kitchen
  const searchResults = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) return [];
    const tokens = trimmed.split(/\s+/);

    return products.filter((p) => {
      const haystack = [
        p.name,
        p.subtitle,
        p.category,
        ...(p.categories || []),
      ]
        .join(" ")
        .toLowerCase();
      return tokens.every((t) => haystack.includes(t));
    });
  }, [products, searchQuery]);

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((sum, entry) => sum + entry.qty, 0);
  const cartTotal = cartItems.reduce(
    (sum, entry) => sum + entry.qty * entry.product.price,
    0
  );


  const renderDessertCard = (product: LiveProduct, idx: number) => {
    const qty = cart[product.id]?.qty || 0;
    const liked = wishlist.includes(Number(product.id));
    const sources = expandImageCandidates(
      product.image,
      product.rawImage,
      FALLBACK_PRODUCT_IMAGE,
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
              sources={sources}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
            />
            {product.tag && (
              <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs text-[#181310] text-[11px] font-bold px-2.5 py-1 rounded-md border border-[#e6ddd2]">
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
              {product.name}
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
        onSearchChange={setSearchQuery}
        onOpenCart={() => setCartDrawerOpen(true)}
        products={products}
        onQuickAdd={(item) => {
          const matched = products.find((p) => p.id === item.id);
          if (matched) updateCartQty(matched, 1);
        }}
      />

      <main className="flex-1">
        {/* Instant Top Search Band if Shopper Types in Header Search */}
        {searchQuery.trim().length > 0 && (
          <section className="bg-[#faf8f5] border-b border-[#ebe5dd] py-10">
            <div className="max-w-7xl mx-auto px-4 md:px-10">
              <div className="flex items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-[#f3ece2] text-[#a35229] flex items-center justify-center shrink-0">
                    <Search className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-[#181310]">
                      Menu matches for &ldquo;{searchQuery.trim()}&rdquo;
                    </h2>
                    <p className="text-xs text-[#6e6359]">
                      {searchResults.length}{" "}
                      {searchResults.length === 1 ? "dessert" : "desserts"}{" "}
                      found
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-white border border-[#dfd6ca] text-[#181310] hover:border-[#a35229] transition"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>

              {searchResults.length === 0 ? (
                <div className="bg-white border border-[#ebe5dd] rounded-xl p-8 text-center">
                  <p className="text-sm font-semibold text-[#181310]">
                    No desserts matched &ldquo;{searchQuery.trim()}&rdquo;
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {searchResults
                    .slice(0, 4)
                    .map((item, idx) => renderDessertCard(item, idx))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 1. Editorial Hero Section */}
        <section className="bg-[#f8f3ec] border-b border-[#ebe3d8]">
          <div className="max-w-7xl mx-auto px-4 md:px-10 py-9 md:py-16">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[#786c61] mb-6"
            >
              <Link href="/" className="hover:text-[#181310] transition">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#181310]">Our Kitchen</span>
            </nav>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-[2px] bg-[#a35229]" />
                  <p className="text-xs uppercase tracking-[0.16em] text-[#a35229] font-extrabold">
                    CENTRAL PATISSERIE • SINCE 2012
                  </p>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[48px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#181310]">
                  Scratch-baked sponges &amp; couverture ganache —{" "}
                  <span className="text-[#a35229]">never cake premixes.</span>
                </h1>

                <p className="text-sm sm:text-base text-[#5c5249] leading-relaxed max-w-xl">
                  {storeMeta.bio}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <Link
                    href="/menu"
                    className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-sm font-semibold px-6 py-3.5 rounded-lg transition"
                  >
                    <span>Explore Fresh Menu</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/categories"
                    className="inline-flex items-center gap-2 bg-white hover:bg-[#efe8de] text-[#181310] border border-[#dcd2c5] text-sm font-semibold px-6 py-3.5 rounded-lg transition"
                  >
                    <span>Browse Categories</span>
                  </Link>
                </div>

                <div className="pt-6 border-t border-[#e5dccf] grid grid-cols-3 gap-4 max-w-lg">
                  <div>
                    <p className="text-lg font-extrabold text-[#181310] tabular-nums">
                      2 Batches
                    </p>
                    <p className="text-xs text-[#6e6359]">
                      10 AM &amp; 4 PM daily
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-[#181310] tabular-nums">
                      0% Premix
                    </p>
                    <p className="text-xs text-[#6e6359]">
                      100% scratch recipes
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-[#181310] tabular-nums">
                      13 Outlets
                    </p>
                    <p className="text-xs text-[#6e6359]">
                      Malabar to Ernakulam
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative aspect-[16/11] rounded-2xl overflow-hidden bg-[#eae0d3] border border-[#e3d8c8]">
                  <img
                    src="https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=85"
                    alt="Pastry chefs tempering chocolate and layering cakes in the Palooda kitchen"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-4 left-4 right-4 sm:right-auto bg-white/95 backdrop-blur-xs px-4 py-3 rounded-xl border border-[#e6ddd2] flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-[#eef7f1] text-[#1f7a3f] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                    <div className="text-xs">
                      <p className="font-bold text-[#181310]">
                        FSSAI Certified Central Kitchens
                      </p>
                      <p className="text-[#6e6359]">
                        Segregated 100% eggless baking &amp; cold-room assembly
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Four Kitchen Standards */}
        <section className="bg-white py-14 md:py-20 border-b border-[#ebe5dd]">
          <div className="max-w-7xl mx-auto px-4 md:px-10">
            <div className="max-w-2xl mb-10">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#a35229] font-extrabold">
                INGREDIENT &amp; CRAFT PHILOSOPHY
              </p>
              <h2 className="text-2xl md:text-3xl font-extrabold tracking-[-0.02em] text-[#181310] mt-1.5">
                Four rules we never compromise on
              </h2>
              <p className="text-sm text-[#6e6359] mt-2 leading-relaxed">
                Shortcuts show up immediately in cream texture and sponge crumb.
                Here is how our pastry teams keep every slice consistent across
                all 13 outlets.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {KITCHEN_PILLARS.map((pillar) => {
                const IconComponent = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="bg-[#faf8f5] rounded-2xl border border-[#ebe5dd] p-6 space-y-3.5 flex flex-col justify-between"
                  >
                    <div className="space-y-3.5">
                      <span className="w-10 h-10 rounded-xl bg-white border border-[#e6dfd5] text-[#a35229] flex items-center justify-center">
                        <IconComponent className="w-5 h-5" />
                      </span>
                      <h3 className="text-base font-extrabold text-[#181310] leading-snug">
                        {pillar.title}
                      </h3>
                      <p className="text-xs text-[#5c5249] leading-relaxed">
                        {pillar.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. Daily Baking & Cold-Chain Schedule */}
        <section className="bg-[#faf8f5] py-14 md:py-20 border-b border-[#ebe5dd]">
          <div className="max-w-7xl mx-auto px-4 md:px-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#786c61] font-extrabold">
                  DAILY PRODUCTION RHYTHM
                </p>
                <h2 className="text-2xl md:text-3xl font-extrabold tracking-[-0.02em] text-[#181310] mt-1.5">
                  How a Palooda dessert reaches your table
                </h2>
              </div>
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#e6dfd5] text-xs font-semibold text-[#4a413a] self-start md:self-auto">
                <Clock className="w-3.5 h-3.5 text-[#a35229]" />
                <span>Chilled 5-day shelf life on sealed Lov&apos;u&apos;da cans</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {BATCH_TIMELINE.map((step, index) => (
                <div
                  key={step.time}
                  className="bg-white rounded-2xl border border-[#ebe5dd] p-6 space-y-3 relative"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#a35229] bg-[#f8f3ec] px-3 py-1 rounded-md border border-[#ebe0d1]">
                      {step.time}
                    </span>
                    <span className="text-xs font-bold text-[#b3a698] tabular-nums">
                      0{index + 1}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-[#181310] pt-1">
                    {step.stage}
                  </h3>

                  <p className="text-xs text-[#5c5249] leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Malabar Heritage & Story (2012 – Today) */}
        <section className="bg-white py-14 md:py-20 border-b border-[#ebe5dd]">
          <div className="max-w-7xl mx-auto px-4 md:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-5 space-y-5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#a35229] font-extrabold">
                  OUR STORY • MALABAR TO KOCHI
                </p>
                <h2 className="text-2xl md:text-3xl font-extrabold tracking-[-0.02em] text-[#181310] leading-tight">
                  From a North Kerala falooda parlour to 13 dessert lounges.
                </h2>
                <p className="text-sm text-[#5c5249] leading-relaxed">
                  Palooda began in 2012 with signature royal faloodas, fresh
                  fruit ice creams, and house-made syrups. As regulars asked for
                  celebration cakes built with that same dairy richness, our
                  kitchens evolved into full-scale patisseries crafting
                  Belgian chocolate gateaux, Arabian dry-fruit cakes, and our
                  trademark pull-tab cake cans.
                </p>

                <div className="grid grid-cols-3 gap-5 pt-4 border-t border-[#ebe5dd]">
                  <div>
                    <p className="text-2xl font-extrabold text-[#181310] tabular-nums">
                      1.4M+
                    </p>
                    <p className="text-xs text-[#6e6359] mt-0.5">
                      Guests served
                    </p>
                  </div>
                  <div>
                    <p className="text-2xl font-extrabold text-[#181310] tabular-nums">
                      50K+
                    </p>
                    <p className="text-xs text-[#6e6359] mt-0.5">
                      Dessert club community
                    </p>
                  </div>
                  <div>
                    <p className="text-2xl font-extrabold text-[#181310] tabular-nums">
                      2 Hrs
                    </p>
                    <p className="text-xs text-[#6e6359] mt-0.5">
                      Chilled city delivery
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {HERITAGE_MILESTONES.map((item) => (
                  <div
                    key={item.year}
                    className="bg-[#faf8f5] rounded-2xl border border-[#ebe5dd] p-5 space-y-2"
                  >
                    <span className="text-xs font-extrabold text-[#a35229] tracking-wide">
                      {item.year}
                    </span>
                    <h3 className="text-sm font-bold text-[#181310]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#5c5249] leading-relaxed">
                      {item.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. Fresh From Today's Batch (Connected to Live palooda.com Products) */}
        <section
          id="menu"
          className="bg-[#faf8f5] py-14 md:py-16 scroll-mt-24"
        >
          <div className="max-w-7xl mx-auto px-4 md:px-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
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
                    {isLive
                      ? "Synced live with palooda.com kitchen menu"
                      : "Freshly prepared kitchen signatures"}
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
                  <span className="text-[#d6ccc0]">|</span>
                  <a
                    href={storeMeta.adminProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#5c5249] hover:text-[#a35229] transition"
                  >
                    <span>WP Profile</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <h2 className="text-2xl md:text-3xl font-extrabold tracking-[-0.02em] text-[#181310]">
                  Fresh From Today&apos;s Kitchen Batch
                </h2>
              </div>

              <Link
                href="/menu"
                className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition self-start sm:self-auto"
              >
                <span>Shop Full Menu</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {kitchenShowcaseProducts.map((product, idx) =>
                renderDessertCard(product, idx)
              )}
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
                    Add a scratch-baked cake or chilled Lov&apos;u&apos;da can
                    from today&apos;s batch.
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
                <Link
                  href="/checkout"
                  onClick={() => setCartDrawerOpen(false)}
                  className="w-full inline-flex items-center justify-center bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-3.5 rounded-lg transition"
                >
                  Proceed to Checkout
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}