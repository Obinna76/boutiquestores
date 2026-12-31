import { CheckCircle2 } from "lucide-react";
import { Screen, ScreenCard } from "@/components/business/landing/phone";

/** Sample "Approved" screen, shared by every business type. */
export function ApprovedScreen({ subject, nextLabel, next }: { subject: string; nextLabel: string; next: string }) {
  return (
    <Screen title="Approval">
      <ScreenCard>
        <p className="text-xs font-bold text-[#4D4942]">{subject}</p>
        <p className="mt-1 flex items-center gap-2 text-sm font-bold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" aria-hidden /> Approved
        </p>
      </ScreenCard>
      <ScreenCard>
        <p className="text-xs font-bold text-[#4D4942]">{nextLabel}</p>
        <p className="mt-1 text-sm text-[#111111]">{next}</p>
      </ScreenCard>
    </Screen>
  );
}
