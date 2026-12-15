import { useSyncExternalStore } from "react";

export type ToastItem = { id: number; title: string; description?: string; tone: "default" | "error" };

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit(next: ToastItem[]) {
  items = next;
  listeners.forEach((listener) => listener());
}

export function toast({ title, description, tone = "default" }: Omit<ToastItem, "id" | "tone"> & { tone?: ToastItem["tone"] }) {
  emit([...items, { id: nextId++, title, description, tone }]);
}

export function dismissToast(id: number) {
  emit(items.filter((item) => item.id !== id));
}

export function useToasts() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => items,
  );
}
