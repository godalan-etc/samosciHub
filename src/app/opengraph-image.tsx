import { ImageResponse } from "next/og";

export const alt = "SAMO SCI 69 | Student Union, Faculty of Science PSU";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#080B11",
          color: "#FFFFFF",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "6px",
            backgroundColor: "#FFE600",
          }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            border: "1px solid rgba(255,255,255,0.16)",
            backgroundColor: "#0D131F",
            padding: "48px 52px",
            gap: "20px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              alignSelf: "flex-start",
              backgroundColor: "#FFE600",
              color: "#080B11",
              padding: "8px 16px",
              fontSize: "20px",
              fontWeight: 800,
              letterSpacing: "0.08em",
            }}
          >
            SAMO SCI 69
          </div>

          <div
            style={{
              fontSize: "68px",
              fontWeight: 800,
              letterSpacing: "-0.03em",
              lineHeight: 1.05,
              color: "#FFFFFF",
            }}
          >
            SAMO SCI 69
          </div>

          <div
            style={{
              fontSize: "28px",
              fontWeight: 500,
              color: "#CBD5E1",
              lineHeight: 1.35,
            }}
          >
            Student Union, Faculty of Science · PSU Hat Yai
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "20px",
            color: "#94A3B8",
            letterSpacing: "0.06em",
          }}
        >
          <span>Official Digital Hub</span>
          <span style={{ color: "#FFE600", fontWeight: 700 }}>PSU HAT YAI</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
