import { useEffect, useRef, useState, type ReactNode } from "react";
import { useBlocker } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Bell,
  Building2,
  Camera,
  Save,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
} from "lucide-react";
import { AccountSecurityPanel } from "@/components/grazu/account-security";
import { RealAccount } from "@/components/grazu/real-account";
import { useGrazuSession } from "@/lib/grazu-api";
import { OrganizationSettingsPanel } from "@/components/grazu/organization-settings";
import { PlatformSettingsPanel } from "@/components/grazu/platform-settings";
import { AICreditSettingsPanel } from "@/components/grazu/ai-credit-settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { useOrganizations } from "@/lib/admin-orgs";
import { registerRoleChangeGuard, useDemoRole, useGrants } from "@/lib/demo-roles";
import { canAccessOrganizationSettings } from "@/lib/organization-change-requests";
import { platformSettingsAccess } from "@/lib/platform-settings";
import {
  applyThemeToDocument,
  avatarConstraints,
  defaultNotifications,
  defaultPreferences,
  initialsFromName,
  resolveEffectiveTheme,
  syncProfileNameToDirectory,
  useCurrentUser,
  useUserSettings,
  userSettingsActions,
  validateAvatarFile,
  validateProfileDraft,
  visibleNotificationGroups,
  timezoneOptions,
  type CurrentUser,
  type ProfileDraft,
  type Preferences,
} from "@/lib/user-settings";

export function SettingsTabs({
  value,
  onChange,
  showOrganization,
  showPlatform,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  showOrganization: boolean;
  showPlatform: boolean;
  children: ReactNode;
}) {
  return (
    <Tabs value={value} onValueChange={onChange} className="min-w-0 gap-6">
      <div className="overflow-x-auto border-b border-border">
        <TabsList className="h-12 w-max gap-2 rounded-none bg-transparent p-0">
          <TabsTrigger value="profile" className="gap-2 px-4">
            <UserRound size={16} />
            Profil Saya
          </TabsTrigger>
          <TabsTrigger value="preferences" className="gap-2 px-4">
            <SlidersHorizontal size={16} />
            Preferensi
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2 px-4">
            <Bell size={16} />
            Notifikasi
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2 px-4">
            <ShieldCheck size={16} />
            Keamanan Akun
          </TabsTrigger>
          {showOrganization && (
            <TabsTrigger value="organization" className="gap-2 px-4">
              <Building2 size={16} />
              Pengaturan Organisasi
            </TabsTrigger>
          )}
          {showPlatform && (
            <TabsTrigger value="platform" className="gap-2 px-4">
              <Settings2 size={16} />
              Pengaturan Platform
            </TabsTrigger>
          )}
        </TabsList>
      </div>
      {children}
    </Tabs>
  );
}

export function SettingsPage() {
  const user = useCurrentUser();
  const session = useGrazuSession();
  return (
    <div className="mx-auto w-full max-w-5xl min-w-0 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Pengaturan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Kelola informasi akun, preferensi, dan konfigurasi penggunaan GRAZU-AI.
        </p>
      </header>
      {!user && session.authState === "authenticated" ? (
        <RealAccount settings />
      ) : user ? (
        <UserSettingsForm key={user.id} user={user} />
      ) : (
        <p className="text-muted-foreground">Silakan masuk untuk mengelola pengaturan akun.</p>
      )}
    </div>
  );
}

function UserSettingsForm({ user }: { user: CurrentUser }) {
  const session = useGrazuSession();
  const saved = useUserSettings(user.id);
  const { role } = useDemoRole();
  const grants = useGrants();
  const organizations = useOrganizations();
  const ownOrganization = user.organizationId
    ? organizations.find((organization) => organization.id === user.organizationId)
    : undefined;
  const platformAccess = platformSettingsAccess(role, grants);
  const showOrganization =
    role === "superadmin" || canAccessOrganizationSettings(role, grants, ownOrganization);
  const showPlatform =
    role === "superadmin" ||
    (session.data?.permissions.includes("platform.settings.read") === true &&
      platformAccess.categories.length > 0);
  const [tab, setTab] = useState("profile");
  const baseProfile: ProfileDraft = { name: user.name, ...saved.profile };
  const [profile, setProfile] = useState(baseProfile);
  const [preferences, setPreferences] = useState(saved.preferences);
  const [notifications, setNotifications] = useState(saved.notifications);
  const [errors, setErrors] = useState<ReturnType<typeof validateProfileDraft>>({});
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const photoGeneration = useRef(0);
  const [pendingTab, setPendingTab] = useState<string | null>(null);
  const [panelDirty, setPanelDirty] = useState(false);
  const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const dirtyByTab = {
    profile: !equal(profile, baseProfile) || readingPhoto,
    preferences: !equal(preferences, saved.preferences),
    notifications: !equal(notifications, saved.notifications),
  };
  const dirty = Object.values(dirtyByTab).some(Boolean) || panelDirty;
  const currentTabDirty =
    (dirtyByTab[tab as keyof typeof dirtyByTab] ?? false) ||
    ((tab === "organization" || tab === "platform") && panelDirty);
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: dirty,
    withResolver: true,
  });
  useEffect(() => {
    registerRoleChangeGuard(
      () => !dirty || window.confirm("Perubahan belum disimpan. Buang perubahan dan ganti peran?"),
    );
    return () => registerRoleChangeGuard(null);
  }, [dirty]);
  useEffect(() => {
    setProfile({ name: user.name, ...saved.profile });
    setPreferences(saved.preferences);
    setNotifications(saved.notifications);
  }, [user.name, saved]);
  useEffect(() => {
    const cleanup = applyThemeToDocument(preferences.theme);
    return () => {
      cleanup();
      document.documentElement.classList.toggle(
        "dark",
        resolveEffectiveTheme(saved.preferences.theme) === "dark",
      );
    };
  }, [preferences.theme, saved.preferences.theme]);
  useEffect(
    () => () => {
      photoGeneration.current += 1;
    },
    [],
  );
  function cancel() {
    photoGeneration.current += 1;
    setReadingPhoto(false);
    if (tab === "profile") {
      setProfile(baseProfile);
      setErrors({});
      setPhotoError(null);
    }
    if (tab === "preferences") setPreferences(saved.preferences);
    if (tab === "notifications") setNotifications(saved.notifications);
    if (tab === "organization" || tab === "platform") setPanelDirty(false);
  }
  function save() {
    try {
      if (tab === "profile") {
        const validation = validateProfileDraft(profile);
        setErrors(validation);
        if (Object.keys(validation).length || photoError || readingPhoto) return;
        userSettingsActions.saveProfile(user.id, profile);
        syncProfileNameToDirectory(user, profile.name.trim());
        setProfile({
          ...profile,
          name: profile.name.trim(),
          phone: profile.phone.trim(),
          jabatan: profile.jabatan.trim(),
        });
      }
      if (tab === "preferences") userSettingsActions.savePreferences(user.id, preferences);
      if (tab === "notifications") userSettingsActions.saveNotifications(user.id, notifications);
      toast.success("Perubahan berhasil disimpan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Perubahan belum tersimpan.");
    }
  }
  async function choosePhoto(file?: File) {
    if (!file) return;
    const error = validateAvatarFile(file);
    setPhotoError(error);
    if (error) return;
    const generation = ++photoGeneration.current;
    setReadingPhoto(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (generation !== photoGeneration.current) return;
      if (typeof reader.result === "string")
        setProfile((p) => ({ ...p, avatar: reader.result as string }));
      setReadingPhoto(false);
    };
    reader.onerror = () => {
      if (generation !== photoGeneration.current) return;
      setPhotoError("Foto tidak dapat dibaca. Pilih file lain.");
      setReadingPhoto(false);
    };
    reader.readAsDataURL(file);
  }
  const groups = visibleNotificationGroups(user.role);
  return (
    <>
      <SettingsTabs
        value={tab}
        showOrganization={showOrganization}
        showPlatform={showPlatform}
        onChange={(value) => {
          if (value === tab) return;
          if (currentTabDirty) setPendingTab(value);
          else setTab(value);
        }}
      >
        <TabsContent value="profile" className="space-y-7">
          <RealAccount settings />
          <div hidden>
            <section className="space-y-5">
              <SectionHeading title="Informasi Pribadi" />
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-accent text-xl font-semibold text-accent-foreground">
                  {profile.avatar ? (
                    <img
                      src={profile.avatar}
                      alt="Foto profil"
                      className="size-full object-cover"
                    />
                  ) : (
                    initialsFromName(profile.name)
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Foto Profil</Label>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
                      <Camera size={15} />
                      Pilih Foto
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!profile.avatar && !readingPhoto}
                      onClick={() => {
                        photoGeneration.current += 1;
                        setReadingPhoto(false);
                        setPhotoError(null);
                        setProfile({ ...profile, avatar: null });
                      }}
                    >
                      <Trash2 size={15} />
                      Hapus Foto
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    JPEG, PNG, atau WebP. Maksimal 2 MB.
                  </p>
                </div>
                <input
                  ref={input}
                  type="file"
                  accept={avatarConstraints.accept}
                  className="hidden"
                  aria-label="Pilih foto profil"
                  onChange={(e) => {
                    void choosePhoto(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
              {photoError && (
                <p role="alert" className="text-sm text-destructive">
                  {photoError}
                </p>
              )}
              <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
                <Field label="Nama Lengkap" id="settings-name" error={errors.name}>
                  <Input
                    id="settings-name"
                    value={profile.name}
                    aria-invalid={!!errors.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  />
                </Field>
                <Field label="Email" id="settings-email">
                  <Input id="settings-email" readOnly value={user.email} className="bg-muted" />
                </Field>
                <Field label="Nomor Telepon" id="settings-phone" error={errors.phone}>
                  <Input
                    id="settings-phone"
                    type="tel"
                    placeholder="+62 812 3456 7890"
                    value={profile.phone}
                    aria-invalid={!!errors.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  />
                </Field>
                <Field label="Jabatan" id="settings-job">
                  <Input
                    id="settings-job"
                    value={profile.jabatan}
                    onChange={(e) => setProfile({ ...profile, jabatan: e.target.value })}
                  />
                </Field>
              </div>
            </section>
            <section className="space-y-5 border-t border-border pt-6">
              <SectionHeading title="Informasi Akun" />
              <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
                <Field label="Organisasi" id="settings-org">
                  <Input id="settings-org" readOnly value={user.org} className="bg-muted" />
                </Field>
                <Field label="Role Akun" id="settings-role">
                  <Input id="settings-role" readOnly value={user.roleLabel} className="bg-muted" />
                </Field>
              </div>
            </section>
          </div>
        </TabsContent>
        <TabsContent value="preferences" className="space-y-6">
          <p className="text-sm text-muted-foreground">
            Preferensi disimpan lokal di peramban untuk akun ini.
          </p>
          <SectionHeading title="Preferensi Penggunaan" />
          <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
            <Field label="Bahasa Antarmuka" id="settings-language">
              <PreferenceSelect
                id="settings-language"
                value={preferences.language}
                options={[
                  { value: "id", label: "Bahasa Indonesia" },
                  { value: "en", label: "English" },
                ]}
                onChange={(language) =>
                  setPreferences({ ...preferences, language: language as Preferences["language"] })
                }
              />
            </Field>
            <Field label="Tema Tampilan" id="settings-theme">
              <PreferenceSelect
                id="settings-theme"
                value={preferences.theme}
                options={[
                  { value: "light", label: "Terang" },
                  { value: "dark", label: "Gelap" },
                  { value: "system", label: "Mengikuti Sistem" },
                ]}
                onChange={(theme) =>
                  setPreferences({ ...preferences, theme: theme as Preferences["theme"] })
                }
              />
            </Field>
            <Field label="Zona Waktu" id="settings-timezone">
              <PreferenceSelect
                id="settings-timezone"
                value={preferences.timezone}
                options={timezoneOptions}
                onChange={(timezone) => setPreferences({ ...preferences, timezone })}
              />
            </Field>
            <Field label="Format Tanggal" id="settings-date">
              <PreferenceSelect
                id="settings-date"
                value={preferences.dateFormat}
                options={[
                  { value: "numeric", label: "DD/MM/YYYY" },
                  { value: "long", label: "DD MMMM YYYY" },
                ]}
                onChange={(dateFormat) =>
                  setPreferences({
                    ...preferences,
                    dateFormat: dateFormat as Preferences["dateFormat"],
                  })
                }
              />
            </Field>
          </div>
        </TabsContent>
        <TabsContent value="notifications" className="space-y-6">
          <SectionHeading title="Preferensi Notifikasi" />
          <p className="text-sm text-muted-foreground">
            Preferensi email disimpan sebagai konfigurasi sementara; tidak ada email yang dikirim.
          </p>
          {groups.map((group) => (
            <section key={group.key} className="border-b border-border pb-4">
              <h3 className="mb-3 text-sm font-semibold">{group.label}</h3>
              <div className="grid grid-cols-[minmax(0,1fr)_70px_55px] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_150px_100px]">
                <span />
                <span className="min-w-0 text-center text-xs text-muted-foreground">
                  Notifikasi
                  <br className="sm:hidden" /> Aplikasi
                </span>
                <span className="text-center text-xs text-muted-foreground">Email</span>
                {group.items.map((item) => (
                  <div
                    className="col-span-3 grid grid-cols-subgrid items-center border-t border-border py-3"
                    key={item.key}
                  >
                    <span className="pr-2 text-sm">{item.label}</span>
                    {(["inApp", "email"] as const).map((channel) => (
                      <div key={channel} className="flex justify-center">
                        <Switch
                          aria-label={`${item.label}: ${channel === "inApp" ? "Notifikasi Aplikasi" : "Email"}`}
                          checked={notifications[item.key]?.[channel] ?? false}
                          onCheckedChange={(checked) =>
                            setNotifications({
                              ...notifications,
                              [item.key]: {
                                inApp: false,
                                email: false,
                                ...notifications[item.key],
                                [channel]: checked,
                              },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </TabsContent>
        <TabsContent value="security">
          <RealAccount settings />
        </TabsContent>
        {showOrganization && (
          <TabsContent value="organization" className="space-y-6">
            <p role="note" className="text-sm">
              Pengaturan lanjutan organisasi belum terhubung ke backend. Keanggotaan nyata dikelola
              melalui Manajemen Pengguna.
            </p>
            <OrganizationSettingsPanel key={user.id} user={user} onDirtyChange={setPanelDirty} />
          </TabsContent>
        )}
        {showPlatform && (
          <TabsContent value="platform" className="space-y-6">
            <p role="note" className="text-sm">
              Pengaturan umum pada panel ini masih berupa contoh lokal. Pengaturan Kredit AI di
              bawah tersimpan di database dan berlaku untuk seluruh organisasi.
            </p>
            <PlatformSettingsPanel key={user.id} user={user} onDirtyChange={setPanelDirty} />
            {session.data?.permissions.includes("platform.settings.manage") && <AICreditSettingsPanel />}
          </TabsContent>
        )}
      </SettingsTabs>
      <footer
        hidden={
          tab === "profile" || tab === "security" || tab === "organization" || tab === "platform"
        }
        className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border py-5"
      >
        {tab !== "profile" ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              tab === "preferences"
                ? setPreferences({ ...defaultPreferences })
                : setNotifications(defaultNotifications())
            }
          >
            Kembalikan ke Default
          </Button>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={cancel}>
            Batalkan
          </Button>
          <Button onClick={save} disabled={!currentTabDirty || readingPhoto}>
            <Save size={16} />
            Simpan Perubahan
          </Button>
        </div>
      </footer>
      <AlertDialog
        open={pendingTab !== null || blocker.status === "blocked"}
        onOpenChange={(open) => {
          if (!open) {
            setPendingTab(null);
            blocker.reset?.();
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Buang perubahan yang belum disimpan?</AlertDialogTitle>
            <AlertDialogDescription>
              Perubahan Anda belum disimpan. Tetap di halaman ini untuk menyimpan, atau lanjutkan
              untuk membuang perubahan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Tetap di Sini</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                cancel();
                if (pendingTab) {
                  setTab(pendingTab);
                  setPendingTab(null);
                } else blocker.proceed?.();
              }}
            >
              Buang Perubahan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
function SectionHeading({ title }: { title: string }) {
  return <h2 className="text-base font-semibold">{title}</h2>;
}
function Field({
  label,
  id,
  children,
  error,
}: {
  label: string;
  id: string;
  children: ReactNode;
  error?: string | undefined;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
function PreferenceSelect({
  id,
  value,
  options,
  onChange,
}: {
  id: string;
  value: string;
  options: readonly { value: string; label: string; disabled?: boolean }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled ?? false}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
