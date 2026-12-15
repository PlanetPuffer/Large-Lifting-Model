import { Dumbbell } from "lucide-react";
import { ComingNext } from "@/components/ComingNext";
import { PageHeader } from "@/components/PageHeader";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

export default function BuildPage() {
  useDocumentTitle("Build");
  return (
    <div className="grid gap-10">
      <PageHeader eyebrow="New workout" title="Build" />
      <ComingNext
        icon={Dumbbell}
        title="Workout builder"
        description="Pick a length, a focus and your kit, and the coach writes the session from warm-up to cool-down."
      />
    </div>
  );
}
