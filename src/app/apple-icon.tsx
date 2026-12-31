import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: "#a6262d",
          borderRadius: 38,
          color: "#fff",
          display: "flex",
          height: "100%",
          justifyContent: "center",
          width: "100%",
        }}
      >
        <span style={{ fontSize: 136, fontWeight: 800, lineHeight: 1 }}>N</span>
      </div>
    ),
    size,
  );
}
