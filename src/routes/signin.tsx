import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/grazu/auth-page";
import { pageHead } from "@/lib/grazu-navigation";
import { safeAuthReturn } from "@/lib/auth-return";

export const Route = createFileRoute("/signin")({
  validateSearch: (search: Record<string, unknown>): { returnTo?: string } =>
    search["returnTo"] === undefined ? {} : { returnTo: safeAuthReturn(search["returnTo"]) },
  head: () =>
    pageHead("Masuk", "Masuk menggunakan akun GRAZU-AI untuk mengakses layanan sesuai izin Anda."),
  component: SigninPage,
});

function SigninPage() {
  const { returnTo } = Route.useSearch();
  return <AuthPage mode="signin" returnTo={safeAuthReturn(returnTo)} />;
}
