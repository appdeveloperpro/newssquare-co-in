import { ImageResponse } from "next/og";

export const alt = "News Square — Hindi news from Etah and India";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "#f5f1e9",
          display: "flex",
          height: "100%",
          padding: 38,
          width: "100%",
        }}
      >
        <div
          style={{
            alignItems: "center",
            background:
              "linear-gradient(135deg, #121b2c 0%, #24344e 68%, #a6262d 100%)",
            border: "1px solid #d5c9b8",
            borderRadius: 34,
            display: "flex",
            height: "100%",
            justifyContent: "space-between",
            padding: "70px 82px",
            width: "100%",
          }}
        >
          <div style={{ color: "#fff", display: "flex", flexDirection: "column" }}>
            <div
              style={{
                alignItems: "center",
                background: "#a6262d",
                border: "2px solid rgba(255,255,255,.55)",
                borderRadius: 22,
                display: "flex",
                height: 94,
                justifyContent: "center",
                marginBottom: 38,
                width: 94,
              }}
            >
              <span style={{ fontSize: 70, fontWeight: 800, lineHeight: 1 }}>N</span>
            </div>
            <span
              style={{
                fontSize: 76,
                fontWeight: 800,
                letterSpacing: -2,
                lineHeight: 1.05,
              }}
            >
              NEWS SQUARE
            </span>
            <span
              style={{
                color: "#f3c76a",
                fontSize: 25,
                fontWeight: 700,
                letterSpacing: 4,
                marginTop: 22,
              }}
            >
              LOCAL · REGIONAL · NATIONAL
            </span>
          </div>
          <div
            style={{
              background: "rgba(255,255,255,.12)",
              border: "1px solid rgba(255,255,255,.25)",
              borderRadius: 999,
              height: 230,
              width: 230,
            }}
          />
        </div>
      </div>
    ),
    size,
  );
}
