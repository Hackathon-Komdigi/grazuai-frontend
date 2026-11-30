import {
  LayoutDashboard,
  ClipboardList,
  ShieldCheck,
  Scale,
  ScanLine,
  GitBranch,
  FileCheck,
  BarChart3,
  MapPin,
  TrendingUp,
  Landmark,
  MessagesSquare,
  ClipboardCheck,
  Files,
  Settings,
  Headset,
  Building2,
  ScrollText,
  UserCog,
  Users,
  KeyRound,
  Newspaper,
  BrainCircuit,
  ListChecks,
} from "lucide-react";

export const navigationGroups = [
  {
    label: "Utama",
    items: [
      {
        title: "Dashboard",
        path: "/app",
        icon: LayoutDashboard,
        description: "Ringkasan tata kelola dan pemantauan kecerdasan artifisial.",
      },
      {
        title: "Organisasi Saya",
        path: "/app/organization",
        icon: Building2,
        description: "Profil, anggota, dan use case AI organisasi Anda.",
      },
      {
        title: "Registrasi Use Case",
        path: "/app/use-cases",
        icon: ClipboardList,
        description: "Inventarisasi penerapan kecerdasan artifisial di organisasi.",
      },
    ],
  },
  {
    label: "Asesmen & Sertifikasi",
    items: [
      {
        title: "Penilaian Risiko",
        path: "/app/risk",
        icon: ShieldCheck,
        description: "Penilaian dan pemantauan risiko penerapan kecerdasan artifisial.",
      },
      {
        title: "Etika AI",
        path: "/app/ethics",
        icon: Scale,
        description: "Tinjauan prinsip etika dan tanggung jawab dalam penerapan AI.",
      },
      {
        title: "AI Red Teaming",
        path: "/app/red-teaming",
        icon: ScanLine,
        description: "Evaluasi ketahanan dan keamanan sistem kecerdasan artifisial.",
      },
      {
        title: "AI DevSecOps",
        path: "/app/devsecops",
        icon: GitBranch,
        description: "Pemantauan keamanan dalam siklus pengembangan sistem AI.",
      },
      {
        title: "Sertifikat",
        path: "/app/certificate",
        icon: FileCheck,
        description: "Sertifikat yang diterbitkan untuk use case AI.",
      },
    ],
  },
  {
    label: "Analitik & Kebijakan",
    items: [
      {
        title: "Analitik Adopsi",
        path: "/app/analytics/adoption",
        icon: BarChart3,
        description: "Gambaran adopsi kecerdasan artifisial lintas sektor di Indonesia.",
      },
      {
        title: "Peta Geospasial",
        path: "/app/analytics/geospatial",
        icon: MapPin,
        description: "Distribusi penerapan kecerdasan artifisial di wilayah Indonesia.",
      },
      {
        title: "Prediksi Adopsi",
        path: "/app/analytics/forecast",
        icon: TrendingUp,
        description: "Proyeksi tren adopsi kecerdasan artifisial nasional.",
      },
      {
        title: "Regulasi & Pedoman",
        path: "/app/policy",
        icon: Landmark,
        description: "Pusat dokumen peraturan, kebijakan, dan pedoman tata kelola AI.",
      },
    ],
  },
  {
    label: "Layanan",
    items: [
      {
        title: "GRAZU AI Assistant",
        path: "/app/assistant",
        icon: MessagesSquare,
        description: "Pendamping tata kelola kecerdasan artifisial organisasi.",
      },
      {
        title: "Layanan Pelanggan",
        path: "/app/support/inbox",
        icon: Headset,
        description: "Kelola percakapan pengguna dan bantuan langsung oleh Customer Service.",
      },
      {
        title: "Review & Audit",
        path: "/app/reviews",
        icon: ClipboardCheck,
        description: "Tinjauan dan audit penerapan kecerdasan artifisial.",
      },
      {
        title: "Laporan",
        path: "/app/reports",
        icon: Files,
        description: "Ringkasan pelaporan tata kelola dan pemantauan AI.",
      },
      {
        title: "Pengaturan",
        path: "/app/settings",
        icon: Settings,
        description: "Pengaturan platform dan preferensi organisasi.",
      },
    ],
  },
  {
    label: "Administrasi",
    items: [
      {
        title: "Admin Dashboard",
        path: "/admin",
        icon: UserCog,
        description: "Ringkasan administrasi pengguna dan organisasi platform.",
      },
      {
        title: "Konfigurasi Model AI",
        path: "/admin/ai-models",
        icon: BrainCircuit,
        description: "Kelola registri model dan konfigurasi koneksi AI platform.",
      },
      {
        title: "Manajemen Modul Assessment",
        path: "/admin/assessment-modules",
        icon: ListChecks,
        description: "Kelola kriteria penilaian risiko dan status modul assessment.",
      },
      {
        title: "Template Sertifikat",
        path: "/admin/certificate-templates",
        icon: FileCheck,
        description: "Kelola empat template sertifikat AI.",
      },
      {
        title: "Manajemen Pengguna",
        path: "/admin/users",
        icon: Users,
        description: "Kelola akun, peran, dan status pengguna.",
      },
      {
        title: "Kelola Berita",
        path: "/admin/news",
        icon: Newspaper,
        description: "Kelola artikel dan publikasi platform.",
      },
      {
        title: "Peran & Izin",
        path: "/admin/permissions",
        icon: KeyRound,
        description: "Matriks izin akses untuk setiap peran.",
      },
      {
        title: "Organisasi",
        path: "/admin/organizations",
        icon: Building2,
        description: "Verifikasi dan kelola organisasi.",
      },
      {
        title: "Audit Administrasi",
        path: "/admin/audit",
        icon: ScrollText,
        description: "Jejak audit tindakan administrasi.",
      },
    ],
  },
] as const;
export const navigationItems = navigationGroups.flatMap((group) => [...group.items]);
export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | GRAZU-AI` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | GRAZU-AI` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
