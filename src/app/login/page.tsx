"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Gift,
  Heart,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
  UserPlus,
  X,
} from "lucide-react";
import Header, { SearchableProduct } from "../../components/Header";
import Footer from "../../components/Footer";
import { PRODUCTS } from "../../data/catalog";

export interface PaloodaAuthUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  district: string;
  memberCode: string;
  mode?: string;
  signedInAt: string;
}

interface StoredMemberRecord extends PaloodaAuthUser {
  passwordHash: string;
}

interface CartEntry {
  product: SearchableProduct;
  qty: number;
}

const AUTH_USER_KEY = "palooda_auth_user_v1";
const REGISTERED_MEMBERS_KEY = "palooda_registered_members_v1";
const CART_STORAGE_KEY = "palooda_cart_v1";
const WISHLIST_STORAGE_KEY = "palooda_wishlist_v1";
const CATALOG_CACHE_KEY = "palooda_catalog_cache_v1";

const KERALA_DISTRICTS = [
  "Kannur",
  "Kozhikode",
  "Ernakulam",
  "Kasaragod",
] as const;

function broadcastStorageChange() {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    window.dispatchEvent(new Event("storage"));
  }, 0);
}

function encodeSimpleHash(raw: string): string {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `h_${(h >>> 0).toString(16)}`;
}

export default function SignInPage() {
  const router = useRouter();

  const [products, setProducts] = useState<SearchableProduct[]>(PRODUCTS);
  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [headerSearchQuery, setHeaderSearchQuery] = useState("");
  const [hydrated, setHydrated] = useState(false);

  const [activeUser, setActiveUser] = useState<PaloodaAuthUser | null>(null);
  const [authTab, setAuthTab] = useState<"signin" | "register">("signin");
  const [redirectPath, setRedirectPath] = useState<string>("/menu");

  // Sign In Form State
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Create Account Form State
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regDistrict, setRegDistrict] =
    useState<(typeof KERALA_DISTRICTS)[number]>("Kannur");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const cartRef = useRef<Record<number, CartEntry>>({});

  const syncFromStorage = useCallback(() => {
    try {
      const rawUser = localStorage.getItem(AUTH_USER_KEY);
      if (rawUser) {
        const parsedUser = JSON.parse(rawUser);
        setActiveUser(
          parsedUser && parsedUser.fullName ? parsedUser : null
        );
      } else {
        setActiveUser(null);
      }

      const rawCart = localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) {
        const parsedCart = JSON.parse(rawCart);
        const validCart =
          parsedCart && typeof parsedCart === "object" ? parsedCart : {};
        cartRef.current = validCart;
        setCart(validCart);
      } else {
        cartRef.current = {};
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
      // Ignore storage parse issues
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const nextParam = params.get("next");
      const tabParam = params.get("tab");
      if (nextParam && nextParam.startsWith("/")) {
        setRedirectPath(nextParam);
      }
      if (tabParam === "register") {
        setAuthTab("register");
      }
    } catch {
      // Ignore URL params error
    }

    syncFromStorage();
    window.addEventListener("storage", syncFromStorage);
    return () => window.removeEventListener("storage", syncFromStorage);
  }, [syncFromStorage]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanId = loginIdentifier.trim();
    if (!cleanId) {
      setErrorMsg("Please enter your email address or 10-digit mobile number.");
      return;
    }
    if (loginPassword.length < 4) {
      setErrorMsg("Please enter your password (at least 4 characters).");
      return;
    }

    setSubmitting(true);

    try {
      // Check if this user registered locally on this browser first
      let localMatch: StoredMemberRecord | undefined;
      try {
        const rawMembers = localStorage.getItem(REGISTERED_MEMBERS_KEY);
        const members: StoredMemberRecord[] = rawMembers
          ? JSON.parse(rawMembers)
          : [];
        const normalizedDigits = cleanId.replace(/\D/g, "");
        localMatch = members.find(
          (m) =>
            (m.email && m.email.toLowerCase() === cleanId.toLowerCase()) ||
            (normalizedDigits.length >= 10 &&
              m.phone.replace(/\D/g, "").endsWith(normalizedDigits.slice(-10)))
        );

        if (
          localMatch &&
          localMatch.passwordHash !== encodeSimpleHash(loginPassword)
        ) {
          setErrorMsg("Incorrect password for this Dessert Club account.");
          setSubmitting(false);
          return;
        }
      } catch {
        // Ignore member list parse issues
      }

      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          identifier: cleanId,
          password: loginPassword,
          fullName: localMatch?.fullName,
          phone: localMatch?.phone,
          district: localMatch?.district,
        }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to sign in.");
      }

      const signedInUser: PaloodaAuthUser = localMatch
        ? {
            id: localMatch.id,
            fullName: localMatch.fullName,
            email: localMatch.email,
            phone: localMatch.phone,
            district: localMatch.district,
            memberCode: localMatch.memberCode,
            mode: data.user?.mode || "dessert-club",
            signedInAt: new Date().toISOString(),
          }
        : data.user;

      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(signedInUser));
      setActiveUser(signedInUser);
      setLoginIdentifier("");
      setLoginPassword("");
      broadcastStorageChange();
      showToast(`Welcome back, ${signedInUser.fullName}!`);

      if (redirectPath && redirectPath !== "/login") {
        window.setTimeout(() => {
          router.push(redirectPath);
        }, 650);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not complete sign in."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (regName.trim().length < 2) {
      setErrorMsg("Please enter your full name.");
      return;
    }
    if (!regEmail.trim().includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (regPhone.replace(/\D/g, "").length < 10) {
      setErrorMsg("Please enter a valid 10-digit WhatsApp / mobile number.");
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg("Please choose a password with at least 6 characters.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          fullName: regName.trim(),
          email: regEmail.trim().toLowerCase(),
          phone: regPhone.trim(),
          district: regDistrict,
          password: regPassword,
        }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to create account.");
      }

      const createdUser: PaloodaAuthUser = data.user;

      // Save member record locally so future password checks match accurately
      try {
        const rawMembers = localStorage.getItem(REGISTERED_MEMBERS_KEY);
        const members: StoredMemberRecord[] = rawMembers
          ? JSON.parse(rawMembers)
          : [];
        const filtered = members.filter(
          (m) => m.email.toLowerCase() !== createdUser.email.toLowerCase()
        );
        filtered.push({
          ...createdUser,
          passwordHash: encodeSimpleHash(regPassword),
        });
        localStorage.setItem(REGISTERED_MEMBERS_KEY, JSON.stringify(filtered));
      } catch {
        // Ignore quota errors
      }

      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(createdUser));
      setActiveUser(createdUser);
      setRegName("");
      setRegEmail("");
      setRegPhone("");
      setRegPassword("");
      broadcastStorageChange();
      showToast(`Welcome to Palooda Dessert Club, ${createdUser.fullName}!`);

      window.setTimeout(() => {
        router.push(redirectPath || "/menu");
      }, 750);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not create account."
      );
    } finally {
      setSubmitting(false);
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

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#181310] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 border border-[#332923]">
          <CheckCircle2 className="w-4 h-4 text-[#eab665] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <main className="flex-1">
        {/* Top Hero Breadcrumb Band */}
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
              <span className="font-semibold text-[#181310]">
                {activeUser ? "Member Account" : "Sign In"}
              </span>
            </nav>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-[-0.025em] text-[#181310]">
                  {activeUser
                    ? `Hello, ${activeUser.fullName}`
                    : "Palooda Dessert Club"}
                </h1>
                <p className="text-xs sm:text-sm text-[#5c5249] mt-1">
                  {activeUser
                    ? "Manage your active patisserie session, saved wishlist, and chilled delivery perks."
                    : "Sign in or create an account for exclusive PALOODA10 rewards, saved wishlists, and faster cake ordering."}
                </p>
              </div>

              {activeUser && (
                <Link
                  href="/logout"
                  className="inline-flex items-center gap-2 bg-white hover:bg-[#fdf3f1] text-[#9e2a1c] border border-[#e4b8b2] text-xs font-extrabold px-4 py-2.5 rounded-xl transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Main Content */}
        <section className="max-w-7xl mx-auto px-4 md:px-10 py-10 md:py-14">
          {!hydrated ? (
            <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#ebe5dd] h-96 animate-pulse" />
              <div className="lg:col-span-5 bg-white rounded-2xl border border-[#ebe5dd] h-80 animate-pulse" />
            </div>
          ) : activeUser ? (
            /* ============================================================= */
            /* ACTIVE MEMBER ACCOUNT OVERVIEW (WITH LOG OUT ACTION)          */
            /* ============================================================= */
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="bg-white rounded-2xl border border-[#ebe5dd] overflow-hidden shadow-sm">
                <div className="bg-[#181310] text-white px-6 py-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#a35229] text-white font-extrabold text-lg flex items-center justify-center shrink-0">
                      {activeUser.fullName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] text-[#eab665] font-extrabold">
                        <Sparkles className="w-3 h-3" />
                        <span>Active Dessert Club Member</span>
                      </span>
                      <h2 className="text-xl font-extrabold tracking-tight mt-0.5">
                        {activeUser.fullName}
                      </h2>
                      <p className="text-xs text-[#cfc5ba]">
                        Member ID: {activeUser.memberCode} ·{" "}
                        {activeUser.district}
                      </p>
                    </div>
                  </div>

                  <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#eab665]">
                    Signed In
                  </span>
                </div>

                <div className="p-6 space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-4 rounded-xl bg-[#faf8f5] border border-[#ebe5dd] space-y-1">
                      <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#786c61]">
                        Email
                      </p>
                      <p className="font-bold text-[#181310] truncate">
                        {activeUser.email || "Not provided"}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#faf8f5] border border-[#ebe5dd] space-y-1">
                      <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#786c61]">
                        Mobile / WhatsApp
                      </p>
                      <p className="font-bold text-[#181310]">
                        {activeUser.phone || "Not provided"}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#faf8f5] border border-[#ebe5dd] space-y-1">
                      <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#786c61]">
                        Preferred Region
                      </p>
                      <p className="font-bold text-[#181310]">
                        {activeUser.district}, Kerala
                      </p>
                    </div>
                  </div>

                  {/* Quick Navigation Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Link
                      href="/menu"
                      className="p-4 rounded-xl border border-[#ebe5dd] hover:border-[#181310] bg-white flex items-center justify-between transition"
                    >
                      <div className="space-y-0.5">
                        <p className="text-xs font-extrabold text-[#181310]">
                          Shop Menu
                        </p>
                        <p className="text-[11px] text-[#6e6359]">
                          Cakes &amp; Cans
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#a35229]" />
                    </Link>

                    <Link
                      href="/wishlist"
                      className="p-4 rounded-xl border border-[#ebe5dd] hover:border-[#181310] bg-white flex items-center justify-between transition"
                    >
                      <div className="space-y-0.5">
                        <p className="text-xs font-extrabold text-[#181310]">
                          Wishlist ({wishlist.length})
                        </p>
                        <p className="text-[11px] text-[#6e6359]">
                          Saved Picks
                        </p>
                      </div>
                      <Heart className="w-4 h-4 text-[#c93b2b]" />
                    </Link>

                    <Link
                      href={cartCount > 0 ? "/checkout" : "/cart"}
                      className="p-4 rounded-xl border border-[#ebe5dd] hover:border-[#181310] bg-white flex items-center justify-between transition"
                    >
                      <div className="space-y-0.5">
                        <p className="text-xs font-extrabold text-[#181310]">
                          Bag ({cartCount})
                        </p>
                        <p className="text-[11px] text-[#6e6359]">
                          ₹{cartTotal.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <ShoppingBag className="w-4 h-4 text-[#a35229]" />
                    </Link>
                  </div>

                  {/* Log Out Footer Row */}
                  <div className="pt-4 border-t border-[#f0eae1] flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#6e6359]">
                      Use code{" "}
                      <strong className="text-[#a35229]">PALOODA10</strong> at
                      checkout for 10% off orders above ₹600.
                    </p>

                    <Link
                      href="/logout"
                      className="inline-flex items-center gap-2 bg-[#fdf3f1] hover:bg-[#fae5e1] text-[#9e2a1c] border border-[#e4b8b2] text-xs font-extrabold px-5 py-3 rounded-xl transition"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Proceed to Log Out</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ============================================================= */
            /* SIGN IN & CREATE ACCOUNT TWO-COLUMN LAYOUT                    */
            /* ============================================================= */
            <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT: Sign In / Create Account Card */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#ebe5dd] p-6 sm:p-8 shadow-sm space-y-6">
                {/* Mode Switcher Tabs */}
                <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#f5f0e8] rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab("signin");
                      setErrorMsg(null);
                    }}
                    className={`py-2.5 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-2 transition ${
                      authTab === "signin"
                        ? "bg-white text-[#181310] shadow-sm"
                        : "text-[#6e6359] hover:text-[#181310]"
                    }`}
                  >
                    <User className="w-3.5 h-3.5 text-[#a35229]" />
                    <span>Sign In</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab("register");
                      setErrorMsg(null);
                    }}
                    className={`py-2.5 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-2 transition ${
                      authTab === "register"
                        ? "bg-white text-[#181310] shadow-sm"
                        : "text-[#6e6359] hover:text-[#181310]"
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#a35229]" />
                    <span>Create Account</span>
                  </button>
                </div>

                {errorMsg && (
                  <div className="bg-[#fdf3f1] border border-[#e4b8b2] text-[#9e2a1c] px-4 py-3 rounded-xl text-xs font-bold flex items-center justify-between gap-3">
                    <span>{errorMsg}</span>
                    <button
                      type="button"
                      onClick={() => setErrorMsg(null)}
                      aria-label="Dismiss error"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {authTab === "signin" ? (
                  <form
                    onSubmit={handleSignInSubmit}
                    autoComplete="off"
                    className="space-y-4"
                  >
                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Email Address or Mobile Number{" "}
                        <span className="text-[#c93b2b]">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Mail className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                        <input
                          type="text"
                          required
                          autoComplete="off"
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="you@example.com or 9876543210"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-3.5 py-3 text-xs font-medium text-[#181310] focus:outline-none transition"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Password <span className="text-[#c93b2b]">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Lock className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                        <input
                          type={showLoginPassword ? "text" : "password"}
                          required
                          autoComplete="new-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-10 py-3 text-xs font-medium text-[#181310] focus:outline-none transition"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowLoginPassword((prev) => !prev)
                          }
                          aria-label={
                            showLoginPassword
                              ? "Hide password"
                              : "Show password"
                          }
                          className="absolute right-3 text-[#786c61] hover:text-[#181310]"
                        >
                          {showLoginPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full bg-[#181310] hover:bg-[#2e2520] disabled:opacity-60 text-white text-xs font-extrabold py-3.5 px-5 rounded-xl inline-flex items-center justify-center gap-2 transition shadow-sm"
                    >
                      <span>
                        {submitting
                          ? "Signing In..."
                          : "Sign In to Dessert Club"}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <div className="pt-3 border-t border-[#f0eae1] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6e6359]">
                      <span>New to Palooda?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab("register");
                          setErrorMsg(null);
                        }}
                        className="font-bold text-[#a35229] hover:underline"
                      >
                        Create a free member account →
                      </button>
                    </div>
                  </form>
                ) : (
                  <form
                    onSubmit={handleRegisterSubmit}
                    autoComplete="off"
                    className="space-y-4"
                  >
                    <div>
                      <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                        Full Name <span className="text-[#c93b2b]">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <User className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                        <input
                          type="text"
                          required
                          autoComplete="off"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Enter your full name"
                          className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          Email Address{" "}
                          <span className="text-[#c93b2b]">*</span>
                        </label>
                        <div className="relative flex items-center">
                          <Mail className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                          <input
                            type="email"
                            required
                            autoComplete="off"
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          WhatsApp Mobile{" "}
                          <span className="text-[#c93b2b]">*</span>
                        </label>
                        <div className="relative flex items-center">
                          <Phone className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                          <input
                            type="tel"
                            required
                            autoComplete="off"
                            value={regPhone}
                            onChange={(e) => setRegPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          Nearest Kerala District
                        </label>
                        <div className="relative flex items-center">
                          <MapPin className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                          <select
                            value={regDistrict}
                            onChange={(e) =>
                              setRegDistrict(
                                e.target
                                  .value as (typeof KERALA_DISTRICTS)[number]
                              )
                            }
                            className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-semibold text-[#181310] focus:outline-none"
                          >
                            {KERALA_DISTRICTS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#4a413a] mb-1.5">
                          Create Password{" "}
                          <span className="text-[#c93b2b]">*</span>
                        </label>
                        <div className="relative flex items-center">
                          <Lock className="w-4 h-4 text-[#85796e] absolute left-3.5 pointer-events-none" />
                          <input
                            type={showRegPassword ? "text" : "password"}
                            required
                            autoComplete="new-password"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="Min. 6 characters"
                            className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl pl-10 pr-10 py-2.5 text-xs font-medium text-[#181310] focus:outline-none transition"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowRegPassword((prev) => !prev)
                            }
                            aria-label="Toggle password visibility"
                            className="absolute right-3 text-[#786c61] hover:text-[#181310]"
                          >
                            {showRegPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full bg-[#181310] hover:bg-[#2e2520] disabled:opacity-60 text-white text-xs font-extrabold py-3.5 px-5 rounded-xl inline-flex items-center justify-center gap-2 transition shadow-sm"
                    >
                      <span>
                        {submitting
                          ? "Creating Member Account..."
                          : "Join Palooda Dessert Club"}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>

              {/* RIGHT: Member Perks & Guest Checkout Assurance */}
              <aside className="lg:col-span-5 space-y-4">
                <div className="bg-[#f8f3ec] rounded-2xl border border-[#e8dfd2] p-6 space-y-4">
                  <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-extrabold text-[#a35229]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Member Benefits</span>
                  </div>
                  <h2 className="text-lg font-extrabold text-[#181310] leading-snug">
                    Why Join Palooda — The Dessert Club?
                  </h2>

                  <ul className="space-y-3.5 text-xs text-[#4a413a]">
                    <li className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-lg bg-white border border-[#e3dacd] text-[#a35229] flex items-center justify-center shrink-0">
                        <Gift className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <p className="font-bold text-[#181310]">
                          10% Club Discount (PALOODA10)
                        </p>
                        <p className="text-[#6e6359] mt-0.5">
                          Save 10% on celebration cakes and chilled Lov&apos;u&apos;da
                          cake can boxes above ₹600.
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-lg bg-white border border-[#e3dacd] text-[#1f7a3f] flex items-center justify-center shrink-0">
                        <Truck className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <p className="font-bold text-[#181310]">
                          Priority 2-Hour Cold-Chain Dispatch
                        </p>
                        <p className="text-[#6e6359] mt-0.5">
                          Dispatched at 2°C–4°C from our 13 kitchens across
                          Kannur, Kozhikode, Kasaragod &amp; Kochi.
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-lg bg-white border border-[#e3dacd] text-[#c93b2b] flex items-center justify-center shrink-0">
                        <Heart className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <p className="font-bold text-[#181310]">
                          Synced Wishlist &amp; Custom Cake Studio
                        </p>
                        <p className="text-[#6e6359] mt-0.5">
                          Keep your favourite flavours, weights, and bespoke
                          cake ideas ready for every celebration.
                        </p>
                      </div>
                    </li>
                  </ul>
                </div>

                <div className="bg-white rounded-2xl border border-[#ebe5dd] p-5 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold text-[#181310] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#1f7a3f]" />
                      <span>Ordering in a hurry?</span>
                    </p>
                    <p className="text-[11px] text-[#6e6359]">
                      Guest checkout is always open — no account required.
                    </p>
                  </div>
                  <Link
                    href={cartCount > 0 ? "/checkout" : "/menu"}
                    className="bg-[#faf8f5] hover:bg-[#181310] text-[#181310] hover:text-white border border-[#dfd6ca] hover:border-[#181310] text-xs font-bold px-4 py-2.5 rounded-xl shrink-0 transition"
                  >
                    {cartCount > 0 ? "Guest Checkout" : "Browse Menu"}
                  </Link>
                </div>
              </aside>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}