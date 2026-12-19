import type { Metadata, Viewport } from "next";
import { Anuphan, JetBrains_Mono, Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/+$/, "");

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "สโมสรนักศึกษาคณะวิทยาศาสตร์ ม.อ. (SAMO SCI 69)",
      alternateName: "SAMO SCI PSU",
      url: siteUrl,
      sameAs: [
        "https://www.instagram.com/samosci.psu_official",
        "https://www.facebook.com/SCIstudentPSU",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "SAMO SCI 69",
      url: siteUrl,
      inLanguage: "th-TH",
      publisher: { "@id": `${siteUrl}/#organization` },
    },
  ],
};

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  variable: "--font-anuphan",
  display: "swap",
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  variable: "--font-noto-thai",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#080B11",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
  },
  title: "SAMO SCI 69 | สโมสรนักศึกษาคณะวิทยาศาสตร์ ม.อ.",
  description:
    "ศูนย์กลางสโมสรนักศึกษาคณะวิทยาศาสตร์ มหาวิทยาลัยสงขลานครินทร์ — รู้จักพวกเรา ทำเนียบสโมสรฯ เว็บไซต์บริการนักศึกษา และช่องทางติดต่ออย่างเป็นทางการ",
  icons: {
    icon: [
      { url: "/assets/logo-notext.svg", type: "image/svg+xml" },
      {
        url: "/assets/logo-notext-white.svg",
        type: "image/svg+xml",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  },
  openGraph: {
    title: "SAMO SCI 69 | สโมสรนักศึกษาคณะวิทยาศาสตร์ ม.อ.",
    description:
      "ศูนย์กลางสโมสรนักศึกษาคณะวิทยาศาสตร์ มหาวิทยาลัยสงขลานครินทร์ — รู้จักพวกเรา ทำเนียบสโมสรฯ เว็บไซต์บริการนักศึกษา และช่องทางติดต่ออย่างเป็นทางการ",
    locale: "th_TH",
    type: "website",
    siteName: "SAMO SCI 69",
  },
  twitter: {
    card: "summary_large_image",
    title: "SAMO SCI 69 | สโมสรนักศึกษาคณะวิทยาศาสตร์ ม.อ.",
    description:
      "ศูนย์กลางสโมสรนักศึกษาคณะวิทยาศาสตร์ มหาวิทยาลัยสงขลานครินทร์ — รู้จักพวกเรา ทำเนียบสโมสรฯ เว็บไซต์บริการนักศึกษา และช่องทางติดต่ออย่างเป็นทางการ",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${anuphan.variable} ${notoSansThai.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[var(--bg-paper)] text-[var(--ink-primary)] font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
