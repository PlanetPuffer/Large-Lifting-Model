import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Not found");
  return (
    <div className="grid justify-items-start gap-4 py-12">
      <p className="stat text-8xl text-accent-ink">404</p>
      <h1 className="display text-4xl">Nothing on this rack</h1>
      <p className="text-[15px] text-muted">That page doesn't exist.</p>
      <Button asChild className="mt-2">
        <Link to="/">Back to today</Link>
      </Button>
    </div>
  );
}
