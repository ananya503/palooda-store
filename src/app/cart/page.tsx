"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Gift,
  Heart,
  Minus,
  Pencil,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  ThermometerSnowflake,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import CakeWeightSelector from "../../components/CakeWeightSelector";
import CakeCustomizerModal from "../../components/CakeCustomizerModal";
import { PRODUCTS } from "../../data/catalog";
import {
  buildWeightedCartProduct,
  CakeWeightOption,
  extractBaseProductId,
  getCakeWeightOptions,
  getDefaultCakeWeight,
  isWeightedCakeProduct,
} from "../../data/cakeWeights";
import {
  buildCustomizedCartProduct,
  CakeCustomizationDetails,
} from "../../data/cakeCustomization";

interface LiveProduct {
  id: number;
  parentProductId?: number;
  variationId?: number;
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
  weightOptions?: CakeWeightOption[];
  customization?: CakeCustomizationDetails;
}

interface CartEntry {
  product: LiveProduct;
  qty: number;
}

type FulfillmentMode = "delivery" | "pickup";
type PaymentMethod = "online" | "cod";

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";
const ORDER_PREFS_KEY = "palooda_order_prefs_v1";

const FREE_DELIVERY_THRESHOLD = 500;
const STANDARD_DELIVERY_FEE = 49;

const PICKUP_OUTLETS = [
  "Kochi (Kaloor - Stadium Link Rd)",
  "Kannur Town (Prabhat Junction)",
  "Vatakara (Puthiyappu NH 66)",
  "Payyanur (Perumba NH)",
  "Kanhangad (Opp. Old Kailas Theatre)",
  "Thalassery (Liberty Complex)",
  "Pazhayangadi (Valapattanam Rd)",
  "Iritty (Main Road)",
  "Koyilandi (City Bazar)",
  "Perambra (Main Road)",
  "Ulliyeri (SH 34)",
  "Kuttiadi (Maruthonkara Rd)",
  "Cheruvathur (NH 66)",
];

const PROMO_CODES: Record<
  string,
  { type: "percent" | "flat"; value: number; minOrder: number; label: string }
> = {
  PALOODA10: {
    type: "percent",
    value: 10,
    minOrder: 600,
    label: "10% Patisserie Club Discount",
  },
  SWEET50: {
    type: "flat",
    value: 50,
    minOrder: 500,
    label: "₹50 Off Chilled Desserts",
  },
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

function notifyStorageSync() {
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

export default function CartPage() {
  const router = useRouter();

  const [products, setProducts] = useState<LiveProduct[]>(PRODUCTS);
  const [hydrated, setHydrated] = useState(false);

  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [headerSearchQuery, setHeaderSearchQuery] = useState("");

  // Tracks which cart entry is currently open in the Cake Customizer Modal
  const [editingEntry, setEditingEntry] = useState<CartEntry | null>(null);
  const [previewRefImage, setPreviewRefImage] = useState<string | null>(null);

  const cartRef = useRef<Record<number, CartEntry>>({});
  const wishlistRef = useRef<number[]>([]);

  const [fulfillment, setFulfillment] = useState<FulfillmentMode>("delivery");
  const [selectedOutlet, setSelectedOutlet] = useState<string>(
    PICKUP_OUTLETS[0]
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online");
  const [cakeMessage, setCakeMessage] = useState("");
  const [includeCutlery, setIncludeCutlery] = useState(true);
  const [orderNotes, setOrderNotes] = useState("");

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  useEffect(() => {
    const loadSavedState = () => {
      try {
        const savedCart = localStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          const validCart = parsed && typeof parsed === "object" ? parsed : {};
          cartRef.current = validCart;
          setCart(validCart);
        } else {
          cartRef.current = {};
          setCart({});
        }

        const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (savedWish) {
          const parsed = JSON.parse(savedWish);
          const validWish = Array.isArray(parsed)
            ? parsed.map((id) => Number(id))
            : [];
          wishlistRef.current = validWish;
          setWishlist(validWish);
        } else {
          wishlistRef.current = [];
          setWishlist([]);
        }

        const cachedCatalog = localStorage.getItem(CATALOG_CACHE_KEY);
        if (cachedCatalog) {
          const parsed = JSON.parse(cachedCatalog);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setProducts(parsed);
          }
        }

        const savedPrefs = localStorage.getItem(ORDER_PREFS_KEY);
        if (savedPrefs) {
          const prefs = JSON.parse(savedPrefs);
          if (prefs.fulfillment) setFulfillment(prefs.fulfillment);
          if (prefs.selectedOutlet) setSelectedOutlet(prefs.selectedOutlet);
          if (prefs.paymentMethod) setPaymentMethod(prefs.paymentMethod);
          if (typeof prefs.cakeMessage === "string") {
            setCakeMessage(prefs.cakeMessage);
          }
          if (typeof prefs.orderNotes === "string") {
            setOrderNotes(prefs.orderNotes);
          }
          if (typeof prefs.appliedPromo === "string") {
            setAppliedPromo(prefs.appliedPromo);
          }
          if (typeof prefs.includeCutlery === "boolean") {
            setIncludeCutlery(prefs.includeCutlery);
          }
        }
      } catch {
        // Ignore storage read errors
      } finally {
        setHydrated(true);
      }
    };

    loadSavedState();
    window.addEventListener("storage", loadSavedState);
    return () => window.removeEventListener("storage", loadSavedState);
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/catalog?limit=100&t=${Date.now()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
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
      })
      .catch(() => {
        // Keeps cached/local catalog
      });

    return () => {
      active = false;
    };
  }, []);

  const persistOrderPrefs = useCallback(() => {
    try {
      localStorage.setItem(
        ORDER_PREFS_KEY,
        JSON.stringify({
          fulfillment,
          selectedOutlet,
          paymentMethod,
          cakeMessage,
          orderNotes,
          appliedPromo,
          includeCutlery,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [
    fulfillment,
    selectedOutlet,
    paymentMethod,
    cakeMessage,
    orderNotes,
    appliedPromo,
    includeCutlery,
  ]);

  useEffect(() => {
    if (!hydrated) return;
    persistOrderPrefs();
  }, [hydrated, persistOrderPrefs]);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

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
    notifyStorageSync();
  }, []);

  // Switches weight on a cart item (preserves any existing cake customization!)
  const changeCartItemWeight = useCallback(
    (item: LiveProduct, currentQty: number, nextOption: CakeWeightOption) => {
      const baseId = extractBaseProductId(item);
      const catalogBase =
        products.find((p) => Number(p.id) === baseId) || {
          ...item,
          id: baseId,
        };

      const nextVariantProduct = item.customization
        ? buildCustomizedCartProduct(catalogBase, nextOption, {
            ...item.customization,
            weight: nextOption.label,
          })
        : buildWeightedCartProduct(catalogBase, nextOption);

      if (
        nextVariantProduct.id === item.id &&
        item.weight === nextOption.label
      ) {
        return;
      }

      const current = cartRef.current;
      const updated: Record<number, CartEntry> = {};

      for (const [key, entry] of Object.entries(current)) {
        const numKey = Number(key);
        if (numKey === item.id) {
          const mergedQty =
            currentQty + (current[nextVariantProduct.id]?.qty || 0);
          updated[nextVariantProduct.id] = {
            product: nextVariantProduct,
            qty: mergedQty,
          };
        } else if (numKey !== nextVariantProduct.id) {
          updated[numKey] = entry;
        }
      }

      cartRef.current = updated;
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota errors
      }
      setCart(updated);
      notifyStorageSync();
      showToast(
        `Updated ${item.name} to ${nextOption.label} (₹${nextOption.price.toLocaleString(
          "en-IN"
        )})`
      );
    },
    [products]
  );

  // Saves edited or newly added Cake Customization on an existing Cart line item
  const handleUpdateCartCustomization = useCallback(
    (
      originalEntry: CartEntry,
      chosenWeight: CakeWeightOption,
      customization: CakeCustomizationDetails
    ) => {
      const baseId = extractBaseProductId(originalEntry.product);
      const catalogBase =
        products.find((p) => Number(p.id) === baseId) || {
          ...originalEntry.product,
          id: baseId,
        };

      const nextCustomProduct = buildCustomizedCartProduct(
        catalogBase,
        chosenWeight,
        customization
      );

      const current = cartRef.current;
      const updated: Record<number, CartEntry> = {};

      for (const [key, entry] of Object.entries(current)) {
        const numKey = Number(key);
        if (numKey === originalEntry.product.id) {
          const mergedQty =
            originalEntry.qty +
            (numKey !== nextCustomProduct.id
              ? current[nextCustomProduct.id]?.qty || 0
              : 0);
          updated[nextCustomProduct.id] = {
            product: nextCustomProduct,
            qty: mergedQty,
          };
        } else if (numKey !== nextCustomProduct.id) {
          updated[numKey] = entry;
        }
      }

      cartRef.current = updated;
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota errors
      }
      setCart(updated);
      notifyStorageSync();
      setEditingEntry(null);
      showToast(`Saved customization for ${originalEntry.product.name}`);
    },
    [products]
  );

  const removeItem = useCallback((id: number, name: string) => {
    const updated = { ...cartRef.current };
    delete updated[id];
    cartRef.current = updated;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota errors
    }
    setCart(updated);
    notifyStorageSync();
    showToast(`Removed ${name} from your bag`);
  }, []);

  const clearCart = () => {
    cartRef.current = {};
    setCart({});
    setAppliedPromo(null);
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({}));
    } catch {
      // Ignore quota errors
    }
    notifyStorageSync();
  };

  const saveForLater = (product: LiveProduct) => {
    const baseId = extractBaseProductId(product);
    const currentWish = wishlistRef.current;
    const updatedWish = currentWish.includes(baseId)
      ? currentWish
      : [...currentWish, baseId];
    wishlistRef.current = updatedWish;

    const updatedCart = { ...cartRef.current };
    delete updatedCart[product.id];
    cartRef.current = updatedCart;

    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(updatedWish));
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updatedCart));
    } catch {
      // Ignore quota errors
    }

    setWishlist(updatedWish);
    setCart(updatedCart);
    notifyStorageSync();
    showToast(`Saved ${product.name} to your Wishlist`);
  };

  const toggleWishlist = useCallback((id: number) => {
    const numId = Number(id);
    const current = wishlistRef.current;
    const updated = current.includes(numId)
      ? current.filter((item) => item !== numId)
      : [...current, numId];
    wishlistRef.current = updated;
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota errors
    }
    setWishlist(updated);
    notifyStorageSync();
  }, []);

  const cartItems = useMemo(() => Object.values(cart), [cart]);
  const cartCount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.qty, 0),
    [cartItems]
  );
  const itemSubtotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, entry) => sum + entry.qty * entry.product.price,
        0
      ),
    [cartItems]
  );

  const amountToFreeDelivery = Math.max(
    0,
    FREE_DELIVERY_THRESHOLD - itemSubtotal
  );
  const deliveryProgressPct = Math.min(
    100,
    Math.round((itemSubtotal / FREE_DELIVERY_THRESHOLD) * 100)
  );
  const deliveryFee =
    cartCount === 0 ||
    fulfillment === "pickup" ||
    itemSubtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : STANDARD_DELIVERY_FEE;

  const discountAmount = useMemo(() => {
    if (!appliedPromo || !PROMO_CODES[appliedPromo]) return 0;
    const rule = PROMO_CODES[appliedPromo];
    if (itemSubtotal < rule.minOrder) return 0;
    if (rule.type === "percent") {
      return Math.round((itemSubtotal * rule.value) / 100);
    }
    return rule.value;
  }, [appliedPromo, itemSubtotal]);

  const grandTotal = Math.max(0, itemSubtotal - discountAmount + deliveryFee);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) return;

    const found = PROMO_CODES[code];
    if (!found) {
      setPromoFeedback("Invalid code. Try PALOODA10 or SWEET50.");
      return;
    }

    if (itemSubtotal < found.minOrder) {
      setPromoFeedback(
        `Add ₹${found.minOrder - itemSubtotal} more to unlock ${code}.`
      );
      return;
    }

    setAppliedPromo(code);
    setPromoInput("");
    setPromoFeedback(null);
    showToast(`${code} applied (${found.label})`);
  };

  const crossSellProducts = useMemo(() => {
    const inCartBaseIds = new Set(
      cartItems.map((c) => extractBaseProductId(c.product))
    );
    const available = products.filter(
      (p) => !inCartBaseIds.has(Number(p.id))
    );

    const cans = available.filter((p) =>
      `${p.name} ${p.category} ${(p.categories || []).join(" ")}`
        .toLowerCase()
        .includes("lov")
    );
    const others = available.filter((p) => !cans.includes(p));

    return [...cans, ...others].slice(0, 4);
  }, [products, cartItems]);

  const handleProceedToCheckout = () => {
    if (cartItems.length === 0) return;
    persistOrderPrefs();
    router.push("/checkout");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f5] text-[#181310]">
      <Header
        cartCount={cartCount}
        cartTotal={itemSubtotal}
        wishlistCount={wishlist.length}
        searchQuery={headerSearchQuery}
        onSearchChange={setHeaderSearchQuery}
        products={products}
        onQuickAdd={(item) => {
          const matched = products.find((p) => p.id === item.id);
          if (matched) {
            const defaultOpt = getDefaultCakeWeight(matched);
            updateCartQty(buildWeightedCartProduct(matched, defaultOpt), 1);
          }
        }}
      />

      {statusToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#181310] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 border border-[#332923]">
          <CheckCircle2 className="w-4 h-4 text-[#eab665] shrink-0" />
          <span>{statusToast}</span>
        </div>
      )}

      <main className="flex-1">
        {/* Top Page Header Band */}
        <section className="bg-[#f8f3ec] border-b border-[#ebe3d8]">
          <div className="max-w-7xl mx-auto px-4 md:px-10 py-7 md:py-9">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[#786c61] mb-3"
            >
              <Link href="/" className="hover:text-[#181310] transition">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link href="/menu" className="hover:text-[#181310] transition">
                Shop Menu
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#181310]">Shopping Bag</span>
            </nav>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310]">
                  Your Patisserie Bag{" "}
                  {cartCount > 0 && (
                    <span className="text-[#a35229]">({cartCount})</span>
                  )}
                </h1>
                <p className="text-xs sm:text-sm text-[#5c5249] mt-1">
                  Review cake weights, bespoke customization details, and
                  cold-chain delivery preferences.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  href="/menu"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4a413a] hover:text-[#a35229] bg-white border border-[#dfd6ca] px-4 py-2.5 rounded-xl transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Continue Shopping</span>
                </Link>

                {cartCount > 0 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#786c61] hover:text-[#c93b2b] bg-white border border-[#dfd6ca] hover:border-[#e4b8b2] px-3.5 py-2.5 rounded-xl transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Bag</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Main Cart Content */}
        <section className="max-w-7xl mx-auto px-4 md:px-10 py-8 md:py-12">
          {!hydrated ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-4">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="bg-white rounded-2xl border border-[#ebe5dd] p-5 h-36 animate-pulse"
                  />
                ))}
              </div>
              <div className="lg:col-span-4 bg-white rounded-2xl border border-[#ebe5dd] h-96 animate-pulse" />
            </div>
          ) : cartCount === 0 ? (
            <div className="bg-white border border-[#ebe5dd] rounded-2xl p-10 md:p-16 text-center max-w-xl mx-auto space-y-5 shadow-2xs">
              <div className="w-16 h-16 rounded-2xl bg-[#f8f3ec] border border-[#ebe3d8] text-[#a35229] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-7 h-7" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#181310]">
                  Your shopping bag is empty
                </h2>
                <p className="text-xs sm:text-sm text-[#6e6359] leading-relaxed max-w-md mx-auto">
                  Explore our chilled Lov&apos;u&apos;da pull-tab cake cans,
                  Belgian chocolate gateaux, and customizable celebration cakes.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/menu"
                  className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold px-6 py-3.5 rounded-xl transition"
                >
                  <span>Browse Patisserie Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                {wishlist.length > 0 && (
                  <Link
                    href="/wishlist"
                    className="inline-flex items-center gap-2 bg-[#fdf3f1] hover:bg-[#fae6e2] text-[#9e2a1c] border border-[#e4b8b2] text-xs font-bold px-5 py-3.5 rounded-xl transition"
                  >
                    <Heart className="w-3.5 h-3.5 fill-[#c93b2b] text-[#c93b2b]" />
                    <span>View Saved Wishlist ({wishlist.length})</span>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT COLUMN */}
              <div className="lg:col-span-8 space-y-6">
                {/* 1. Free Chilled Delivery Progress Banner */}
                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5">
                  <div className="flex items-center justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#181310]">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          amountToFreeDelivery === 0
                            ? "bg-[#eef7f1] text-[#1f7a3f]"
                            : "bg-[#f8f3ec] text-[#a35229]"
                        }`}
                      >
                        <Truck className="w-4 h-4" />
                      </span>
                      {amountToFreeDelivery === 0 ? (
                        <span>
                          Complimentary 2-hour chilled delivery unlocked!
                        </span>
                      ) : (
                        <span>
                          Add{" "}
                          <span className="text-[#a35229]">
                            ₹{amountToFreeDelivery.toLocaleString("en-IN")}
                          </span>{" "}
                          more for FREE chilled delivery
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-extrabold text-[#786c61] tabular-nums">
                      {deliveryProgressPct}%
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-[#f0eae1] overflow-hidden">
                    <div
                      style={{ width: `${deliveryProgressPct}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${
                        amountToFreeDelivery === 0
                          ? "bg-[#1f7a3f]"
                          : "bg-[#a35229]"
                      }`}
                    />
                  </div>
                </div>

                {/* 2. Cart Item Cards with Cake Customization Summary & Edit Button */}
                <div className="bg-white rounded-2xl border border-[#ebe5dd] divide-y divide-[#f0eae1] overflow-hidden">
                  {cartItems.map((entry, idx) => {
                    const { product: item, qty } = entry;
                    const lineTotal = item.price * qty;
                    const baseId = extractBaseProductId(item);
                    const catalogProduct =
                      products.find((p) => Number(p.id) === baseId) || item;

                    const isCake = isWeightedCakeProduct(catalogProduct);
                    const weightOptions = isCake
                      ? getCakeWeightOptions(catalogProduct)
                      : [];
                    const currentWeightLabel =
                      item.customization?.weight ||
                      (item.weight && item.weight !== "Fresh Pack"
                        ? item.weight
                        : getDefaultCakeWeight(catalogProduct)?.label ||
                          item.weight);

                    const sources = expandImageCandidates(
                      item.image,
                      item.rawImage,
                      FALLBACK_PRODUCT_IMAGE,
                      idx
                    );

                    return (
                      <div
                        key={item.id}
                        className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-5 hover:bg-[#fcfbf9] transition"
                      >
                        <div className="relative w-full sm:w-28 h-44 sm:h-28 rounded-xl overflow-hidden bg-[#f2ede6] border border-[#ebe5dd] shrink-0">
                          <SmartImage
                            sources={sources}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          {item.customization && (
                            <span className="absolute bottom-2 left-2 bg-[#181310]/90 text-[#eab665] text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded">
                              Customized
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex items-center gap-2 text-[11px] font-semibold text-[#786c61]">
                                <DietaryIndicator eggless={item.eggless} />
                                <span>
                                  {item.eggless
                                    ? "100% Eggless"
                                    : "Contains Egg"}
                                </span>
                                <span>·</span>
                                <span className="truncate">
                                  {item.category}
                                </span>
                                {currentWeightLabel && (
                                  <>
                                    <span>·</span>
                                    <span className="font-bold text-[#a35229]">
                                      {currentWeightLabel}
                                    </span>
                                  </>
                                )}
                              </div>

                              <h2 className="text-base sm:text-lg font-extrabold text-[#181310] leading-snug">
                                {item.name}
                              </h2>

                              <p className="text-xs text-[#6e6359] line-clamp-1">
                                {item.subtitle}
                              </p>

                              {/* Quick Weight Switcher */}
                              {weightOptions.length > 0 && (
                                <div className="pt-1 flex items-center gap-2 flex-wrap">
                                  <span className="text-[11px] font-bold text-[#786c61]">
                                    Weight:
                                  </span>
                                  <CakeWeightSelector
                                    options={weightOptions}
                                    selectedLabel={currentWeightLabel}
                                    onSelect={(nextOpt) =>
                                      changeCartItemWeight(item, qty, nextOpt)
                                    }
                                    variant="compact"
                                  />
                                </div>
                              )}

                              {/* Carried-Forward Cake Customization Details Card */}
                              {item.customization && (
                                <div className="mt-2.5 p-3.5 rounded-xl bg-[#f8f3ec] border border-[#e6dccf] space-y-1.5 text-xs">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] uppercase tracking-[0.14em] font-extrabold text-[#a35229] inline-flex items-center gap-1">
                                      <Sparkles className="w-3 h-3" />
                                      <span>Cake Customization Details</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setEditingEntry(entry)}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#181310] hover:text-[#a35229] transition"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      <span>Edit</span>
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#3d342e]">
                                    <p>
                                      <strong className="text-[#181310]">
                                        Flavour:
                                      </strong>{" "}
                                      {item.customization.flavour}
                                    </p>
                                    <p>
                                      <strong className="text-[#181310]">
                                        Weight:
                                      </strong>{" "}
                                      {item.customization.weight}
                                    </p>
                                    {item.customization.customMessage && (
                                      <p className="sm:col-span-2">
                                        <strong className="text-[#181310]">
                                          Custom Message:
                                        </strong>{" "}
                                        &ldquo;
                                        {item.customization.customMessage}
                                        &rdquo;
                                      </p>
                                    )}
                                    {item.customization.designRequirements && (
                                      <p className="sm:col-span-2 leading-relaxed">
                                        <strong className="text-[#181310]">
                                          Design Requirements:
                                        </strong>{" "}
                                        {item.customization.designRequirements}
                                      </p>
                                    )}
                                  </div>

                                  {item.customization.referenceImageDataUrl && (
                                    <div className="pt-1.5 flex items-center gap-2.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewRefImage(
                                            item.customization
                                              ?.referenceImageDataUrl || null
                                          )
                                        }
                                        className="group/ref relative w-12 h-12 rounded-lg overflow-hidden border border-[#d6c9b8] bg-white shrink-0"
                                      >
                                        <img
                                          src={
                                            item.customization
                                              .referenceImageDataUrl
                                          }
                                          alt="Cake reference"
                                          className="w-full h-full object-cover"
                                        />
                                      </button>
                                      <div className="min-w-0 text-[11px]">
                                        <p className="font-bold text-[#185e31]">
                                          Reference Image Attached
                                        </p>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPreviewRefImage(
                                              item.customization
                                                ?.referenceImageDataUrl || null
                                            )
                                          }
                                          className="text-[#a35229] font-semibold hover:underline truncate block"
                                        >
                                          View full reference photo
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-base sm:text-lg font-extrabold text-[#181310] tabular-nums">
                                ₹{lineTotal.toLocaleString("en-IN")}
                              </p>
                              <p className="text-[11px] text-[#786c61] tabular-nums">
                                ₹{item.price.toLocaleString("en-IN")} each
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#f5f0e8]">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <div className="inline-flex items-center bg-[#f7f4f0] border border-[#e3dcd3] rounded-xl p-1 tabular-nums">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item, -1)}
                                  aria-label="Decrease quantity"
                                  className="w-7 h-7 rounded-lg hover:bg-white text-[#181310] flex items-center justify-center transition"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="px-3.5 text-xs font-extrabold text-[#181310]">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item, 1)}
                                  aria-label="Increase quantity"
                                  className="w-7 h-7 rounded-lg hover:bg-white text-[#181310] flex items-center justify-center transition"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {isCake && !item.customization && (
                                <button
                                  type="button"
                                  onClick={() => setEditingEntry(entry)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#f8f3ec] hover:bg-[#efe6da] border border-[#e3d7c7] text-xs font-bold text-[#a35229] transition"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>Customize Cake</span>
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-4 text-xs font-semibold">
                              <button
                                type="button"
                                onClick={() => saveForLater(item)}
                                className="inline-flex items-center gap-1.5 text-[#5c5249] hover:text-[#a35229] transition"
                              >
                                <Bookmark className="w-3.5 h-3.5" />
                                <span>Save for Later</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => removeItem(item.id, item.name)}
                                className="inline-flex items-center gap-1.5 text-[#786c61] hover:text-[#c93b2b] transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 3. General Order Greeting Card & Kitchen Instructions */}
                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-[#f8f3ec] text-[#a35229] flex items-center justify-center">
                        <Gift className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-extrabold text-[#181310]">
                          Order Greeting Card &amp; Delivery Notes
                        </h3>
                        <p className="text-[11px] text-[#6e6359]">
                          General box greeting note &amp; complimentary cutlery
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#1f7a3f] bg-[#eef7f1] px-2.5 py-1 rounded-md">
                      Complimentary
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Box Greeting Card Note (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={45}
                        value={cakeMessage}
                        onChange={(e) => setCakeMessage(e.target.value)}
                        placeholder="e.g. Best Wishes! (Max 45 chars)"
                        className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-xl px-3.5 py-2.5 text-xs text-[#181310] placeholder-[#8c8074] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Delivery / Kitchen Instructions
                      </label>
                      <input
                        type="text"
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="Gate code, call on arrival, etc."
                        className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-xl px-3.5 py-2.5 text-xs text-[#181310] placeholder-[#8c8074] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={includeCutlery}
                      onChange={(e) => setIncludeCutlery(e.target.checked)}
                      className="w-4 h-4 accent-[#181310] rounded"
                    />
                    <span className="text-xs font-medium text-[#4a413a]">
                      Include complimentary cake knife, wooden spoons &amp;
                      birthday candles
                    </span>
                  </label>
                </div>
              </div>

              {/* RIGHT COLUMN: Sticky Order & Payment Summary */}
              <aside className="lg:col-span-4 lg:sticky lg:top-28 space-y-4">
                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5 sm:p-6 space-y-5 shadow-2xs">
                  <h2 className="text-base font-extrabold text-[#181310] tracking-tight">
                    Order &amp; Delivery Summary
                  </h2>

                  <div className="space-y-2.5">
                    <p className="text-[11px] uppercase tracking-[0.13em] text-[#786c61] font-extrabold">
                      Fulfillment Method
                    </p>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-[#f5f0e8] rounded-xl">
                      <button
                        type="button"
                        onClick={() => setFulfillment("delivery")}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                          fulfillment === "delivery"
                            ? "bg-white text-[#181310] shadow-2xs"
                            : "text-[#6e6359] hover:text-[#181310]"
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>2-Hr Delivery</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFulfillment("pickup")}
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                          fulfillment === "pickup"
                            ? "bg-white text-[#181310] shadow-2xs"
                            : "text-[#6e6359] hover:text-[#181310]"
                        }`}
                      >
                        <Store className="w-3.5 h-3.5" />
                        <span>Store Pickup</span>
                      </button>
                    </div>

                    {fulfillment === "pickup" && (
                      <div className="pt-1">
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1">
                          Select Pickup Experience Center
                        </label>
                        <select
                          value={selectedOutlet}
                          onChange={(e) => setSelectedOutlet(e.target.value)}
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-xl px-3 py-2.5 text-xs font-semibold text-[#181310] focus:outline-none"
                        >
                          {PICKUP_OUTLETS.map((branch) => (
                            <option key={branch} value={branch}>
                              {branch}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Promo Code Input */}
                  <div className="pt-4 border-t border-[#f0eae1] space-y-2">
                    <p className="text-[11px] uppercase tracking-[0.13em] text-[#786c61] font-extrabold">
                      Promo / Club Code
                    </p>

                    {appliedPromo ? (
                      <div className="flex items-center justify-between bg-[#eef7f1] border border-[#b7dfc4] px-3.5 py-2.5 rounded-xl text-xs">
                        <div className="flex items-center gap-2 font-bold text-[#185e31]">
                          <Tag className="w-3.5 h-3.5" />
                          <span>{appliedPromo} Applied</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAppliedPromo(null)}
                          className="text-[#185e31] hover:text-[#181310]"
                          aria-label="Remove promo code"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleApplyPromo} className="flex gap-2">
                        <input
                          type="text"
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value);
                            if (promoFeedback) setPromoFeedback(null);
                          }}
                          placeholder="Try PALOODA10"
                          className="flex-1 bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-xl px-3.5 py-2 text-xs font-semibold uppercase text-[#181310] placeholder:normal-case placeholder-[#8c8074] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-[#f5efe8] hover:bg-[#181310] text-[#181310] hover:text-white text-xs font-bold transition shrink-0"
                        >
                          Apply
                        </button>
                      </form>
                    )}

                    {promoFeedback && (
                      <p className="text-[11px] font-medium text-[#a35229]">
                        {promoFeedback}
                      </p>
                    )}
                  </div>

                  {/* Separated Online Payment vs Cash on Delivery Radio Options */}
                  <div className="pt-4 border-t border-[#f0eae1] space-y-2.5">
                    <p className="text-[11px] uppercase tracking-[0.13em] text-[#786c61] font-extrabold">
                      Payment Method
                    </p>

                    <label
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                        paymentMethod === "online"
                          ? "bg-[#faf8f5] border-[#181310]"
                          : "bg-white border-[#e6dfd5] hover:border-[#cfc4b6]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="online"
                        checked={paymentMethod === "online"}
                        onChange={() => setPaymentMethod("online")}
                        className="mt-0.5 accent-[#181310]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#181310]">
                            Online Payment
                          </span>
                          <CreditCard className="w-4 h-4 text-[#a35229]" />
                        </div>
                        <p className="text-[11px] text-[#6e6359] mt-0.5">
                          UPI (GPay / PhonePe), Cards &amp; NetBanking
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                        paymentMethod === "cod"
                          ? "bg-[#faf8f5] border-[#181310]"
                          : "bg-white border-[#e6dfd5] hover:border-[#cfc4b6]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cod"
                        checked={paymentMethod === "cod"}
                        onChange={() => setPaymentMethod("cod")}
                        className="mt-0.5 accent-[#181310]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#181310]">
                            Cash on Delivery (COD)
                          </span>
                          <Banknote className="w-4 h-4 text-[#1f7a3f]" />
                        </div>
                        <p className="text-[11px] text-[#6e6359] mt-0.5">
                          Pay by cash or scan UPI at doorstep / counter
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Price Breakdown */}
                  <div className="pt-4 border-t border-[#f0eae1] space-y-2.5 text-xs">
                    <div className="flex items-center justify-between text-[#5c5249]">
                      <span>Item Subtotal ({cartCount} items)</span>
                      <span className="font-bold text-[#181310] tabular-nums">
                        ₹{itemSubtotal.toLocaleString("en-IN")}
                      </span>
                    </div>

                    {discountAmount > 0 && (
                      <div className="flex items-center justify-between text-[#1f7a3f]">
                        <span>Club Discount ({appliedPromo})</span>
                        <span className="font-bold tabular-nums">
                          −₹{discountAmount.toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[#5c5249]">
                      <span>Insulated Cold-Pack Box</span>
                      <span className="font-bold text-[#1f7a3f]">FREE</span>
                    </div>

                    <div className="flex items-center justify-between text-[#5c5249]">
                      <span>
                        {fulfillment === "pickup"
                          ? "Express Counter Pickup"
                          : "Chilled 2-Hr Delivery"}
                      </span>
                      {deliveryFee === 0 ? (
                        <span className="font-bold text-[#1f7a3f]">FREE</span>
                      ) : (
                        <span className="font-bold text-[#181310] tabular-nums">
                          ₹{deliveryFee}
                        </span>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#ebe5dd] flex items-baseline justify-between">
                      <div>
                        <span className="text-sm font-extrabold text-[#181310]">
                          Total Payable
                        </span>
                        <p className="text-[10px] text-[#786c61]">
                          Inclusive of all taxes
                        </p>
                      </div>
                      <span className="text-xl font-extrabold text-[#181310] tabular-nums">
                        ₹{grandTotal.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  <Link
                    href="/checkout"
                    onClick={(e) => {
                      if (cartItems.length === 0) {
                        e.preventDefault();
                        return;
                      }
                      handleProceedToCheckout();
                    }}
                    className="w-full bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-extrabold py-4 px-5 rounded-xl inline-flex items-center justify-between transition shadow-sm"
                  >
                    <span>
                      {paymentMethod === "cod"
                        ? "Proceed with COD"
                        : "Proceed to Checkout"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <span>₹{grandTotal.toLocaleString("en-IN")}</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </Link>
                </div>

                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-4 space-y-3">
                  <div className="flex items-center gap-2.5 text-xs">
                    <ThermometerSnowflake className="w-4 h-4 text-[#a35229] shrink-0" />
                    <span className="text-[#4a413a] font-medium">
                      Dispatched chilled at <strong>2°C–4°C</strong> from our
                      nearest kitchen
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs">
                    <Sparkles className="w-4 h-4 text-[#a35229] shrink-0" />
                    <span className="text-[#4a413a] font-medium">
                      <strong>Zero premix</strong> — pure dairy cream &amp;
                      Belgian couverture
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs">
                    <ShieldCheck className="w-4 h-4 text-[#1f7a3f] shrink-0" />
                    <span className="text-[#4a413a] font-medium">
                      FSSAI certified kitchens · Secure patisserie checkout
                    </span>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </section>

        {/* Cross-Sell Section */}
        {crossSellProducts.length > 0 && (
          <section className="bg-white border-t border-[#ebe5dd] py-12 md:py-16">
            <div className="max-w-7xl mx-auto px-4 md:px-10">
              <div className="flex items-end justify-between gap-4 mb-7">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.15em] text-[#a35229] font-extrabold">
                    COMPLETE YOUR ORDER
                  </p>
                  <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#181310] mt-1">
                    Pair With Chilled Cake Cans &amp; Picks
                  </h2>
                </div>
                <Link
                  href="/menu"
                  className="text-xs font-bold text-[#a35229] hover:underline shrink-0"
                >
                  View Full Menu →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {crossSellProducts.map((product, idx) => {
                  const defaultOpt = getDefaultCakeWeight(product);
                  const displayPrice = defaultOpt
                    ? defaultOpt.price
                    : product.price;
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
                      className="group bg-[#faf8f5] rounded-xl border border-[#ebe5dd] hover:border-[#cfc4b6] overflow-hidden flex flex-col justify-between transition"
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

                        <div className="p-4 space-y-1">
                          <div className="flex items-center justify-between text-xs text-[#786c61]">
                            <span className="truncate pr-2">
                              {product.category}
                              {defaultOpt ? ` · ${defaultOpt.label}` : ""}
                            </span>
                            <DietaryIndicator eggless={product.eggless} />
                          </div>
                          <h3 className="text-sm font-bold text-[#181310] leading-snug">
                            {product.name}
                          </h3>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-3 border-t border-[#ebe5dd] flex items-center justify-between">
                        <span className="text-sm font-extrabold text-[#181310] tabular-nums">
                          ₹{displayPrice.toLocaleString("en-IN")}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const weighted = buildWeightedCartProduct(
                              product,
                              defaultOpt
                            );
                            updateCartQty(weighted, 1);
                            showToast(
                              `Added ${product.name}${
                                defaultOpt ? ` (${defaultOpt.label})` : ""
                              } to your bag`
                            );
                          }}
                          className="bg-white hover:bg-[#181310] text-[#181310] hover:text-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold px-3.5 py-2 rounded-lg transition"
                        >
                          + Add to Bag
                        </button>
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

      {/* Edit / Add Cake Customization Modal Inside Cart */}
      <CakeCustomizerModal
        product={
          editingEntry
            ? products.find(
                (p) =>
                  Number(p.id) === extractBaseProductId(editingEntry.product)
              ) || editingEntry.product
            : null
        }
        isOpen={Boolean(editingEntry)}
        initialCustomization={editingEntry?.product.customization || null}
        submitLabel="Save Cake Customization"
        onClose={() => setEditingEntry(null)}
        onConfirm={(chosenWeight, customization) => {
          if (!editingEntry) return;
          handleUpdateCartCustomization(
            editingEntry,
            chosenWeight,
            customization
          );
        }}
      />

      {/* Full-Size Reference Image Lightbox */}
      {previewRefImage && (
        <div
          onClick={() => setPreviewRefImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-white p-3 rounded-2xl max-w-lg w-full shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setPreviewRefImage(null)}
              aria-label="Close preview"
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-[#181310]/80 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewRefImage}
              alt="Uploaded cake reference"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}