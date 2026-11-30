import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { poweredBy, trustedBy } from "@/config/hero-partners";
import type { PartnerLogo } from "@/config/hero-partners";

function Logo({ logo, decorative = false }: { logo: PartnerLogo; decorative?: boolean }) {
  const image = (
    <span className="hero-partner-logo-frame">
      <img
        src={logo.src}
        alt={decorative ? "" : logo.alt}
        width={logo.width}
        height={logo.height}
        loading="lazy"
        className="hero-partner-logo"
        style={{ height: logo.displayHeight ?? 48 }}
      />
    </span>
  );
  return logo.href && !decorative ? (
    <a href={logo.href} target="_blank" rel="noopener noreferrer" aria-label={logo.name}>
      {image}
    </a>
  ) : (
    image
  );
}

function TrustedByMarquee() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ copies: 1, distance: 0 });

  useEffect(() => {
    if (!trustedBy.length || !viewportRef.current || !measureRef.current) return;
    const viewport = viewportRef.current;
    const measure = measureRef.current;
    const update = () => {
      const unit = measure.getBoundingClientRect().width;
      const visible = viewport.getBoundingClientRect().width;
      if (!unit || !visible) return;
      const copies = Math.max(1, Math.ceil(visible / unit) + 1);
      setLayout({ copies, distance: unit * copies });
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(measure);
    update();
    return () => observer.disconnect();
  }, []);

  if (!trustedBy.length) {
    return (
      <p className="hero-partner-empty">Logo mitra akan ditampilkan setelah aset disetujui.</p>
    );
  }

  const sequence = Array.from({ length: layout.copies }, (_, copy) =>
    trustedBy.map((logo) => <Logo key={`${copy}-${logo.id}`} logo={logo} decorative={copy > 0} />),
  );
  const style = {
    "--marquee-distance": `${layout.distance}px`,
    "--marquee-duration": `${layout.distance / 45}s`,
  } as CSSProperties;

  return (
    <div className="hero-trusted-viewport" ref={viewportRef}>
      <div className="hero-logo-unit hero-logo-measure" ref={measureRef} aria-hidden="true">
        {trustedBy.map((logo) => (
          <Logo key={logo.id} logo={logo} decorative />
        ))}
      </div>
      <div className="hero-marquee-track" style={style}>
        <div className="hero-logo-unit">{sequence}</div>
        <div className="hero-logo-unit" aria-hidden="true">
          {Array.from({ length: layout.copies }, (_, copy) =>
            trustedBy.map((logo) => <Logo key={`${copy}-${logo.id}`} logo={logo} decorative />),
          )}
        </div>
      </div>
    </div>
  );
}

export function HeroPartnerStrip() {
  return (
    <div className="hero-partner-strip" aria-label="Organisasi pendukung dan mitra">
      <div className="hero-powered">
        <p className="hero-partner-label">Powered by:</p>
        <div className="hero-powered-logos">
          {poweredBy.length ? (
            poweredBy.map((logo) => <Logo key={logo.id} logo={logo} />)
          ) : (
            <p className="hero-partner-empty">Logo institusi belum tersedia.</p>
          )}
        </div>
      </div>
      <div className="hero-partner-divider" aria-hidden="true" />
      <div className="hero-trusted">
        <p className="hero-partner-label">Trusted by:</p>
        <TrustedByMarquee />
      </div>
    </div>
  );
}
