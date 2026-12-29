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
  Heart,
  Minus,
  Plus,
  RefreshCw,
  Search,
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

interface LiveCategoryCard {
  id: string;
  title: string;
  count: string;
  filterKey: string;
  image: string;
  backupImage?: string;
  sources?: string[];
}

interface DerivedCategoryGroup {
  name: string;
  slug: string;
  itemCount: number;
  egglessCount: number;
  minPrice: number;
  sampleNames: string[];
  coverImage: string;
  rawCoverImage?: string;
  products: LiveProduct[];
}

interface CartEntry {
  product: LiveProduct;
  qty: number;
}

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";

const FALLBACK_CATEGORY_IMAGES = [
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1550617931-e17a7b70dce2?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
];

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

const DEFAULT_SPOTLIGHT_COLLECTIONS: LiveCategoryCard[] = [
  {
    id: "signature-cakes",
    title: "Signature Cakes",
    count: "Celebration & Layered",
    filterKey: "All Cakes",
    image: FALLBACK_CATEGORY_IMAGES[0],
    sources: [FALLBACK_CATEGORY_IMAGES[0]],
  },
  {
    id: "grab-go-cans",
    title: "Grab & Go Cans",
    count: "Lov'u'da Pull-Tab Series",
    filterKey: "Lov u da",
    image: FALLBACK_CATEGORY_IMAGES[1],
    sources: [FALLBACK_CATEGORY_IMAGES[1]],
  },
  {
    id: "premium-pastries",
    title: "Premium Pastries",
    count: "Couverture & Ganache",
    filterKey: "Chocolate",
    image: FALLBACK_CATEGORY_IMAGES[2],
    sources: [FALLBACK_CATEGORY_IMAGES[2]],
  },
  {
    id: "continental-dishes",
    title: "Continental & Specials",
    count: "Full Kitchen Menu",
    filterKey: "All",
    image: FALLBACK_CATEGORY_IMAGES[3],
    sources: [FALLBACK_CATEGORY_IMAGES[3]],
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

export default function CategoriesPage() {
  const [products, setProducts] = useState<LiveProduct[]>(PRODUCTS);
  const [spotlightCards, setSpotlightCards] = useState<LiveCategoryCard[]>(
    DEFAULT_SPOTLIGHT_COLLECTIONS
  );
  const [wpBaseUrl, setWpBaseUrl] = useState("https://palooda.com");
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [syncMessage, setSyncMessage] = useState(
    "Syncing categories from palooda.com..."
  );

  // Unified search query so both the Header search bar and in-page search bar work together
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // Hydrate shared cart, wishlist, cached catalog, and optional ?q= parameter
  useEffect(() => {
    const loadFromStorage = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlQuery = params.get("q");
        if (urlQuery) setSearchQuery(urlQuery);

        const savedCart = localStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (parsed && typeof parsed === "object") setCart(parsed);
        }

        const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (savedWish) {
          const parsed = JSON.parse(savedWish);
          if (Array.isArray(parsed)) {
            setWishlist(parsed.map((id) => Number(id)));
          }
        }

        const cachedCatalog = localStorage.getItem(CATALOG_CACHE_KEY);
        if (cachedCatalog) {
          const parsed = JSON.parse(cachedCatalog);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setProducts(parsed);
          }
        }
      } catch {
        // Ignore storage read issues
      }
    };

    loadFromStorage();
    window.addEventListener("storage", loadFromStorage);
    return () => window.removeEventListener("storage", loadFromStorage);
  }, []);

  const buildSpotlightCards = useCallback(
    (apiCategories: LiveCategoryCard[], liveProducts: LiveProduct[]) => {
      const availableCats = new Set<string>();
      liveProducts.forEach((p) => {
        (p.categories?.length ? p.categories : [p.category]).forEach((c) => {
          if (c) availableCats.add(c);
        });
      });

      const findCategoryMatch = (regex: RegExp, fallback: string) => {
        for (const cat of availableCats) {
          if (regex.test(cat)) return cat;
        }
        return fallback;
      };

      const usedIds = new Set<number>();
      const pickPhoto = (matcher: (p: LiveProduct) => boolean) => {
        const found = liveProducts.find((p) => {
          const img = cleanImageUrl(p.rawImage || p.image);
          return img && !usedIds.has(p.id) && matcher(p);
        });
        if (found) {
          usedIds.add(found.id);
          return cleanImageUrl(found.rawImage || found.image);
        }
        return "";
      };

      const cakeImg = pickPhoto((p) => {
        const cats = (p.categories || [p.category]).join(" ").toLowerCase();
        return cats.includes("cake") && !cats.includes("lov");
      });

      const canImg = pickPhoto((p) =>
        `${p.name} ${(p.categories || [p.category]).join(" ")}`
          .toLowerCase()
          .includes("lov")
      );

      const chocoImg = pickPhoto((p) => {
        const cats = (p.categories || [p.category]).join(" ").toLowerCase();
        return (
          cats.includes("choco") ||
          cats.includes("ganache") ||
          cats.includes("premium")
        );
      });

      const findScraped = (id: string, regex: RegExp) =>
        apiCategories.find((c) => c.id === id || regex.test(c.title || ""));

      const sCakes = findScraped("signature-cakes", /signature\s+cakes/i);
      const sCans = findScraped("grab-go-cans", /grab\s*(&|and)\s*go/i);
      const sPastries = findScraped("premium-pastries", /premium\s+pastries/i);
      const sCont = findScraped("continental-dishes", /continental\s+dishes/i);

      const defs = [
        {
          id: "signature-cakes",
          title: "Signature Cakes",
          count: sCakes?.count || "Celebration & Layered",
          filterKey: findCategoryMatch(/all cakes|^cakes?$/i, "All"),
          primary: sCakes?.image,
          secondary: cakeImg,
          fallback: FALLBACK_CATEGORY_IMAGES[0],
          fbIdx: 0,
        },
        {
          id: "grab-go-cans",
          title: "Grab & Go Cans",
          count: sCans?.count || "Lov'u'da Pull-Tab Series",
          filterKey: findCategoryMatch(/lov/i, "All"),
          primary: sCans?.image,
          secondary: canImg,
          fallback: FALLBACK_CATEGORY_IMAGES[1],
          fbIdx: 1,
        },
        {
          id: "premium-pastries",
          title: "Premium Pastries",
          count: sPastries?.count || "Couverture & Ganache",
          filterKey: findCategoryMatch(/choco|ganache|premium/i, "All"),
          primary: sPastries?.image,
          secondary: chocoImg,
          fallback: FALLBACK_CATEGORY_IMAGES[2],
          fbIdx: 2,
        },
        {
          id: "continental-dishes",
          title: "Continental Dishes",
          count: sCont?.count || "Explore Full Menu",
          filterKey: "All",
          primary: sCont?.image,
          secondary: "",
          fallback: FALLBACK_CATEGORY_IMAGES[3],
          fbIdx: 3,
        },
      ];

      return defs.map((d) => {
        const sources = expandImageCandidates(
          d.primary,
          d.secondary,
          d.fallback,
          d.fbIdx
        );
        return {
          id: d.id,
          title: d.title,
          count: d.count,
          filterKey: d.filterKey,
          image: sources[0] || d.fallback,
          backupImage: d.fallback,
          sources,
        };
      });
    },
    []
  );

  const syncCatalog = useCallback(async () => {
    setLoading(true);
    setSyncMessage("Syncing categories from palooda.com...");

    try {
      const res = await fetch(`/api/catalog?limit=100&t=${Date.now()}`, {
        cache: "no-store",
      });

      if (res.ok) {
        const data = await res.json();
        if (data.baseUrl) setWpBaseUrl(data.baseUrl);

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
          setSpotlightCards(
            buildSpotlightCards(
              Array.isArray(data.categories) ? data.categories : [],
              normalized
            )
          );
          try {
            localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(normalized));
          } catch {
            // Ignore quota issues
          }
          setIsLive(true);
          setSyncMessage("Live categories synced with palooda.com");
          setLoading(false);
          return;
        }
      }

      const directRes = await fetch(
        "https://palooda.com/wp-json/wc/store/v1/products?per_page=100",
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
          setSpotlightCards(buildSpotlightCards([], mapped));
          try {
            localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(mapped));
          } catch {
            // Ignore quota issues
          }
          setIsLive(true);
          setSyncMessage("Live categories synced with palooda.com");
          setLoading(false);
          return;
        }
      }

      throw new Error("Fallback to cached/local categories");
    } catch {
      setIsLive(false);
      setSyncMessage("Showing local preview categories");
    } finally {
      setLoading(false);
    }
  }, [buildSpotlightCards]);

  useEffect(() => {
    syncCatalog();
  }, [syncCatalog]);

  // Group all live WooCommerce products into category cards
  const categoryGroups = useMemo<DerivedCategoryGroup[]>(() => {
    const grouped = new Map<string, LiveProduct[]>();

    products.forEach((product) => {
      const rawCats =
        product.categories && product.categories.length > 0
          ? product.categories
          : [product.category];

      const uniqueCats = new Set(
        rawCats
          .map((c) => c.trim())
          .filter((c) => c && c.toLowerCase() !== "uncategorized")
      );

      uniqueCats.forEach((catName) => {
        const list = grouped.get(catName) || [];
        list.push(product);
        grouped.set(catName, list);
      });
    });

    const sortedEntries = Array.from(grouped.entries()).sort((a, b) => {
      const aLov = a[0].toLowerCase().includes("lov");
      const bLov = b[0].toLowerCase().includes("lov");
      if (aLov && !bLov) return -1;
      if (!aLov && bLov) return 1;
      return b[1].length - a[1].length;
    });

    const usedCoverProductIds = new Set<number>();

    return sortedEntries.map(([name, items]) => {
      const uniquePhotoItem =
        items.find(
          (item) =>
            !usedCoverProductIds.has(item.id) &&
            cleanImageUrl(item.image || item.rawImage)
        ) || items[0];

      if (uniquePhotoItem) {
        usedCoverProductIds.add(uniquePhotoItem.id);
      }

      const prices = items.map((i) => i.price).filter((p) => p > 0);
      const minPrice = prices.length > 0 ? Math.min(...prices) : 199;
      const egglessCount = items.filter((i) => i.eggless).length;

      return {
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        itemCount: items.length,
        egglessCount,
        minPrice,
        sampleNames: items.slice(0, 3).map((i) => i.name),
        coverImage: uniquePhotoItem?.image || FALLBACK_PRODUCT_IMAGE,
        rawCoverImage: uniquePhotoItem?.rawImage,
        products: items,
      };
    });
  }, [products]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const queryTokens = useMemo(
    () => (trimmedQuery ? trimmedQuery.split(/\s+/) : []),
    [trimmedQuery]
  );
  const isSearching = queryTokens.length > 0;

  // Match against category names AND every product inside each category
  const filteredCategoryGroups = useMemo(() => {
    if (queryTokens.length === 0) return categoryGroups;

    return categoryGroups
      .filter((group) => {
        const fullHaystack = [
          group.name,
          ...group.products.map((p) => `${p.name} ${p.subtitle}`),
        ]
          .join(" ")
          .toLowerCase();

        return queryTokens.every((token) => fullHaystack.includes(token));
      })
      .sort((a, b) => {
        const aNameMatch = queryTokens.every((t) =>
          a.name.toLowerCase().includes(t)
        );
        const bNameMatch = queryTokens.every((t) =>
          b.name.toLowerCase().includes(t)
        );
        if (aNameMatch && !bNameMatch) return -1;
        if (!aNameMatch && bNameMatch) return 1;
        return b.itemCount - a.itemCount;
      });
  }, [categoryGroups, queryTokens]);

  // Also match individual desserts so flavour/cake searches show actionable cards
  const matchingProducts = useMemo(() => {
    if (queryTokens.length === 0) return [];

    return products.filter((p) => {
      const haystack = [
        p.name,
        p.subtitle,
        p.category,
        ...(p.categories || []),
      ]
        .join(" ")
        .toLowerCase();

      return queryTokens.every((token) => haystack.includes(token));
    });
  }, [products, queryTokens]);

  const handleCategorySearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchInputRef.current?.blur();
    document
      .getElementById("categories-directory")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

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
      return updated;
    });
  }, []);

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((sum, entry) => sum + entry.qty, 0);
  const cartTotal = cartItems.reduce(
    (sum, entry) => sum + entry.qty * entry.product.price,
    0
  );

  const handleCheckout = () => {
    if (cartItems.length === 0) return;
    const first = cartItems[0];
    window.location.href = `${wpBaseUrl}/checkout/?add-to-cart=${first.product.id}&quantity=${first.qty}`;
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

      <main className="flex-1 bg-[#faf8f5]">
        {/* 1. Categories Page Hero Header */}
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
              <span className="font-semibold text-[#181310]">Categories</span>
            </nav>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#e6dfd5] text-xs">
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
                    {syncMessage} · {categoryGroups.length} categories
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

                <h1 className="text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310]">
                  Dessert &amp; Cake Categories
                </h1>
                <p className="text-sm text-[#5c5249] max-w-2xl">
                  Browse our patisserie departments — from chilled Lov&apos;u&apos;da
                  pull-tab cake cans to Belgian chocolate ganaches, honey-nut
                  layers, and fresh fruit gateaux.
                </p>
              </div>

              {/* Working Category & Flavour Search Form */}
              <div className="w-full md:w-80">
                <form
                  onSubmit={handleCategorySearchSubmit}
                  className="flex items-center bg-white border border-[#dfd6ca] focus-within:border-[#a35229] rounded-xl px-3.5 py-2.5 shadow-2xs transition"
                >
                  <button
                    type="submit"
                    aria-label="Search categories"
                    className="text-[#85796e] hover:text-[#181310] mr-2.5 shrink-0"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setSearchQuery("");
                    }}
                    placeholder="Find category or cake (e.g. Chocolate)..."
                    className="w-full bg-transparent text-xs font-medium text-[#181310] placeholder-[#85796e] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear category search"
                      className="text-[#85796e] hover:text-[#181310] ml-1 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Signature Collections (Auto-collapses while searching so filtered results appear immediately) */}
        {!isSearching && (
          <section className="bg-white border-b border-[#ebe5dd] py-12 md:py-14">
            <div className="max-w-7xl mx-auto px-4 md:px-10">
              <div className="flex items-end justify-between gap-4 mb-7">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.15em] text-[#a35229] font-extrabold">
                    SIGNATURE COLLECTIONS
                  </p>
                  <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#181310] mt-1">
                    What are you craving today?
                  </h2>
                </div>
                <Link
                  href="/menu"
                  className="text-xs font-bold text-[#a35229] hover:underline shrink-0"
                >
                  View Full Menu →
                </Link>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                {spotlightCards.map((card, idx) => {
                  const fallbackUrl =
                    FALLBACK_CATEGORY_IMAGES[
                      idx % FALLBACK_CATEGORY_IMAGES.length
                    ];
                  const sources =
                    card.sources && card.sources.length > 0
                      ? card.sources
                      : expandImageCandidates(
                          card.image,
                          card.backupImage,
                          fallbackUrl,
                          idx
                        );

                  const targetHref =
                    card.filterKey && card.filterKey !== "All"
                      ? `/menu?category=${encodeURIComponent(card.filterKey)}`
                      : "/menu";

                  return (
                    <Link
                      key={card.id}
                      href={targetHref}
                      className="group block focus:outline-none"
                    >
                      <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-[#efe8de] border border-[#ebe5dd]">
                        <SmartImage
                          sources={sources}
                          alt={card.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                        <div className="absolute bottom-4 left-4 right-4 text-white flex items-end justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-medium text-white/80">
                              {card.count}
                            </p>
                            <h3 className="text-base md:text-lg font-bold tracking-[-0.01em] leading-snug">
                              {card.title}
                            </h3>
                          </div>
                          <span className="w-8 h-8 rounded-full bg-white/95 text-[#181310] flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition">
                            <ArrowRight className="w-4 h-4" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 3. Full Patisserie Categories Directory */}
        <section
          id="categories-directory"
          className="max-w-7xl mx-auto px-4 md:px-10 py-10 md:py-14 scroll-mt-24"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.15em] text-[#786c61] font-extrabold">
                {isSearching
                  ? "FILTERED CATEGORY RESULTS"
                  : "BROWSE BY FLAVOUR & STYLE"}
              </p>
              <h2 className="text-2xl md:text-3xl font-bold tracking-[-0.02em] text-[#181310] mt-1">
                {isSearching
                  ? `Categories matching "${searchQuery.trim()}" (${filteredCategoryGroups.length})`
                  : `All Patisserie Categories (${filteredCategoryGroups.length})`}
              </h2>
            </div>

            {isSearching ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-white border border-[#dfd6ca] text-[#181310] hover:border-[#a35229] transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Search</span>
              </button>
            ) : (
              <p className="text-xs text-[#6e6359]">
                Select any category to browse all matching desserts in Shop Menu
              </p>
            )}
          </div>

          {loading && categoryGroups.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl border border-[#ebe5dd] overflow-hidden animate-pulse"
                >
                  <div className="aspect-[16/10] bg-[#efe9e1]" />
                  <div className="p-5 space-y-3">
                    <div className="h-5 w-1/2 bg-[#e6dfd5] rounded" />
                    <div className="h-3 w-full bg-[#efe9e1] rounded" />
                    <div className="h-9 w-full bg-[#efe9e1] rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredCategoryGroups.length === 0 ? (
            <div className="bg-white border border-[#ebe5dd] rounded-2xl p-12 text-center space-y-3">
              <p className="text-base font-bold text-[#181310]">
                No categories matched &ldquo;{searchQuery.trim()}&rdquo;
              </p>
              <p className="text-xs text-[#6e6359]">
                Try searching for &ldquo;Lov u da&rdquo;, &ldquo;Chocolate&rdquo;,
                &ldquo;Cakes&rdquo;, or &ldquo;Vancho&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-xs font-bold text-[#a35229] underline"
              >
                Show all categories
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCategoryGroups.map((group, idx) => {
                const coverSources = expandImageCandidates(
                  group.coverImage,
                  group.rawCoverImage,
                  FALLBACK_CATEGORY_IMAGES[
                    idx % FALLBACK_CATEGORY_IMAGES.length
                  ],
                  idx
                );
                const categoryHref = `/menu?category=${encodeURIComponent(
                  group.name
                )}`;

                // Highlight matching product names inside the card when searching
                const previewNames = isSearching
                  ? group.products
                      .filter((p) =>
                        queryTokens.every((t) =>
                          `${p.name} ${p.subtitle}`.toLowerCase().includes(t)
                        )
                      )
                      .slice(0, 3)
                      .map((p) => p.name)
                  : group.sampleNames;

                const displayedSamples =
                  previewNames.length > 0 ? previewNames : group.sampleNames;

                return (
                  <Link
                    key={group.name}
                    href={categoryHref}
                    className="group bg-white rounded-2xl border border-[#ebe5dd] hover:border-[#cfc4b6] overflow-hidden flex flex-col justify-between transition"
                  >
                    <div>
                      <div className="relative aspect-[16/10] w-full bg-[#f2ede6] overflow-hidden">
                        <SmartImage
                          sources={coverSources}
                          alt={group.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                        <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs text-[#181310] text-[11px] font-bold px-2.5 py-1 rounded-md border border-[#e6ddd2]">
                          {group.itemCount}{" "}
                          {group.itemCount === 1 ? "Dessert" : "Desserts"}
                        </span>

                        <span className="absolute bottom-3 left-3 text-xs font-bold text-white tabular-nums">
                          Starting from ₹{group.minPrice.toLocaleString("en-IN")}
                        </span>
                      </div>

                      <div className="p-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-lg font-extrabold text-[#181310] group-hover:text-[#a35229] tracking-tight transition">
                            {group.name}
                          </h3>
                          {group.egglessCount > 0 && (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#185e31] bg-[#eef7f1] px-2 py-0.5 rounded-md shrink-0">
                              <DietaryIndicator eggless={true} />
                              <span>{group.egglessCount} Eggless</span>
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[#6e6359] line-clamp-2 leading-relaxed">
                          Includes {displayedSamples.join(", ")}
                          {group.itemCount > displayedSamples.length
                            ? ` & ${group.itemCount - displayedSamples.length} more`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-[#f2ede7]">
                      <span className="w-full inline-flex items-center justify-between bg-[#faf8f5] group-hover:bg-[#181310] text-[#181310] group-hover:text-white border border-[#e3dcd3] group-hover:border-[#181310] text-xs font-bold py-2.5 px-4 rounded-xl transition">
                        <span>Shop {group.name}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Matching Desserts Grid (Shown while searching so specific cake searches also work directly) */}
          {isSearching && matchingProducts.length > 0 && (
            <div className="mt-12 pt-10 border-t border-[#ebe5dd]">
              <div className="flex items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.15em] text-[#a35229] font-extrabold">
                    MATCHING DESSERTS
                  </p>
                  <h3 className="text-xl md:text-2xl font-bold text-[#181310] mt-1">
                    Desserts matching &ldquo;{searchQuery.trim()}&rdquo; (
                    {matchingProducts.length})
                  </h3>
                </div>
                <Link
                  href={`/menu?q=${encodeURIComponent(searchQuery.trim())}`}
                  className="text-xs font-bold text-[#a35229] hover:underline shrink-0"
                >
                  Open all in Shop Menu →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {matchingProducts.slice(0, 8).map((product, idx) => {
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
                          <h4 className="text-[15px] font-bold text-[#181310] leading-snug">
                            {product.name}
                          </h4>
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
                })}
              </div>
            </div>
          )}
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
                    Select any category above to add chilled cake cans or
                    celebration cakes.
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