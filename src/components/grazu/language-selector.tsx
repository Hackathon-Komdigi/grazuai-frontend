import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { sharedText } from "@/lib/shared-i18n";
import { useUserSettings, userSettingsActions, type LanguageSetting } from "@/lib/user-settings";

export function LanguageSelector({ userId }: { userId: string }) {
  const settings = useUserSettings(userId);
  const language = settings.preferences.language;
  const [error, setError] = useState("");

  function choose(next: LanguageSetting) {
    setError("");
    try {
      userSettingsActions.savePreferences(userId, { ...settings.preferences, language: next });
    } catch {
      setError(sharedText(language, "Bahasa belum dapat disimpan."));
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-10 min-w-11 gap-0.5 px-1.5 text-xs font-semibold sm:min-w-14 sm:gap-1 sm:px-2"
          aria-label={sharedText(language, "Pilih bahasa")}
        >
          {language.toUpperCase()}
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="min-w-44">
        <DropdownMenuItem onSelect={() => choose("id")}>
          ID — Bahasa Indonesia
          {language === "id" && <Check className="ml-auto size-4" aria-hidden="true" />}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => choose("en")}>
          EN — English
          {language === "en" && <Check className="ml-auto size-4" aria-hidden="true" />}
        </DropdownMenuItem>
        {error && (
          <p role="alert" className="px-2 py-1 text-xs text-destructive">
            {error}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
