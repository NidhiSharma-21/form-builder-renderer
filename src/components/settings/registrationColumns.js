import React from "react";
import { Button, Popconfirm, Space } from "antd";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { getCurrencySymbol } from "../currencyData";
import { parseDateToIST } from "./formSettingsUtils";

export const getTierColumns = ({
  isPublishedLocked,
  currency,
  handleOpenEditTierModal,
  handleDeleteTier,
}) => [
  {
    title: "TIER",
    dataIndex: "name",
    key: "name",
    width: "22%",
    render: (val, record) => (
      <div>
        <span style={{ fontWeight: 600, color: "#0f172a", fontSize: 14 }}>
          {val || record.tierName || record.label || "Untitled Tier"}
        </span>
        {Boolean(record.quota) && (
          <div style={{ color: "#64748b", fontSize: 12, marginTop: 2 }}>
            {record.quota} seats
          </div>
        )}
      </div>
    ),
  },
  {
    title: "WINDOW OPENS",
    key: "windowOpens",
    width: "26%",
    render: (_, record) => {
      const opens = record.windowOpens || record.startsAt;
      if (!opens) return <span style={{ color: "#94a3b8", fontSize: 13 }}>—</span>;
      const opensDate = parseDateToIST(opens);
      const str = opensDate
        ? opensDate.format("D MMM YYYY, h:mm A [IST]")
        : dayjs(opens).format("D MMM YYYY, h:mm A [IST]");
      return <span style={{ color: "#475569", fontSize: 13 }}>{str}</span>;
    },
  },
  {
    title: "WINDOW CLOSES",
    key: "windowCloses",
    width: "26%",
    render: (_, record) => {
      const closes = record.windowCloses || record.endsAt || record.validTill;
      if (!closes) return <span style={{ color: "#94a3b8", fontSize: 13 }}>—</span>;
      const closesDate = parseDateToIST(closes);
      const str = closesDate
        ? closesDate.format("D MMM YYYY, h:mm A [IST]")
        : dayjs(closes).format("D MMM YYYY, h:mm A [IST]");
      return <span style={{ color: "#475569", fontSize: 13 }}>{str}</span>;
    },
  },
  {
    title: "PRICING",
    dataIndex: "price",
    key: "price",
    width: "16%",
    render: (val) => {
      const symbol = getCurrencySymbol(currency);
      return (
        <span style={{ fontWeight: 700, color: "#0f172a", fontSize: 14 }}>
          {symbol}{val !== null && val !== undefined ? Number(val).toLocaleString() : "0"}
        </span>
      );
    },
  },
  {
    title: "ACTION",
    key: "action",
    width: "10%",
    render: (_, record, idx) => (
      <Space size={14} style={{ display: "flex", alignItems: "center" }}>
        <Button
          type="text"
          disabled={isPublishedLocked}
          icon={<EditOutlined style={{ color: isPublishedLocked ? "#94a3b8" : "#7c3aed", fontSize: 16 }} />}
          style={{
            padding: 0,
            width: 28,
            height: 28,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => handleOpenEditTierModal(record, idx)}
          title="Edit Tier"
        />
        <Popconfirm
          title="Delete Tier"
          description="Are you sure you want to remove this price tier?"
          onConfirm={() => handleDeleteTier(idx)}
          disabled={isPublishedLocked}
          okText="Delete"
          cancelText="Cancel"
          okButtonProps={{ danger: true }}
        >
          <Button
            type="text"
            danger
            disabled={isPublishedLocked}
            icon={<DeleteOutlined style={{ color: isPublishedLocked ? "#94a3b8" : "#ef4444", fontSize: 16 }} />}
            style={{
              padding: 0,
              width: 28,
              height: 28,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            title="Delete Tier"
          />
        </Popconfirm>
      </Space>
    ),
  },
];

export const getSlotColumns = ({
  isPublishedLocked,
  currency,
  handleOpenEditSlotModal,
  handleDeleteSlot,
}) => [
  {
    title: "SLOT",
    dataIndex: "name",
    key: "name",
    width: "25%",
    render: (val, record) => (
      <div>
        <span style={{ fontWeight: 600, color: "#0f172a", fontSize: 14 }}>
          {val || record.slotName || "Untitled Slot"}
        </span>
      </div>
    ),
  },
  {
    title: "DURATION",
    dataIndex: "duration",
    key: "duration",
    width: "20%",
    render: (val) => {
      if (!val && val !== 0) return <span style={{ color: "#475569", fontSize: 13 }}>—</span>;
      const str = typeof val === "string" && val.includes("min") ? val : `${val} mins`;
      return <span style={{ color: "#334155", fontSize: 13, fontWeight: 500 }}>{str}</span>;
    },
  },
  {
    title: "CAPACITY",
    key: "capacity",
    width: "25%",
    render: (_, record) => {
      const min = record.minQuantity;
      const max = record.maxQuantity;
      if (!min && !max) return <span style={{ color: "#64748b", fontSize: 13 }}>Unlimited</span>;
      const minStr = min ? `Min: ${min}` : "";
      const maxStr = max ? `Max: ${max}` : "";
      const full = [minStr, maxStr].filter(Boolean).join(", ");
      return <span style={{ color: "#334155", fontSize: 13 }}>{full}</span>;
    },
  },
  {
    title: "PRICING",
    dataIndex: "price",
    key: "price",
    width: "18%",
    render: (val) => {
      const symbol = getCurrencySymbol(currency);
      return (
        <span style={{ fontWeight: 700, color: "#0f172a", fontSize: 14 }}>
          {symbol}{val !== null && val !== undefined ? Number(val).toLocaleString() : "0"}
        </span>
      );
    },
  },
  {
    title: "ACTION",
    key: "action",
    width: "12%",
    render: (_, record, idx) => (
      <Space size={14} style={{ display: "flex", alignItems: "center" }}>
        <Button
          type="text"
          disabled={isPublishedLocked}
          icon={<EditOutlined style={{ color: isPublishedLocked ? "#94a3b8" : "#7c3aed", fontSize: 16 }} />}
          style={{
            padding: 0,
            width: 28,
            height: 28,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => handleOpenEditSlotModal(record, idx)}
          title="Edit Slot"
        />
        <Popconfirm
          title="Delete Slot"
          description="Are you sure you want to remove this slot?"
          onConfirm={() => handleDeleteSlot(idx)}
          disabled={isPublishedLocked}
          okText="Delete"
          cancelText="Cancel"
          okButtonProps={{ danger: true }}
        >
          <Button
            type="text"
            danger
            disabled={isPublishedLocked}
            icon={<DeleteOutlined style={{ color: isPublishedLocked ? "#94a3b8" : "#ef4444", fontSize: 16 }} />}
            style={{
              padding: 0,
              width: 28,
              height: 28,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            title="Delete Slot"
          />
        </Popconfirm>
      </Space>
    ),
  },
];
