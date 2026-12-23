"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import type { PublicConfig } from "@/lib/config";

type Toast = { id: number; text: string; tone: "ok" | "bad" };
type ToastApi = { ok: (t: string) => void; error: (t: string) => void };

const Ctx = createContext<ToastApi>({ ok: () => {}, error: () => {} });
export const useToast = () => useContext(Ctx);

const ConfigCtx = createContext<PublicConfig>({ name: "نوبت‌یار", supportPhone: "", cities: [] });
export const useConfig = () => useContext(ConfigCtx);

export function Providers({ children, config }: { children: React.ReactNode; config: PublicConfig }) {
  const [items, setItems] = useState<Toast[]>([]);

  const push = useCallback((text: string, tone: Toast["tone"]) => {
    const id = Date.now() + Math.random();
    setItems((l) => [...l, { id, text, tone }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 3800);
  }, []);

  const api = useMemo<ToastApi>(() => ({ ok: (t) => push(t, "ok"), error: (t) => push(t, "bad") }), [push]);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <ConfigCtx.Provider value={config}>
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.tone === "bad" ? "bad" : ""}`}>
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
    </ConfigCtx.Provider>
  );
}
