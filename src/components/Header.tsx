"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Search,
  Heart,
  ShoppingBag,
  Phone,
  X,
  ArrowRight,
  Plus,
  Minus,
  Trash2,
  Truck,
  Gift,
  ChevronDown,
  CreditCard,
  Banknote,
  Sparkles,
  User,
  LogOut,
} from "lucide-react";
import { PRODUCTS } from "../data/catalog";

export interface CakeCustomizationSummary {
  flavour: string;
  weight: string;
  customMessage: string;
  designRequirements: string;
  referenceImageDataUrl?: string;
  referenceImageName?: string;
}

export interface SearchableProduct {
  id: number;
  parentProductId?: number;
  variationId?: number;
  name: string;
  subtitle?: string;
  category: string;
  categories?: string[];
  weight?: string;
  eggless?: boolean;
  rawImage?: string;
  price: number;
  image: string;
  permalink?: string;
  customization?: CakeCustomizationSummary;
}

interface DrawerCartEntry {
  product: SearchableProduct;
  qty: number;
}

interface HeaderAuthUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  district?: string;
  memberCode?: string;
}

interface HeaderProps {
  cartCount: number;
  cartTotal: number;
  wishlistCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenCart?: () => void;
  products?: SearchableProduct[];
  onQuickAdd?: (product: SearchableProduct) => void;
}

type PaymentMethod = "online" | "cod";

const FALLBACK_THUMB =
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=300&q=80";

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";
const ORDER_PREFS_KEY = "palooda_order_prefs_v1";
const AUTH_USER_KEY = "palooda_auth_user_v1";

const FREE_DELIVERY_THRESHOLD = 500;
const STANDARD_DELIVERY_FEE = 49;

// Defers cross-page storage sync outside React's render phase
function broadcastStorageChange() {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    window.dispatchEvent(new Event("storage"));
  }, 0);
}

function resolveProductThumb(primary?: string, rawImage?: string): string {
  const candidate = (primary || rawImage || "").trim();
  if (!candidate || candidate.includes("woocommerce-placeholder")) {
    return FALLBACK_THUMB;
  }
  if (candidate.startsWith("//")) return `https:${candidate}`;
  if (candidate.startsWith("http://")) {
    return candidate.replace(/^http:\/\//i, "https://");
  }
  if (
    candidate.includes("palooda.com") &&
    !candidate.startsWith("/api/catalog?image=")
  ) {
    return `/api/catalog?image=${encodeURIComponent(candidate)}&kind=product&fb=0`;
  }
  return candidate;
}

function DietaryDot({ eggless = true }: { eggless?: boolean }) {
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

export default function Header({
  cartCount,
  cartTotal,
  wishlistCount,
  searchQuery,
  onSearchChange,
  products,
  onQuickAdd,
}: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [fetchedProducts, setFetchedProducts] =
    useState<SearchableProduct[]>(PRODUCTS);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Auth User & Account Menu State
  const [authUser, setAuthUser] = useState<HeaderAuthUser | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  // Upgraded Side Cart Drawer State
  const [sideCartOpen, setSideCartOpen] = useState(false);
  const [syncedCart, setSyncedCart] = useState<Record<number, DrawerCartEntry>>(
    {}
  );
  const [syncedWishlist, setSyncedWishlist] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Refs prevent side-effects inside React setState updater functions
  const cartRef = useRef<Record<number, DrawerCartEntry>>({});
  const wishlistRef = useRef<number[]>([]);

  // Side Cart Customizations & Payment Options
  const [noteOpen, setNoteOpen] = useState(false);
  const [cakeMessage, setCakeMessage] = useState("");
  const [includeCutlery, setIncludeCutlery] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online");

  const desktopWrapRef = useRef<HTMLDivElement | null>(null);
  const mobileWrapRef = useRef<HTMLDivElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  // Read shared cart, wishlist, order preferences, and signed-in member from localStorage
  const syncFromStorage = useCallback(() => {
    try {
      const rawCart = localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart);
        const validCart = parsed && typeof parsed === "object" ? parsed : {};
        cartRef.current = validCart;
        setSyncedCart(validCart);
      } else {
        cartRef.current = {};
        setSyncedCart({});
      }

      const rawWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (rawWish) {
        const parsedWish = JSON.parse(rawWish);
        const validWish = Array.isArray(parsedWish)
          ? parsedWish.map((id) => Number(id))
          : [];
        wishlistRef.current = validWish;
        setSyncedWishlist(validWish);
      } else {
        wishlistRef.current = [];
        setSyncedWishlist([]);
      }

      const rawPrefs = localStorage.getItem(ORDER_PREFS_KEY);
      if (rawPrefs) {
        const prefs = JSON.parse(rawPrefs);
        if (prefs.paymentMethod) setPaymentMethod(prefs.paymentMethod);
        if (typeof prefs.cakeMessage === "string") {
          setCakeMessage(prefs.cakeMessage);
          if (prefs.cakeMessage.trim()) setNoteOpen(true);
        }
        if (typeof prefs.includeCutlery === "boolean") {
          setIncludeCutlery(prefs.includeCutlery);
        }
      }

      const rawAuth = localStorage.getItem(AUTH_USER_KEY);
      if (rawAuth) {
        const parsedUser = JSON.parse(rawAuth);
        setAuthUser(parsedUser && parsedUser.fullName ? parsedUser : null);
      } else {
        setAuthUser(null);
      }
    } catch {
      // Ignore storage parse issues
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    syncFromStorage();
    const timer = window.setTimeout(syncFromStorage, 30);
    return () => window.clearTimeout(timer);
  }, [
    syncFromStorage,
    pathname,
    cartCount,
    cartTotal,
    wishlistCount,
    sideCartOpen,
  ]);

  useEffect(() => {
    const onStorage = () => {
      window.setTimeout(syncFromStorage, 0);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [syncFromStorage]);

  // Persist cake message & payment preference for Full Cart / Checkout
  const saveOrderPrefs = useCallback(() => {
    try {
      const existingRaw = localStorage.getItem(ORDER_PREFS_KEY);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      localStorage.setItem(
        ORDER_PREFS_KEY,
        JSON.stringify({
          ...existing,
          paymentMethod,
          cakeMessage,
          includeCutlery,
        })
      );
    } catch {
      // Ignore storage write issues
    }
  }, [paymentMethod, cakeMessage, includeCutlery]);

  useEffect(() => {
    if (!hydrated) return;
    saveOrderPrefs();
  }, [hydrated, saveOrderPrefs]);

  // Lock page scroll & handle Escape when Side Cart is open
  useEffect(() => {
    if (!sideCartOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSideCartOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sideCartOpen]);

  // Cache live products when passed from parent
  useEffect(() => {
    if (products && products.length > 0 && products !== PRODUCTS) {
      try {
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(products));
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [products]);

  // Load live WooCommerce catalog automatically if products prop wasn't passed
  useEffect(() => {
    if (products && products.length > 0) return;

    let active = true;
    fetch("/api/catalog?limit=100", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (
          active &&
          Array.isArray(data?.products) &&
          data.products.length > 0
        ) {
          setFetchedProducts(data.products);
          try {
            localStorage.setItem(
              CATALOG_CACHE_KEY,
              JSON.stringify(data.products)
            );
          } catch {
            // Ignore storage quota issues
          }
        }
      })
      .catch(() => {
        // Keeps local PRODUCTS fallback if offline
      });

    return () => {
      active = false;
    };
  }, [products]);

  // Close search & account dropdowns when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      const inDesktop = desktopWrapRef.current?.contains(target);
      const inMobile = mobileWrapRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setDropdownOpen(false);
      }
      if (!accountMenuRef.current?.contains(target)) {
        setAccountMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Safe Side Cart Item Mutation Handlers
  const updateDrawerItemQty = useCallback(
    (product: SearchableProduct, delta: number) => {
      const current = cartRef.current;
      const nextQty = (current[product.id]?.qty || 0) + delta;
      let updated: Record<number, DrawerCartEntry>;

      if (nextQty <= 0) {
        updated = { ...current };
        delete updated[product.id];
      } else {
        updated = {
          ...current,
          [product.id]: {
            product: {
              ...product,
              subtitle:
                product.subtitle ||
                "Freshly prepared daily at Palooda Dessert Club",
              weight: product.weight || "Fresh Pack",
              eggless: product.eggless ?? true,
            },
            qty: nextQty,
          },
        };
      }

      cartRef.current = updated;
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota issues
      }
      setSyncedCart(updated);
      broadcastStorageChange();
    },
    []
  );

  const removeDrawerItem = useCallback((id: number) => {
    const updated = { ...cartRef.current };
    delete updated[id];

    cartRef.current = updated;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota issues
    }
    setSyncedCart(updated);
    broadcastStorageChange();
  }, []);

  const clearDrawerCart = useCallback(() => {
    cartRef.current = {};
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({}));
    } catch {
      // Ignore quota issues
    }
    setSyncedCart({});
    broadcastStorageChange();
  }, []);

  const toggleDrawerWishlist = useCallback((id: number) => {
    const numId = Number(id);
    const current = wishlistRef.current;
    const updated = current.includes(numId)
      ? current.filter((item) => item !== numId)
      : [...current, numId];

    wishlistRef.current = updated;
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota issues
    }
    setSyncedWishlist(updated);
    broadcastStorageChange();
  }, []);

  const catalogSource =
    products && products.length > 0 ? products : fetchedProducts;

  const drawerItems = useMemo(() => Object.values(syncedCart), [syncedCart]);
  const liveCount = useMemo(
    () => drawerItems.reduce((sum, e) => sum + e.qty, 0),
    [drawerItems]
  );
  const liveSubtotal = useMemo(
    () => drawerItems.reduce((sum, e) => sum + e.qty * e.product.price, 0),
    [drawerItems]
  );

  const badgeCount = hydrated ? liveCount : cartCount;
  const badgeTotal = hydrated ? liveSubtotal : cartTotal;
  const badgeWishlist = hydrated ? syncedWishlist.length : wishlistCount;

  // Delivery threshold math for Side Cart
  const amountToFreeDelivery = Math.max(
    0,
    FREE_DELIVERY_THRESHOLD - liveSubtotal
  );
  const deliveryProgressPct = Math.min(
    100,
    Math.round((liveSubtotal / FREE_DELIVERY_THRESHOLD) * 100)
  );
  const deliveryFee =
    liveCount === 0 || liveSubtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : STANDARD_DELIVERY_FEE;
  const grandTotal = liveSubtotal + deliveryFee;

  // Cross-sell recommendations inside Side Cart
  const crossSellItems = useMemo(() => {
    const inBagBaseIds = new Set(
      drawerItems.map((i) => {
        if (i.product.parentProductId) return Number(i.product.parentProductId);
        const raw = Number(i.product.id);
        return raw >= 100000 ? Math.floor(raw / 1000) : raw;
      })
    );
    const available = catalogSource.filter(
      (p) => !inBagBaseIds.has(Number(p.id))
    );
    const cans = available.filter((p) =>
      `${p.name} ${p.category} ${(p.categories || []).join(" ")}`
        .toLowerCase()
        .includes("lov")
    );
    const others = available.filter((p) => !cans.includes(p));
    return [...cans, ...others].slice(0, 3);
  }, [catalogSource, drawerItems]);

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const matchedProducts = useMemo(() => {
    if (!trimmedQuery) return [];
    const tokens = trimmedQuery.split(/\s+/);

    return catalogSource.filter((item) => {
      const haystack = [
        item.name,
        item.subtitle || "",
        item.category,
        ...(item.categories || []),
      ]
        .join(" ")
        .toLowerCase();

      return tokens.every((token) => haystack.includes(token));
    });
  }, [catalogSource, trimmedQuery]);

  const jumpToMenuSection = (nextQuery?: string) => {
    const finalQuery =
      typeof nextQuery === "string" ? nextQuery : searchQuery.trim();

    if (typeof nextQuery === "string") {
      onSearchChange(nextQuery);
    }

    setDropdownOpen(false);
    desktopInputRef.current?.blur();
    mobileInputRef.current?.blur();

    const menuSection = document.getElementById("menu");
    if (
      menuSection &&
      pathname !== "/wishlist" &&
      pathname !== "/categories" &&
      pathname !== "/kitchen" &&
      pathname !== "/outlets" &&
      pathname !== "/cart" &&
      pathname !== "/checkout" &&
      pathname !== "/login" &&
      pathname !== "/logout"
    ) {
      menuSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      router.push(
        finalQuery ? `/menu?q=${encodeURIComponent(finalQuery)}` : "/menu"
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    jumpToMenuSection();
  };

  const renderDropdown = () => {
    if (!dropdownOpen || !trimmedQuery) return null;

    return (
      <div className="absolute left-0 right-0 sm:left-auto sm:right-0 sm:w-80 mt-2 bg-white rounded-xl border border-[#e6dfd5] shadow-xl overflow-hidden z-50">
        {matchedProducts.length === 0 ? (
          <div className="p-4 text-center space-y-1">
            <p className="text-xs font-bold text-[#181310]">
              No desserts found for &ldquo;{searchQuery.trim()}&rdquo;
            </p>
            <p className="text-[11px] text-[#6e6359]">
              Try &ldquo;Lov u da&rdquo;, &ldquo;Choco&rdquo;,
              &ldquo;Vancho&rdquo;, or &ldquo;Cake&rdquo;
            </p>
          </div>
        ) : (
          <>
            <div className="max-h-72 overflow-y-auto divide-y divide-[#f2ede7]">
              {matchedProducts.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 hover:bg-[#faf8f5] flex items-center justify-between gap-2.5 transition"
                >
                  <button
                    type="button"
                    onClick={() => jumpToMenuSection(item.name)}
                    className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                  >
                    <img
                      src={resolveProductThumb(item.image, item.rawImage)}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FALLBACK_THUMB;
                      }}
                      className="w-10 h-10 rounded-lg object-cover bg-[#f2ede6] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#181310] truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#6e6359] truncate tabular-nums">
                        ₹{item.price.toLocaleString("en-IN")} · {item.category}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (onQuickAdd) {
                        onQuickAdd(item);
                      } else {
                        updateDrawerItemQty(item, 1);
                      }
                    }}
                    className="bg-[#f5efe8] hover:bg-[#181310] text-[#181310] hover:text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 shrink-0 transition"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>
              ))}
            </div>

            <Link
              href={`/menu?q=${encodeURIComponent(searchQuery.trim())}`}
              onClick={() => setDropdownOpen(false)}
              className="w-full px-3.5 py-2.5 bg-[#faf8f5] hover:bg-[#f2ece4] border-t border-[#ebe5dd] text-[11px] font-bold text-[#a35229] flex items-center justify-between transition"
            >
              <span>Open all {matchedProducts.length} in Shop Menu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </>
        )}
      </div>
    );
  };

  const firstName = authUser?.fullName
    ? authUser.fullName.trim().split(/\s+/)[0]
    : "";

  return (
    <>
      {/* Slim Utility Bar */}
      <div className="bg-[#181310] text-[#e5ddd3] text-xs py-2">
        <div className="max-w-7xl mx-auto px-4 md:px-10 flex items-center justify-between gap-4">
          <p className="truncate">
            Chilled 2-hour delivery across Kannur, Kozhikode &amp; Kochi · Free
            above ₹500
          </p>
          <a
            href="tel:+917559000000"
            className="hidden sm:inline-flex items-center gap-1.5 text-[#d8b892] hover:text-white transition shrink-0 font-medium"
          >
            <Phone className="w-3 h-3" />
            <span>+91 7559 000 000</span>
          </a>
        </div>
      </div>

      {/* Main Storefront Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#ebe5dd]">
        <div className="max-w-7xl mx-auto px-4 md:px-10 h-20 flex items-center justify-between gap-4 lg:gap-6">
          {/* Clean Brand Wordmark */}
          <Link href="/" className="flex flex-col shrink-0">
            <span className="text-2xl font-extrabold tracking-[-0.04em] text-[#181310] leading-none">
              PALOODA
            </span>
            <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#a35229] mt-1">
              The Dessert Club
            </span>
          </Link>

          {/* Primary Navigation */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[#4a413a]">
            <Link
              href="/menu"
              className={`transition ${
                pathname === "/menu"
                  ? "text-[#a35229] font-bold"
                  : "text-[#181310] hover:text-[#a35229]"
              }`}
            >
              Shop Menu
            </Link>
            <Link
              href="/categories"
              className={`transition ${
                pathname === "/categories"
                  ? "text-[#a35229] font-bold"
                  : "text-[#181310] hover:text-[#a35229]"
              }`}
            >
              Categories
            </Link>
            <Link
              href="/kitchen"
              className={`transition ${
                pathname === "/kitchen"
                  ? "text-[#a35229] font-bold"
                  : "text-[#181310] hover:text-[#a35229]"
              }`}
            >
              Our Kitchen
            </Link>
            <Link
              href="/outlets"
              className={`transition ${
                pathname === "/outlets"
                  ? "text-[#a35229] font-bold"
                  : "text-[#181310] hover:text-[#a35229]"
              }`}
            >
              Outlets (13)
            </Link>
          </nav>

          {/* Search & Actions */}
          <div className="flex items-center gap-2 sm:gap-3 flex-1 lg:flex-initial justify-end">
            <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              <Link
                href="/menu"
                className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border transition ${
                  pathname === "/menu"
                    ? "bg-[#181310] text-white border-[#181310]"
                    : "bg-[#faf8f5] text-[#181310] border-[#e6dfd5]"
                }`}
              >
                Menu
              </Link>
              <Link
                href="/categories"
                className={`hidden sm:inline-block text-xs font-bold px-2.5 py-1.5 rounded-lg border transition ${
                  pathname === "/categories"
                    ? "bg-[#181310] text-white border-[#181310]"
                    : "bg-[#faf8f5] text-[#181310] border-[#e6dfd5]"
                }`}
              >
                Categories
              </Link>
              <Link
                href="/outlets"
                className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border transition ${
                  pathname === "/outlets"
                    ? "bg-[#181310] text-white border-[#181310]"
                    : "bg-[#faf8f5] text-[#181310] border-[#e6dfd5]"
                }`}
              >
                Outlets
              </Link>
            </div>

            <div ref={desktopWrapRef} className="relative hidden sm:block">
              <form
                onSubmit={handleSubmit}
                className="flex items-center w-48 md:w-56 bg-[#f7f4f0] border border-[#e6dfd5] focus-within:border-[#a35229] focus-within:bg-white rounded-lg px-3 py-2 transition"
              >
                <button
                  type="submit"
                  aria-label="Search menu"
                  className="text-[#85796e] hover:text-[#181310] mr-2 shrink-0"
                >
                  <Search className="w-4 h-4" />
                </button>

                <input
                  ref={desktopInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setDropdownOpen(false);
                  }}
                  placeholder="Search cakes, cans..."
                  className="w-full bg-transparent text-xs font-medium text-[#181310] placeholder-[#85796e] focus:outline-none"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange("");
                      desktopInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="text-[#85796e] hover:text-[#181310] ml-1 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>

              {renderDropdown()}
            </div>

            {/* Wishlist Page Trigger (/wishlist) */}
            <Link
              href="/wishlist"
              aria-label="Saved wishlist items"
              className={`relative p-2 transition ${
                pathname === "/wishlist"
                  ? "text-[#c93b2b]"
                  : "text-[#3d342e] hover:text-[#a35229]"
              }`}
            >
              <Heart
                className={`w-5 h-5 stroke-[1.75] ${
                  pathname === "/wishlist" || badgeWishlist > 0
                    ? "fill-[#c93b2b] text-[#c93b2b]"
                    : ""
                }`}
              />
              {badgeWishlist > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#a35229] text-white text-[10px] font-bold flex items-center justify-center">
                  {badgeWishlist}
                </span>
              )}
            </Link>

            {/* Sign In Button OR Active Member Menu with Log Out */}
            {hydrated && authUser ? (
              <div ref={accountMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-label="Member account menu"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-bold transition ${
                    pathname === "/login" || accountMenuOpen
                      ? "bg-[#f8f3ec] border-[#a35229] text-[#181310]"
                      : "bg-[#faf8f5] border-[#e6dfd5] text-[#181310] hover:border-[#cfc4b6]"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-[#a35229] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                    {authUser.fullName.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden md:inline max-w-[84px] truncate">
                    {firstName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#786c61]" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-[#ebe5dd] shadow-xl overflow-hidden z-50">
                    <div className="px-3.5 py-3 bg-[#f8f3ec] border-b border-[#ebe3d8]">
                      <p className="text-xs font-extrabold text-[#181310] truncate">
                        {authUser.fullName}
                      </p>
                      <p className="text-[11px] text-[#6e6359] truncate">
                        {authUser.email || authUser.phone || "Club Member"}
                      </p>
                    </div>

                    <div className="p-1.5 space-y-0.5 text-xs">
                      <Link
                        href="/login"
                        onClick={() => setAccountMenuOpen(false)}
                        className="w-full px-3 py-2 rounded-lg hover:bg-[#faf8f5] text-[#181310] font-semibold flex items-center gap-2 transition"
                      >
                        <User className="w-3.5 h-3.5 text-[#a35229]" />
                        <span>Member Profile</span>
                      </Link>

                      <Link
                        href="/wishlist"
                        onClick={() => setAccountMenuOpen(false)}
                        className="w-full px-3 py-2 rounded-lg hover:bg-[#faf8f5] text-[#181310] font-semibold flex items-center gap-2 transition"
                      >
                        <Heart className="w-3.5 h-3.5 text-[#c93b2b]" />
                        <span>Saved Wishlist ({badgeWishlist})</span>
                      </Link>

                      <div className="my-1 border-t border-[#f0eae1]" />

                      <Link
                        href="/logout"
                        onClick={() => setAccountMenuOpen(false)}
                        className="w-full px-3 py-2 rounded-lg hover:bg-[#fdf3f1] text-[#9e2a1c] font-bold flex items-center gap-2 transition"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Log Out</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href={
                  pathname && pathname !== "/login" && pathname !== "/logout"
                    ? `/login?next=${encodeURIComponent(pathname)}`
                    : "/login"
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-bold shrink-0 transition ${
                  pathname === "/login"
                    ? "bg-[#f8f3ec] border-[#a35229] text-[#a35229]"
                    : "bg-[#faf8f5] hover:bg-[#f2ece4] border-[#e6dfd5] text-[#181310]"
                }`}
              >
                <User className="w-3.5 h-3.5 text-[#a35229]" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}

            {/* Opens Upgraded Professional Side Cart Drawer */}
            <button
              type="button"
              onClick={() => {
                if (pathname === "/cart" || pathname === "/checkout") return;
                syncFromStorage();
                setSideCartOpen(true);
              }}
              className={`inline-flex items-center gap-2 text-white text-xs font-semibold px-3.5 py-2.5 rounded-lg transition tabular-nums shrink-0 ${
                pathname === "/cart" || pathname === "/checkout"
                  ? "bg-[#a35229]"
                  : "bg-[#181310] hover:bg-[#2e2520]"
              }`}
            >
              <ShoppingBag className="w-4 h-4 stroke-[1.8]" />
              <span>
                {badgeCount > 0
                  ? `${badgeCount} · ₹${badgeTotal.toLocaleString("en-IN")}`
                  : "Bag (0)"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div ref={mobileWrapRef} className="relative sm:hidden px-4 pb-3">
          <form
            onSubmit={handleSubmit}
            className="flex items-center bg-[#f7f4f0] border border-[#e6dfd5] focus-within:border-[#a35229] focus-within:bg-white rounded-lg px-3 py-2 transition"
          >
            <button
              type="submit"
              aria-label="Search menu"
              className="text-[#85796e] hover:text-[#181310] mr-2 shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>

            <input
              ref={mobileInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Search Biscoff, Red Velvet, Truffle..."
              className="w-full bg-transparent text-xs font-medium text-[#181310] placeholder-[#85796e] focus:outline-none"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange("");
                  mobileInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="text-[#85796e] hover:text-[#181310] ml-1 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          {renderDropdown()}
        </div>
      </header>

      {/* ================================================================= */}
      {/* PROFESSIONAL SLIDE-OUT SIDE CART DRAWER                           */}
      {/* ================================================================= */}
      {sideCartOpen && (
        <div
          onClick={() => setSideCartOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-[#181310]/45 backdrop-blur-sm"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            aria-label="Shopping bag drawer"
            className="w-full max-w-[430px] bg-[#faf8f5] h-full shadow-2xl border-l border-[#ebe5dd] flex flex-col justify-between"
          >
            {/* 1. Drawer Top Header + Free Delivery Progress Bar */}
            <div className="bg-white border-b border-[#ebe5dd]">
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#f8f3ec] border border-[#ebe3d8] text-[#a35229] flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-extrabold text-[#181310] tracking-tight">
                        Your Patisserie Bag
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-[#181310] text-white text-[10px] font-bold tabular-nums">
                        {liveCount}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6e6359]">
                      2°C–4°C cold-chain dispatch · Fresh batch
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {liveCount > 0 && (
                    <button
                      type="button"
                      onClick={clearDrawerCart}
                      className="text-[11px] font-semibold text-[#786c61] hover:text-[#c93b2b] px-2 py-1 rounded-lg hover:bg-[#fdf3f1] transition"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSideCartOpen(false)}
                    aria-label="Close bag drawer"
                    className="w-8 h-8 rounded-lg border border-[#ebe5dd] hover:border-[#cfc4b6] bg-[#faf8f5] hover:bg-white text-[#4a413a] hover:text-[#181310] flex items-center justify-center transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {liveCount > 0 && (
                <div className="px-5 pb-3.5 pt-0.5">
                  <div className="bg-[#f8f3ec] border border-[#ebe3d8] rounded-xl px-3.5 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#181310]">
                        <Truck
                          className={`w-3.5 h-3.5 shrink-0 ${
                            amountToFreeDelivery === 0
                              ? "text-[#1f7a3f]"
                              : "text-[#a35229]"
                          }`}
                        />
                        {amountToFreeDelivery === 0 ? (
                          <span className="text-[#185e31]">
                            Complimentary 2-hr chilled delivery unlocked!
                          </span>
                        ) : (
                          <span>
                            Add{" "}
                            <span className="text-[#a35229]">
                              ₹{amountToFreeDelivery.toLocaleString("en-IN")}
                            </span>{" "}
                            more for FREE delivery
                          </span>
                        )}
                      </span>
                      <span className="font-extrabold text-[#786c61] tabular-nums">
                        {deliveryProgressPct}%
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-[#e6ddd1] overflow-hidden">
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
                </div>
              )}
            </div>

            {/* 2. Scrollable Middle Section: Item Cards + Cake Note + Cross-Sell */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {liveCount === 0 ? (
                <div className="bg-white border border-[#ebe5dd] rounded-2xl p-8 text-center space-y-4 my-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#f8f3ec] border border-[#ebe3d8] text-[#a35229] flex items-center justify-center mx-auto">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-extrabold text-[#181310]">
                      Your bag is currently empty
                    </h3>
                    <p className="text-xs text-[#6e6359] leading-relaxed">
                      Add a chilled Lov&apos;u&apos;da pull-tab cake can or
                      customized celebration cake from today&apos;s batch.
                    </p>
                  </div>
                  <Link
                    href="/menu"
                    onClick={() => setSideCartOpen(false)}
                    className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold px-5 py-3 rounded-xl transition"
                  >
                    <span>Browse Shop Menu</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <>
                  {/* Upgraded Cart Item Cards with Cake Customization Summary */}
                  <div className="space-y-3">
                    {drawerItems.map(({ product: item, qty }) => {
                      const baseWishId = item.parentProductId
                        ? Number(item.parentProductId)
                        : Number(item.id) >= 100000
                        ? Math.floor(Number(item.id) / 1000)
                        : Number(item.id);
                      const liked = syncedWishlist.includes(baseWishId);
                      const lineTotal = item.price * qty;
                      const displayWeight =
                        item.customization?.weight || item.weight;

                      return (
                        <div
                          key={item.id}
                          className="bg-white rounded-2xl border border-[#ebe5dd] hover:border-[#d8cdbf] p-3.5 flex gap-3.5 transition shadow-2xs"
                        >
                          <img
                            src={resolveProductThumb(item.image, item.rawImage)}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = FALLBACK_THUMB;
                            }}
                            className="w-20 h-20 rounded-xl object-cover bg-[#f2ede6] border border-[#ebe5dd] shrink-0"
                          />

                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#786c61]">
                                  <DietaryDot eggless={item.eggless ?? true} />
                                  <span className="truncate">
                                    {item.category}
                                    {displayWeight ? ` · ${displayWeight}` : ""}
                                  </span>
                                </div>
                                <h4 className="text-[13px] font-extrabold text-[#181310] leading-snug truncate mt-0.5">
                                  {item.name}
                                </h4>
                                <p className="text-[11px] text-[#6e6359] tabular-nums">
                                  ₹{item.price.toLocaleString("en-IN")} each
                                </p>

                                {/* Carried-Forward Cake Customization Preview */}
                                {item.customization && (
                                  <div className="mt-2 p-2 rounded-lg bg-[#f8f3ec] border border-[#e8dfd2] space-y-1 text-[10px] text-[#4a413a]">
                                    <p className="font-bold text-[#a35229] truncate">
                                      Flavour: {item.customization.flavour}
                                    </p>
                                    {item.customization.customMessage && (
                                      <p className="truncate">
                                        <strong>Message:</strong> &ldquo;
                                        {item.customization.customMessage}
                                        &rdquo;
                                      </p>
                                    )}
                                    {item.customization.designRequirements && (
                                      <p className="line-clamp-2">
                                        <strong>Design:</strong>{" "}
                                        {item.customization.designRequirements}
                                      </p>
                                    )}
                                    {item.customization
                                      .referenceImageDataUrl && (
                                      <div className="flex items-center gap-1.5 pt-0.5">
                                        <img
                                          src={
                                            item.customization
                                              .referenceImageDataUrl
                                          }
                                          alt="Cake reference"
                                          className="w-7 h-7 rounded object-cover border border-[#d8cdbf] bg-white shrink-0"
                                        />
                                        <span className="font-semibold text-[#185e31] truncate">
                                          Ref photo attached
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleDrawerWishlist(baseWishId)
                                  }
                                  aria-label="Save to wishlist"
                                  title="Save to wishlist"
                                  className="p-1 text-[#85796e] hover:text-[#c93b2b] transition"
                                >
                                  <Heart
                                    className={`w-3.5 h-3.5 ${
                                      liked
                                        ? "fill-[#c93b2b] text-[#c93b2b]"
                                        : ""
                                    }`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeDrawerItem(item.id)}
                                  aria-label={`Remove ${item.name}`}
                                  title="Remove item"
                                  className="p-1 text-[#85796e] hover:text-[#c93b2b] transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#f4efe8]">
                              <div className="inline-flex items-center bg-[#f7f4f0] border border-[#e3dcd3] rounded-lg p-0.5 tabular-nums">
                                <button
                                  type="button"
                                  onClick={() => updateDrawerItemQty(item, -1)}
                                  aria-label="Decrease quantity"
                                  className="w-6 h-6 rounded-md hover:bg-white text-[#181310] flex items-center justify-center transition"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-2.5 text-xs font-extrabold text-[#181310]">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateDrawerItemQty(item, 1)}
                                  aria-label="Increase quantity"
                                  className="w-6 h-6 rounded-md hover:bg-white text-[#181310] flex items-center justify-center transition"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <span className="text-sm font-extrabold text-[#181310] tabular-nums">
                                ₹{lineTotal.toLocaleString("en-IN")}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Collapsible Box Greeting Card & Complimentary Cutlery */}
                  <div className="bg-white rounded-2xl border border-[#ebe5dd] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setNoteOpen((prev) => !prev)}
                      className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-[#181310] hover:bg-[#fcfaf7] transition"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Gift className="w-3.5 h-3.5 text-[#a35229]" />
                        <span>
                          Add Box Greeting Note / Candles{" "}
                          <span className="text-[#1f7a3f] font-semibold">
                            (Free)
                          </span>
                        </span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#786c61] transition-transform ${
                          noteOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {noteOpen && (
                      <div className="px-4 pb-3.5 pt-1 border-t border-[#f4efe8] space-y-2.5">
                        <input
                          type="text"
                          maxLength={45}
                          value={cakeMessage}
                          onChange={(e) => setCakeMessage(e.target.value)}
                          placeholder="e.g. Happy Birthday! (Max 45 chars)"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-lg px-3 py-2 text-xs text-[#181310] placeholder-[#8c8074] focus:outline-none"
                        />
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={includeCutlery}
                            onChange={(e) =>
                              setIncludeCutlery(e.target.checked)
                            }
                            className="w-3.5 h-3.5 accent-[#181310] rounded"
                          />
                          <span className="text-[11px] text-[#5c5249] font-medium">
                            Include complimentary knife, spoons &amp; candles
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Quick-Add Cross-Sell Strip */}
              {crossSellItems.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#786c61] font-extrabold">
                      Pair With Chilled Picks
                    </p>
                    <Link
                      href="/menu"
                      onClick={() => setSideCartOpen(false)}
                      className="text-[11px] font-bold text-[#a35229] hover:underline"
                    >
                      See Menu
                    </Link>
                  </div>

                  <div className="space-y-2">
                    {crossSellItems.map((rec) => (
                      <div
                        key={rec.id}
                        className="bg-white rounded-xl border border-[#ebe5dd] p-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={resolveProductThumb(rec.image, rec.rawImage)}
                            alt={rec.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = FALLBACK_THUMB;
                            }}
                            className="w-11 h-11 rounded-lg object-cover bg-[#f2ede6] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#181310] truncate">
                              {rec.name}
                            </p>
                            <p className="text-[11px] text-[#6e6359] tabular-nums truncate">
                              ₹{rec.price.toLocaleString("en-IN")} ·{" "}
                              {rec.category}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => updateDrawerItemQty(rec, 1)}
                          className="bg-[#f5efe8] hover:bg-[#181310] text-[#181310] hover:text-white text-[11px] font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 shrink-0 transition"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Sticky Drawer Footer: Payment Radio Cards, Totals & CTAs */}
            {liveCount > 0 && (
              <div className="bg-white border-t border-[#ebe5dd] px-5 py-4 space-y-3.5">
                {/* Explicit Online Payment vs Cash on Delivery Selector */}
                <div className="grid grid-cols-2 gap-2">
                  <label
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer text-xs font-bold transition ${
                      paymentMethod === "online"
                        ? "bg-[#faf8f5] border-[#181310] text-[#181310]"
                        : "bg-white border-[#e6dfd5] text-[#6e6359] hover:border-[#cfc4b6]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="sideCartPayment"
                      value="online"
                      checked={paymentMethod === "online"}
                      onChange={() => setPaymentMethod("online")}
                      className="accent-[#181310]"
                    />
                    <CreditCard className="w-3.5 h-3.5 text-[#a35229] shrink-0" />
                    <span className="truncate">Online Pay</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer text-xs font-bold transition ${
                      paymentMethod === "cod"
                        ? "bg-[#faf8f5] border-[#181310] text-[#181310]"
                        : "bg-white border-[#e6dfd5] text-[#6e6359] hover:border-[#cfc4b6]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="sideCartPayment"
                      value="cod"
                      checked={paymentMethod === "cod"}
                      onChange={() => setPaymentMethod("cod")}
                      className="accent-[#181310]"
                    />
                    <Banknote className="w-3.5 h-3.5 text-[#1f7a3f] shrink-0" />
                    <span className="truncate">Cash / COD</span>
                  </label>
                </div>

                {/* Price Breakdown */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#5c5249]">
                    <span>Item Subtotal ({liveCount})</span>
                    <span className="font-semibold text-[#181310] tabular-nums">
                      ₹{liveSubtotal.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#5c5249]">
                    <span>Chilled 2-Hr Delivery</span>
                    {deliveryFee === 0 ? (
                      <span className="font-bold text-[#1f7a3f]">FREE</span>
                    ) : (
                      <span className="font-semibold text-[#181310] tabular-nums">
                        ₹{deliveryFee}
                      </span>
                    )}
                  </div>
                  <div className="pt-2 border-t border-[#f0eae1] flex items-center justify-between text-sm font-extrabold text-[#181310] tabular-nums">
                    <span>Total Payable</span>
                    <span className="text-base">
                      ₹{grandTotal.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                {/* View Full Bag (/cart) + Direct Next.js /checkout Link */}
                <div className="grid grid-cols-12 gap-2.5">
                  <Link
                    href="/cart"
                    onClick={() => {
                      saveOrderPrefs();
                      setSideCartOpen(false);
                    }}
                    className="col-span-5 inline-flex items-center justify-center bg-[#f8f3ec] hover:bg-[#efe6da] text-[#181310] border border-[#dfd6ca] text-xs font-bold py-3.5 px-3 rounded-xl transition"
                  >
                    View Full Bag
                  </Link>

                  <Link
                    href="/checkout"
                    onClick={() => {
                      saveOrderPrefs();
                      setSideCartOpen(false);
                    }}
                    className="col-span-7 inline-flex items-center justify-center gap-1.5 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-3.5 px-4 rounded-xl transition"
                  >
                    <span>
                      {paymentMethod === "cod" ? "Order COD" : "Checkout"}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}