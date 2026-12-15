import { useEffect } from "react";

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · Large Lifting Model` : "Large Lifting Model";
  }, [title]);
}
