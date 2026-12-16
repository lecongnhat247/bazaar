import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { CartProvider } from "@/components/CartProvider";
import { ShopProvider } from "@/components/ShopProvider";
import { Assistant } from "@/components/Assistant";
import { BackToTop } from "@/components/BackToTop";
import { CartReminder } from "@/components/CartReminder";
import { WishlistWatch } from "@/components/WishlistWatch";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteNav } from "@/components/SiteNav";
import shell from "@/components/shell.module.css";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const sans = Outfit({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "BAZAAR",
  description:
    "BAZAAR is a multi-vendor marketplace where customers discover products from independent sellers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${sans.variable}`}>
        <CartProvider>
          <ShopProvider>
            <div className={shell.shell}>
              <SiteHeader />
              <SiteNav />
              <CartReminder />
              <div className={shell.content}>{children}</div>
              <SiteFooter />
              <Assistant />
              <BackToTop />
              <WishlistWatch />
            </div>
          </ShopProvider>
        </CartProvider>
      </body>
    </html>
  );
}
