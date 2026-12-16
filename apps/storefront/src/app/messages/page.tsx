"use client";

import { Suspense } from "react";
import { Messages } from "@/components/Messages";
import styles from "../shop.module.css";

export default function MessagesPage() {
  return (
    <main className={styles.desk}>
      <Suspense fallback={<p className={styles.mailWait}>Loading messages.</p>}>
        <Messages />
      </Suspense>
    </main>
  );
}
