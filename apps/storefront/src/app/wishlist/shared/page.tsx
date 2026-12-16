import { Suspense } from "react";
import { SharedWishlist } from "@/components/SharedWishlist";

export default function SharedWishlistPage() {
  return (
    <main>
      <Suspense fallback={null}>
        <SharedWishlist />
      </Suspense>
    </main>
  );
}
