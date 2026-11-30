import type { LanguageSetting } from "./user-settings";

// Keys are the existing Indonesian UI strings. Missing translations retain the original text.
const english: Record<string, string> = {
  Utama: "Main",
  "Asesmen & Sertifikasi": "Assessment & Certification",
  "Analitik & Kebijakan": "Analytics & Policy",
  Layanan: "Services",
  Administrasi: "Administration",
  Dashboard: "Dashboard",
  "Organisasi Saya": "My Organizations",
  "Registrasi Use Case": "Use Case Registration",
  "Penilaian Risiko": "Risk Assessment",
  "Etika AI": "AI Ethics",
  "AI Red Teaming": "AI Red Teaming",
  "AI DevSecOps": "AI DevSecOps",
  "Kepatuhan Regulasi": "Regulatory Compliance",
  Sertifikat: "Certificates",
  "Analitik Adopsi": "Adoption Analytics",
  "Peta Geospasial": "Geospatial Map",
  "Prediksi Adopsi": "Adoption Forecast",
  "Regulasi & Pedoman": "Regulations & Guidelines",
  "GRAZU AI Assistant": "GRAZU AI Assistant",
  "Layanan Pelanggan": "Customer Support",
  "Review & Audit": "Review & Audit",
  Laporan: "Reports",
  Pengaturan: "Settings",
  "Admin Dashboard": "Admin Dashboard",
  "Konfigurasi Model AI": "AI Model Configuration",
  "Manajemen Pengguna": "User Management",
  "Kelola Berita": "Manage News",
  "Peran & Izin": "Roles & Permissions",
  Organisasi: "Organizations",
  "Audit Administrasi": "Administration Audit",
  "Template Sertifikat": "Certificate Templates",
  "Kelola empat template sertifikat AI.": "Manage the four AI certificate templates.",
  "Ringkasan tata kelola dan pemantauan kecerdasan artifisial.":
    "Overview of AI governance and monitoring.",
  "Profil, anggota, dan use case AI organisasi Anda.":
    "Your organization's profile, members, and AI use cases.",
  "Inventarisasi penerapan kecerdasan artifisial di organisasi.":
    "Register AI applications in your organization.",
  "Penilaian dan pemantauan risiko penerapan kecerdasan artifisial.":
    "Assess and monitor risks in AI deployment.",
  "Tinjauan prinsip etika dan tanggung jawab dalam penerapan AI.":
    "Review ethical principles and responsibilities in AI deployment.",
  "Evaluasi ketahanan dan keamanan sistem kecerdasan artifisial.":
    "Evaluate the resilience and security of AI systems.",
  "Pemantauan keamanan dalam siklus pengembangan sistem AI.":
    "Monitor security throughout the AI development lifecycle.",
  "Tinjauan kesesuaian penerapan AI dengan regulasi yang berlaku.":
    "Review AI compliance with applicable regulations.",
  "Sertifikat yang diterbitkan untuk use case AI.": "Certificates issued for AI use cases.",
  "Gambaran adopsi kecerdasan artifisial lintas sektor di Indonesia.":
    "Explore AI adoption across sectors in Indonesia.",
  "Distribusi penerapan kecerdasan artifisial di wilayah Indonesia.":
    "Explore the distribution of AI deployment across Indonesia.",
  "Proyeksi tren adopsi kecerdasan artifisial nasional.": "Forecast national AI adoption trends.",
  "Pusat dokumen peraturan, kebijakan, dan pedoman tata kelola AI.":
    "Browse AI governance regulations, policies, and guidelines.",
  "Pendamping tata kelola kecerdasan artifisial organisasi.":
    "Your organization's AI governance assistant.",
  "Kelola percakapan pengguna dan bantuan langsung oleh Customer Service.":
    "Manage user conversations and direct customer support.",
  "Tinjauan dan audit penerapan kecerdasan artifisial.": "Review and audit AI deployment.",
  "Ringkasan pelaporan tata kelola dan pemantauan AI.": "AI governance and monitoring reports.",
  "Pengaturan platform dan preferensi organisasi.":
    "Platform settings and organization preferences.",
  "Ringkasan administrasi pengguna dan organisasi platform.":
    "Overview of platform user and organization administration.",
  "Kelola registri model dan konfigurasi koneksi AI platform.":
    "Manage platform AI models and connection settings.",
  "Kelola akun, peran, dan status pengguna.": "Manage user accounts, roles, and status.",
  "Kelola artikel dan publikasi platform.": "Manage platform articles and publications.",
  "Matriks izin akses untuk setiap peran.": "Access permission matrix for each role.",
  "Verifikasi dan kelola organisasi.": "Verify and manage organizations.",
  "Jejak audit tindakan administrasi.": "Audit trail of administrative actions.",
  "Navigasi utama": "Main navigation",
  "GRAZU-AI — Beranda": "GRAZU-AI — Home",
  "Media sosial": "Social media",
  "segera tersedia": "coming soon",
  "Coba lagi": "Try again",
  "Navigasi GRAZU-AI": "GRAZU-AI navigation",
  "Pilih halaman platform": "Choose a platform page",
  "Perluas navigasi": "Expand navigation",
  "Ciutkan navigasi": "Collapse navigation",
  "Buka navigasi": "Open navigation",
  "Cari menu atau fitur": "Search menus or features",
  "Cari menu atau fitur...": "Search menus or features...",
  "Bersihkan pencarian": "Clear search",
  "Hasil pencarian menu": "Menu search results",
  "Ketik nama menu atau fitur untuk mulai mencari.":
    "Type a menu or feature name to start searching.",
  "Tidak ada menu yang sesuai.": "No matching menus.",
  "Menu profil": "Profile menu",
  Pengguna: "User",
  "Perwakilan Organisasi": "Organization Representative",
  Tamu: "Guest",
  "Belum memiliki peran platform": "No platform role assigned",
  "Profil Saya": "My Profile",
  "Pengaturan Akun": "Account Settings",
  "Memuat keanggotaan organisasi…": "Loading organization memberships…",
  "Informasi organisasi belum dapat dimuat.": "Organization information could not be loaded.",
  "Admin Organisasi": "Organization Admin",
  "Anggota Organisasi": "Organization Member",
  "Belum bergabung dengan organisasi.": "You have not joined an organization yet.",
  "Buat Organisasi Baru": "Create New Organization",
  "Cari Organisasi": "Find an Organization",
  Keluar: "Sign Out",
  "Keluar…": "Signing out…",
  "Sesi belum dapat dicabut. Coba keluar kembali.":
    "Could not end the session. Please try signing out again.",
  Notifikasi: "Notifications",
  "Buka notifikasi": "Open notifications",
  "belum dibaca": "unread",
  "Tandai Semua Dibaca": "Mark All as Read",
  "Belum ada notifikasi": "No notifications yet",
  "Informasi dan aktivitas terbaru akan muncul di sini.":
    "Recent information and activity will appear here.",
  Dibaca: "Read",
  "Belum dibaca": "Unread",
  "Ubah tema tampilan": "Change display theme",
  "Mode Gelap": "Dark Mode",
  "Mode Terang": "Light Mode",
  "Tema belum dapat disimpan.": "Could not save the theme.",
  "Bahasa belum dapat disimpan.": "Could not save the language.",
  "Pilih bahasa": "Select language",
  "Akun GRAZU-AI": "GRAZU-AI Account",
  "Organisasi Anda:": "Your organizations:",
  "Belum ada keanggotaan aktif.": "No active memberships yet.",
  "Buka Regulasi & Pedoman": "Open Regulations & Guidelines",
  "Akses ditolak (403). Akun Anda tidak memiliki izin untuk modul ini.":
    "Access denied (403). Your account does not have permission for this module.",
  "Modul ini masih menggunakan data contoh dan operasi lokal. Backend domain belum terhubung; perubahan di sini tidak mengubah data layanan nyata.":
    "This module still uses sample data and local operations. Its backend is not connected; changes here do not affect live service data.",
  ini: "this module",
  "belum terhubung ke data organisasi atau penugasan Anda. Data contoh organisasi lain tidak ditampilkan.":
    "is not connected to your organization or assignment data yet. Sample data from other organizations is not shown.",
  "© 2026 GRAZU-AI. Seluruh hak cipta dilindungi.": "© 2026 GRAZU-AI. All rights reserved.",
  "Tata kelola AI yang bertanggung jawab.": "Responsible AI governance.",
};

export function sharedText(language: LanguageSetting, indonesian: string): string {
  return language === "en" ? (english[indonesian] ?? indonesian) : indonesian;
}
