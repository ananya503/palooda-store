"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  ChevronDown,
  CreditCard,
  Gift,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { SearchableProduct } from "./Header";

export interface DrawerProduct {
  id: number;
  name: string;
  subtitle?: string;
  category: string;
  categories?: string[];
  weight?: string;
  price: number;
  eggless?: boolean;
  tag?: string;
  image: string;
  rawImage?: string;
  permalink?: string;
}

export interface DrawerCartEntry {
  product: DrawerProduct;
  qty: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: Record<number, DrawerCartEntry>;
  wishlist: number[];
  catalogProducts: SearchableProduct[];
  onUpdateQty: (product: DrawerProduct, delta: number) => void;
  onRemoveItem: (id: number) => void;
  onClearCart: () => void;
  onToggleWishlist: (id: number) => void;
}

type PaymentMethod = "online" | "cod";

const ORDER_PREFS_KEY = "palooda_order_prefs_v1";
const FREE_DELIVERY_THRESHOLD = 500;
const STANDARD_DELIVERY_FEE = 49;

const FALLBACK_PRODUCT_IMAGE =
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&q=80";

const SAFE_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
      <rect width="400" height="400" fill="#efe7dc"/>
      <circle cx="200" cy="180" r="55" fill="#e2d3c0"/>
      <text x="200" y="265" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#6e5a47">PALOODA</text>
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

function buildImageSources(
  primary?: string | null,
  secondary?: string | null,
  fbIndex = 0
): string[] {
  const list: string[] = [];

  const pushUrl = (raw?: string | null) => {
    const cleaned = cleanImageUrl(raw);
    if (!cleaned) return;

    if (cleaned.startsWith("/api/catalog?image=")) {
      list.push(cleaned);
      try {
        const qs = cleaned.split("?")[1] || "";
        const decoded = new URLSearchParams(qs).get("image");
        if (decoded) list.push(cleanImageUrl(decoded));
      } catch {
        // Ignore parse error
      }
    } else if (cleaned.includes("palooda.com")) {
      list.push(
        `/api/catalog?image=${encodeURIComponent(cleaned)}&kind=product&fb=${fbIndex}`
      );
      list.push(cleaned);
    } else {
      list.push(cleaned);
    }
  };

  pushUrl(primary);
  pushUrl(secondary);
  list.push(FALLBACK_PRODUCT_IMAGE);
  list.push(SAFE_SVG_DATA_URI);

  return Array.from(new Set(list.filter(Boolean)));
}

function DrawerThumb({
  image,
  rawImage,
  alt,
  idx,
  className,
}: {
  image?: string;
  rawImage?: string;
  alt: string;
  idx: number;
  className?: string;
}) {
  const sources = useMemo(
    () => buildImageSources(image, rawImage, idx),
    [image, rawImage, idx]
  );
  const [srcIdx, setSrcIdx] = useState(0);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const sig = sources.join("|");

  useEffect(() => {
    setSrcIdx(0);
  }, [sig]);

  return (
    <img
      ref={imgRef}
      src={sources[Math.min(srcIdx, sources.length - 1)]}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() =>
        setSrcIdx((prev) => (prev < sources.length - 1 ? prev + 1 : prev))
      }
      className={className}
    />
  );
}

function DietaryBadge({ eggless = true }: { eggless?: boolean }) {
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

export default function CartDrawer({
  isOpen,
  onClose,
  cart,
  wishlist,
  catalogProducts,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onToggleWishlist,
}: CartDrawerProps) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [cakeMessage, setCakeMessage] = useState("");
  const [includeCutlery, setIncludeCutlery] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online");

  // Hydrate shared order preferences so Side Cart & Full Cart stay in sync
  useEffect(() => {
    if (!isOpen) return;
    try {
      const raw = localStorage.getItem(ORDER_PREFS_KEY);
      if (raw) {
        const prefs = JSON.parse(raw);
        if (prefs.paymentMethod) setPaymentMethod(prefs.paymentMethod);
        if (typeof prefs.cakeMessage === "string") {
          setCakeMessage(prefs.cakeMessage);
          if (prefs.cakeMessage.trim()) setNoteOpen(true);
        }
        if (typeof prefs.includeCutlery === "boolean") {
          setIncludeCutlery(prefs.includeCutlery);
        }
      }
    } catch {
      // Ignore storage read issues
    }
  }, [isOpen]);

  // Persist note & payment selection for Full Cart / Checkout
  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen, paymentMethod, cakeMessage, includeCutlery]);

  // Lock background scroll & close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const cartItems = useMemo(() => Object.values(cart), [cart]);
  const cartCount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.qty, 0),
    [cartItems]
  );
  const subtotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, entry) => sum + entry.qty * entry.product.price,
        0
      ),
    [cartItems]
  );

  const amountRemaining = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const progressPct = Math.min(
    100,
    Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100)
  );
  const deliveryFee =
    cartCount === 0 || subtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : STANDARD_DELIVERY_FEE;
  const grandTotal = subtotal + deliveryFee;

  // Recommend 3 items not already in cart (prioritizing Lov'u'da cans)
  const recommendations = useMemo(() => {
    const inCartIds = new Set(cartItems.map((c) => Number(c.product.id)));
    const pool = catalogProducts.filter((p) => !inCartIds.has(Number(p.id)));
    const cans = pool.filter((p) =>
      `${p.name} ${p.category} ${(p.categories || []).join(" ")}`
        .toLowerCase()
        .includes("lov")
    );
    const rest = pool.filter((p) => !cans.includes(p));
    return [...cans, ...rest].slice(0, 3);
  }, [catalogProducts, cartItems]);

  const handleCheckout = () => {
    if (cartItems.length === 0) return;
    const first = cartItems[0];
    const params = new URLSearchParams({
      "add-to-cart": String(first.product.id),
      quantity: String(first.qty),
      payment_method: paymentMethod,
    });
    if (cakeMessage.trim()) {
      params.set("cake_note", cakeMessage.trim());
    }
    window.location.href = `https://palooda.com/checkout/?${params.toString()}`;
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-[#181310]/45 backdrop-blur-sm transition-opacity"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        aria-label="Shopping bag drawer"
        className="w-full max-w-[430px] bg-[#faf8f5] h-full shadow-2xl border-l border-[#ebe5dd] flex flex-col justify-between"
      >
        {/* 1. Drawer Top Header + Free Delivery Progress */}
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
                    {cartCount}
                  </span>
                </div>
                <p className="text-[11px] text-[#6e6359]">
                  2°C–4°C cold-chain dispatch · Fresh batch
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {cartCount > 0 && (
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-[11px] font-semibold text-[#786c61] hover:text-[#c93b2b] px-2 py-1 rounded-lg hover:bg-[#fdf3f1] transition"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close bag drawer"
                className="w-8 h-8 rounded-lg border border-[#ebe5dd] hover:border-[#cfc4b6] bg-[#faf8f5] hover:bg-white text-[#4a413a] hover:text-[#181310] flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Free Delivery Progress Strip */}
          {cartCount > 0 && (
            <div className="px-5 pb-3.5 pt-1">
              <div className="bg-[#f8f3ec] border border-[#ebe3d8] rounded-xl px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#181310]">
                    <Truck
                      className={`w-3.5 h-3.5 shrink-0 ${
                        amountRemaining === 0
                          ? "text-[#1f7a3f]"
                          : "text-[#a35229]"
                      }`}
                    />
                    {amountRemaining === 0 ? (
                      <span className="text-[#185e31]">
                        Complimentary 2-hr chilled delivery unlocked!
                      </span>
                    ) : (
                      <span>
                        Add{" "}
                        <span className="text-[#a35229]">
                          ₹{amountRemaining.toLocaleString("en-IN")}
                        </span>{" "}
                        more for FREE delivery
                      </span>
                    )}
                  </span>
                  <span className="font-extrabold text-[#786c61] tabular-nums">
                    {progressPct}%
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-[#e6ddd1] overflow-hidden">
                  <div
                    style={{ width: `${progressPct}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      amountRemaining === 0 ? "bg-[#1f7a3f]" : "bg-[#a35229]"
                    }`}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. Scrollable Middle Content: Items + Cross-Sell + Cake Note */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {cartCount === 0 ? (
            <div className="bg-white border border-[#ebe5dd] rounded-2xl p-8 text-center space-y-4 my-4">
              <div className="w-14 h-14 rounded-2xl bg-[#f8f3ec] border border-[#ebe3d8] text-[#a35229] flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#181310]">
                  Your bag is currently empty
                </h3>
                <p className="text-xs text-[#6e6359] leading-relaxed">
                  Add a chilled Lov&apos;u&apos;da pull-tab cake can or
                  signature gateau from today&apos;s batch.
                </p>
              </div>
              <Link
                href="/menu"
                onClick={onClose}
                className="inline-flex items-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold px-5 py-3 rounded-xl transition"
              >
                <span>Browse Shop Menu</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <>
              {/* Line Item Cards */}
              <div className="space-y-3">
                {cartItems.map(({ product: item, qty }, idx) => {
                  const liked = wishlist.includes(Number(item.id));
                  const lineTotal = item.price * qty;

                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-[#ebe5dd] hover:border-[#d8cdbf] p-3.5 flex gap-3.5 transition shadow-2xs"
                    >
                      {/* Thumbnail */}
                      <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#f2ede6] border border-[#ebe5dd] shrink-0">
                        <DrawerThumb
                          image={item.image}
                          rawImage={item.rawImage}
                          alt={item.name}
                          idx={idx}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#786c61]">
                              <DietaryBadge eggless={item.eggless ?? true} />
                              <span className="truncate">
                                {item.category}
                                {item.weight ? ` · ${item.weight}` : ""}
                              </span>
                            </div>
                            <h4 className="text-[13px] font-extrabold text-[#181310] leading-snug truncate mt-0.5">
                              {item.name}
                            </h4>
                            <p className="text-[11px] text-[#6e6359] tabular-nums">
                              ₹{item.price.toLocaleString("en-IN")} each
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleWishlist(item.id)}
                              aria-label="Save to wishlist"
                              title="Save to wishlist"
                              className="p-1 text-[#85796e] hover:text-[#c93b2b] transition"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  liked ? "fill-[#c93b2b] text-[#c93b2b]" : ""
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.id)}
                              aria-label={`Remove ${item.name}`}
                              title="Remove item"
                              className="p-1 text-[#85796e] hover:text-[#c93b2b] transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Stepper + Line Total */}
                        <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#f4efe8]">
                          <div className="inline-flex items-center bg-[#f7f4f0] border border-[#e3dcd3] rounded-lg p-0.5 tabular-nums">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item, -1)}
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
                              onClick={() => onUpdateQty(item, 1)}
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

              {/* Collapsible Cake Note & Cutlery Toggle */}
              <div className="bg-white rounded-2xl border border-[#ebe5dd] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setNoteOpen((prev) => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-[#181310] hover:bg-[#fcfaf7] transition"
                >
                  <span className="inline-flex items-center gap-2">
                    <Gift className="w-3.5 h-3.5 text-[#a35229]" />
                    <span>
                      Add Cake Message / Candles{" "}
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
                        onChange={(e) => setIncludeCutlery(e.target.checked)}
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

          {/* Quick Add Cross-Sell Strip */}
          {recommendations.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#786c61] font-extrabold">
                  Pair With Chilled Picks
                </p>
                <Link
                  href="/menu"
                  onClick={onClose}
                  className="text-[11px] font-bold text-[#a35229] hover:underline"
                >
                  See Menu
                </Link>
              </div>

              <div className="space-y-2">
                {recommendations.map((rec, idx) => (
                  <div
                    key={rec.id}
                    className="bg-white rounded-xl border border-[#ebe5dd] p-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <DrawerThumb
                        image={rec.image}
                        alt={rec.name}
                        idx={idx}
                        className="w-11 h-11 rounded-lg object-cover bg-[#f2ede6] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#181310] truncate">
                          {rec.name}
                        </p>
                        <p className="text-[11px] text-[#6e6359] tabular-nums">
                          ₹{rec.price.toLocaleString("en-IN")} · {rec.category}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQty(
                          {
                            id: rec.id,
                            name: rec.name,
                            subtitle:
                              rec.subtitle ||
                              "Freshly prepared at Palooda Dessert Club",
                            category: rec.category,
                            categories: rec.categories,
                            weight: "Fresh Pack",
                            price: rec.price,
                            eggless: true,
                            image: rec.image,
                            permalink: rec.permalink,
                          },
                          1
                        )
                      }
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

        {/* 3. Sticky Drawer Footer: Payment Selection, Totals & Actions */}
        {cartCount > 0 && (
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
                  name="drawerPayment"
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
                  name="drawerPayment"
                  value="cod"
                  checked={paymentMethod === "cod"}
                  onChange={() => setPaymentMethod("cod")}
                  className="accent-[#181310]"
                />
                <Banknote className="w-3.5 h-3.5 text-[#1f7a3f] shrink-0" />
                <span className="truncate">Cash / COD</span>
              </label>
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#5c5249]">
                <span>Item Subtotal</span>
                <span className="font-semibold text-[#181310] tabular-nums">
                  ₹{subtotal.toLocaleString("en-IN")}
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

            {/* Dual Action Row: View Full Cart (/cart) + Checkout */}
            <div className="grid grid-cols-12 gap-2.5">
              <Link
                href="/cart"
                onClick={onClose}
                className="col-span-5 inline-flex items-center justify-center bg-[#f8f3ec] hover:bg-[#efe6da] text-[#181310] border border-[#dfd6ca] text-xs font-bold py-3.5 px-3 rounded-xl transition"
              >
                View Full Bag
              </Link>

              <button
                type="button"
                onClick={handleCheckout}
                className="col-span-7 inline-flex items-center justify-center gap-1.5 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-bold py-3.5 px-4 rounded-xl transition"
              >
                <span>
                  {paymentMethod === "cod" ? "Order COD" : "Checkout"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}