import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { CartProvider } from "@/components/CartProvider";
import { ShopProvider } from "@/components/ShopProvider";
import { ShopFrame } from "@/components/ShopFrame";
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
            <ShopFrame>{children}</ShopFrame>
          </ShopProvider>
        </CartProvider>
      </body>
    </html>
  );
}
