import React from "react";

export default function FreqBar({ word, count, max }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
      <div
        style={{
          width: 90,
          fontSize: 13,
          fontWeight: 600,
          color: "#ccc",
          textAlign: "right",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {word}
      </div>
      <div
        style={{
          flex: 1,
          height: 22,
          background: "#ffffff10",
          borderRadius: 11,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${(count / max) * 100}%`,
            height: "100%",
            background: "linear-gradient(90deg, #5c6bc0, #7c4dff)",
            borderRadius: 11,
            transition: "width 0.6s ease",
            minWidth: 28,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingRight: 8,
          }}
        >
          <span style={{ fontSize: 11, color: "#fff", fontWeight: 700 }}>
            {count}
          </span>
        </div>
      </div>
    </div>
  );
}
