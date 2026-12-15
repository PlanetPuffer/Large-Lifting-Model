import { RotateCw } from "lucide-react";
import { useRouteError } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

// Browsers word a failed dynamic import differently: Chrome and Firefox name the module, Safari does not.
const STALE_CHUNK = /dynamically imported module|Importing a module script failed/i;

/** A screen's code could not load or render. After a deploy, the old file names are gone until a reload. */
export function RouteErrorPage() {
  const error = useRouteError();
  const updated = error instanceof Error && STALE_CHUNK.test(error.message);
  useDocumentTitle(updated ? "Update available" : "Something went wrong");

  return (
    <div role="alert" className="mx-auto grid max-w-md justify-items-center gap-4 px-6 py-24 text-center">
      <p className="eyebrow">{updated ? "New version" : "Error"}</p>
      <h1 className="display text-4xl">{updated ? "The app was updated" : "Something went wrong"}</h1>
      <p className="text-[15px] text-muted">
        {updated ? "Reload to get the latest version." : "This screen couldn't be shown. Reloading usually fixes it."}
      </p>
      <Button className="mt-2" onClick={() => window.location.reload()}>
        <RotateCw aria-hidden="true" />
        Reload
      </Button>
    </div>
  );
}
