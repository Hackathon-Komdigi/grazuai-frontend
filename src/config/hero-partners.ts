export type PartnerLogo = {
  id: string;
  name: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  displayHeight?: number;
  href?: string;
};

export const poweredBy: PartnerLogo[] = [
  {
    id: "komdigi",
    name: "KOMDIGI",
    src: "/hero-partners/komdigi.png",
    alt: "Logo Kementerian Komunikasi dan Digital Republik Indonesia",
    width: 960,
    height: 821,
  },
  {
    id: "ditjen-ekosistem-digital",
    name: "Direktorat Jenderal Ekosistem Digital",
    src: "/hero-partners/ditjen-ekosistem-digital.png",
    alt: "Logo Direktorat Jenderal Ekosistem Digital",
    width: 447,
    height: 447,
  },
  {
    id: "aikita",
    name: "AIKITA",
    src: "/hero-partners/aikita.png",
    alt: "Logo AIKITA",
    width: 399,
    height: 501,
    displayHeight: 150,
  },
];

export const trustedBy: PartnerLogo[] = [
  {
    id: "qwen",
    name: "Qwen",
    src: "/hero-partners/qwen.png",
    alt: "Logo Qwen",
    width: 960,
    height: 283,
  },
  {
    id: "openai",
    name: "OpenAI",
    src: "/hero-partners/openai.png",
    alt: "Logo OpenAI",
    width: 1280,
    height: 348,
  },
  {
    id: "gemini",
    name: "Gemini",
    src: "/hero-partners/gemini.png",
    alt: "Logo Gemini",
    width: 3840,
    height: 867,
  },
  {
    id: "sahabat-ai",
    name: "Sahabat-AI",
    src: "/hero-partners/sahabat-ai.png",
    alt: "Logo Sahabat-AI",
    width: 1024,
    height: 260,
  },
  {
    id: "aitf",
    name: "Artificial Intelligence Talent Factory",
    src: "/hero-partners/aitf.png",
    alt: "Logo Artificial Intelligence Talent Factory",
    width: 200,
    height: 200,
    displayHeight: 80,
  },
  {
    id: "digitalent",
    name: "Digitalent",
    src: "/hero-partners/digitalent.png",
    alt: "Logo Digitalent",
    width: 300,
    height: 285,
  },
  {
    id: "bsn",
    name: "Badan Siber dan Sandi Negara",
    src: "/hero-partners/bsn.png",
    alt: "Logo Badan Siber dan Sandi Negara",
    width: 1280,
    height: 1280,
  },
];
