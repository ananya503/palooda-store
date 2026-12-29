import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";

function readEnvConfig(): Record<string, string> {
  const values: Record<string, string> = {};
  const candidatePaths = [
    path.join(process.cwd(), ".env.local"),
    path.join(process.cwd(), "src", "app", ".env.local"),
    path.join(process.cwd(), "app", ".env.local"),
  ];

  for (const filePath of candidatePaths) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const content = fs.readFileSync(filePath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx < 1) continue;
        const key = line.slice(0, eqIdx).trim();
        const val = line
          .slice(eqIdx + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
        if (key && val && !values[key]) {
          values[key] = val;
        }
      }
    } catch {
      // Ignore fs errors
    }
  }

  return values;
}

function cleanWpBaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/wp-admin.*$/i, "")
    .replace(/\/+$/, "");
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&#038;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export async function GET() {
  const fileEnv = readEnvConfig();
  const rawWpUrl =
    process.env.NEXT_PUBLIC_WP_URL ||
    fileEnv.NEXT_PUBLIC_WP_URL ||
    "https://palooda.com";
  const baseUrl = cleanWpBaseUrl(rawWpUrl);
  const ck = (process.env.WC_CONSUMER_KEY || fileEnv.WC_CONSUMER_KEY)?.trim();
  const cs = (
    process.env.WC_CONSUMER_SECRET || fileEnv.WC_CONSUMER_SECRET
  )?.trim();

  const defaults = {
    backendUrl: baseUrl,
    adminProfileUrl: `${baseUrl}/wp-admin/profile.php`,
    siteName: "PALOODA",
    tagline: "The Dessert Club",
    promoBarText:
      "Chilled 2-hour delivery across Kannur, Kozhikode & Kochi · Free above ₹500",
    phoneDisplay: "+91 7559 000 000",
    phoneHref: "tel:+917559000000",
    address: "HQ Group, Thalassery, Kannur — 670101",
    bio: "Founded in Malabar in 2012. Baking small-batch celebration cakes, chilled Lov'u'da dessert cans, and artisanal pastries across 13 kitchens in Kerala.",
    profileName: "",
    categories: [] as { id: number; name: string; slug: string }[],
    connected: false,
  };

  try {
    // 1. Fetch public WordPress site root info
    const wpRootRes = await fetch(`${baseUrl}/wp-json`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });

    if (wpRootRes.ok) {
      const rootJson = await wpRootRes.json();
      if (typeof rootJson?.name === "string" && rootJson.name.trim()) {
        defaults.siteName = decodeHtmlEntities(rootJson.name.trim());
      }
      if (
        typeof rootJson?.description === "string" &&
        rootJson.description.trim()
      ) {
        defaults.bio = decodeHtmlEntities(rootJson.description.trim());
      }
      defaults.connected = true;
    }

    // 2. Fetch WooCommerce categories (via REST keys or public Store API)
    if (ck && cs) {
      const wcCatUrl = `${baseUrl}/wp-json/wc/v3/products/categories?per_page=12&hide_empty=true&consumer_key=${encodeURIComponent(
        ck
      )}&consumer_secret=${encodeURIComponent(cs)}`;
      const wcCatRes = await fetch(wcCatUrl, { cache: "no-store" });
      if (wcCatRes.ok) {
        const terms = await wcCatRes.json();
        if (Array.isArray(terms)) {
          defaults.categories = terms.slice(0, 6).map((t) => ({
            id: Number(t.id),
            name: decodeHtmlEntities(String(t.name || "")),
            slug: String(t.slug || ""),
          }));
          defaults.connected = true;
        }
      }
    } else {
      const storeCatRes = await fetch(
        `${baseUrl}/wp-json/wc/store/v1/products/categories?per_page=12`,
        { next: { revalidate: 300 } }
      );
      if (storeCatRes.ok) {
        const terms = await storeCatRes.json();
        if (Array.isArray(terms)) {
          defaults.categories = terms.slice(0, 6).map((t) => ({
            id: Number(t.id),
            name: decodeHtmlEntities(String(t.name || "")),
            slug: String(t.slug || ""),
          }));
        }
      }
    }

    // 3. Optional public /wp/v2/users lookup (only works if WP exposes public author/profile)
    const usersRes = await fetch(`${baseUrl}/wp-json/wp/v2/users?per_page=1`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (usersRes.ok) {
      const users = await usersRes.json();
      if (Array.isArray(users) && users[0]?.name) {
        defaults.profileName = decodeHtmlEntities(String(users[0].name));
      }
    }

    return NextResponse.json(defaults);
  } catch {
    return NextResponse.json(defaults);
  }
}