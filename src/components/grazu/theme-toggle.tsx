import { useLayoutEffect, useState } from "react";
import { Check, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  applyThemeToDocument,
  getSettingsFor,
  resolveEffectiveTheme,
  useUserSettings,
  userSettingsActions,
  type ThemeSetting,
  type LanguageSetting,
} from "@/lib/user-settings";
import { sharedText } from "@/lib/shared-i18n";

export function ThemeToggle({
  userId,
  language = "id",
}: {
  userId: string;
  language?: LanguageSetting;
}) {
  const saved = useUserSettings(userId);
  const [error, setError] = useState("");
  const effectiveTheme = resolveEffectiveTheme(saved.preferences.theme);

  useLayoutEffect(() => {
    const persistedTheme = getSettingsFor(userId).preferences.theme;
    const stopWatchingSystem = applyThemeToDocument(persistedTheme);
    return () => {
      stopWatchingSystem();
      document.documentElement.classList.remove("dark");
    };
  }, [userId, saved.preferences.theme]);

  function choose(theme: Extract<ThemeSetting, "light" | "dark">) {
    setError("");
    try {
      userSettingsActions.savePreferences(userId, { ...saved.preferences, theme });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : sharedText(language, "Tema belum dapat disimpan."),
      );
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-10 rounded-full"
          aria-label={sharedText(language, "Ubah tema tampilan")}
          title={sharedText(language, effectiveTheme === "dark" ? "Mode Gelap" : "Mode Terang")}
        >
          {effectiveTheme === "dark" ? (
            <Moon className="size-5" aria-hidden="true" />
          ) : (
            <Sun className="size-5" aria-hidden="true" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-44">
        <DropdownMenuItem onSelect={() => choose("light")}>
          <Sun className="size-4" aria-hidden="true" />
          {sharedText(language, "Mode Terang")}
          {saved.preferences.theme === "light" && (
            <Check className="ml-auto size-4" aria-hidden="true" />
          )}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => choose("dark")}>
          <Moon className="size-4" aria-hidden="true" />
          {sharedText(language, "Mode Gelap")}
          {saved.preferences.theme === "dark" && (
            <Check className="ml-auto size-4" aria-hidden="true" />
          )}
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
