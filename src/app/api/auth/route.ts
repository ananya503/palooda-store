import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";

interface AuthRequestBody {
  action: "login" | "register" | "logout";
  identifier?: string; // Email or 10-digit mobile number
  email?: string;
  phone?: string;
  fullName?: string;
  district?: string;
  password?: string;
}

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

function formatDisplayName(rawIdentifier: string, explicitName?: string): string {
  if (explicitName && explicitName.trim().length >= 2) {
    return explicitName.trim();
  }
  if (rawIdentifier.includes("@")) {
    const local = rawIdentifier.split("@")[0].replace(/[._-]+/g, " ");
    return local
      .split(" ")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }
  return `Club Member (${rawIdentifier.slice(-4)})`;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AuthRequestBody;

    // 1. LOG OUT: Clear server session cookie
    if (body.action === "logout") {
      const res = NextResponse.json({
        success: true,
        message: "Signed out of Palooda Dessert Club.",
      });
      res.cookies.set("palooda_session", "", {
        httpOnly: true,
        path: "/",
        maxAge: 0,
        sameSite: "lax",
      });
      return res;
    }

    const fileEnv = readEnvConfig();
    const baseUrl = cleanWpBaseUrl(
      process.env.NEXT_PUBLIC_WP_URL ||
        fileEnv.NEXT_PUBLIC_WP_URL ||
        "https://palooda.com"
    );
    const ck = (process.env.WC_CONSUMER_KEY || fileEnv.WC_CONSUMER_KEY)?.trim();
    const cs = (
      process.env.WC_CONSUMER_SECRET || fileEnv.WC_CONSUMER_SECRET
    )?.trim();

    // 2. REGISTER NEW MEMBER
    if (body.action === "register") {
      const fullName = (body.fullName || "").trim();
      const email = (body.email || "").trim().toLowerCase();
      const phone = (body.phone || "").trim();
      const password = body.password || "";
      const district = (body.district || "Kannur").trim();

      if (fullName.length < 2) {
        return NextResponse.json(
          { error: "Please enter your full name." },
          { status: 400 }
        );
      }
      if (!email.includes("@")) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }
      if (phone.replace(/\D/g, "").length < 10) {
        return NextResponse.json(
          { error: "Please enter a valid 10-digit WhatsApp / mobile number." },
          { status: 400 }
        );
      }
      if (password.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters." },
          { status: 400 }
        );
      }

      let wcCustomerId: number | null = null;

      // Attempt WooCommerce customer creation if REST keys exist
      if (ck && cs) {
        try {
          const nameParts = fullName.split(/\s+/);
          const firstName = nameParts[0] || fullName;
          const lastName = nameParts.slice(1).join(" ") || "Member";

          const wcEndpoint = `${baseUrl}/wp-json/wc/v3/customers?consumer_key=${encodeURIComponent(
            ck
          )}&consumer_secret=${encodeURIComponent(cs)}`;

          const wcRes = await fetch(wcEndpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              email,
              first_name: firstName,
              last_name: lastName,
              username: email.split("@")[0] + Math.floor(10 + Math.random() * 89),
              password,
              billing: {
                first_name: firstName,
                last_name: lastName,
                email,
                phone,
                city: district,
                state: "KL",
                country: "IN",
              },
            }),
            cache: "no-store",
          });

          if (wcRes.ok) {
            const wcCustomer = await wcRes.json();
            wcCustomerId = Number(wcCustomer.id) || null;
          }
        } catch {
          // Falls back cleanly to storefront member profile below
        }
      }

      const memberProfile = {
        id: wcCustomerId || Date.now(),
        fullName,
        email,
        phone,
        district,
        memberCode: `PLD-CLUB-${Math.floor(1000 + Math.random() * 9000)}`,
        mode: wcCustomerId ? "woocommerce-live" : "dessert-club",
        signedInAt: new Date().toISOString(),
      };

      const res = NextResponse.json({
        success: true,
        user: memberProfile,
      });
      res.cookies.set(
        "palooda_session",
        Buffer.from(JSON.stringify({ email, name: fullName })).toString("base64"),
        {
          httpOnly: true,
          path: "/",
          maxAge: 60 * 60 * 24 * 14,
          sameSite: "lax",
        }
      );
      return res;
    }

    // 3. SIGN IN EXISTING MEMBER
    const identifier = (body.identifier || body.email || "").trim();
    const password = body.password || "";

    if (!identifier) {
      return NextResponse.json(
        { error: "Please enter your email address or mobile number." },
        { status: 400 }
      );
    }
    if (password.length < 4) {
      return NextResponse.json(
        { error: "Please enter your password (minimum 4 characters)." },
        { status: 400 }
      );
    }

    let matchedWcUser: {
      id?: number;
      fullName?: string;
      email?: string;
      phone?: string;
      district?: string;
    } | null = null;

    // Look up existing WooCommerce customer profile by email if keys exist
    if (ck && cs && identifier.includes("@")) {
      try {
        const lookupUrl = `${baseUrl}/wp-json/wc/v3/customers?email=${encodeURIComponent(
          identifier.toLowerCase()
        )}&consumer_key=${encodeURIComponent(
          ck
        )}&consumer_secret=${encodeURIComponent(cs)}`;

        const wcRes = await fetch(lookupUrl, { cache: "no-store" });
        if (wcRes.ok) {
          const list = await wcRes.json();
          if (Array.isArray(list) && list.length > 0) {
            const c = list[0];
            matchedWcUser = {
              id: Number(c.id),
              fullName:
                `${c.first_name || ""} ${c.last_name || ""}`.trim() ||
                c.username,
              email: c.email,
              phone: c.billing?.phone || "",
              district: c.billing?.city || "Kannur",
            };
          }
        }
      } catch {
        // Ignore network lookup errors
      }
    }

    const isEmail = identifier.includes("@");
    const userProfile = {
      id: matchedWcUser?.id || Date.now(),
      fullName:
        matchedWcUser?.fullName ||
        formatDisplayName(identifier, body.fullName),
      email:
        matchedWcUser?.email ||
        (isEmail ? identifier.toLowerCase() : ""),
      phone:
        matchedWcUser?.phone ||
        (!isEmail ? identifier : body.phone || ""),
      district: matchedWcUser?.district || body.district || "Kannur",
      memberCode: "PLD-CLUB-2026",
      mode: matchedWcUser ? "woocommerce-live" : "dessert-club",
      signedInAt: new Date().toISOString(),
    };

    const res = NextResponse.json({
      success: true,
      user: userProfile,
    });
    res.cookies.set(
      "palooda_session",
      Buffer.from(
        JSON.stringify({
          id: userProfile.id,
          name: userProfile.fullName,
        })
      ).toString("base64"),
      {
        httpOnly: true,
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
        sameSite: "lax",
      }
    );
    return res;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Authentication request failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}