import { Link } from "@tanstack/react-router";
import { sharedText } from "@/lib/shared-i18n";
import type { LanguageSetting } from "@/lib/user-settings";

export function Brand({
  compact = false,
  language = "id",
}: {
  compact?: boolean;
  language?: LanguageSetting;
}) {
  return (
    <Link
      to="/"
      aria-label={sharedText(language, "GRAZU-AI — Beranda")}
      className="flex shrink-0 items-center gap-2.5"
    >
      <span className="brand-mark" aria-hidden="true">
        G
      </span>
      {!compact && (
        <span className="text-xl font-bold text-foreground">
          GRAZU<span className="text-primary">-AI</span>
        </span>
      )}
    </Link>
  );
}
