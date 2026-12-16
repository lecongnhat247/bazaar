"use client";

import { createContext, useContext, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import {
  addToCart,
  cartRevision,
  changeCartQuantity,
  clearCart,
  finishCheckout,
  getCartSnapshot,
  getServerCart,
  markCartClean,
  discardSaved,
  moveSavedToCart,
  reconcileCart,
  remotePayload,
  removeFromCart,
  saveForLater,
  selectAllCartLines,
  selectCartLine,
  setCartCoupon,
  subscribeCart,
  type Basket,
  type CartLine,
  type RemoteCart,
} from "@/lib/cart";

type CartApi = Basket & {
  add: (line: CartLine) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  select: (productId: string, on: boolean) => void;
  selectAll: (on: boolean) => void;
  save: (productId: string) => void;
  restore: (productId: string) => void;
  discardSaved: (productId: string) => void;
  setCoupon: (coupon: string) => void;
  finishCheckout: () => void;
};

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const basket = useSyncExternalStore(subscribeCart, getCartSnapshot, getServerCart);
  const generation = useRef(0);
  const account = useRef(false);

  useEffect(() => {
    const request = ++generation.current;
    void fetch("/api/session", { cache: "no-store" })
      .then((response) => response.ok ? response.json() as Promise<{ authenticated?: boolean }> : { authenticated: false })
      .then(async (body) => {
        if (generation.current !== request) {
          return;
        }
        account.current = body.authenticated === true;
        if (!account.current) {
          return;
        }
        const response = await fetch("/api/cart", { cache: "no-store" });
        if (generation.current !== request || !response.ok) {
          if (response.status === 404) {
            account.current = false;
          }
          return;
        }
        reconcileCart((await response.json()) as RemoteCart);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!account.current || !basket.dirty) {
      return;
    }
    const handle = window.setTimeout(() => {
      const request = ++generation.current;
      const revisionAtSend = cartRevision();
      void fetch("/api/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(remotePayload(getCartSnapshot())),
      })
        .then(async (response) => {
          if (response.status === 404) {
            account.current = false;
            return;
          }
          if (!response.ok || generation.current !== request) {
            return;
          }
          const body = (await response.json()) as RemoteCart;
          if (body.updatedAt) {
            markCartClean(body.updatedAt, revisionAtSend);
          }
        })
        .catch(() => undefined);
    }, 500);
    return () => window.clearTimeout(handle);
  }, [basket]);

  const api: CartApi = {
    ...basket,
    add: addToCart,
    setQuantity: changeCartQuantity,
    remove: removeFromCart,
    clear: clearCart,
    select: selectCartLine,
    selectAll: selectAllCartLines,
    save: saveForLater,
    restore: moveSavedToCart,
    discardSaved,
    setCoupon: setCartCoupon,
    finishCheckout,
  };
  return <CartContext.Provider value={api}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const cart = useContext(CartContext);
  if (!cart) {
    throw new Error("CartProvider is missing.");
  }
  return cart;
}
