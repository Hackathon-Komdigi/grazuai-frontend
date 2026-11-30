import { createFileRoute } from "@tanstack/react-router";
import { RealAccount } from "@/components/grazu/real-account";
import { SettingsPage } from "@/components/grazu/settings-page";
import { pageHead } from "@/lib/grazu-navigation";
export const Route = createFileRoute("/app/settings")({
  head: () =>
    pageHead(
      "Pengaturan",
      "Kelola informasi akun, preferensi, dan konfigurasi penggunaan GRAZU-AI.",
    ),
  component: SettingsPage,
});
