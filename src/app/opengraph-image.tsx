import { ImageResponse } from "next/og";
import { profile } from "@/data/profile";

export const alt = profile.seo.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const grid = "linear-gradient(rgba(185,205,210,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(185,205,210,0.12) 1px, transparent 1px)";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#101619",
          backgroundImage: grid,
          backgroundSize: "60px 60px",
          color: "#F2F1EA",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, letterSpacing: 4, color: "#A3AFB2" }}>
          <span style={{ border: "2px solid #D9B77A", color: "#D9B77A", padding: "6px 12px" }}>YKG</span>
          <span>THE ENGINEER&apos;S WORLD</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 128, fontWeight: 600, letterSpacing: -6, lineHeight: 0.9 }}>YASH KUMAR</div>
          <div style={{ fontSize: 128, fontWeight: 600, letterSpacing: -6, lineHeight: 0.9, paddingLeft: 110, color: "#D9B77A" }}>GOLA</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, letterSpacing: 3, color: "#A3AFB2" }}>
          <span>SOFTWARE ENGINEER</span>
          <span>BACKEND SYSTEMS &amp; APPLIED AI</span>
        </div>
      </div>
    ),
    size,
  );
}
