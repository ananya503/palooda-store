"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp, MapPin, Phone, ExternalLink } from "lucide-react";

interface BackendStoreMeta {
  backendUrl: string;
  adminProfileUrl: string;
  siteName: string;
  tagline: string;
  phoneDisplay: string;
  phoneHref: string;
  address: string;
  bio: string;
  profileName: string;
  categories: { id: number; name: string; slug: string }[];
  connected: boolean;
}

const DEFAULT_META: BackendStoreMeta = {
  backendUrl: "https://palooda.com",
  adminProfileUrl: "https://palooda.com/wp-admin/profile.php",
  siteName: "PALOODA",
  tagline: "The Dessert Club",
  phoneDisplay: "+91 7559 000 000",
  phoneHref: "tel:+917559000000",
  address: "HQ Group, Thalassery, Kannur — 670101",
  bio: "Founded in Malabar in 2012. Baking small-batch celebration cakes, chilled Lov'u'da dessert cans, and artisanal pastries across 13 kitchens in Kerala.",
  profileName: "",
  categories: [],
  connected: false,
};

export default function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [meta, setMeta] = useState<BackendStoreMeta>(DEFAULT_META);

  useEffect(() => {
    let active = true;
    fetch("/api/store-meta", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data === "object") {
          setMeta((prev) => ({ ...prev, ...data }));
        }
      })
      .catch(() => {
        // Keeps DEFAULT_META fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail("");
    }
  };

  const menuLinks =
    meta.categories.length > 0
      ? meta.categories.slice(0, 4).map((cat) => ({
          label: cat.name,
          href: `/menu?category=${encodeURIComponent(cat.name)}`,
        }))
      : [
          { label: "Lov'u'da Cake Cans", href: "/menu?category=Lov%20u%20da" },
          { label: "Signature Cakes", href: "/menu?category=All%20Cakes" },
          { label: "Tres Leches & Tubs", href: "/menu?category=Tres%20Leches" },
          { label: "Continental Dine-In", href: "/categories" },
        ];

  return (
    <footer className="bg-[#181310] text-[#d8cfc5] border-t border-[#2b231e]">
      <div className="max-w-7xl mx-auto px-4 md:px-10 py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
        {/* Brand Column */}
        <div className="lg:col-span-4 space-y-4">
          <div>
            <span className="text-xl font-extrabold tracking-[-0.04em] text-white">
              {meta.siteName.toUpperCase()}
            </span>
            <span className="block text-[9px] font-bold uppercase tracking-[0.22em] text-[#d49a6a] mt-0.5">
              {meta.tagline}
            </span>
          </div>
          <p className="text-xs text-[#9e9286] leading-relaxed max-w-xs">
            {meta.bio}
          </p>
          <div className="space-y-1.5 text-xs text-[#c4b9ad] pt-1">
            <p className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-[#d49a6a]" />
              <a href={meta.phoneHref} className="hover:text-white transition">
                {meta.phoneDisplay}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#d49a6a]" />
              <span>{meta.address}</span>
            </p>
          </div>
        </div>

        {/* Shop Column */}
        <div className="lg:col-span-2 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white">
            Menu
          </h4>
          <ul className="space-y-2.5 text-xs text-[#9e9286]">
            {menuLinks.map((item) => (
              <li key={item.label}>
                <Link href={item.href} className="hover:text-white transition">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Company Column */}
        <div className="lg:col-span-2 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white">
            Information
          </h4>
          <ul className="space-y-2.5 text-xs text-[#9e9286]">
            <li>
              <Link href="/outlets" className="hover:text-white transition">
                Experience Centers
              </Link>
            </li>
            <li>
              <Link href="/kitchen" className="hover:text-white transition">
                Ingredient Standard
              </Link>
            </li>
            <li>
              <Link href="/checkout" className="hover:text-white transition">
                Custom &amp; Event Orders
              </Link>
            </li>
          </ul>
        </div>

        {/* Newsletter Column */}
        <div className="lg:col-span-4 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white">
            Seasonal Drops
          </h4>
          <p className="text-xs text-[#9e9286] leading-relaxed">
            Be the first to know when Alphonso mango, tender coconut, and
            festive gift boxes launch.
          </p>
          {subscribed ? (
            <p className="text-xs text-[#d49a6a] font-semibold pt-1">
              Thanks for subscribing — we&apos;ll keep you posted on new menu
              drops.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="flex gap-2 pt-1 max-w-sm">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="flex-1 bg-[#241d19] border border-[#382e28] rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-[#7d7166] focus:outline-none focus:border-[#d49a6a]"
              />
              <button
                type="submit"
                className="bg-[#a35229] hover:bg-[#8d4420] text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shrink-0"
              >
                Subscribe
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Sub-footer (Static year avoids Next.js 16 prerender error) */}
      <div className="border-t border-[#261f1b] py-5 px-4 md:px-10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#7d7166]">
          <span>
            © 2026 {meta.siteName} — {meta.tagline}.{" "}
            {meta.profileName ? `Managed by ${meta.profileName}. ` : ""}All
            rights reserved.
          </span>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex items-center gap-1.5 text-[#b8aca0] hover:text-white font-medium transition"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}