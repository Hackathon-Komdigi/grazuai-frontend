import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Building2, LogOut, Settings, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { accountRole, accountRoleLabels } from "@/lib/real-access";
import { GrazuApiError, signOutGrazu, useGrazuSession } from "@/lib/grazu-api";
import { useQueryClient } from "@tanstack/react-query";
import { AccountAvatar } from "./account-avatar";
import { useOrganizationSummary } from "@/lib/organization-api";
import { sharedText } from "@/lib/shared-i18n";
import type { LanguageSetting } from "@/lib/user-settings";

export function ProfileMenu({ language = "id" }: { language?: LanguageSetting }) {
  const session = useGrazuSession();
  const organizations = useOrganizationSummary();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const client = useQueryClient();
  const role = accountRole(session.data);
  const user = session.data
    ? {
        id: session.data.user.id,
        name: session.data.user.displayName ?? "",
        email: session.data.user.email,
      }
    : undefined;
  const navigate = useNavigate();
  const name = user?.name ?? sharedText(language, "Pengguna");
  const activeMemberships = organizations.isSuccess
    ? organizations.data.memberships.filter((membership) => membership.status === "active")
    : [];
  if (session.authState !== "authenticated") return null;
  return (
    <DropdownMenu onOpenChange={(open) => {
      if (open) void client.invalidateQueries({ queryKey: ["organization-summary"] });
    }}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={sharedText(language, "Menu profil")}
          className="size-11 rounded-full"
        >
          <AccountAvatar />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-1rem)]">
        <DropdownMenuLabel className="break-words font-normal">
          <p className="text-sm font-semibold">{name}</p>
          <p className="text-xs text-muted-foreground">{user?.email ?? "-"}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {sharedText(language, accountRoleLabels[role])}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void navigate({ to: "/app/settings" })}>
          <User size={14} />
          {sharedText(language, "Profil Saya")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void navigate({ to: "/app/settings" })}>
          <Settings size={14} />
          {sharedText(language, "Pengaturan Akun")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {sharedText(language, "Organisasi Saya")}
        </DropdownMenuLabel>
        {organizations.isPending ? (
          <p role="status" className="px-2 py-2 text-xs text-muted-foreground">
            {sharedText(language, "Memuat keanggotaan organisasi…")}
          </p>
        ) : organizations.isError ? (
          <>
            <p role="alert" className="px-2 py-2 text-xs text-muted-foreground">
              {sharedText(language, "Informasi organisasi belum dapat dimuat.")}
            </p>
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                void organizations.refetch();
              }}
            >
              {sharedText(language, "Coba lagi")}
            </DropdownMenuItem>
          </>
        ) : organizations.isSuccess && activeMemberships.length > 0 ? (
          <div className="max-h-48 overflow-y-auto overscroll-contain">
            {activeMemberships.map((membership) => (
              <DropdownMenuItem
                key={membership.organizationId}
                onSelect={() =>
                  void navigate({
                    to: "/app/organization",
                    search: { mode: "overview", organizationId: membership.organizationId },
                  })
                }
                className="items-start py-2.5"
              >
                <Building2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block break-words text-sm font-medium">{membership.name}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {["organization_admin", "owner", "admin"].includes(membership.membershipRole)
                      ? sharedText(language, "Admin Organisasi")
                      : sharedText(language, "Anggota Organisasi")}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Sisa Kredit AI: {membership.aiCredit}
                  </span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        ) : organizations.isSuccess ? (
          <>
            <p className="px-2 py-2 text-xs text-muted-foreground">
              {sharedText(language, "Belum bergabung dengan organisasi.")}
            </p>
            <DropdownMenuItem
              onSelect={() =>
                void navigate({ to: "/app/organization", search: { mode: "create" } })
              }
            >
              {sharedText(language, "Buat Organisasi Baru")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void navigate({ to: "/app/organization", search: { mode: "search" } })
              }
            >
              {sharedText(language, "Cari Organisasi")}
            </DropdownMenuItem>
          </>
        ) : (
          <p role="status" className="px-2 py-2 text-xs text-muted-foreground">
            {sharedText(language, "Memuat keanggotaan organisasi…")}
          </p>
        )}
        <DropdownMenuSeparator />
        {error && (
          <p role="alert" className="px-2 py-1 text-xs text-destructive">
            {error}
          </p>
        )}
        <DropdownMenuItem
          disabled={leaving}
          onSelect={(event) => {
            event.preventDefault();
            setLeaving(true);
            setError("");
            void (async () => {
              try {
                await signOutGrazu();
              } catch (cause) {
                if (!(cause instanceof GrazuApiError && cause.status === 401)) {
                  setError(sharedText(language, "Sesi belum dapat dicabut. Coba keluar kembali."));
                  setLeaving(false);
                  return;
                }
              }
              client.clear();
              await navigate({ to: "/" });
            })();
          }}
        >
          <LogOut size={14} />
          {sharedText(language, leaving ? "Keluar…" : "Keluar")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
