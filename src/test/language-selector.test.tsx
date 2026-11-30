import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageSelector } from "@/components/grazu/language-selector";
import { searchMenus } from "@/lib/menu-search";
import { sharedText } from "@/lib/shared-i18n";
import { getSettingsFor, resetUserSettings } from "@/lib/user-settings";
import type { GrazuSession } from "@/lib/grazu-api";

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
afterEach(cleanup);

describe("shared language preference", () => {
  it("defaults to Indonesian, switches both ways, and saves per user", () => {
    render(<LanguageSelector userId="language-user" />);
    expect(screen.getByRole("button", { name: "Pilih bahasa" })).toHaveTextContent("ID");
    fireEvent.click(screen.getByRole("button", { name: "EN — English" }));
    expect(screen.getByRole("button", { name: "Select language" })).toHaveTextContent("EN");
    expect(getSettingsFor("language-user").preferences.language).toBe("en");
    expect(window.localStorage.getItem("grazu.user-settings.v1")).toContain('"language":"en"');
    fireEvent.click(screen.getByRole("button", { name: "ID — Bahasa Indonesia" }));
    expect(screen.getByRole("button", { name: "Pilih bahasa" })).toHaveTextContent("ID");
  });

  it("translates authorized navigation and falls back to Indonesian", () => {
    const session: GrazuSession = {
      user: { id: "representative" },
      roles: ["client"],
      permissions: ["usecases.read", "policy.read"],
    };
    const organization = searchMenus(session, "organizations", "en").find(
      (item) => item.path === "/app/organization",
    );
    expect(organization?.title).toBe("My Organizations");
    expect(organization?.description).toContain("profile");
    expect(searchMenus(session, "user management", "en")).toEqual([]);
    expect(sharedText("en", "Nama organisasi pengguna")).toBe("Nama organisasi pengguna");
  });
});
