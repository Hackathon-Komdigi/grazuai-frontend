import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/grazu/auth-page";
import { pageHead } from "@/lib/grazu-navigation";
export const Route = createFileRoute("/register")({
  head: () => pageHead("Daftar", "Daftar akun Perwakilan Organisasi GRAZU-AI."),
  component: () => <AuthPage mode="signup" />,
});
