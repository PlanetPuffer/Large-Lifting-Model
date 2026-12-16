import type { TokenPair } from "./types";

const KEY = "llm.session";
// The preview's backend keeps its data in this tab only, so its session stays in the tab too.
const storage = import.meta.env.MODE === "pages" ? sessionStorage : localStorage;

export type Session = TokenPair;

type Listener = () => void;

const listeners = new Set<Listener>();
let cachedRaw: string | null = null;
let cached: Session | null = null;

function read(): Session | null {
  const raw = storage.getItem(KEY);
  // useSyncExternalStore needs the same object back until the stored value really changes.
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      cached = null;
    }
  }
  return cached;
}

function write(session: Session | null) {
  if (session) storage.setItem(KEY, JSON.stringify(session));
  else storage.removeItem(KEY);
  listeners.forEach((listener) => listener());
}

export const sessionStore = {
  get: read,
  set: (session: Session) => write(session),
  setTokens: (access: string, refresh: string) => {
    const current = read();
    if (current) write({ ...current, access, refresh });
  },
  clear: () => write(null),
  subscribe(listener: Listener) {
    listeners.add(listener);
    // Signing in or out in another tab updates this one too.
    const onStorage = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },
};
