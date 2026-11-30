import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MenuSearch } from "@/components/grazu/menu-search";
import { searchMenus } from "@/lib/menu-search";
import type { GrazuSession } from "@/lib/grazu-api";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));

const representative: GrazuSession = {
  user: { id: "representative" },
  roles: ["client"],
  permissions: ["usecases.read", "policy.read"],
};
const platformAdmin: GrazuSession = {
  user: { id: "admin" },
  roles: ["admin"],
  permissions: ["organizations.manage", "users.manage"],
};

beforeEach(() => navigate.mockClear());

describe("menu search", () => {
  it("matches menu names and descriptions without exposing restricted routes", () => {
    expect(searchMenus(representative, "ORGANISASI saya").map((item) => item.path)).toContain(
      "/app/organization",
    );
    expect(searchMenus(representative, "manajemen pengguna")).toEqual([]);
    expect(searchMenus(platformAdmin, "manajemen pengguna").map((item) => item.path)).toContain(
      "/admin/users",
    );
    expect(searchMenus(representative, "risiko").map((item) => item.path)).toContain("/app/risk");
    expect(
      searchMenus(
        { user: { id: "operations" }, roles: ["human_cs"], permissions: ["chat.read_assigned"] },
        "layanan pelanggan",
      ),
    ).toEqual([]);
  });

  it("supports keyboard selection, clearing, and empty results", () => {
    render(<MenuSearch session={representative} />);
    const input = screen.getByRole("combobox", { name: "Cari menu atau fitur" });
    fireEvent.change(input, { target: { value: "organisasi" } });
    expect(screen.getByRole("option", { name: /Organisasi Saya/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Manajemen Pengguna/ })).not.toBeInTheDocument();
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(navigate).toHaveBeenCalledWith({ to: "/app/organization" });

    fireEvent.change(input, { target: { value: "tidak ada menu seperti ini" } });
    expect(screen.getByText("Tidak ada menu yang sesuai.")).toBeInTheDocument();
    fireEvent.click(
      within(input.parentElement!).getByRole("button", { name: "Bersihkan pencarian" }),
    );
    expect(input).toHaveValue("");
    fireEvent.change(input, { target: { value: "organisasi" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("opens an authorized route when a result is clicked", () => {
    render(<MenuSearch session={platformAdmin} />);
    const input = screen.getByRole("combobox", { name: "Cari menu atau fitur" });
    fireEvent.change(input, { target: { value: "manajemen pengguna" } });
    fireEvent.click(screen.getByRole("option", { name: /Manajemen Pengguna/ }));
    expect(navigate).toHaveBeenCalledWith({ to: "/admin/users" });
  });
});
