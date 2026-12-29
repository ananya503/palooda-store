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
  ExternalLink,
  Heart,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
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

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";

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

export default function WishlistPage() {
  const [products, setProducts] = useState<LiveProduct[]>(PRODUCTS);
  const [wpBaseUrl, setWpBaseUrl] = useState("https://palooda.com");
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [syncMessage, setSyncMessage] = useState("Syncing saved items...");

  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [egglessOnly, setEgglessOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<LiveProduct | null>(
    null
  );

  // Hydrate wishlist, cart, AND cached live catalog immediately on mount
  useEffect(() => {
    const loadFromStorage = () => {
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
            setWishlist(parsedWish.map((id) => Number(id)));
          }
        }

        const cachedCatalog = localStorage.getItem(CATALOG_CACHE_KEY);
        if (cachedCatalog) {
          const parsedCatalog = JSON.parse(cachedCatalog);
          if (Array.isArray(parsedCatalog) && parsedCatalog.length > 0) {
            setProducts(parsedCatalog);
          }
        }
      } catch {
        // Ignore storage parse errors
      } finally {
        setHydrated(true);
      }
    };

    loadFromStorage();
    window.addEventListener("storage", loadFromStorage);
    return () => window.removeEventListener("storage", loadFromStorage);
  }, []);

  const syncCatalog = useCallback(async () => {
    setLoading(true);
    setSyncMessage("Syncing live prices & stock from palooda.com...");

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
          try {
            localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(normalized));
          } catch {
            // Ignore quota issues
          }
          setIsLive(true);
          setSyncMessage("Synced with palooda.com");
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
          try {
            localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(mapped));
          } catch {
            // Ignore quota issues
          }
          setIsLive(true);
          setSyncMessage("Synced with palooda.com");
          setLoading(false);
          return;
        }
      }

      throw new Error("Offline catalog fallback");
    } catch {
      setIsLive(false);
      setSyncMessage("Showing cached catalog");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncCatalog();
  }, [syncCatalog]);

  // Combine live/cached catalog + static PRODUCTS + any item already in cart so every ID resolves
  const masterProductMap = useMemo(() => {
    const byId = new Map<number, LiveProduct>();
    PRODUCTS.forEach((p) => byId.set(Number(p.id), p));
    Object.values(cart).forEach(({ product }) =>
      byId.set(Number(product.id), product)
    );
    products.forEach((p) => byId.set(Number(p.id), p));
    return byId;
  }, [products, cart]);

  const savedProducts = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    const tokens = trimmed ? trimmed.split(/\s+/) : [];

    const ordered: LiveProduct[] = [];
    for (let i = wishlist.length - 1; i >= 0; i--) {
      const found = masterProductMap.get(Number(wishlist[i]));
      if (found) ordered.push(found);
    }

    return ordered.filter((p) => {
      if (egglessOnly && !p.eggless) return false;
      if (tokens.length === 0) return true;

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
  }, [masterProductMap, wishlist, egglessOnly, searchQuery]);

  const recommendedProducts = useMemo(() => {
    return products
      .filter((p) => !wishlist.includes(Number(p.id)))
      .slice(0, 4);
  }, [products, wishlist]);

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

  const handleMoveAllToBag = () => {
    if (savedProducts.length === 0) return;
    setCart((prev) => {
      const updated = { ...prev };
      savedProducts.forEach((product) => {
        const currentQty = updated[product.id]?.qty || 0;
        updated[product.id] = {
          product,
          qty: currentQty > 0 ? currentQty : 1,
        };
      });
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota errors
      }
      return updated;
    });
    setCartDrawerOpen(true);
  };

  const handleClearWishlist = () => {
    setWishlist([]);
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify([]));
    } catch {
      // Ignore quota errors
    }
  };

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

  // Show skeletons while hydrating OR while live WooCommerce IDs are still resolving
  const showSkeletons =
    !hydrated || (loading && wishlist.length > 0 && savedProducts.length === 0);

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
        {/* Wishlist Hero Banner */}
        <section className="bg-[#f8f3ec] border-b border-[#ebe3d8]">
          <div className="max-w-7xl mx-auto px-4 md:px-10 py-8 md:py-11">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[#786c61] mb-4"
            >
              <Link href="/" className="hover:text-[#181310] transition">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link href="/menu" className="hover:text-[#181310] transition">
                Shop Menu
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#181310]">Wishlist</span>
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

                <h1 className="text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310]">
                  Saved Desserts ({wishlist.length})
                </h1>
                <p className="text-sm text-[#5c5249] max-w-xl">
                  Keep track of your favourite Lov&apos;u&apos;da cake cans and
                  celebration cakes for quick same-day ordering.
                </p>
              </div>

              {wishlist.length > 0 && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEgglessOnly((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition ${
                      egglessOnly
                        ? "bg-[#eef7f1] border-[#1f7a3f] text-[#185e31]"
                        : "bg-white border-[#dfd6ca] text-[#3d342e] hover:border-[#b5a899]"
                    }`}
                  >
                    <DietaryIndicator eggless={true} />
                    <span>Eggless Only</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearWishlist}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white border border-[#dfd6ca] text-[#6e6359] hover:text-[#c93b2b] hover:border-[#e0b4ae] transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>

                  {savedProducts.length > 0 && (
                    <button
                      type="button"
                      onClick={handleMoveAllToBag}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#181310] hover:bg-[#2e2520] text-white transition"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Add All to Bag</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Saved Items Grid */}
        <section
          id="wishlist-items"
          className="max-w-7xl mx-auto px-4 md:px-10 py-10 md:py-14"
        >
          {showSkeletons ? (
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
                  </div>
                </div>
              ))}
            </div>
          ) : wishlist.length === 0 ? (
            /* Empty Wishlist State */
            <div className="bg-white border border-[#ebe5dd] rounded-2xl p-10 md:p-16 text-center max-w-xl mx-auto space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#f8f3ec] border border-[#ebe3d8] text-[#a35229] flex items-center justify-center mx-auto">
                <Heart className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold text-[#181310]">
                  Your wishlist is currently empty
                </h2>
                <p className="text-xs sm:text-sm text-[#6e6359] leading-relaxed">
                  Tap the heart icon on any cake can, ganache cake, or pastry to
                  save it here for celebrations and cravings.
                </p>
              </div>
              <div className="pt-2">
                <Link
                  href="/menu"
                  className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold px-6 py-3.5 rounded-xl transition"
                >
                  <span>Explore Full Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : savedProducts.length === 0 ? (
            /* Filtered Empty State */
            <div className="bg-white border border-[#ebe5dd] rounded-2xl p-12 text-center space-y-3">
              <p className="text-sm font-bold text-[#181310]">
                No saved desserts match your active filter
              </p>
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setEgglessOnly(false);
                    setSearchQuery("");
                  }}
                  className="text-xs font-bold text-[#a35229] underline"
                >
                  Reset wishlist filters
                </button>
                <button
                  type="button"
                  onClick={handleClearWishlist}
                  className="text-xs font-semibold text-[#6e6359] hover:text-[#c93b2b] underline"
                >
                  Clear stale saved items
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {savedProducts.map((product, idx) => {
                const qty = cart[product.id]?.qty || 0;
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
                        <button
                          type="button"
                          onClick={() => setQuickViewProduct(product)}
                          className="block w-full h-full text-left focus:outline-none"
                        >
                          <SmartImage
                            sources={sources}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        </button>

                        {product.tag && (
                          <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm text-[#181310] text-[11px] font-bold px-2.5 py-1 rounded-md border border-[#e6ddd2]">
                            {product.tag}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleWishlist(product.id)}
                          title="Remove from wishlist"
                          aria-label="Remove from wishlist"
                          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 hover:bg-white flex items-center justify-center text-[#c93b2b] shadow-2xs transition"
                        >
                          <Heart className="w-4 h-4 fill-[#c93b2b] text-[#c93b2b]" />
                        </button>
                      </div>

                      <div className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-[#786c61]">
                          <span className="truncate pr-2">
                            {product.category} · {product.weight}
                          </span>
                          <DietaryIndicator eggless={product.eggless} />
                        </div>

                        <button
                          type="button"
                          onClick={() => setQuickViewProduct(product)}
                          className="text-left block focus:outline-none"
                        >
                          <h2 className="text-[15px] font-bold text-[#181310] group-hover:text-[#a35229] leading-snug transition">
                            {product.name}
                          </h2>
                        </button>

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
                          Move to Bag
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Popular Picks Cross-Sell Section */}
        {recommendedProducts.length > 0 && (
          <section className="border-t border-[#ebe5dd] bg-white py-12 md:py-16">
            <div className="max-w-7xl mx-auto px-4 md:px-10">
              <div className="flex items-end justify-between gap-4 mb-7">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.15em] text-[#a35229] font-extrabold">
                    FRESH FROM OUR KITCHENS
                  </p>
                  <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#181310] mt-1">
                    Popular Picks You Might Love
                  </h2>
                </div>
                <Link
                  href="/menu"
                  className="text-xs font-bold text-[#a35229] hover:underline shrink-0"
                >
                  Browse All →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {recommendedProducts.map((product, idx) => {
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
                          <h3 className="text-[15px] font-bold text-[#181310] leading-snug">
                            {product.name}
                          </h3>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-3 border-t border-[#f2ede7] flex items-center justify-between">
                        <span className="text-base font-extrabold text-[#181310] tabular-nums">
                          ₹{product.price.toLocaleString("en-IN")}
                        </span>

                        {qty > 0 ? (
                          <div className="inline-flex items-center gap-3 bg-[#181310] text-white text-xs font-bold px-3 py-2 rounded-lg tabular-nums">
                            <button
                              type="button"
                              onClick={() => updateCartQty(product, -1)}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span>{qty}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(product, 1)}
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
          </section>
        )}
      </main>

      <Footer />

      {/* Product Quick-View Modal */}
      {quickViewProduct && (
        <div
          onClick={() => setQuickViewProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[#ebe5dd] max-w-2xl w-full overflow-hidden shadow-2xl grid grid-cols-1 sm:grid-cols-2"
          >
            <div className="aspect-square bg-[#f2ede6] relative">
              <SmartImage
                sources={expandImageCandidates(
                  quickViewProduct.image,
                  quickViewProduct.rawImage,
                  FALLBACK_PRODUCT_IMAGE
                )}
                alt={quickViewProduct.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#786c61]">
                    <DietaryIndicator eggless={quickViewProduct.eggless} />
                    <span>
                      {quickViewProduct.eggless
                        ? "100% Eggless"
                        : "Contains Egg"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    aria-label="Close modal"
                    className="p-1 text-[#786c61] hover:text-[#181310]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="text-xl font-extrabold text-[#181310] leading-snug">
                  {quickViewProduct.name}
                </h3>

                <p className="text-xl font-extrabold text-[#a35229] tabular-nums">
                  ₹{quickViewProduct.price.toLocaleString("en-IN")}
                </p>

                <p className="text-xs text-[#5c5249] leading-relaxed">
                  {quickViewProduct.subtitle}
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[#ebe5dd]">
                <button
                  type="button"
                  onClick={() => {
                    updateCartQty(quickViewProduct, 1);
                    setQuickViewProduct(null);
                  }}
                  className="w-full bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-3.5 rounded-xl transition"
                >
                  Add to Bag · ₹{quickViewProduct.price.toLocaleString("en-IN")}
                </button>

                
              </div>
            </div>
          </div>
        </div>
      )}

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
                    Move an item from your wishlist to start your order.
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