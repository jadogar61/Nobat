"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";

export type Me = { id: string; phone: string; name: string | null; role: "customer" | "owner" | "admin"; hasBusiness: boolean };

export function useMe() {
  const [state, setState] = useState<{ loading: boolean; user: Me | null }>({ loading: true, user: null });
  useEffect(() => {
    let alive = true;
    api<{ user: Me | null }>("/api/auth/me")
      .then((r) => alive && setState({ loading: false, user: r.user }))
      .catch(() => alive && setState({ loading: false, user: null }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** بارگذاری داده از API با وضعیت loading/error و امکان بارگذاری دوباره */
export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    setLoading(true);
    api<T>(url)
      .then((d) => {
        if (alive) {
          setData(d);
          setError(null);
        }
      })
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [url, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload, setData };
}
