"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  LogIn,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import Header, { SearchableProduct } from "../../components/Header";
import Footer from "../../components/Footer";
import { PRODUCTS } from "../../data/catalog";

const AUTH_USER_KEY = "palooda_auth_user_v1";
const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const ORDER_PREFS_KEY = "palooda_order_prefs_v1";
const LEGACY_CUSTOMER_STORAGE_KEY = "palooda_customer_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";

interface CartEntry {
  product: SearchableProduct;
  qty: number;
}

function broadcastStorageChange() {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    window.dispatchEvent(new Event("storage"));
  }, 0);
}

export default function LogOutPage() {
  const [products, setProducts] = useState<SearchableProduct[]>(PRODUCTS);
  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [headerSearchQuery, setHeaderSearchQuery] = useState("");

  const [signedOutName, setSignedOutName] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(true);
  const [deviceCleared, setDeviceCleared] = useState(false);

  const performSignOut = useCallback(async () => {
    try {
      const rawUser = localStorage.getItem(AUTH_USER_KEY);
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (parsed?.fullName) {
          setSignedOutName(parsed.fullName);
        }
      }

      // Clear active member session & personal checkout data
      localStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem(LEGACY_CUSTOMER_STORAGE_KEY);
      broadcastStorageChange();

      // Clear server httpOnly session cookie
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      }).catch(() => {
        // Ignore offline API error; client session is already cleared
      });
    } catch {
      // Ignore storage errors
    } finally {
      setSigningOut(false);
    }
  }, []);

  const syncBagAndCatalog = useCallback(() => {
    try {
      const rawCart = localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart);
        setCart(parsed && typeof parsed === "object" ? parsed : {});
      } else {
        setCart({});
      }

      const rawWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (rawWish) {
        const parsedWish = JSON.parse(rawWish);
        setWishlist(
          Array.isArray(parsedWish) ? parsedWish.map((id) => Number(id)) : []
        );
      } else {
        setWishlist([]);
      }

      const rawCatalog = localStorage.getItem(CATALOG_CACHE_KEY);
      if (rawCatalog) {
        const parsedCatalog = JSON.parse(rawCatalog);
        if (Array.isArray(parsedCatalog) && parsedCatalog.length > 0) {
          setProducts(parsedCatalog);
        }
      }
    } catch {
      // Ignore parse issues
    }
  }, []);

  useEffect(() => {
    syncBagAndCatalog();
    performSignOut();

    window.addEventListener("storage", syncBagAndCatalog);
    return () => window.removeEventListener("storage", syncBagAndCatalog);
  }, [performSignOut, syncBagAndCatalog]);

  const handleClearSharedDeviceData = () => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({}));
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify([]));
      localStorage.removeItem(ORDER_PREFS_KEY);
      localStorage.removeItem(LEGACY_CUSTOMER_STORAGE_KEY);
      setCart({});
      setWishlist([]);
      setDeviceCleared(true);
      broadcastStorageChange();
    } catch {
      // Ignore storage errors
    }
  };

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((sum, entry) => sum + entry.qty, 0);
  const cartTotal = cartItems.reduce(
    (sum, entry) => sum + entry.qty * entry.product.price,
    0
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f5] text-[#181310]">
      <Header
        cartCount={cartCount}
        cartTotal={cartTotal}
        wishlistCount={wishlist.length}
        searchQuery={headerSearchQuery}
        onSearchChange={setHeaderSearchQuery}
        products={products}
      />

      <main className="flex-1">
        {/* Top Breadcrumb Band */}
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
              <span className="font-semibold text-[#181310]">Log Out</span>
            </nav>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310]">
              {signingOut ? "Signing Out..." : "You Have Logged Out"}
            </h1>
            <p className="text-xs sm:text-sm text-[#5c5249] mt-1">
              Your Palooda Dessert Club session has been closed securely.
            </p>
          </div>
        </section>

        {/* Centered Log Out Confirmation Card */}
        <section className="max-w-7xl mx-auto px-4 md:px-10 py-12 md:py-16">
          <div className="max-w-lg mx-auto bg-white rounded-2xl border border-[#ebe5dd] p-7 sm:p-9 text-center space-y-6 shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-[#eef7f1] border border-[#cde6d5] text-[#1f7a3f] flex items-center justify-center mx-auto">
              {signingOut ? (
                <LogOut className="w-7 h-7 animate-pulse" />
              ) : (
                <CheckCircle2 className="w-8 h-8" />
              )}
            </div>

            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-[0.16em] font-extrabold text-[#185e31]">
                SESSION ENDED SAFELY
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#181310]">
                {signedOutName
                  ? `See you soon, ${signedOutName}!`
                  : "Signed Out of Palooda"}
              </h2>
              <p className="text-xs sm:text-sm text-[#6e6359] leading-relaxed">
                Thank you for visiting Palooda — The Dessert Club. You can
                continue browsing our chilled cakes and cans as a guest or sign
                back in anytime.
              </p>
            </div>

            {/* Optional Shared-Device Bag & Wishlist Wipe */}
            {(cartCount > 0 || wishlist.length > 0) && !deviceCleared && (
              <div className="p-4 rounded-xl bg-[#f8f3ec] border border-[#e6dccf] text-left flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#181310]">
                    Using a shared computer?
                  </p>
                  <p className="text-[11px] text-[#6e6359]">
                    {cartCount} bag item(s) and {wishlist.length} wishlist
                    item(s) are still kept on this browser.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearSharedDeviceData}
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-[#fdf3f1] text-[#9e2a1c] border border-[#e4b8b2] text-[11px] font-bold px-3 py-2 rounded-lg shrink-0 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              </div>
            )}

            {deviceCleared && (
              <div className="p-3 rounded-xl bg-[#eef7f1] border border-[#cde6d5] text-xs font-bold text-[#185e31] flex items-center justify-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Bag, wishlist &amp; browser preferences cleared.</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 bg-[#faf8f5] hover:bg-[#efe7dc] text-[#181310] border border-[#dfd6ca] text-xs font-extrabold py-3.5 px-5 rounded-xl transition"
              >
                <LogIn className="w-4 h-4 text-[#a35229]" />
                <span>Sign In Again</span>
              </Link>

              <Link
                href="/menu"
                className="inline-flex items-center justify-center gap-2 bg-[#181310] hover:bg-[#2e2520] text-white text-xs font-extrabold py-3.5 px-5 rounded-xl transition"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Browse Shop Menu</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}