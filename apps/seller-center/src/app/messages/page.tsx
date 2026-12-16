"use client";

import { Suspense } from "react";
import { Inbox } from "@/components/Inbox";

export default function MessagesPage() {
  return (
    <Suspense fallback={<p>Loading messages.</p>}>
      <Inbox />
    </Suspense>
  );
}
