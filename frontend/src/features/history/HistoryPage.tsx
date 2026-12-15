import { History } from "lucide-react";
import { ComingNext } from "@/components/ComingNext";
import { PageHeader } from "@/components/PageHeader";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

export default function HistoryPage() {
  useDocumentTitle("History");
  return (
    <div className="grid gap-10">
      <PageHeader eyebrow="Your training" title="History" />
      <ComingNext
        icon={History}
        title="Workout history"
        description="Every session you've done, with ratings, time trained and trends over the weeks."
      />
    </div>
  );
}
