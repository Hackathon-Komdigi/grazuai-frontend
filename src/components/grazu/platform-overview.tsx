import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUseCases } from "@/lib/use-cases";
import { useOrganizations } from "@/lib/admin-orgs";
import { initialAssessments } from "@/lib/compliance";
import { useRedTeam } from "@/lib/red-teaming";
import { AnimatedCounter, ScrollReveal } from "@/components/grazu/motion";
import journeyMascots from "@/assets/governance-journey-mascots.png";

export function PlatformOverview() {
  const products = useUseCases();
  const organizations = useOrganizations();
  const { runs } = useRedTeam();
  // Count recorded red-team runs, not test-catalog entries or ordinary build pipelines.
  const statistics = [
    {
      label: "Use Case AI Terdaftar",
      value: products.length,
      detail: "Jumlah use case AI yang terdaftar",
    },
    {
      label: "Organisasi Terdaftar",
      value: organizations.length,
      detail: "Termasuk organisasi pengelola",
    },
    {
      label: "Assessment Tercatat",
      value: initialAssessments.length,
      detail: "Jumlah assessment yang telah tercatat",
    },
    { label: "Pengujian Keamanan", value: runs.length, detail: "Run pengujian AI Red Teaming" },
  ];
  return (
    <>
      <section
        aria-labelledby="platform-statistics-heading"
        className="bg-statistics text-statistics-foreground"
      >
        <div className="mx-auto max-w-7xl px-6 py-14 lg:px-12 lg:py-16">
          <ScrollReveal
            as="h2"
            id="platform-statistics-heading"
            className="max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl"
          >
            Memantau Adopsi, Memperkuat Tata Kelola AI
          </ScrollReveal>
          <dl className="mt-10 grid grid-cols-2 gap-y-8 lg:mt-12 lg:grid-cols-4">
            {statistics.map((stat, index) => (
              <ScrollReveal
                key={stat.label}
                delay={150 + index * 120}
                className={`min-w-0 ${index % 2 === 1 ? "border-l border-statistics-border pl-5 sm:pl-8" : "pr-5 sm:pr-8"} ${index === 2 ? "lg:border-l lg:border-statistics-border lg:pl-8" : ""}`}
              >
                <dd className="text-5xl font-semibold tabular-nums sm:text-6xl">
                  <AnimatedCounter value={stat.value} />
                </dd>
                <dt className="mt-4 text-sm font-medium sm:text-base">{stat.label}</dt>
                <dd className="mt-2 text-xs leading-5 text-statistics-foreground/80">
                  {stat.detail}
                </dd>
              </ScrollReveal>
            ))}
          </dl>
        </div>
      </section>
      <section aria-labelledby="platform-value-heading">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 lg:grid-cols-2 lg:gap-16 lg:px-12 lg:py-20">
          <ScrollReveal variant="rise" className="min-w-0">
            <img
              src={journeyMascots}
              alt="Empat maskot GRAZU-AI menyusun kepingan puzzle tata kelola AI"
              width={1536}
              height={1024}
              loading="lazy"
              decoding="async"
              className="block h-auto w-full"
            />
          </ScrollReveal>
          <div className="min-w-0">
            <ScrollReveal
              as="h2"
              delay={100}
              id="platform-value-heading"
              className="max-w-lg text-3xl font-semibold leading-tight sm:text-4xl"
            >
              Dari Registrasi hingga Rekomendasi Kebijakan
            </ScrollReveal>
            <ScrollReveal
              as="p"
              delay={220}
              className="mt-5 text-sm leading-7 text-muted-foreground"
            >
              GRAZU-AI menghubungkan registrasi use case, penilaian risiko dan etika, pengujian
              keamanan AI, serta review kepatuhan. Analitik adopsi lintas sektor dan wilayah menjadi
              bahan kajian untuk rekomendasi kebijakan nasional.
            </ScrollReveal>
            <ol className="my-7 divide-y border-y">
              {[
                "Registrasi use case & dokumen pendukung",
                "Penilaian risiko & prinsip etika",
                "Pengujian keamanan AI",
                "Review kepatuhan & bukti terkait",
                "Analitik adopsi & kajian kebijakan",
              ].map((step, index) => (
                <ScrollReveal
                  as="li"
                  variant="left"
                  delay={320 + index * 100}
                  key={step}
                  className="flex items-start gap-4 py-3 text-sm"
                >
                  <span className="text-xs leading-5 text-primary">0{index + 1}</span>
                  <span>{step}</span>
                </ScrollReveal>
              ))}
            </ol>
            <ScrollReveal delay={800} className="w-fit">
              <Button asChild className="motion-lift">
                <Link to="/app">
                  Jelajahi Platform
                  <ArrowUpRight className="motion-arrow size-4" aria-hidden="true" />
                </Link>
              </Button>
            </ScrollReveal>
          </div>
        </div>
      </section>
    </>
  );
}
