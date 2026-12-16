"use client";

import { usePathname } from "next/navigation";
import { Assistant } from "@/components/Assistant";
import { BackToTop } from "@/components/BackToTop";
import { CartReminder } from "@/components/CartReminder";
import { WishlistWatch } from "@/components/WishlistWatch";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteNav } from "@/components/SiteNav";
import shell from "@/components/shell.module.css";

export function ShopFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const mail = pathname === "/messages" || pathname.startsWith("/messages/");

  return (
    <div className={mail ? shell.shellMail : shell.shell}>
      <SiteHeader />
      <SiteNav />
      {mail ? null : <CartReminder />}
      <div className={shell.content}>{children}</div>
      {mail ? null : <SiteFooter />}
      {mail ? null : <Assistant />}
      {mail ? null : <BackToTop />}
      <WishlistWatch />
    </div>
  );
}
