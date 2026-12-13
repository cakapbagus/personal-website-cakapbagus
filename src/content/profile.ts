// Source: docs/linkedin.pdf (LinkedIn export, 2026-12-13). Owner reviews both languages.

type L = { en: string; id: string };

export type Experience = {
  role: L;
  org: string;
  start: string; // YYYY-MM
  end: string | null; // null = present
  location?: L;
  highlight: boolean;
  summary?: L;
  bullets?: { en: string[]; id: string[] };
};

export const profile = {
  name: "Cakap Bagus Tulodo",
  email: "cakap.bagus@gmail.com",
  linkedin: "https://www.linkedin.com/in/cakapbagus",
  location: { en: "Bogor, Indonesia", id: "Bogor, Indonesia" },
  headline: {
    en: "Headmaster at Sekolah Developer Indonesia, with a background in Industrial Engineering and IT infrastructure.",
    id: "Kepala Sekolah di Sekolah Developer Indonesia, berlatar belakang Teknik Industri dan infrastruktur TI.",
  },
  quote: {
    en: "At the end of the day, all you have to keep is management skill. Learn it, master it, and I swear you'll never look back.",
    id: "Pada akhirnya, yang perlu kamu pegang adalah kemampuan manajemen. Pelajari, kuasai, dan saya jamin kamu tidak akan menyesal.",
  },
  about: {
    en: "My career started in SAP consulting and enterprise software sales, moved through operations and running my own business, and now centres on education: teaching English, backend, and databases, mentoring IoT and robotics clubs, and leading schools.",
    id: "Karier saya dimulai dari konsultan SAP dan penjualan software enterprise, berlanjut ke operasional dan menjalankan usaha sendiri, dan kini berfokus pada pendidikan: mengajar bahasa Inggris, backend, dan database, membina klub IoT dan robotika, serta memimpin sekolah.",
  },
  experience: [
    {
      role: { en: "Headmaster", id: "Kepala Sekolah" },
      org: "Sekolah Developer Indonesia",
      start: "2026-03",
      end: null,
      location: { en: "Bekasi, West Java", id: "Bekasi, Jawa Barat" },
      highlight: true,
      summary: {
        en: "Manages internal operations to reach a premium standard and works with external partners to open opportunities for students and growth for staff.",
        id: "Mengelola operasional internal untuk mencapai standar premium dan bekerja sama dengan mitra eksternal untuk membuka peluang bagi siswa dan pengembangan staf.",
      },
    },
    {
      role: { en: "English Teacher", id: "Guru Bahasa Inggris" },
      org: "Sekolah Developer Indonesia",
      start: "2026-01",
      end: "2026-03",
      location: { en: "Bekasi, West Java", id: "Bekasi, Jawa Barat" },
      highlight: true,
      summary: {
        en: "Taught English for grades 10–12 and mentored the IoT club.",
        id: "Mengajar bahasa Inggris kelas 10–12 dan membina klub IoT.",
      },
    },
    {
      role: { en: "Headmaster", id: "Kepala Sekolah" },
      org: "SDIT Uwais Al Qorni",
      start: "2025-07",
      end: "2025-11",
      location: { en: "Bekasi, West Java", id: "Bekasi, Jawa Barat" },
      highlight: true,
      summary: {
        en: "Managed daily operations of the elementary school while teaching English and other national-curriculum subjects.",
        id: "Mengelola kegiatan harian sekolah dasar sambil mengajar bahasa Inggris dan mata pelajaran kurikulum nasional lainnya.",
      },
    },
    {
      role: { en: "Head of Information Technology Department", id: "Kepala Departemen Teknologi Informasi" },
      org: "Sekolah Developer Indonesia",
      start: "2024-08",
      end: "2025-06",
      location: { en: "Bekasi, West Java", id: "Bekasi, Jawa Barat" },
      highlight: true,
      bullets: {
        en: [
          "Led the IT department, managing infrastructure and technology policies.",
          "Introduced strategies to bring technology into everyday learning.",
          "Taught database and backend subjects.",
          "Directed the IoT & Robotics club with hands-on projects.",
        ],
        id: [
          "Memimpin departemen TI, mengelola infrastruktur dan kebijakan teknologi.",
          "Menerapkan strategi untuk membawa teknologi ke kegiatan belajar sehari-hari.",
          "Mengajar mata pelajaran database dan backend.",
          "Membina klub IoT & Robotika dengan proyek praktik.",
        ],
      },
    },
    {
      role: { en: "Freelance Teacher", id: "Guru Les Privat" },
      org: "Les Privat Matrix Alfa",
      start: "2021-11",
      end: null,
      highlight: true,
    },
    {
      role: { en: "Freelance Content Creator", id: "Kreator Konten Lepas" },
      org: "YouTube",
      start: "2020-07",
      end: "2024-11",
      highlight: false,
    },
    {
      role: { en: "Business Owner", id: "Pemilik Usaha" },
      org: "Rembocell",
      start: "2019-08",
      end: "2020-07",
      highlight: false,
    },
    {
      role: { en: "Delivery Driver", id: "Pengemudi Pengiriman" },
      org: "Deliveree",
      start: "2018-01",
      end: "2019-05",
      highlight: false,
    },
    {
      role: { en: "Operations Manager", id: "Manajer Operasional" },
      org: "Bakmi Saudara",
      start: "2015-01",
      end: "2017-04",
      highlight: false,
    },
    {
      role: { en: "SAP Associate Consultant, Sales & Distribution", id: "SAP Associate Consultant, Sales & Distribution" },
      org: "PT Astra Graphia Tbk",
      start: "2013-06",
      end: "2014-06",
      location: { en: "Onsite at TRAC Astra Rent Car, Jakarta", id: "Onsite di TRAC Astra Rent Car, Jakarta" },
      highlight: true,
      summary: {
        en: "Moved the incentive payment process from semi-manual to fully automated in SAP, so the company could calculate incentive spend per branch accurately from Q1 2014. Trained end users on SAP and resolved issues in the sales & distribution process.",
        id: "Mengubah proses pembayaran insentif dari semi-manual menjadi otomatis penuh di SAP, sehingga perusahaan bisa menghitung biaya insentif per cabang secara akurat sejak kuartal 1 2014. Melatih pengguna SAP dan menyelesaikan kendala di proses sales & distribution.",
      },
    },
    {
      role: { en: "Product Sales Specialist", id: "Product Sales Specialist" },
      org: "PT Virtus Technology Indonesia (CTI Group)",
      start: "2012-12",
      end: "2013-04",
      location: { en: "Jakarta", id: "Jakarta" },
      highlight: true,
      summary: {
        en: "Sold about USD 12,000 of replication software in Q1 2013. Earned Check Point and Shopos online sales certificates in Q4 2012.",
        id: "Menjual software replikasi senilai sekitar USD 12.000 pada kuartal 1 2013. Meraih sertifikat penjualan online Check Point dan Shopos pada kuartal 4 2012.",
      },
    },
  ] satisfies Experience[],
  skills: ["SAP System", "SAP Sales & Distribution", "Technical Engineering", "Database", "Backend", "IoT & Robotics", "Management"],
  languages: [
    { name: { en: "Indonesian", id: "Bahasa Indonesia" }, level: { en: "Full professional", id: "Profesional penuh" } },
    { name: { en: "English", id: "Bahasa Inggris" }, level: { en: "Professional working", id: "Profesional kerja" } },
  ],
  certifications: [
    "SAP Fundamental",
    "APIs in Node.js: Write a RESTful API",
    "Backend Application",
    "Using Python to Access Web Data",
    "Python Data Structures",
    "Programming for Everybody (Getting Started with Python)",
  ],
  education: {
    school: "Institut Teknologi Telkom",
    degree: { en: "Bachelor of Engineering, Industrial Engineering", id: "Sarjana Teknik, Teknik Industri" },
    years: "2007 – 2012",
  },
};
