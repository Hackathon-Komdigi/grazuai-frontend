import { createFileRoute } from "@tanstack/react-router";
import { RegistrationWizard } from "@/components/grazu/registration-wizard";
import { pageHead } from "@/lib/grazu-navigation";
export const Route = createFileRoute("/app/use-cases/new")({
  head: () =>
    pageHead("Daftarkan Use Case AI", "Formulir pendaftaran use case kecerdasan artifisial."),
  component: RegistrationWizard,
});
