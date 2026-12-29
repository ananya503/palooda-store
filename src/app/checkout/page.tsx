"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Gift,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  ThermometerSnowflake,
  Truck,
  User,
  X,
} from "lucide-react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { PRODUCTS } from "../../data/catalog";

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
  customization?: CakeCustomizationDetails;
}

interface CartEntry {
  product: LiveProduct;
  qty: number;
}

type FulfillmentMode = "delivery" | "pickup";
type PaymentMethod = "online" | "cod";
type OnlineSubMethod = "upi" | "card";

interface ConfirmedOrderSummary {
  orderNumber: string;
  mode: string;
  createdAt: string;
  paymentMethod: PaymentMethod;
  onlineSubMethod: OnlineSubMethod;
  fulfillment: FulfillmentMode;
  selectedOutlet: string;
  deliverySlot: string;
  customerName: string;
  phone: string;
  addressSummary: string;
  cakeMessage: string;
  includeCutlery: boolean;
  items: CartEntry[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  grandTotal: number;
}

const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";
const ORDER_PREFS_KEY = "palooda_order_prefs_v1";
const LEGACY_CUSTOMER_STORAGE_KEY = "palooda_customer_v1";

const FREE_DELIVERY_THRESHOLD = 500;
const STANDARD_DELIVERY_FEE = 49;

const KERALA_DISTRICTS = [
  "Kannur",
  "Kozhikode",
  "Ernakulam",
  "Kasaragod",
] as const;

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

const DELIVERY_SLOTS = [
  "Express 2-Hour Chilled Dispatch",
  "Morning Batch · 10:30 AM – 1:00 PM",
  "Afternoon Slot · 2:00 PM – 5:00 PM",
  "Evening Celebration · 6:00 PM – 9:30 PM",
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

export default function CheckoutPage() {
  const pathname = usePathname();

  const [products, setProducts] = useState<LiveProduct[]>(PRODUCTS);
  const [hydrated, setHydrated] = useState(false);
  const [formResetKey, setFormResetKey] = useState(0);

  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [headerSearchQuery, setHeaderSearchQuery] = useState("");
  const cartRef = useRef<Record<number, CartEntry>>({});

  // Customer Contact & Delivery Address State (Always starts empty)
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] =
    useState<(typeof KERALA_DISTRICTS)[number]>("Kannur");
  const [pincode, setPincode] = useState("");

  // Fulfillment, Slot & Patisserie Extras
  const [fulfillment, setFulfillment] = useState<FulfillmentMode>("delivery");
  const [selectedOutlet, setSelectedOutlet] = useState<string>(
    PICKUP_OUTLETS[0]
  );
  const [deliverySlot, setDeliverySlot] = useState<string>(DELIVERY_SLOTS[0]);
  const [cakeMessage, setCakeMessage] = useState("");
  const [includeCutlery, setIncludeCutlery] = useState(true);
  const [orderNotes, setOrderNotes] = useState("");

  // Explicit Separation of Online Payment & Cash on Delivery
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online");
  const [onlineSubMethod, setOnlineSubMethod] =
    useState<OnlineSubMethod>("upi");
  const [upiId, setUpiId] = useState("");

  // Promo & Submission State
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] =
    useState<ConfirmedOrderSummary | null>(null);

  // Clears all entered customer & order fields in state + localStorage
  const resetAllEnteredDetails = useCallback(() => {
    setFullName("");
    setPhone("");
    setEmail("");
    setAddressLine1("");
    setLandmark("");
    setCity("");
    setDistrict("Kannur");
    setPincode("");
    setUpiId("");
    setCakeMessage("");
    setOrderNotes("");
    setIncludeCutlery(true);
    setFulfillment("delivery");
    setSelectedOutlet(PICKUP_OUTLETS[0]);
    setDeliverySlot(DELIVERY_SLOTS[0]);
    setPaymentMethod("online");
    setOnlineSubMethod("upi");
    setPromoInput("");
    setAppliedPromo(null);
    setPromoError(null);
    setFormError(null);
    setFormResetKey((prev) => prev + 1);

    try {
      localStorage.removeItem(LEGACY_CUSTOMER_STORAGE_KEY);
      localStorage.removeItem(ORDER_PREFS_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Reads latest cart, wishlist, catalog, and prefs from localStorage
  const syncCheckoutStorage = useCallback(() => {
    try {
      localStorage.removeItem(LEGACY_CUSTOMER_STORAGE_KEY);

      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      let validCart: Record<number, CartEntry> = {};
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        validCart = parsed && typeof parsed === "object" ? parsed : {};
      }
      cartRef.current = validCart;
      setCart(validCart);

      // Immediately dismiss any old order receipt if new products are in the bag
      const totalQty = Object.values(validCart).reduce(
        (sum, entry) => sum + (Number(entry?.qty) || 0),
        0
      );
      if (totalQty > 0) {
        setConfirmedOrder(null);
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
      // Ignore storage parse errors
    } finally {
      setHydrated(true);
    }
  }, []);

  // Re-sync every time the user enters /checkout (and clear old receipts when leaving /checkout)
  useEffect(() => {
    if (pathname === "/checkout") {
      syncCheckoutStorage();
    } else {
      setConfirmedOrder(null);
    }

    return () => {
      setConfirmedOrder(null);
    };
  }, [pathname, syncCheckoutStorage]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncCheckoutStorage();
      }
    };

    window.addEventListener("storage", syncCheckoutStorage);
    window.addEventListener("focus", syncCheckoutStorage);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("storage", syncCheckoutStorage);
      window.removeEventListener("focus", syncCheckoutStorage);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [syncCheckoutStorage]);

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

  // If cartCount becomes > 0 at any point, drop any old confirmation receipt
  useEffect(() => {
    if (cartCount > 0 && confirmedOrder !== null) {
      setConfirmedOrder(null);
    }
  }, [cartCount, confirmedOrder]);

  const isShowingReceipt = cartCount === 0 && confirmedOrder !== null;

  useEffect(() => {
    if (!hydrated || isShowingReceipt) return;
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
      // Ignore storage quota issues
    }
  }, [
    hydrated,
    isShowingReceipt,
    fulfillment,
    selectedOutlet,
    paymentMethod,
    cakeMessage,
    orderNotes,
    appliedPromo,
    includeCutlery,
  ]);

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
      // Ignore storage write issues
    }
    if (Object.keys(updated).length > 0) {
      setConfirmedOrder(null);
    }
    setCart(updated);
    window.setTimeout(() => {
      window.dispatchEvent(new Event("storage"));
    }, 0);
  }, []);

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
    return rule.type === "percent"
      ? Math.round((itemSubtotal * rule.value) / 100)
      : rule.value;
  }, [appliedPromo, itemSubtotal]);

  const grandTotal = Math.max(0, itemSubtotal - discountAmount + deliveryFee);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) return;

    const found = PROMO_CODES[code];
    if (!found) {
      setPromoError("Invalid code. Try PALOODA10 or SWEET50.");
      return;
    }

    if (itemSubtotal < found.minOrder) {
      setPromoError(
        `Add ₹${found.minOrder - itemSubtotal} more to use ${code}.`
      );
      return;
    }

    setAppliedPromo(code);
    setPromoInput("");
    setPromoError(null);
  };

  const validateCheckoutForm = (): string | null => {
    if (fullName.trim().length < 2) {
      return "Please enter your full name.";
    }
    const digitsOnly = phone.replace(/\D/g, "");
    if (digitsOnly.length < 10) {
      return "Please enter a valid 10-digit mobile number for delivery updates.";
    }
    if (fulfillment === "delivery") {
      if (addressLine1.trim().length < 5) {
        return "Please enter your complete house / flat / street address.";
      }
      if (city.trim().length < 2) {
        return "Please enter your city or town.";
      }
      if (!/^\d{6}$/.test(pincode.trim())) {
        return "Please enter a valid 6-digit Kerala PIN code (e.g. 670001).";
      }
    }
    if (
      paymentMethod === "online" &&
      onlineSubMethod === "upi" &&
      upiId.trim().length > 0 &&
      !upiId.includes("@")
    ) {
      return "Please enter a valid UPI ID (e.g. name@okaxis) or leave blank to scan QR.";
    }
    return null;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validationIssue = validateCheckoutForm();
    if (validationIssue) {
      setFormError(validationIssue);
      window.scrollTo({ top: 140, behavior: "smooth" });
      return;
    }

    // Capture order snapshot for API & receipt before clearing form details
    const customerSnapshot = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      addressLine1: addressLine1.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      district,
      pincode: pincode.trim(),
    };
    const fulfillmentSnapshot = fulfillment;
    const outletSnapshot = selectedOutlet;
    const slotSnapshot = deliverySlot;
    const paymentSnapshot = paymentMethod;
    const onlineSubSnapshot = onlineSubMethod;
    const upiSnapshot = upiId.trim();
    const cakeMsgSnapshot = cakeMessage.trim();
    const cutlerySnapshot = includeCutlery;
    const notesSnapshot = orderNotes.trim();
    const promoSnapshot = appliedPromo;
    const discountSnapshot = discountAmount;
    const feeSnapshot = deliveryFee;
    const subtotalSnapshot = itemSubtotal;
    const totalSnapshot = grandTotal;
    const itemsSnapshot = [...cartItems];

    setSubmitting(true);

    // Clear all entered inputs immediately on click after validation passes
    resetAllEnteredDetails();

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: customerSnapshot,
          fulfillment: fulfillmentSnapshot,
          selectedOutlet: outletSnapshot,
          deliverySlot: slotSnapshot,
          paymentMethod: paymentSnapshot,
          onlineSubMethod: onlineSubSnapshot,
          upiId: upiSnapshot,
          cakeMessage: cakeMsgSnapshot,
          includeCutlery: cutlerySnapshot,
          orderNotes: notesSnapshot,
          promoCode: promoSnapshot,
          discountAmount: discountSnapshot,
          deliveryFee: feeSnapshot,
          subtotal: subtotalSnapshot,
          grandTotal: totalSnapshot,
          items: itemsSnapshot.map(({ product, qty }) => ({
            id: product.id,
            parentProductId: product.parentProductId,
            variationId: product.variationId,
            name: product.name,
            price: product.price,
            qty,
            weight: product.customization?.weight || product.weight,
            customization: product.customization,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok || result.error) {
        throw new Error(result.error || "Could not place order.");
      }

      const addressSummary =
        fulfillmentSnapshot === "pickup"
          ? `Counter Pickup · ${outletSnapshot}`
          : `${customerSnapshot.addressLine1}${
              customerSnapshot.landmark ? `, ${customerSnapshot.landmark}` : ""
            }, ${customerSnapshot.city}, ${customerSnapshot.district} - ${
              customerSnapshot.pincode
            }`;

      // Empty cart first so cartCount === 0 when receipt renders
      cartRef.current = {};
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({}));
      } catch {
        // Ignore storage write issues
      }
      setCart({});

      setConfirmedOrder({
        orderNumber: result.orderNumber || "PLD-849210",
        mode: result.mode || "storefront-direct",
        createdAt: result.createdAt || new Date().toISOString(),
        paymentMethod: paymentSnapshot,
        onlineSubMethod: onlineSubSnapshot,
        fulfillment: fulfillmentSnapshot,
        selectedOutlet: outletSnapshot,
        deliverySlot: slotSnapshot,
        customerName: customerSnapshot.fullName,
        phone: customerSnapshot.phone,
        addressSummary,
        cakeMessage: cakeMsgSnapshot,
        includeCutlery: cutlerySnapshot,
        items: itemsSnapshot,
        subtotal: subtotalSnapshot,
        discountAmount: discountSnapshot,
        deliveryFee: feeSnapshot,
        grandTotal: totalSnapshot,
      });

      window.setTimeout(() => {
        window.dispatchEvent(new Event("storage"));
      }, 0);

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Something went wrong while placing your order. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const sendOrderToWhatsApp = (order: ConfirmedOrderSummary) => {
    const itemLines = order.items
      .map(({ product, qty }) => {
        const cust = product.customization;
        const baseLine = `• ${product.name} (${
          cust?.weight || product.weight
        }) × ${qty} — ₹${(product.price * qty).toLocaleString("en-IN")}`;
        if (!cust) return baseLine;

        const details = [
          `   Flavour: ${cust.flavour}`,
          cust.customMessage ? `   Cake Message: "${cust.customMessage}"` : "",
          cust.designRequirements
            ? `   Design Notes: ${cust.designRequirements}`
            : "",
          cust.referenceImageDataUrl
            ? `   Reference Image: Attached (${
                cust.referenceImageName || "photo"
              })`
            : "",
        ]
          .filter(Boolean)
          .join("\n");

        return `${baseLine}\n${details}`;
      })
      .join("\n");

    const text = [
      `*New Palooda Order ${order.orderNumber}*`,
      `Customer: ${order.customerName} (${order.phone})`,
      `Mode: ${
        order.fulfillment === "pickup"
          ? `Store Pickup (${order.selectedOutlet})`
          : `2-Hr Chilled Delivery (${order.deliverySlot})`
      }`,
      `Location: ${order.addressSummary}`,
      `Payment: ${
        order.paymentMethod === "cod"
          ? "Cash on Delivery (COD)"
          : `Online Payment (${order.onlineSubMethod.toUpperCase()})`
      }`,
      order.cakeMessage ? `Box Greeting Card: "${order.cakeMessage}"` : "",
      `\n*Items & Customizations:*\n${itemLines}`,
      `\n*Total Payable: ₹${order.grandTotal.toLocaleString("en-IN")}*`,
    ]
      .filter(Boolean)
      .join("\n");

    window.open(
      `https://wa.me/917559000008?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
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
          if (matched) updateCartQty(matched, 1);
        }}
      />

      <main className="flex-1">
        {/* Top Checkout Header */}
        <section className="bg-[#f8f3ec] border-b border-[#ebe3d8]">
          <div className="max-w-7xl mx-auto px-4 md:px-10 py-6 md:py-8">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[#786c61] mb-3"
            >
              <Link href="/" className="hover:text-[#181310] transition">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link href="/cart" className="hover:text-[#181310] transition">
                Shopping Bag
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#181310]">
                {isShowingReceipt ? "Order Confirmed" : "Secure Checkout"}
              </span>
            </nav>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310]">
                  {isShowingReceipt
                    ? "Thank You for Your Order!"
                    : "Patisserie Checkout"}
                </h1>
                <p className="text-xs sm:text-sm text-[#5c5249] mt-1">
                  {isShowingReceipt && confirmedOrder
                    ? `Order reference ${confirmedOrder.orderNumber} and your cake customization instructions are queued with our chefs.`
                    : "2°C–4°C cold-chain dispatch · All cake customizations carried forward"}
                </p>
              </div>

              <div className="inline-flex items-center gap-2 bg-white border border-[#e3dacd] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#3d342e]">
                <Lock className="w-3.5 h-3.5 text-[#1f7a3f]" />
                <span>256-Bit Encrypted Checkout</span>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 md:px-10 py-8 md:py-12">
          {!hydrated ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-white rounded-2xl border border-[#ebe5dd] h-56 animate-pulse" />
                <div className="bg-white rounded-2xl border border-[#ebe5dd] h-72 animate-pulse" />
              </div>
              <div className="lg:col-span-5 bg-white rounded-2xl border border-[#ebe5dd] h-96 animate-pulse" />
            </div>
          ) : cartCount > 0 ? (
            /* ============================================================= */
            /* 1. ACTIVE BAG ITEMS -> ALWAYS SHOW TWO-COLUMN CHECKOUT FORM   */
            /* ============================================================= */
            <form
              key={formResetKey}
              onSubmit={handlePlaceOrder}
              autoComplete="off"
              noValidate
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* LEFT COLUMN */}
              <div className="lg:col-span-7 space-y-6">
                {formError && (
                  <div className="bg-[#fdf3f1] border border-[#e4b8b2] text-[#9e2a1c] px-4 py-3.5 rounded-xl text-xs font-bold flex items-center justify-between gap-3">
                    <span>{formError}</span>
                    <button
                      type="button"
                      onClick={() => setFormError(null)}
                      aria-label="Dismiss error"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* STEP 1: Contact Information */}
                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#181310] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div>
                        <h2 className="text-base font-extrabold text-[#181310]">
                          Contact Information
                        </h2>
                        <p className="text-xs text-[#6e6359]">
                          Used for dispatch alerts and patisserie confirmation
                        </p>
                      </div>
                    </div>

                    {(fullName ||
                      phone ||
                      email ||
                      addressLine1 ||
                      pincode) && (
                      <button
                        type="button"
                        onClick={resetAllEnteredDetails}
                        className="text-[11px] font-bold text-[#a35229] hover:underline shrink-0"
                      >
                        Clear Fields
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Full Name <span className="text-[#c93b2b]">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <User className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                        <input
                          type="text"
                          name="palooda_recipient_name"
                          required
                          autoComplete="new-password"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter recipient's full name"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Mobile Number (WhatsApp){" "}
                        <span className="text-[#c93b2b]">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Phone className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                        <input
                          type="tel"
                          name="palooda_recipient_phone"
                          required
                          autoComplete="new-password"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        name="palooda_recipient_email"
                        autoComplete="new-password"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                      />
                    </div>
                  </div>
                </div>

                {/* STEP 2: Delivery or Store Pickup */}
                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5 sm:p-6 space-y-5">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#181310] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <h2 className="text-base font-extrabold text-[#181310]">
                        Delivery or Store Pickup
                      </h2>
                      <p className="text-xs text-[#6e6359]">
                        Chilled 2-hour doorstep delivery or express counter
                        pickup across 13 outlets
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 p-1.5 bg-[#f5f0e8] rounded-xl">
                    <button
                      type="button"
                      onClick={() => setFulfillment("delivery")}
                      className={`py-2.5 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-2 transition ${
                        fulfillment === "delivery"
                          ? "bg-white text-[#181310] shadow-sm"
                          : "text-[#6e6359] hover:text-[#181310]"
                      }`}
                    >
                      <Truck className="w-4 h-4 text-[#a35229]" />
                      <span>2-Hour Chilled Delivery</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFulfillment("pickup")}
                      className={`py-2.5 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-2 transition ${
                        fulfillment === "pickup"
                          ? "bg-white text-[#181310] shadow-sm"
                          : "text-[#6e6359] hover:text-[#181310]"
                      }`}
                    >
                      <Store className="w-4 h-4 text-[#1f7a3f]" />
                      <span>Outlet Pickup (FREE)</span>
                    </button>
                  </div>

                  {fulfillment === "delivery" ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          House / Flat No., Building &amp; Street{" "}
                          <span className="text-[#c93b2b]">*</span>
                        </label>
                        <div className="relative flex items-center">
                          <MapPin className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                          <input
                            type="text"
                            name="palooda_street_line"
                            required
                            autoComplete="new-password"
                            value={addressLine1}
                            onChange={(e) => setAddressLine1(e.target.value)}
                            placeholder="e.g. Door 14B, Skyline Plaza, Stadium Link Rd"
                            className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          Locality / Landmark
                        </label>
                        <input
                          type="text"
                          name="palooda_landmark"
                          autoComplete="new-password"
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                          placeholder="Near Metro Pillar / Masjid / Junction"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          City / Town <span className="text-[#c93b2b]">*</span>
                        </label>
                        <input
                          type="text"
                          name="palooda_city_town"
                          required
                          autoComplete="new-password"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Kannur / Kochi / Vatakara / Mattannur"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          District
                        </label>
                        <select
                          value={district}
                          onChange={(e) =>
                            setDistrict(
                              e.target
                                .value as (typeof KERALA_DISTRICTS)[number]
                            )
                          }
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#181310] focus:outline-none"
                        >
                          {KERALA_DISTRICTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          PIN Code <span className="text-[#c93b2b]">*</span>
                        </label>
                        <input
                          type="text"
                          name="palooda_pincode"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          autoComplete="new-password"
                          value={pincode}
                          onChange={(e) =>
                            setPincode(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="670001"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#181310] tabular-nums focus:outline-none transition"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <label className="block text-[11px] font-bold text-[#4a413a]">
                        Choose Palooda Pickup Outlet
                      </label>
                      <select
                        value={selectedOutlet}
                        onChange={(e) => setSelectedOutlet(e.target.value)}
                        className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-xl px-3.5 py-3 text-xs font-semibold text-[#181310] focus:outline-none"
                      >
                        {PICKUP_OUTLETS.map((branch) => (
                          <option key={branch} value={branch}>
                            {branch}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#f0eae1]">
                    <label className="block text-[11px] font-bold text-[#4a413a] mb-2">
                      <Clock className="w-3.5 h-3.5 inline mr-1.5 text-[#a35229]" />
                      Preferred{" "}
                      {fulfillment === "pickup" ? "Pickup" : "Delivery"} Window
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {DELIVERY_SLOTS.map((slot) => {
                        const active = deliverySlot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setDeliverySlot(slot)}
                            className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition ${
                              active
                                ? "bg-[#f8f3ec] border-[#a35229] text-[#181310] font-bold"
                                : "bg-[#faf8f5] border-[#e6dfd5] text-[#5c5249] hover:border-[#cfc4b6]"
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* STEP 3: Box Greeting Note & Cutlery */}
                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#181310] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div>
                        <h2 className="text-base font-extrabold text-[#181310]">
                          Box Greeting Card &amp; Rider Notes
                        </h2>
                        <p className="text-xs text-[#6e6359]">
                          Individual cake customizations are already attached in
                          your Order Summary
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#1f7a3f] bg-[#eef7f1] px-2.5 py-1 rounded-md">
                      FREE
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
                        autoComplete="off"
                        value={cakeMessage}
                        onChange={(e) => setCakeMessage(e.target.value)}
                        placeholder="e.g. Warmest Wishes!"
                        className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#181310] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Rider / Delivery Instructions
                      </label>
                      <input
                        type="text"
                        autoComplete="off"
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="Do not ring bell, call on arrival, etc."
                        className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#181310] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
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

                {/* STEP 4: Explicit Separation of Online Payment vs Cash on Delivery */}
                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#181310] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      4
                    </span>
                    <div>
                      <h2 className="text-base font-extrabold text-[#181310]">
                        Payment Method
                      </h2>
                      <p className="text-xs text-[#6e6359]">
                        Choose instant Online Payment or Cash on Delivery (COD)
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 pt-1">
                    {/* OPTION A: ONLINE PAYMENT */}
                    <div
                      className={`rounded-2xl border transition overflow-hidden ${
                        paymentMethod === "online"
                          ? "border-[#181310] bg-[#faf8f5]"
                          : "border-[#e6dfd5] bg-white hover:border-[#cfc4b6]"
                      }`}
                    >
                      <label className="flex items-start gap-3.5 p-4 cursor-pointer">
                        <input
                          type="radio"
                          name="checkoutPaymentMethod"
                          value="online"
                          checked={paymentMethod === "online"}
                          onChange={() => setPaymentMethod("online")}
                          className="mt-1 accent-[#181310]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-[#181310]">
                              Online Payment (UPI / Cards / NetBanking)
                            </span>
                            <CreditCard className="w-4 h-4 text-[#a35229] shrink-0" />
                          </div>
                          <p className="text-xs text-[#6e6359] mt-0.5">
                            Pay securely with GPay, PhonePe, Paytm, or
                            Credit/Debit Cards
                          </p>
                        </div>
                      </label>

                      {paymentMethod === "online" && (
                        <div className="px-4 pb-4 pt-3 border-t border-[#ebe3d8] bg-white space-y-3">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setOnlineSubMethod("upi")}
                              className={`py-2 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                                onlineSubMethod === "upi"
                                  ? "bg-[#181310] text-white border-[#181310]"
                                  : "bg-[#faf8f5] text-[#4a413a] border-[#e3dcd3]"
                              }`}
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                              <span>UPI / QR</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setOnlineSubMethod("card")}
                              className={`py-2 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                                onlineSubMethod === "card"
                                  ? "bg-[#181310] text-white border-[#181310]"
                                  : "bg-[#faf8f5] text-[#4a413a] border-[#e3dcd3]"
                              }`}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Credit / Debit Card</span>
                            </button>
                          </div>

                          {onlineSubMethod === "upi" && (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-[#faf8f5] p-3 rounded-xl border border-[#ebe5dd]">
                              <div className="w-11 h-11 rounded-xl bg-white border border-[#e3dcd3] flex items-center justify-center text-[#181310] shrink-0">
                                <QrCode className="w-6 h-6" />
                              </div>
                              <div className="flex-1">
                                <label className="block text-[11px] font-bold text-[#4a413a] mb-1">
                                  Enter UPI ID (GPay / PhonePe / Paytm)
                                </label>
                                <input
                                  type="text"
                                  autoComplete="off"
                                  value={upiId}
                                  onChange={(e) => setUpiId(e.target.value)}
                                  placeholder="yourname@okicici (or leave blank for UPI QR)"
                                  className="w-full bg-white border border-[#dfd6ca] focus:border-[#a35229] rounded-lg px-3 py-2 text-xs text-[#181310] focus:outline-none"
                                />
                              </div>
                            </div>
                          )}

                          {onlineSubMethod === "card" && (
                            <p className="text-xs text-[#5c5249] bg-[#faf8f5] p-3 rounded-xl border border-[#ebe5dd]">
                              Visa, Mastercard, and RuPay cards supported with
                              RBI-compliant OTP verification upon order
                              confirmation.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* OPTION B: CASH ON DELIVERY (COD) */}
                    <div
                      className={`rounded-2xl border transition overflow-hidden ${
                        paymentMethod === "cod"
                          ? "border-[#181310] bg-[#faf8f5]"
                          : "border-[#e6dfd5] bg-white hover:border-[#cfc4b6]"
                      }`}
                    >
                      <label className="flex items-start gap-3.5 p-4 cursor-pointer">
                        <input
                          type="radio"
                          name="checkoutPaymentMethod"
                          value="cod"
                          checked={paymentMethod === "cod"}
                          onChange={() => setPaymentMethod("cod")}
                          className="mt-1 accent-[#181310]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-[#181310]">
                              Cash on Delivery (COD)
                            </span>
                            <Banknote className="w-4 h-4 text-[#1f7a3f] shrink-0" />
                          </div>
                          <p className="text-xs text-[#6e6359] mt-0.5">
                            Pay cash or scan our rider&apos;s UPI QR code upon
                            chilled delivery / counter pickup
                          </p>
                        </div>
                      </label>

                      {paymentMethod === "cod" && (
                        <div className="px-4 pb-3.5 pt-2.5 border-t border-[#ebe3d8] bg-[#eef7f1] text-[#185e31] text-xs font-semibold flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            ₹0 extra COD handling fee · Instant kitchen
                            preparation starts immediately.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Sticky Order Summary */}
              <aside className="lg:col-span-5 lg:sticky lg:top-28 space-y-4">
                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5 sm:p-6 space-y-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-extrabold text-[#181310]">
                      Order Summary ({cartCount})
                    </h2>
                    <Link
                      href="/cart"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#a35229] hover:underline"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>Edit Bag / Customizations</span>
                    </Link>
                  </div>

                  {/* Item List with Customization Breakdown */}
                  <div className="max-h-96 overflow-y-auto divide-y divide-[#f2ede7] pr-1">
                    {cartItems.map(({ product: item, qty }, idx) => (
                      <div
                        key={item.id}
                        className="py-3.5 first:pt-0 last:pb-0 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <SmartImage
                              sources={expandImageCandidates(
                                item.image,
                                item.rawImage,
                                FALLBACK_PRODUCT_IMAGE,
                                idx
                              )}
                              alt={item.name}
                              className="w-14 h-14 rounded-xl object-cover bg-[#f2ede6] border border-[#ebe5dd] shrink-0"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <DietaryIndicator eggless={item.eggless} />
                                <h3 className="text-xs font-extrabold text-[#181310] truncate">
                                  {item.name}
                                </h3>
                              </div>
                              <p className="text-[11px] font-semibold text-[#a35229]">
                                {item.customization?.weight || item.weight}
                              </p>
                              <div className="flex items-center gap-2">
                                <div className="inline-flex items-center bg-[#f7f4f0] border border-[#e3dcd3] rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums gap-2">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(item, -1)}
                                    aria-label="Decrease quantity"
                                  >
                                    <Minus className="w-2.5 h-2.5" />
                                  </button>
                                  <span>{qty}</span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(item, 1)}
                                    aria-label="Increase quantity"
                                  >
                                    <Plus className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                                <span className="text-[11px] text-[#786c61] tabular-nums">
                                  × ₹{item.price.toLocaleString("en-IN")}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span className="text-xs font-extrabold text-[#181310] tabular-nums shrink-0">
                            ₹{(item.price * qty).toLocaleString("en-IN")}
                          </span>
                        </div>

                        {item.customization && (
                          <div className="p-2.5 rounded-xl bg-[#f8f3ec] border border-[#e8dfd2] text-[11px] text-[#3d342e] space-y-1">
                            <p className="font-bold text-[#a35229] text-[10px] uppercase tracking-wider">
                              Customized Cake Specs
                            </p>
                            <p>
                              <strong>Flavour:</strong>{" "}
                              {item.customization.flavour}
                            </p>
                            <p>
                              <strong>Weight:</strong>{" "}
                              {item.customization.weight}
                            </p>
                            {item.customization.customMessage && (
                              <p>
                                <strong>Message:</strong> &ldquo;
                                {item.customization.customMessage}&rdquo;
                              </p>
                            )}
                            {item.customization.designRequirements && (
                              <p className="leading-snug">
                                <strong>Design:</strong>{" "}
                                {item.customization.designRequirements}
                              </p>
                            )}
                            {item.customization.referenceImageDataUrl && (
                              <div className="flex items-center gap-2 pt-1">
                                <img
                                  src={
                                    item.customization.referenceImageDataUrl
                                  }
                                  alt="Reference preview"
                                  className="w-9 h-9 rounded-md object-cover border border-[#d6c9b8] bg-white"
                                />
                                <span className="font-bold text-[#185e31] truncate">
                                  Reference Photo Attached
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Promo Code Box */}
                  <div className="pt-4 border-t border-[#f0eae1] space-y-2">
                    {appliedPromo ? (
                      <div className="flex items-center justify-between bg-[#eef7f1] border border-[#b7dfc4] px-3.5 py-2.5 rounded-xl text-xs">
                        <span className="inline-flex items-center gap-2 font-bold text-[#185e31]">
                          <Tag className="w-3.5 h-3.5" />
                          <span>
                            {appliedPromo} (−₹{discountAmount})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setAppliedPromo(null)}
                          className="text-[#185e31] hover:text-[#181310]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          autoComplete="off"
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value);
                            if (promoError) setPromoError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleApplyPromo(e);
                            }
                          }}
                          placeholder="Promo code (PALOODA10)"
                          className="flex-1 bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] rounded-xl px-3.5 py-2 text-xs font-semibold uppercase text-[#181310] placeholder:normal-case placeholder-[#8c8074] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          className="px-4 py-2 rounded-xl bg-[#f5efe8] hover:bg-[#181310] text-[#181310] hover:text-white text-xs font-bold transition shrink-0"
                        >
                          Apply
                        </button>
                      </div>
                    )}
                    {promoError && (
                      <p className="text-[11px] font-medium text-[#a35229]">
                        {promoError}
                      </p>
                    )}
                  </div>

                  {/* Cost Breakdown */}
                  <div className="pt-4 border-t border-[#f0eae1] space-y-2.5 text-xs">
                    <div className="flex justify-between text-[#5c5249]">
                      <span>Item Subtotal</span>
                      <span className="font-bold text-[#181310] tabular-nums">
                        ₹{itemSubtotal.toLocaleString("en-IN")}
                      </span>
                    </div>

                    {discountAmount > 0 && (
                      <div className="flex justify-between text-[#1f7a3f]">
                        <span>Club Discount ({appliedPromo})</span>
                        <span className="font-bold tabular-nums">
                          −₹{discountAmount.toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-[#5c5249]">
                      <span>Insulated Cold-Chain Box</span>
                      <span className="font-bold text-[#1f7a3f]">FREE</span>
                    </div>

                    <div className="flex justify-between text-[#5c5249]">
                      <span>
                        {fulfillment === "pickup"
                          ? "Counter Pickup"
                          : "2-Hr Chilled Delivery"}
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
                          {paymentMethod === "cod"
                            ? "Payable on delivery · Inclusive of taxes"
                            : "Online payment · Inclusive of taxes"}
                        </p>
                      </div>
                      <span className="text-xl font-extrabold text-[#181310] tabular-nums">
                        ₹{grandTotal.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#181310] hover:bg-[#2e2520] disabled:opacity-60 text-white text-xs font-extrabold py-4 px-5 rounded-xl inline-flex items-center justify-between transition shadow-sm"
                  >
                    <span>
                      {submitting
                        ? "Confirming Kitchen Order..."
                        : paymentMethod === "cod"
                        ? "Confirm Cash on Delivery Order"
                        : "Pay & Place Chilled Order"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <span>₹{grandTotal.toLocaleString("en-IN")}</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </button>
                </div>

                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-4 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <ThermometerSnowflake className="w-4 h-4 text-[#a35229] shrink-0" />
                    <span className="text-[#4a413a] font-medium">
                      Sealed &amp; dispatched at <strong>2°C–4°C</strong> from
                      our nearest kitchen
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#a35229] shrink-0" />
                    <span className="text-[#4a413a] font-medium">
                      <strong>100% scratch-baked</strong> — bespoke flavours
                      &amp; couverture
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#1f7a3f] shrink-0" />
                    <span className="text-[#4a413a] font-medium">
                      FSSAI certified · Instant WhatsApp support (+91 7559 000
                      008)
                    </span>
                  </div>
                </div>
              </aside>
            </form>
          ) : confirmedOrder ? (
            /* ============================================================= */
            /* 2. ORDER CONFIRMATION RECEIPT (ONLY WHEN BAG IS EMPTY)        */
            /* ============================================================= */
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white rounded-2xl border border-[#ebe5dd] overflow-hidden shadow-sm">
                <div className="bg-[#eef7f1] border-b border-[#cde6d5] px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <span className="w-11 h-11 rounded-2xl bg-[#1f7a3f] text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-6 h-6" />
                    </span>
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.15em] font-extrabold text-[#185e31]">
                        ORDER CONFIRMED
                      </p>
                      <h2 className="text-xl font-extrabold text-[#181310] mt-0.5">
                        Order #{confirmedOrder.orderNumber}
                      </h2>
                      <p className="text-xs text-[#3d5a45] mt-0.5">
                        Freshly queued for{" "}
                        <strong>{confirmedOrder.deliverySlot}</strong>
                      </p>
                    </div>
                  </div>

                  <span className="self-start sm:self-center px-3.5 py-1.5 rounded-full bg-white border border-[#b7dfc4] text-xs font-extrabold text-[#185e31]">
                    {confirmedOrder.paymentMethod === "cod"
                      ? "Cash on Delivery (COD)"
                      : `Online · ${confirmedOrder.onlineSubMethod.toUpperCase()}`}
                  </span>
                </div>

                <div className="p-6 space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#faf8f5] rounded-xl border border-[#ebe5dd] p-4 text-xs">
                    <div className="space-y-1">
                      <p className="text-[10px] uppercase tracking-[0.13em] text-[#786c61] font-extrabold">
                        Customer Details
                      </p>
                      <p className="font-bold text-[#181310] text-sm">
                        {confirmedOrder.customerName}
                      </p>
                      <p className="text-[#5c5249]">{confirmedOrder.phone}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="text-[10px] uppercase tracking-[0.13em] text-[#786c61] font-extrabold">
                        {confirmedOrder.fulfillment === "pickup"
                          ? "Pickup Experience Center"
                          : "Chilled Delivery Address"}
                      </p>
                      <p className="font-semibold text-[#181310] leading-relaxed">
                        {confirmedOrder.addressSummary}
                      </p>
                    </div>

                    {confirmedOrder.cakeMessage && (
                      <div className="sm:col-span-2 pt-2 border-t border-[#ebe5dd] flex items-center gap-2 text-[#a35229] font-semibold">
                        <Gift className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Box Greeting Card: &ldquo;
                          {confirmedOrder.cakeMessage}&rdquo;
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Ordered Items & Full Customization Summary */}
                  <div className="space-y-3">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#786c61] font-extrabold">
                      Items &amp; Cake Customizations (
                      {confirmedOrder.items.length})
                    </p>
                    <div className="divide-y divide-[#f0eae1] border border-[#ebe5dd] rounded-xl overflow-hidden">
                      {confirmedOrder.items.map(({ product, qty }, idx) => (
                        <div
                          key={product.id}
                          className="p-4 bg-white space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <SmartImage
                                sources={expandImageCandidates(
                                  product.image,
                                  product.rawImage,
                                  FALLBACK_PRODUCT_IMAGE,
                                  idx
                                )}
                                alt={product.name}
                                className="w-12 h-12 rounded-lg object-cover bg-[#f2ede6] border border-[#ebe5dd] shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-[#181310] truncate">
                                  {product.name}{" "}
                                  <span className="text-[#a35229]">
                                    (
                                    {product.customization?.weight ||
                                      product.weight}
                                    )
                                  </span>
                                </p>
                                <p className="text-[11px] text-[#6e6359] tabular-nums">
                                  ₹{product.price.toLocaleString("en-IN")} ×{" "}
                                  {qty}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-extrabold text-[#181310] tabular-nums shrink-0">
                              ₹{(product.price * qty).toLocaleString("en-IN")}
                            </span>
                          </div>

                          {product.customization && (
                            <div className="p-3 rounded-xl bg-[#f8f3ec] border border-[#e6dccf] text-[11px] text-[#3d342e] space-y-1">
                              <p>
                                <strong>Flavour:</strong>{" "}
                                {product.customization.flavour} ·{" "}
                                <strong>Weight:</strong>{" "}
                                {product.customization.weight}
                              </p>
                              {product.customization.customMessage && (
                                <p>
                                  <strong>Cake Message:</strong> &ldquo;
                                  {product.customization.customMessage}&rdquo;
                                </p>
                              )}
                              {product.customization.designRequirements && (
                                <p>
                                  <strong>Design Requirements:</strong>{" "}
                                  {product.customization.designRequirements}
                                </p>
                              )}
                              {product.customization.referenceImageDataUrl && (
                                <div className="flex items-center gap-2 pt-1">
                                  <img
                                    src={
                                      product.customization
                                        .referenceImageDataUrl
                                    }
                                    alt="Reference"
                                    className="w-10 h-10 rounded-md object-cover border border-[#d6c9b8]"
                                  />
                                  <span className="font-bold text-[#185e31]">
                                    Reference Design Image Logged
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Receipt Totals */}
                  <div className="space-y-2 pt-3 border-t border-[#ebe5dd] text-xs">
                    <div className="flex justify-between text-[#5c5249]">
                      <span>Item Subtotal</span>
                      <span className="font-semibold text-[#181310] tabular-nums">
                        ₹{confirmedOrder.subtotal.toLocaleString("en-IN")}
                      </span>
                    </div>
                    {confirmedOrder.discountAmount > 0 && (
                      <div className="flex justify-between text-[#1f7a3f]">
                        <span>Club Discount</span>
                        <span className="font-bold tabular-nums">
                          −₹
                          {confirmedOrder.discountAmount.toLocaleString(
                            "en-IN"
                          )}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#5c5249]">
                      <span>Chilled Packaging &amp; Delivery</span>
                      <span className="font-bold text-[#1f7a3f]">
                        {confirmedOrder.deliveryFee === 0
                          ? "FREE"
                          : `₹${confirmedOrder.deliveryFee}`}
                      </span>
                    </div>
                    <div className="flex justify-between text-base font-extrabold text-[#181310] pt-2 border-t border-[#f0eae1] tabular-nums">
                      <span>
                        {confirmedOrder.paymentMethod === "cod"
                          ? "Amount Payable on Delivery"
                          : "Total Amount"}
                      </span>
                      <span>
                        ₹{confirmedOrder.grandTotal.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => sendOrderToWhatsApp(confirmedOrder)}
                      className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 bg-[#1f7a3f] hover:bg-[#186332] text-white text-xs font-bold py-3.5 px-5 rounded-xl transition"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Send Kitchen Copy via WhatsApp</span>
                    </button>

                    <Link
                      href="/menu"
                      onClick={() => setConfirmedOrder(null)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-3.5 px-6 rounded-xl transition"
                    >
                      <span>Continue Shopping</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ============================================================= */
            /* 3. EMPTY BAG FALLBACK                                         */
            /* ============================================================= */
            <div className="bg-white border border-[#ebe5dd] rounded-2xl p-10 md:p-16 text-center max-w-xl mx-auto space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-[#f8f3ec] border border-[#ebe3d8] text-[#a35229] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold text-[#181310]">
                  Your bag is empty
                </h2>
                <p className="text-xs sm:text-sm text-[#6e6359]">
                  Add a chilled Lov&apos;u&apos;da cake can or customized
                  celebration cake before proceeding to checkout.
                </p>
              </div>
              <Link
                href="/menu"
                className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold px-6 py-3.5 rounded-xl transition"
              >
                <span>Explore Patisserie Menu</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}