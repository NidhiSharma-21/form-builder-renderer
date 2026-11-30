import React from "react";

const ReusableStatsRow = ({ cards = [] }) => {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cards.length || 4}, 1fr)`,
        gap: 16,
        marginBottom: 24,
        fontFamily: "'Outfit', sans-serif",
      }}
    >
      {cards.map((card, index) => (
        <div
          key={index}
          style={{
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: 14,
            padding: "18px 20px",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              backgroundColor: card.iconBgColor || "#f3e8ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {card.icon}
          </div>
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "#94a3b8",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
                marginBottom: 6,
              }}
            >
              {card.title}
            </div>
            <div style={{ display: "flex", alignItems: "baseline" }}>
              <span style={{ fontSize: 26, fontWeight: 700, color: "#0f172a" }}>
                {card.value}
              </span>
              {(card.subText || card.subTextIcon) && (
                <span
                  style={{
                    fontSize: 12,
                    color: card.subTextColor || "#94a3b8",
                    fontWeight: card.subTextWeight || 400,
                    marginLeft: 8,
                    display: "flex",
                    alignItems: "center",
                    gap: 2,
                  }}
                >
                  {card.subTextIcon}
                  {card.subText}
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default ReusableStatsRow;
