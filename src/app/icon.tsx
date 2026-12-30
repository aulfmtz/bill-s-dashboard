import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#F6F5F2",
          border: "18px solid #ECEAE4",
        }}
      >
        <div
          style={{
            fontSize: 210,
            fontFamily: "Georgia, serif",
            fontWeight: 500,
            color: "#231E1B",
            letterSpacing: "-0.04em",
            lineHeight: 1,
          }}
        >
          BG
        </div>
        <div
          style={{
            marginTop: 18,
            fontSize: 28,
            fontFamily: "sans-serif",
            letterSpacing: "0.28em",
            color: "#6E5D4F",
            textTransform: "uppercase",
          }}
        >
          DIARIES
        </div>
      </div>
    ),
    { ...size }
  );
}
