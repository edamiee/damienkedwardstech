import { ImageResponse } from "next/og";

// The preview image shown when a link is shared, for the homepage, posts and
// build log entries.
export function socialCard(
  label: string,
  title: string,
  { titleSize = title.length > 60 ? 56 : 72, lineHeight = 1.1, domainSize = 28 } = {}
) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "88px",
          background: "#0e211e",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: "#8fd4c4", display: "flex" }} />
          <div
            style={{
              fontSize: 26,
              letterSpacing: 6,
              textTransform: "uppercase",
              color: "#e08159",
              display: "flex",
            }}
          >
            {label}
          </div>
        </div>
        <div
          style={{
            fontSize: titleSize,
            fontWeight: 700,
            marginTop: 32,
            lineHeight,
            color: "#efe6d2",
            display: "flex",
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: domainSize, marginTop: 28, color: "#9cad9f", display: "flex" }}>
          damienkedwards.tech
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}

// The "DE" monogram, for the browser tab and phone home screens.
export function monogram(size: { width: number; height: number }, fontSize: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0e211e",
          color: "#8fd4c4",
          fontFamily: "sans-serif",
          fontSize,
          fontWeight: 700,
        }}
      >
        DE
      </div>
    ),
    size
  );
}
