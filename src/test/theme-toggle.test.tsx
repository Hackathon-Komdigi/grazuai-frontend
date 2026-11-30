import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "@/components/grazu/theme-toggle";
import {
  defaultPreferences,
  getSettingsFor,
  resetUserSettings,
  userSettingsActions,
} from "@/lib/user-settings";

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({ children, onSelect }: { children: ReactNode; onSelect: () => void }) => (
    <button type="button" onClick={onSelect}>
      {children}
    </button>
  ),
}));

beforeEach(() => resetUserSettings());
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

describe("navbar theme toggle", () => {
  it("switches between saved dark and light modes", () => {
    render(<ThemeToggle userId="theme-user" />);
    expect(document.documentElement).not.toHaveClass("dark");
    fireEvent.click(screen.getByRole("button", { name: "Mode Gelap" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(getSettingsFor("theme-user").preferences.theme).toBe("dark");
    expect(window.localStorage.getItem("grazu.user-settings.v1")).toContain('"theme":"dark"');

    fireEvent.click(screen.getByRole("button", { name: "Mode Terang" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(getSettingsFor("theme-user").preferences.theme).toBe("light");
  });

  it("applies a saved dark preference when the navbar mounts", () => {
    userSettingsActions.savePreferences("theme-user", { ...defaultPreferences, theme: "dark" });
    render(<ThemeToggle userId="theme-user" />);
    expect(document.documentElement).toHaveClass("dark");
  });
});
