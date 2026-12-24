// کش کوچک در حافظه‌ی سرور: دیتابیس از ایران کند است، پس داده‌های پرتکرار و کم‌تغییر چند ثانیه نگه داشته می‌شوند.
const store = new Map<string, { at: number; v: unknown }>();

export async function ttl<T>(key: string, ms: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.v as T;
  const v = await load();
  store.set(key, { at: Date.now(), v });
  if (store.size > 200) store.delete(store.keys().next().value as string);
  return v;
}

export function clearCache() {
  store.clear();
}
