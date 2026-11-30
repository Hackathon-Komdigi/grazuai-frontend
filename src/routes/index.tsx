import { useGrazuSession } from "@/lib/grazu-api";
import type React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { SiteNav } from "@/components/grazu/site-nav";
import { pageHead } from "@/lib/grazu-navigation";
import { GuestChat } from "@/components/grazu/guest-chat";
import { FeatureShowcase } from "@/components/grazu/feature-showcase";
import { PlatformOverview } from "@/components/grazu/platform-overview";
import { TestimonialCarousel } from "@/components/grazu/testimonial-carousel";
import { FaqAccordion } from "@/components/grazu/faq";
import { NewsSection } from "@/components/grazu/news-section";
import { FinalCta } from "@/components/grazu/final-cta";
import { SiteFooter } from "@/components/grazu/site-footer";
import { HeroYouTubePlayer } from "@/components/grazu/hero-media";
import { HeroPartnerStrip } from "@/components/grazu/hero-partners";
import jakarta from "@/assets/jakarta.jpg";
import { ScrollReveal, useParallax } from "@/components/grazu/motion";

const heroLines = [{ words: ["Selamat", "Datang", "di"], delay: 250 }];
const heroDescription =
  "Platform tata kelola teknologi Kecerdasan Artifisial terpadu untuk pemetaan adopsi, evaluasi risiko, penilaian keamanan, dan kepatuhan sesuai dengan prinsip transparan. aman, dan bertanggung jawab.";

export const Route = createFileRoute("/")({
  head: () => pageHead("Tata Kelola AI Indonesia", heroDescription),
  component: Index,
});
function Index() {
  const session = useGrazuSession();
  const heroPhoto = useParallax<HTMLImageElement>(0.18);
  return (
    <div className="home-page bg-card">
      <SiteNav home />
      <main>
        <section className="hero">
          <img
            src={jakarta}
            width={1536}
            height={1024}
            alt="Monumen Nasional dan panorama kota Jakarta"
            className="hero-photo"
            ref={heroPhoto}
          />
          <div className="hero-veil" />
          <div className="hero-inner relative mx-auto w-full max-w-7xl px-6 lg:px-12">
            <div className="hero-main">
              <div className="hero-copy">
                <h1 className="hero-heading max-w-[650px]">
                  {heroLines.map((line) =>
                    line.words.map((word, i) => (
                      <span key={word}>
                        <span
                          className="hero-rise"
                          style={{ "--d": `${line.delay + i * 40}ms` } as React.CSSProperties}
                        >
                          {word}
                        </span>{" "}
                      </span>
                    )),
                  )}
                  <br />
                  <span
                    className="hero-rise text-primary"
                    style={{ "--d": "560ms" } as React.CSSProperties}
                  >
                    Grazu-AI
                  </span>
                </h1>
                <p
                  style={{ "--d": "720ms" } as React.CSSProperties}
                  className="hero-fade mt-6 max-w-[540px] text-base leading-7 text-muted-foreground"
                >
                  {heroDescription}
                </p>
                <div className="mt-9 flex flex-wrap items-center gap-6">
                  <Button
                    asChild
                    size="lg"
                    style={{ "--d": "860ms" } as React.CSSProperties}
                    className="hero-fade motion-lift h-12 px-6"
                  >
                    <Link
                      to={session.authState === "anonymous" ? "/signin" : "/app"}
                      search={session.authState === "anonymous" ? { returnTo: "/app" } : {}}
                    >
                      Buka Dashboard{" "}
                      <span className="motion-arrow" aria-hidden="true">
                        ↗
                      </span>
                    </Link>
                  </Button>
                  <a
                    href="#tentang"
                    style={{ "--d": "960ms" } as React.CSSProperties}
                    className="hero-fade motion-lift text-sm font-medium text-foreground hover:text-primary"
                  >
                    Tentang Platform{" "}
                    <span className="motion-arrow motion-arrow-down ml-2" aria-hidden="true">
                      ↓
                    </span>
                  </a>
                </div>
              </div>
              <HeroYouTubePlayer />
            </div>
            <HeroPartnerStrip />
          </div>
        </section>
        <FeatureShowcase />
        <PlatformOverview />
        <TestimonialCarousel />
        <section id="tentang" aria-labelledby="tentang-heading">
          <div className="mx-auto max-w-7xl px-6 py-14 lg:px-12 lg:py-20">
            <div className="grid gap-6 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <ScrollReveal
                  as="p"
                  variant="fade"
                  className="mb-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary"
                >
                  Fondasi Kepercayaan Digital
                </ScrollReveal>
                <ScrollReveal
                  as="h2"
                  delay={100}
                  id="tentang-heading"
                  className="max-w-xl text-2xl font-semibold leading-tight tracking-tight sm:text-3xl lg:text-4xl"
                >
                  Tiga Pilar untuk Ekosistem AI yang Tepercaya
                </ScrollReveal>
              </div>
              <ScrollReveal
                as="p"
                delay={220}
                className="max-w-md text-sm leading-7 text-muted-foreground lg:col-span-5 lg:self-end lg:justify-self-end"
              >
                Grazu AI mengintegrasikan tata kelola, keamanan, dan analitik untuk mendukung
                pengembangan serta pemanfaatan kecerdasan artifisial yang bertanggung jawab di
                Indonesia.
              </ScrollReveal>
            </div>
            <ol className="mt-12 grid border-t md:grid-cols-3 lg:mt-16">
              {[
                {
                  n: "01",
                  title: "Tata Kelola AI",
                  text: "Mendukung pendataan use case, penilaian risiko, dan pengawasan penerapan AI melalui tata kelola yang transparan dan akuntabel.",
                },
                {
                  n: "02",
                  title: "Keamanan AI",
                  text: "Membantu mengidentifikasi risiko keamanan, mengevaluasi kerentanan, dan memperkuat keandalan sistem AI secara berkelanjutan.",
                },
                {
                  n: "03",
                  title: "Analitik Nasional",
                  text: "Menyediakan wawasan mengenai perkembangan dan distribusi adopsi AI sebagai dasar evaluasi, perencanaan, dan pengambilan kebijakan.",
                },
              ].map((item, i) => (
                <li
                  key={item.n}
                  className={`group border-b py-8 md:border-b-0 md:py-10 ${i > 0 ? "md:border-l md:pl-8 lg:pl-10" : ""} ${i < 2 ? "md:pr-8 lg:pr-10" : ""}`}
                >
                  <div className="flex items-baseline gap-4">
                    <ScrollReveal
                      as="span"
                      delay={i * 140}
                      className="text-sm font-semibold tabular-nums text-primary"
                    >
                      {item.n}
                    </ScrollReveal>
                    <ScrollReveal
                      as="span"
                      variant="line"
                      delay={i * 140 + 60}
                      className="h-px flex-1 bg-border group-hover:bg-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <ScrollReveal
                    as="h3"
                    delay={i * 140 + 100}
                    className="mt-6 text-lg font-semibold"
                  >
                    {item.title}
                  </ScrollReveal>
                  <ScrollReveal
                    as="p"
                    delay={i * 140 + 200}
                    className="mt-3 text-sm leading-7 text-muted-foreground"
                  >
                    {item.text}
                  </ScrollReveal>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <NewsSection />
        <FaqAccordion />
        <FinalCta />
      </main>
      <SiteFooter />
      <GuestChat />
    </div>
  );
}
