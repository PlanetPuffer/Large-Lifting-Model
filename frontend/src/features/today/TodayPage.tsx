import { Flame } from "lucide-react";
import { ComingNext } from "@/components/ComingNext";
import { PageHeader } from "@/components/PageHeader";
import { useProfile } from "@/lib/queries";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

export default function TodayPage() {
  useDocumentTitle("Today");
  const { data: profile } = useProfile();
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="grid gap-10">
      <PageHeader eyebrow={today} title={profile?.first_name ? `Ready, ${profile.first_name}?` : "Ready?"} />
      <ComingNext
        icon={Flame}
        title="Today's session"
        description="Your coach's pick for today, based on your profile and your last few workouts, lands here."
      />
    </div>
  );
}
