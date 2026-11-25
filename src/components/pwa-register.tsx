"use client";

import { useEffect } from "react";

/** Daftarkan service worker (untuk instal ke layar utama + halaman offline). */
export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
  }, []);
  return null;
}
