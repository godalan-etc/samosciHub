import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ระบบหลังบ้าน | SAMO SCI 69 CMS",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
