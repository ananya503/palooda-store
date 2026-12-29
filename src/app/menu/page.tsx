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
  Check,
  CheckCircle2,
  ChevronRight,
  Filter,
  Heart,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import CakeWeightSelector from "../../components/CakeWeightSelector";
import { PRODUCTS } from "../../data/catalog";
import {
  buildWeightedCartProduct,
  CakeWeightOption,
  extractBaseProductId,
  getCakeWeightOptions,
  getDefaultCakeWeight,
  isWeightedCakeProduct,
} from "../../data/cakeWeights";

export interface CakeCustomizationDetails {
  flavour: string;
  weight: string;
  customMessage: string;
  designRequirements: string;
  referenceImageDataUrl?: string;
  referenceImageName?: string;
}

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

type DietaryFilter = "all" | "eggless" | "with-egg";
type SortOption = "featured" | "price-asc" | "price-desc" | "name-asc";

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";

const WEIGHT_FILTER_OPTIONS = ["0.5 kg", "1 kg", "1.5 kg", "2 kg"];
const PRICE_PRESETS = [300, 800, 1500];

const PATISSERIE_CAKE_FLAVOURS = [
  "Signature Original (As Pictured)",
  "Belgian Dark Chocolate Truffle",
  "Classic Madagascar Vanilla",
  "Rich Choco-Vanilla (Vancho)",
  "Red Velvet Cream Cheese",
  "Lotus Biscoff Caramel",
  "Roasted Hazelnut Praline",
  "Butterscotch Praline Crunch",
  "Tender Coconut Fresh Cream",
  "Mocha Coffee Ganache",
];

const CHEESECAKE_FLAVOURS = [
  "Signature Original (As Pictured)",
  "Lotus Biscoff Cheesecake",
  "Blueberry Baked Cheesecake",
  "Belgian Chocolate Cheesecake",
  "Strawberry Cream Cheese",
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

function notifyStorageSync() {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    window.dispatchEvent(new Event("storage"));
  }, 0);
}

function getFlavoursForCake(product: LiveProduct): string[] {
  const lower = `${product.name} ${product.category}`.toLowerCase();
  return lower.includes("cheese")
    ? CHEESECAKE_FLAVOURS
    : PATISSERIE_CAKE_FLAVOURS;
}

function compressReferencePhoto(
  file: File,
  maxDim = 640,
  quality = 0.74
): Promise<{ dataUrl: string; fileName: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file (JPG, PNG, WEBP)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          resolve({
            dataUrl: String(reader.result || ""),
            fileName: file.name,
          });
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve({
          dataUrl: canvas.toDataURL("image/jpeg", quality),
          fileName: file.name,
        });
      };
      img.src = String(reader.result || "");
    };

    reader.readAsDataURL(file);
  });
}

function hashCustomizationKey(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) % 899;
  }
  return hash + 100;
}

function createCustomizedCartItem(
  product: LiveProduct,
  weightOption: CakeWeightOption,
  customization: CakeCustomizationDetails
): LiveProduct {
  const baseId = extractBaseProductId(product);
  const options = getCakeWeightOptions(product);

  const normalized: CakeCustomizationDetails = {
    flavour:
      customization.flavour.trim() || "Signature Original (As Pictured)",
    weight: weightOption.label,
    customMessage: customization.customMessage.trim(),
    designRequirements: customization.designRequirements.trim(),
    referenceImageDataUrl: customization.referenceImageDataUrl,
    referenceImageName: customization.referenceImageName,
  };

  const signature = [
    baseId,
    normalized.weight.toLowerCase(),
    normalized.flavour.toLowerCase(),
    normalized.customMessage.toLowerCase(),
    normalized.designRequirements.toLowerCase(),
    normalized.referenceImageName || "",
    (normalized.referenceImageDataUrl || "").slice(-32),
  ].join("|");

  return {
    ...product,
    id: baseId * 1000 + hashCustomizationKey(signature),
    parentProductId: baseId,
    variationId: weightOption.variationId,
    weight: weightOption.label,
    price: weightOption.price,
    weightOptions: options,
    customization: normalized,
  };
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

export default function ShopMenuPage() {
  const [products, setProducts] = useState<LiveProduct[]>(PRODUCTS);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);

  // Left Sidebar Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [dietaryFilter, setDietaryFilter] = useState<DietaryFilter>("all");
  const [weightFilter, setWeightFilter] = useState<string>("All");
  const [customizableOnly, setCustomizableOnly] = useState(false);
  const [inWishlistOnly, setInWishlistOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Per-card selected weight
  const [selectedWeights, setSelectedWeights] = useState<
    Record<number, string>
  >({});

  // Cart, Wishlist & Quick-View State
  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<LiveProduct | null>(
    null
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Embedded Cake Customization Modal State
  const [customizingProduct, setCustomizingProduct] =
    useState<LiveProduct | null>(null);
  const [modalWeight, setModalWeight] = useState<CakeWeightOption | null>(null);
  const [modalFlavour, setModalFlavour] = useState(
    "Signature Original (As Pictured)"
  );
  const [modalMessage, setModalMessage] = useState("");
  const [modalDesignNotes, setModalDesignNotes] = useState("");
  const [modalRefImage, setModalRefImage] = useState<string | undefined>(
    undefined
  );
  const [modalRefImageName, setModalRefImageName] = useState<
    string | undefined
  >(undefined);
  const [modalUploadError, setModalUploadError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cartRef = useRef<Record<number, CartEntry>>({});
  const wishlistRef = useRef<number[]>([]);

  // Hydrate URL params (?category=, ?q=), shared cart, wishlist, & cached catalog
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlCat = params.get("category");
      const urlQuery = params.get("q");
      if (urlCat) setActiveCategory(urlCat);
      if (urlQuery) setSearchQuery(urlQuery);
    } catch {
      // Ignore URL parse error
    }

    const loadFromStorage = () => {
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
      } catch {
        // Ignore storage read errors
      }
    };

    loadFromStorage();
    window.addEventListener("storage", loadFromStorage);
    return () => window.removeEventListener("storage", loadFromStorage);
  }, []);

  useEffect(() => {
    if (!mobileFiltersOpen && !customizingProduct) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileFiltersOpen, customizingProduct]);

  const syncCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/catalog?limit=100&t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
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
          setIsLive(true);
          try {
            localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(normalized));
          } catch {
            // Ignore quota issues
          }
        }
      }
    } catch {
      setIsLive(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncCatalog();
  }, [syncCatalog]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Resolves active cake weight option (respects per-card click or sidebar weight filter)
  const getActiveWeightOption = useCallback(
    (product: LiveProduct): CakeWeightOption | null => {
      if (!isWeightedCakeProduct(product)) return null;
      const options = getCakeWeightOptions(product);
      if (options.length === 0) return null;

      const chosenLabel = selectedWeights[product.id];
      if (chosenLabel) {
        const match = options.find(
          (o) => o.label.toLowerCase() === chosenLabel.toLowerCase()
        );
        if (match) return match;
      }

      if (weightFilter !== "All") {
        const filterMatch = options.find(
          (o) => o.label.toLowerCase() === weightFilter.toLowerCase()
        );
        if (filterMatch) return filterMatch;
      }

      return getDefaultCakeWeight(product);
    },
    [selectedWeights, weightFilter]
  );

  const getEffectivePrice = useCallback(
    (product: LiveProduct): number => {
      const opt = getActiveWeightOption(product);
      return opt ? opt.price : product.price;
    },
    [getActiveWeightOption]
  );

  const handleSelectWeight = useCallback(
    (productId: number, option: CakeWeightOption) => {
      setSelectedWeights((prev) => ({
        ...prev,
        [productId]: option.label,
      }));
    },
    []
  );

  const openCustomizationModal = useCallback(
    (product: LiveProduct) => {
      const weightOptions = getCakeWeightOptions(product);
      const initialWeight =
        getActiveWeightOption(product) ||
        weightOptions[0] || {
          label: product.weight || "1 kg",
          kg: 1,
          price: product.price,
        };
      const flavours = getFlavoursForCake(product);

      setCustomizingProduct(product);
      setModalWeight(initialWeight);
      setModalFlavour(flavours[0] || "Signature Original (As Pictured)");
      setModalMessage("");
      setModalDesignNotes("");
      setModalRefImage(undefined);
      setModalRefImageName(undefined);
      setModalUploadError(null);
    },
    [getActiveWeightOption]
  );

  const handleReferenceFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setModalUploadError("Please choose an image smaller than 10 MB.");
      return;
    }

    setUploadingPhoto(true);
    setModalUploadError(null);
    try {
      const compressed = await compressReferencePhoto(file);
      setModalRefImage(compressed.dataUrl);
      setModalRefImageName(compressed.fileName);
    } catch (err) {
      setModalUploadError(
        err instanceof Error
          ? err.message
          : "Unable to attach reference image."
      );
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleConfirmCustomization = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customizingProduct || !modalWeight) return;

    const customizedProduct = createCustomizedCartItem(
      customizingProduct,
      modalWeight,
      {
        flavour: modalFlavour,
        weight: modalWeight.label,
        customMessage: modalMessage,
        designRequirements: modalDesignNotes,
        referenceImageDataUrl: modalRefImage,
        referenceImageName: modalRefImageName,
      }
    );

    setSelectedWeights((prev) => ({
      ...prev,
      [customizingProduct.id]: modalWeight.label,
    }));

    const current = cartRef.current;
    const nextQty = (current[customizedProduct.id]?.qty || 0) + 1;
    const updated: Record<number, CartEntry> = {
      ...current,
      [customizedProduct.id]: {
        product: customizedProduct,
        qty: nextQty,
      },
    };

    cartRef.current = updated;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota issues
    }
    setCart(updated);
    notifyStorageSync();
    setCustomizingProduct(null);
    showToast(
      `Customized ${customizingProduct.name} (${modalWeight.label}) added to bag!`
    );
  };

  const updateCartQty = useCallback(
    (
      baseProduct: LiveProduct,
      delta: number,
      explicitWeightOption?: CakeWeightOption | null
    ) => {
      const weightOpt =
        explicitWeightOption !== undefined
          ? explicitWeightOption
          : getActiveWeightOption(baseProduct);

      const cartProduct = buildWeightedCartProduct(baseProduct, weightOpt);
      const current = cartRef.current;
      const nextQty = (current[cartProduct.id]?.qty || 0) + delta;

      let updated: Record<number, CartEntry>;
      if (nextQty <= 0) {
        updated = { ...current };
        delete updated[cartProduct.id];
      } else {
        updated = {
          ...current,
          [cartProduct.id]: { product: cartProduct, qty: nextQty },
        };
      }

      cartRef.current = updated;
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota errors
      }
      setCart(updated);
      notifyStorageSync();
    },
    [getActiveWeightOption]
  );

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

  // Dynamic price slider min/max bounds
  const priceBounds = useMemo(() => {
    let min = Infinity;
    let max = 0;

    products.forEach((p) => {
      const opts = getCakeWeightOptions(p);
      if (opts.length > 0) {
        opts.forEach((o) => {
          if (o.price < min) min = o.price;
          if (o.price > max) max = o.price;
        });
      } else {
        if (p.price < min) min = p.price;
        if (p.price > max) max = p.price;
      }
    });

    const safeMin = Number.isFinite(min)
      ? Math.max(50, Math.floor(min / 50) * 50)
      : 150;
    const safeMax = max > 0 ? Math.ceil(max / 100) * 100 : 3000;
    return { min: safeMin, max: Math.max(safeMin + 200, safeMax) };
  }, [products]);

  const sliderMaxPrice =
    maxPrice !== null ? Math.min(maxPrice, priceBounds.max) : priceBounds.max;

  // Categories with live item counts for Left Sidebar
  const categoriesWithCounts = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      const cats =
        p.categories && p.categories.length > 0 ? p.categories : [p.category];
      new Set(
        cats
          .map((c) => c.trim())
          .filter((c) => c && c.toLowerCase() !== "uncategorized")
      ).forEach((cat) => {
        counts.set(cat, (counts.get(cat) || 0) + 1);
      });
    });

    const sorted = Array.from(counts.entries()).sort((a, b) => {
      const aLov = a[0].toLowerCase().includes("lov");
      const bLov = b[0].toLowerCase().includes("lov");
      if (aLov && !bLov) return -1;
      if (!aLov && bLov) return 1;
      return b[1] - a[1];
    });

    return [
      { name: "All", count: products.length },
      ...sorted.map(([name, count]) => ({ name, count })),
    ];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/) : [];

    const list = products.filter((p) => {
      if (activeCategory !== "All") {
        const cats =
          p.categories && p.categories.length > 0 ? p.categories : [p.category];
        const matchesCat = cats.some(
          (c) => c.toLowerCase() === activeCategory.toLowerCase()
        );
        if (!matchesCat) return false;
      }

      if (dietaryFilter === "eggless" && !p.eggless) return false;
      if (dietaryFilter === "with-egg" && p.eggless) return false;

      if (customizableOnly && !isWeightedCakeProduct(p)) return false;

      if (inWishlistOnly && !wishlist.includes(Number(p.id))) return false;

      if (weightFilter !== "All") {
        const opts = getCakeWeightOptions(p);
        const matchingOpt = opts.find(
          (o) => o.label.toLowerCase() === weightFilter.toLowerCase()
        );
        if (!matchingOpt) return false;
      }

      if (maxPrice !== null) {
        const effectivePrice =
          weightFilter !== "All"
            ? getCakeWeightOptions(p).find(
                (o) => o.label.toLowerCase() === weightFilter.toLowerCase()
              )?.price ?? getEffectivePrice(p)
            : getEffectivePrice(p);

        if (effectivePrice > maxPrice) return false;
      }

      if (tokens.length > 0) {
        const haystack = [
          p.name,
          p.subtitle,
          p.category,
          ...(p.categories || []),
          p.tag || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!tokens.every((t) => haystack.includes(t))) return false;
      }

      return true;
    });

    if (sortBy === "price-asc") {
      return [...list].sort(
        (a, b) => getEffectivePrice(a) - getEffectivePrice(b)
      );
    }
    if (sortBy === "price-desc") {
      return [...list].sort(
        (a, b) => getEffectivePrice(b) - getEffectivePrice(a)
      );
    }
    if (sortBy === "name-asc") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [
    products,
    activeCategory,
    dietaryFilter,
    customizableOnly,
    inWishlistOnly,
    wishlist,
    weightFilter,
    maxPrice,
    searchQuery,
    sortBy,
    getEffectivePrice,
  ]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (activeCategory !== "All") count++;
    if (maxPrice !== null && maxPrice < priceBounds.max) count++;
    if (dietaryFilter !== "all") count++;
    if (weightFilter !== "All") count++;
    if (customizableOnly) count++;
    if (inWishlistOnly) count++;
    if (searchQuery.trim()) count++;
    return count;
  }, [
    activeCategory,
    maxPrice,
    priceBounds.max,
    dietaryFilter,
    weightFilter,
    customizableOnly,
    inWishlistOnly,
    searchQuery,
  ]);

  const resetAllFilters = useCallback(() => {
    setActiveCategory("All");
    setMaxPrice(null);
    setDietaryFilter("all");
    setWeightFilter("All");
    setCustomizableOnly(false);
    setInWishlistOnly(false);
    setSearchQuery("");
  }, []);

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((sum, entry) => sum + entry.qty, 0);
  const cartTotal = cartItems.reduce(
    (sum, entry) => sum + entry.qty * entry.product.price,
    0
  );

  const customizedCountsByBaseId = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const entry of cartItems) {
      if (entry.product.customization) {
        const bId = extractBaseProductId(entry.product);
        counts[bId] = (counts[bId] || 0) + entry.qty;
      }
    }
    return counts;
  }, [cartItems]);

  const quickViewWeightOptions = useMemo(
    () => (quickViewProduct ? getCakeWeightOptions(quickViewProduct) : []),
    [quickViewProduct]
  );
  const quickViewActiveWeight = useMemo(
    () => (quickViewProduct ? getActiveWeightOption(quickViewProduct) : null),
    [quickViewProduct, getActiveWeightOption]
  );
  const quickViewDisplayPrice =
    quickViewActiveWeight?.price ?? quickViewProduct?.price ?? 0;

  const modalWeightOptions = useMemo(
    () => (customizingProduct ? getCakeWeightOptions(customizingProduct) : []),
    [customizingProduct]
  );
  const modalFlavourOptions = useMemo(
    () => (customizingProduct ? getFlavoursForCake(customizingProduct) : []),
    [customizingProduct]
  );

  // Left Sidebar Filter Panel UI
  const renderSidebarFilters = () => (
    <div className="space-y-6">
      {/* 1. Search Input */}
      <div className="space-y-2">
        <p className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-[#786c61]">
          Search Menu
        </p>
        <div className="flex items-center bg-[#faf8f5] border border-[#dfd6ca] focus-within:border-[#a35229] focus-within:bg-white rounded-xl px-3 py-2.5 transition">
          <Search className="w-4 h-4 text-[#85796e] mr-2 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Macafio, Biscoff, Can..."
            className="w-full bg-transparent text-xs font-medium text-[#181310] placeholder-[#85796e] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="text-[#85796e] hover:text-[#181310] ml-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Categories List with Live Counts */}
      <div className="pt-5 border-t border-[#efe9e0] space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-[#786c61]">
            Categories
          </p>
          {activeCategory !== "All" && (
            <button
              type="button"
              onClick={() => setActiveCategory("All")}
              className="text-[11px] font-bold text-[#a35229] hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
          {categoriesWithCounts.map(({ name, count }) => {
            const active = name.toLowerCase() === activeCategory.toLowerCase();
            return (
              <button
                key={name}
                type="button"
                onClick={() => setActiveCategory(name)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition ${
                  active
                    ? "bg-[#181310] text-white font-bold shadow-sm"
                    : "text-[#3d342e] hover:bg-[#f6f1ea] font-medium"
                }`}
              >
                <span className="truncate pr-2 text-left">{name}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                    active
                      ? "bg-white/15 text-white"
                      : "bg-[#f2ece4] text-[#6e6359]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Max Price Range Slider + Quick Presets */}
      <div className="pt-5 border-t border-[#efe9e0] space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-[#786c61]">
            Max Price
          </p>
          <span className="inline-flex items-center text-xs font-extrabold text-[#a35229] bg-[#f8f3ec] border border-[#e6dccf] px-2.5 py-0.5 rounded-md tabular-nums">
            {maxPrice === null || maxPrice >= priceBounds.max
              ? "Any Price"
              : `Up to ₹${sliderMaxPrice.toLocaleString("en-IN")}`}
          </span>
        </div>

        <div className="space-y-1.5">
          <input
            type="range"
            min={priceBounds.min}
            max={priceBounds.max}
            step={50}
            value={sliderMaxPrice}
            onChange={(e) => {
              const val = Number(e.target.value);
              setMaxPrice(val >= priceBounds.max ? null : val);
            }}
            aria-label="Maximum price filter"
            className="w-full accent-[#181310] cursor-pointer h-1.5 bg-[#e8e0d5] rounded-lg"
          />
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#786c61] tabular-nums">
            <span>₹{priceBounds.min.toLocaleString("en-IN")}</span>
            <span>₹{priceBounds.max.toLocaleString("en-IN")}+</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          {PRICE_PRESETS.filter((p) => p < priceBounds.max).map((preset) => {
            const isSelected = maxPrice === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setMaxPrice(isSelected ? null : preset)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition tabular-nums ${
                  isSelected
                    ? "bg-[#181310] text-white border-[#181310]"
                    : "bg-[#faf8f5] text-[#4a413a] border-[#e3dcd3] hover:border-[#a35229]"
                }`}
              >
                Under ₹{preset.toLocaleString("en-IN")}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMaxPrice(null)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
              maxPrice === null
                ? "bg-[#f8f3ec] text-[#a35229] border-[#a35229]"
                : "bg-[#faf8f5] text-[#4a413a] border-[#e3dcd3] hover:border-[#a35229]"
            }`}
          >
            All Prices
          </button>
        </div>
      </div>

      {/* 4. Dietary Preference */}
      <div className="pt-5 border-t border-[#efe9e0] space-y-2.5">
        <p className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-[#786c61]">
          Dietary Preference
        </p>

        <div className="space-y-1.5">
          {[
            { id: "all" as const, label: "All Desserts", badge: null },
            { id: "eggless" as const, label: "100% Eggless", badge: true },
            { id: "with-egg" as const, label: "Contains Egg", badge: false },
          ].map((opt) => {
            const active = dietaryFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDietaryFilter(opt.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition ${
                  active
                    ? "bg-[#faf8f5] border-[#181310] text-[#181310] font-bold"
                    : "bg-white border-[#ebe5dd] text-[#4a413a] hover:border-[#cfc4b6] font-medium"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {opt.badge !== null && (
                    <DietaryIndicator eggless={opt.badge} />
                  )}
                  <span>{opt.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 text-[#a35229]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Cake Weight Filter */}
      <div className="pt-5 border-t border-[#efe9e0] space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-[#786c61]">
            Cake Weight
          </p>
          {weightFilter !== "All" && (
            <button
              type="button"
              onClick={() => setWeightFilter("All")}
              className="text-[11px] font-bold text-[#a35229] hover:underline"
            >
              Any
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {WEIGHT_FILTER_OPTIONS.map((w) => {
            const active = weightFilter.toLowerCase() === w.toLowerCase();
            return (
              <button
                key={w}
                type="button"
                onClick={() => setWeightFilter(active ? "All" : w)}
                className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition ${
                  active
                    ? "bg-[#181310] text-white border-[#181310]"
                    : "bg-[#faf8f5] text-[#3d342e] border-[#e3dcd3] hover:border-[#a35229]"
                }`}
              >
                {w}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Customizable Cakes & Saved Wishlist Toggles */}
      <div className="pt-5 border-t border-[#efe9e0] space-y-2.5">
        <p className="text-[11px] uppercase tracking-[0.14em] font-extrabold text-[#786c61]">
          Quick Toggles
        </p>

        <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#ebe5dd] bg-[#faf8f5] hover:border-[#cfc4b6] cursor-pointer select-none transition">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-[#181310]">
            <Sparkles className="w-3.5 h-3.5 text-[#a35229] shrink-0" />
            <span>Customizable Cakes</span>
          </span>
          <input
            type="checkbox"
            checked={customizableOnly}
            onChange={(e) => setCustomizableOnly(e.target.checked)}
            className="w-4 h-4 accent-[#181310] rounded"
          />
        </label>

        <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#ebe5dd] bg-[#faf8f5] hover:border-[#cfc4b6] cursor-pointer select-none transition">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-[#181310]">
            <Heart className="w-3.5 h-3.5 text-[#c93b2b] shrink-0" />
            <span>Saved Wishlist ({wishlist.length})</span>
          </span>
          <input
            type="checkbox"
            checked={inWishlistOnly}
            onChange={(e) => setInWishlistOnly(e.target.checked)}
            className="w-4 h-4 accent-[#181310] rounded"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#181310]">
      <Header
        cartCount={cartCount}
        cartTotal={cartTotal}
        wishlistCount={wishlist.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        products={products}
        onQuickAdd={(item) => {
          const matched = products.find((p) => p.id === item.id);
          if (matched) updateCartQty(matched, 1);
        }}
      />

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#181310] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 border border-[#332923]">
          <CheckCircle2 className="w-4 h-4 text-[#eab665] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <main className="flex-1 bg-[#faf8f5]">
        {/* 1. Shop Menu Hero Band */}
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
              <span className="font-semibold text-[#181310]">Shop Menu</span>
            </nav>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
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
                    {loading
                      ? "Syncing fresh patisserie menu..."
                      : `${products.length} Handcrafted Desserts · Custom Cake Studio Active`}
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

                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310]">
                  Patisserie &amp; Dessert Menu
                </h1>
                <p className="text-xs sm:text-sm text-[#5c5249] max-w-2xl">
                  Use the left filter panel to narrow by category, max budget,
                  dietary preference, or cake weight — and customize any cake
                  with bespoke flavours, messages, and reference photos.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Two-Column Body: Left Filter Sidebar + Right Product Grid */}
        <section
          id="menu"
          className="max-w-7xl mx-auto px-4 md:px-10 py-8 md:py-11"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT SIDEBAR FILTER SECTION (Desktop Sticky) */}
            <aside
              aria-label="Shop menu filters"
              className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24 bg-white rounded-2xl border border-[#ebe5dd] p-5 shadow-sm"
            >
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#efe9e0]">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-[#a35229]" />
                  <h2 className="text-sm font-extrabold text-[#181310]">
                    Filters
                  </h2>
                  {activeFilterCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#181310] text-white text-[10px] font-bold tabular-nums">
                      {activeFilterCount}
                    </span>
                  )}
                </div>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#a35229] hover:underline"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear All</span>
                  </button>
                )}
              </div>

              {renderSidebarFilters()}
            </aside>

            {/* RIGHT MAIN PRODUCT GRID */}
            <div className="lg:col-span-9 space-y-5">
              {/* Top Toolbar: Mobile Filter Trigger, Item Count & Sort */}
              <div className="bg-white rounded-2xl border border-[#ebe5dd] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    className="lg:hidden inline-flex items-center gap-2 bg-[#181310] text-white text-xs font-bold px-3.5 py-2 rounded-xl"
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>Filters</span>
                    {activeFilterCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#eab665] text-[#181310] text-[10px] font-extrabold tabular-nums">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>

                  <p className="text-xs sm:text-sm text-[#5c5249]">
                    Showing{" "}
                    <strong className="font-extrabold text-[#181310] tabular-nums">
                      {filteredProducts.length}
                    </strong>{" "}
                    of{" "}
                    <span className="font-semibold tabular-nums">
                      {products.length}
                    </span>{" "}
                    desserts
                  </p>
                </div>

                <div className="inline-flex items-center bg-[#faf8f5] border border-[#e3dcd3] rounded-xl px-3 py-2 text-xs">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#786c61] mr-2 shrink-0" />
                  <span className="text-[#786c61] mr-1.5 hidden sm:inline">
                    Sort:
                  </span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="bg-transparent font-bold text-[#181310] focus:outline-none cursor-pointer"
                  >
                    <option value="featured">Featured</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="name-asc">Name: A to Z</option>
                  </select>
                </div>
              </div>

              {/* Active Filter Chips */}
              {activeFilterCount > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {activeCategory !== "All" && (
                    <button
                      type="button"
                      onClick={() => setActiveCategory("All")}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold text-[#181310] px-3 py-1.5 rounded-full transition"
                    >
                      <span>Category: {activeCategory}</span>
                      <X className="w-3 h-3 text-[#786c61]" />
                    </button>
                  )}

                  {maxPrice !== null && maxPrice < priceBounds.max && (
                    <button
                      type="button"
                      onClick={() => setMaxPrice(null)}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold text-[#181310] px-3 py-1.5 rounded-full transition"
                    >
                      <span>Max: ₹{maxPrice.toLocaleString("en-IN")}</span>
                      <X className="w-3 h-3 text-[#786c61]" />
                    </button>
                  )}

                  {dietaryFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setDietaryFilter("all")}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold text-[#181310] px-3 py-1.5 rounded-full transition"
                    >
                      <span>
                        {dietaryFilter === "eggless"
                          ? "100% Eggless"
                          : "Contains Egg"}
                      </span>
                      <X className="w-3 h-3 text-[#786c61]" />
                    </button>
                  )}

                  {weightFilter !== "All" && (
                    <button
                      type="button"
                      onClick={() => setWeightFilter("All")}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold text-[#181310] px-3 py-1.5 rounded-full transition"
                    >
                      <span>Weight: {weightFilter}</span>
                      <X className="w-3 h-3 text-[#786c61]" />
                    </button>
                  )}

                  {customizableOnly && (
                    <button
                      type="button"
                      onClick={() => setCustomizableOnly(false)}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold text-[#181310] px-3 py-1.5 rounded-full transition"
                    >
                      <span>Customizable Cakes</span>
                      <X className="w-3 h-3 text-[#786c61]" />
                    </button>
                  )}

                  {inWishlistOnly && (
                    <button
                      type="button"
                      onClick={() => setInWishlistOnly(false)}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold text-[#181310] px-3 py-1.5 rounded-full transition"
                    >
                      <span>Saved Wishlist</span>
                      <X className="w-3 h-3 text-[#786c61]" />
                    </button>
                  )}

                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold text-[#181310] px-3 py-1.5 rounded-full transition"
                    >
                      <span>&ldquo;{searchQuery.trim()}&rdquo;</span>
                      <X className="w-3 h-3 text-[#786c61]" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-xs font-bold text-[#a35229] hover:underline px-2 py-1"
                  >
                    Clear all
                  </button>
                </div>
              )}

              {/* Product Cards Grid */}
              {filteredProducts.length === 0 ? (
                <div className="bg-white border border-[#ebe5dd] rounded-2xl p-12 text-center space-y-3 shadow-sm">
                  <p className="text-base font-extrabold text-[#181310]">
                    No desserts matched your selected filters
                  </p>
                  <p className="text-xs text-[#6e6359] max-w-md mx-auto">
                    Try increasing the Max Price slider or clearing one of your
                    active category or weight filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1.5 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold px-5 py-2.5 rounded-xl transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset All Filters</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredProducts.map((product, idx) => {
                    const isCustomizableCake = isWeightedCakeProduct(product);
                    const weightOptions = getCakeWeightOptions(product);
                    const activeWeight = getActiveWeightOption(product);
                    const variantCartItem = buildWeightedCartProduct(
                      product,
                      activeWeight
                    );

                    const displayPrice = activeWeight
                      ? activeWeight.price
                      : product.price;
                    const displayWeightLabel = activeWeight
                      ? activeWeight.label
                      : product.weight;
                    const qty = cart[variantCartItem.id]?.qty || 0;
                    const customInBagCount =
                      customizedCountsByBaseId[Number(product.id)] || 0;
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
                        className="group bg-white rounded-2xl border border-[#ebe5dd] hover:border-[#cfc4b6] overflow-hidden flex flex-col justify-between transition shadow-sm"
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

                            {customInBagCount > 0 && (
                              <span className="absolute bottom-3 left-3 bg-[#181310]/90 text-[#eab665] text-[10px] font-extrabold px-2.5 py-1 rounded-md">
                                {customInBagCount} Customized in Bag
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

                          <div className="p-4 space-y-2">
                            <div className="flex items-center justify-between text-xs text-[#786c61]">
                              <span className="truncate pr-2">
                                {product.category} · {displayWeightLabel}
                              </span>
                              <DietaryIndicator eggless={product.eggless} />
                            </div>

                            <button
                              type="button"
                              onClick={() => setQuickViewProduct(product)}
                              className="text-left block focus:outline-none"
                            >
                              <h3 className="text-[15px] font-extrabold text-[#181310] group-hover:text-[#a35229] leading-snug transition">
                                {product.name}
                              </h3>
                            </button>

                            <p className="text-xs text-[#6e6359] line-clamp-2 leading-relaxed">
                              {product.subtitle}
                            </p>

                            {isCustomizableCake &&
                              weightOptions.length > 0 &&
                              activeWeight && (
                                <div className="space-y-2 pt-0.5">
                                  <CakeWeightSelector
                                    options={weightOptions}
                                    selectedLabel={activeWeight.label}
                                    onSelect={(opt) =>
                                      handleSelectWeight(product.id, opt)
                                    }
                                    variant="compact"
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCustomizationModal(product)
                                    }
                                    className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#f8f3ec] hover:bg-[#efe6da] border border-[#e3d7c7] text-[11px] font-bold text-[#a35229] transition"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    <span>Customize Cake</span>
                                  </button>
                                </div>
                              )}
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-3 mt-1 border-t border-[#f2ede7] flex items-center justify-between gap-2">
                          <div>
                            <span className="text-base font-extrabold text-[#181310] tabular-nums">
                              ₹{displayPrice.toLocaleString("en-IN")}
                            </span>
                            {activeWeight && (
                              <span className="block text-[10px] font-semibold text-[#786c61]">
                                for {activeWeight.label}
                              </span>
                            )}
                          </div>

                          {qty > 0 ? (
                            <div className="inline-flex items-center gap-3 bg-[#181310] text-white text-xs font-bold px-3 py-2 rounded-lg tabular-nums">
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQty(product, -1, activeWeight)
                                }
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span>{qty}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQty(product, 1, activeWeight)
                                }
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(product, 1, activeWeight)
                              }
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
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Mobile Left Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          onClick={() => setMobileFiltersOpen(false)}
          className="fixed inset-0 z-50 lg:hidden flex bg-[#181310]/50 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#f8f3ec] border-b border-[#ebe3d8] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#a35229]" />
                <h2 className="text-sm font-extrabold text-[#181310]">
                  Filter Menu
                </h2>
                {activeFilterCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#181310] text-white text-[10px] font-bold">
                    {activeFilterCount}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="w-8 h-8 rounded-lg bg-white border border-[#e3dacd] flex items-center justify-center text-[#4a413a]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {renderSidebarFilters()}
            </div>

            <div className="p-4 border-t border-[#ebe5dd] bg-white grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={resetAllFilters}
                className="py-2.5 px-3 rounded-xl border border-[#dfd6ca] text-xs font-bold text-[#5c5249]"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="py-2.5 px-3 rounded-xl bg-[#181310] text-white text-xs font-bold"
              >
                Show {filteredProducts.length} Items
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Quick-View Modal */}
      {quickViewProduct && (
        <div
          onClick={() => setQuickViewProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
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

                <div className="flex items-baseline gap-2">
                  <p className="text-xl font-extrabold text-[#a35229] tabular-nums">
                    ₹{quickViewDisplayPrice.toLocaleString("en-IN")}
                  </p>
                  {quickViewActiveWeight && (
                    <span className="text-xs font-semibold text-[#786c61]">
                      ({quickViewActiveWeight.label})
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#5c5249] leading-relaxed">
                  {quickViewProduct.subtitle}
                </p>

                {quickViewWeightOptions.length > 0 && quickViewActiveWeight && (
                  <div className="pt-2">
                    <CakeWeightSelector
                      options={quickViewWeightOptions}
                      selectedLabel={quickViewActiveWeight.label}
                      onSelect={(opt) =>
                        handleSelectWeight(quickViewProduct.id, opt)
                      }
                      variant="detailed"
                    />
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#ebe5dd] space-y-2">
                {isWeightedCakeProduct(quickViewProduct) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = quickViewProduct;
                      setQuickViewProduct(null);
                      openCustomizationModal(target);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 bg-[#f8f3ec] hover:bg-[#efe6da] text-[#a35229] border border-[#dfd3c3] text-xs font-bold py-3 rounded-xl transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Customize Flavour, Message, Design &amp; Photo</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    updateCartQty(quickViewProduct, 1, quickViewActiveWeight);
                    setQuickViewProduct(null);
                  }}
                  className="w-full bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-3.5 rounded-xl transition"
                >
                  Quick Add{" "}
                  {quickViewActiveWeight
                    ? `${quickViewActiveWeight.label} `
                    : ""}
                  to Bag · ₹{quickViewDisplayPrice.toLocaleString("en-IN")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Embedded Cake Customization Studio Modal */}
      {customizingProduct && modalWeight && (
        <div
          onClick={() => setCustomizingProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#181310]/55 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[#ebe5dd] max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 sm:px-6 py-4 bg-[#f8f3ec] border-b border-[#ebe3d8] flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <SmartImage
                  sources={expandImageCandidates(
                    customizingProduct.image,
                    customizingProduct.rawImage,
                    FALLBACK_PRODUCT_IMAGE
                  )}
                  alt={customizingProduct.name}
                  className="w-12 h-12 rounded-xl object-cover bg-[#efe7dc] border border-[#e3dacd] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.15em] font-extrabold text-[#a35229] inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Cake Customization</span>
                  </p>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#181310] truncate">
                    {customizingProduct.name}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCustomizingProduct(null)}
                aria-label="Close customization modal"
                className="w-8 h-8 rounded-lg bg-white border border-[#e3dacd] text-[#5c5249] hover:text-[#181310] flex items-center justify-center shrink-0 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmCustomization}
              className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
            >
              {/* 1. Cake Weight */}
              {modalWeightOptions.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-extrabold text-[#181310]">
                    1. Cake Weight
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {modalWeightOptions.map((opt) => {
                      const active =
                        opt.label.toLowerCase() ===
                        modalWeight.label.toLowerCase();
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setModalWeight(opt)}
                          className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                            active
                              ? "bg-[#181310] border-[#181310] text-white shadow-sm"
                              : "bg-[#faf8f5] border-[#e3dcd3] text-[#181310] hover:border-[#a35229]"
                          }`}
                        >
                          <span className="text-xs font-extrabold">
                            {opt.label}
                          </span>
                          <span
                            className={`text-[11px] font-bold tabular-nums mt-0.5 ${
                              active ? "text-[#eab665]" : "text-[#6e6359]"
                            }`}
                          >
                            ₹{opt.price.toLocaleString("en-IN")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Cake Flavour */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#181310]">
                  2. Cake Flavour
                </label>
                <select
                  value={modalFlavour}
                  onChange={(e) => setModalFlavour(e.target.value)}
                  className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#181310] focus:outline-none transition"
                >
                  {modalFlavourOptions.map((flav) => (
                    <option key={flav} value={flav}>
                      {flav}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Custom Message */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-[#181310]">
                    3. Custom Message on Cake
                  </label>
                  <span className="text-[11px] font-semibold text-[#786c61] tabular-nums">
                    {modalMessage.length}/50
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={50}
                  value={modalMessage}
                  onChange={(e) => setModalMessage(e.target.value)}
                  placeholder="e.g. Happy Birthday! / Happy Anniversary"
                  className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#181310] placeholder-[#8c8074] focus:outline-none transition"
                />
              </div>

              {/* 4. Cake Design / Customization Requirements */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#181310]">
                  4. Cake Design / Customization Requirements
                </label>
                <textarea
                  rows={3}
                  maxLength={350}
                  value={modalDesignNotes}
                  onChange={(e) => setModalDesignNotes(e.target.value)}
                  placeholder="Enter frosting colours, theme details, floral/gold accents, sweetness preference, or dietary notes..."
                  className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#181310] placeholder-[#8c8074] focus:outline-none transition resize-none leading-relaxed"
                />
              </div>

              {/* 5. Reference Image */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#181310]">
                  5. Reference Image (Optional)
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/jpg"
                  onChange={handleReferenceFileChange}
                  className="hidden"
                />

                {modalRefImage ? (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#eef7f1] border border-[#b7dfc4]">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={modalRefImage}
                        alt="Reference cake preview"
                        className="w-14 h-14 rounded-lg object-cover border border-[#9fd4b1] bg-white shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#185e31] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            Reference Photo Attached
                          </span>
                        </p>
                        <p className="text-[11px] text-[#3d5a45] truncate mt-0.5">
                          {modalRefImageName || "cake-reference.jpg"}
                        </p>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[11px] font-bold text-[#a35229] hover:underline mt-0.5"
                        >
                          Change image
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setModalRefImage(undefined);
                        setModalRefImageName(undefined);
                      }}
                      aria-label="Remove reference image"
                      className="p-2 rounded-lg bg-white border border-[#cde6d5] text-[#9e2a1c] hover:bg-[#fdf3f1] transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full border-2 border-dashed border-[#dfd6ca] hover:border-[#a35229] bg-[#faf8f5] hover:bg-[#f8f3ec] rounded-xl p-4 text-center transition flex flex-col items-center justify-center gap-1.5"
                  >
                    <Upload className="w-5 h-5 text-[#a35229]" />
                    <span className="text-xs font-bold text-[#181310]">
                      {uploadingPhoto
                        ? "Processing reference image..."
                        : "Upload a reference cake image"}
                    </span>
                    <span className="text-[11px] text-[#786c61]">
                      JPG, PNG or WEBP · Carried forward to Cart &amp; Checkout
                    </span>
                  </button>
                )}

                {modalUploadError && (
                  <p className="text-[11px] font-semibold text-[#c93b2b]">
                    {modalUploadError}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-[#ebe5dd] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] text-[#786c61] font-semibold">
                    {modalWeight.label} · {modalFlavour}
                  </p>
                  <p className="text-lg font-extrabold text-[#181310] tabular-nums">
                    ₹{modalWeight.price.toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCustomizingProduct(null)}
                    className="px-4 py-3 rounded-xl border border-[#dfd6ca] text-xs font-bold text-[#5c5249] hover:text-[#181310] transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingPhoto}
                    className="flex-1 sm:flex-initial bg-[#181310] hover:bg-[#2e2520] disabled:opacity-60 text-white text-xs font-extrabold px-6 py-3 rounded-xl transition"
                  >
                    Add Customized Cake · ₹
                    {modalWeight.price.toLocaleString("en-IN")}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}