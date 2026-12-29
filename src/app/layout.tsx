import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Palooda — The Dessert Club | Cakes, Cake Cans & Patisserie",
  description:
    "Freshly layered Lov'u'da cake cans, celebration cakes, and artisanal desserts across Kerala.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="antialiased selection:bg-[#f2e4d4] selection:text-[#181310]">
        {children}
      </body>
    </html>
  );
}