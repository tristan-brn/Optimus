// [Optimus] O3 : petite barre à côté du pourcentage d'une limite, dans la ligne repliée du panneau de détails.
import type { UsageTone } from "../../components/chat/ThreadDetailsUsage";
import { cn } from "../../lib/utils";

export function OptimusLimitBar({
  percent,
  tone,
}: {
  readonly percent: number;
  readonly tone: UsageTone;
}) {
  return (
    <span
      data-atlas="O3"
      aria-hidden
      className="relative h-1 w-8 shrink-0 overflow-hidden rounded-full bg-muted-foreground/25"
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0 rounded-full",
          tone === "error" ? "bg-error" : tone === "warning" ? "bg-warning" : "bg-foreground/80",
        )}
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}
