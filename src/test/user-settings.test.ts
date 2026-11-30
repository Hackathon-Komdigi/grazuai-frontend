import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyThemeToDocument,
  defaultPreferences,
  getSettingsFor,
  resetUserSettings,
  resolveCurrentUser,
  syncProfileNameToDirectory,
  userSettingsActions,
  validateAvatarFile,
  validateNotifications,
  validatePreferences,
  validateProfileDraft,
  visibleNotificationGroups,
} from "@/lib/user-settings";
import { getAdminUsers, resetAdminUsers } from "@/lib/admin-users";

describe("personal settings", () => {
  beforeEach(() => {
    resetUserSettings();
    resetAdminUsers();
  });
  it("requires a nonempty name", () => {
    expect(
      validateProfileDraft({ name: "  ", phone: "", jabatan: "", avatar: null }).name,
    ).toBeDefined();
  });
  it("validates phone digits and formatting", () => {
    expect(
      validateProfileDraft({ name: "Anisa", phone: "+62 812 3456 7890", jabatan: "", avatar: null })
        .phone,
    ).toBeUndefined();
    expect(
      validateProfileDraft({ name: "Anisa", phone: "1------", jabatan: "", avatar: null }).phone,
    ).toBeDefined();
  });
  it.each(["image/jpeg", "image/png", "image/webp"])("accepts %s at 2 MB", (type) => {
    expect(
      validateAvatarFile(new File([new Uint8Array(2 * 1024 * 1024)], "photo", { type })),
    ).toBeNull();
  });
  it("rejects photos above 2 MB", () => {
    expect(
      validateAvatarFile(
        new File([new Uint8Array(2 * 1024 * 1024 + 1)], "photo", { type: "image/png" }),
      ),
    ).not.toBeNull();
  });
  it("rejects unsupported photo formats", () => {
    expect(validateAvatarFile(new File(["x"], "photo.gif", { type: "image/gif" }))).not.toBeNull();
  });
  it("defaults to Indonesian and accepts English", () => {
    expect(defaultPreferences.language).toBe("id");
    expect(defaultPreferences.timezone).toBe("Asia/Jakarta");
    expect(validatePreferences({ ...defaultPreferences, language: "en" })).toBeNull();
    userSettingsActions.savePreferences("new-user", { ...defaultPreferences, language: "en" });
    expect(getSettingsFor("new-user").preferences.language).toBe("en");
  });
  it("defaults to light, preserves an explicit choice, and resets to light", () => {
    expect(getSettingsFor("new-user").preferences.theme).toBe("light");
    userSettingsActions.savePreferences("new-user", { ...defaultPreferences, theme: "dark" });
    expect(getSettingsFor("new-user").preferences.theme).toBe("dark");
    userSettingsActions.resetPreferences("new-user");
    expect(getSettingsFor("new-user").preferences.theme).toBe("light");
    document.documentElement.classList.add("dark");
    applyThemeToDocument(defaultPreferences.theme);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
  it("accepts only valid notification keys", () => {
    expect(validateNotifications({ invented: { inApp: true, email: false } })).not.toBeNull();
  });
  it("restricts administrative notifications to administrators", () => {
    for (const role of ["guest", "client"] as const)
      expect(visibleNotificationGroups(role).some((g) => g.key === "administration")).toBe(false);
    for (const role of ["admin", "superadmin"] as const)
      expect(visibleNotificationGroups(role).some((g) => g.key === "administration")).toBe(true);
  });
  it("isolates each user's preferences", () => {
    userSettingsActions.savePreferences("U-004", { ...defaultPreferences, dateFormat: "long" });
    expect(getSettingsFor("U-004").preferences.dateFormat).toBe("long");
    expect(getSettingsFor("U-001").preferences.dateFormat).toBe("numeric");
  });
  it("resolves selected users through the existing directory", () => {
    expect(resolveCurrentUser("client", getAdminUsers(), null)?.id).toBe("U-004");
    expect(resolveCurrentUser("admin", getAdminUsers(), null)?.id).toBe("U-002");
    expect(resolveCurrentUser("guest", getAdminUsers(), null)).toBeNull();
  });
  it("persists preferences but not photo binaries", () => {
    userSettingsActions.saveProfile("U-004", {
      phone: "08123456789",
      jabatan: "Direktur",
      avatar: "data:image/png;base64,abc",
    });
    expect(getSettingsFor("U-004").profile.avatar).toBe("data:image/png;base64,abc");
    expect(window.localStorage.getItem("grazu.user-settings.v1")).not.toContain("base64");
  });
  it("leaves saved preferences unchanged when browser saving fails", () => {
    const previous = getSettingsFor("U-004");
    const storage = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage full");
    });
    try {
      expect(() =>
        userSettingsActions.savePreferences("U-004", { ...defaultPreferences, theme: "dark" }),
      ).toThrow();
      expect(getSettingsFor("U-004")).toEqual(previous);
    } finally {
      storage.mockRestore();
    }
  });
  it("does not change the temporary photo after a failed save", () => {
    const storage = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage full");
    });
    try {
      expect(() =>
        userSettingsActions.saveProfile("U-004", {
          phone: "",
          jabatan: "",
          avatar: "data:image/png;base64,abc",
        }),
      ).toThrow();
      expect(getSettingsFor("U-004").profile.avatar).toBeNull();
    } finally {
      storage.mockRestore();
    }
  });
  it("saves name through the shared directory without changing read-only identity fields", () => {
    const user = resolveCurrentUser("client", getAdminUsers(), null);
    if (!user) throw new Error("Missing demo user");
    const before = getAdminUsers().find((u) => u.id === user.id);
    syncProfileNameToDirectory(user, "Anisa Baru");
    expect(getAdminUsers().find((u) => u.id === user.id)).toEqual({
      ...before,
      name: "Anisa Baru",
    });
  });
  it("retains the same role identity after a directory email edit", () => {
    const users = getAdminUsers().map((u) =>
      u.id === "U-004" ? { ...u, email: "new@example.id" } : u,
    );
    expect(resolveCurrentUser("client", users, null)?.id).toBe("U-004");
  });
  it("isolates notification channels for each user and restores defaults", () => {
    userSettingsActions.saveNotifications("U-004", {
      registration_status: { inApp: false, email: false },
    });
    expect(getSettingsFor("U-004").notifications["registration_status"]).toEqual({
      inApp: false,
      email: false,
    });
    expect(getSettingsFor("U-002").notifications["registration_status"]?.inApp).toBe(true);
    userSettingsActions.resetNotifications("U-004");
    expect(getSettingsFor("U-004").notifications["registration_status"]?.inApp).toBe(true);
  });
  it("clears temporary avatars when resetting the mock state", () => {
    userSettingsActions.saveProfile("U-004", {
      phone: "",
      jabatan: "",
      avatar: "data:image/png;base64,abc",
    });
    resetUserSettings();
    expect(getSettingsFor("U-004").profile.avatar).toBeNull();
  });
});
