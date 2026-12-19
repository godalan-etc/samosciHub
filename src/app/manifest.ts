import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SAMO SCI 69 | สโมสรนักศึกษาคณะวิทยาศาสตร์ ม.อ.",
    short_name: "SAMO SCI 69",
    description:
      "ศูนย์กลางสโมสรนักศึกษาคณะวิทยาศาสตร์ มหาวิทยาลัยสงขลานครินทร์ วิทยาเขตหาดใหญ่",
    start_url: "/",
    display: "standalone",
    background_color: "#080B11",
    theme_color: "#080B11",
    icons: [
      {
        src: "/assets/logo-notext.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
