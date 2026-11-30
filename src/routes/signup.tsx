import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/grazu/auth-page";
import { pageHead } from "@/lib/grazu-navigation";
import { safeAuthReturn } from "@/lib/auth-return";

export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>): { returnTo?: string } =>
    search["returnTo"] === undefined ? {} : { returnTo: safeAuthReturn(search["returnTo"]) },
  head: () =>
    pageHead("Daftar", "Daftar akun Perwakilan Organisasi menggunakan email dan kata sandi."),
  component: SignupPage,
});

function SignupPage() {
  const { returnTo } = Route.useSearch();
  return <AuthPage mode="signup" {...(returnTo ? { returnTo } : {})} />;
}
