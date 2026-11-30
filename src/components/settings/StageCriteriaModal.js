import React from "react";
import { Modal, Button, Table, Tag, Empty, Tooltip } from "antd";
import { EditOutlined } from "@ant-design/icons";

const StageCriteriaModal = ({
  open,
  activeStage,
  onClose,
  onEditInSheet,
}) => {
  const criteria = activeStage?.criteria || [];
  const totalWeight = criteria.reduce(
    (acc, c) =>
      acc +
      (c.weight !== null && c.weight !== undefined && !isNaN(Number(c.weight))
        ? Number(c.weight)
        : 0),
    0
  );

  const stageTitle = activeStage?.name || activeStage?.label || "Stage";

  const columns = [
    {
      title: "#",
      key: "index",
      width: 54,
      align: "center",
      render: (_, __, idx) => (
        <span style={{ color: "#64748b", fontWeight: 600, fontSize: 13 }}>
          {idx + 1}
        </span>
      ),
    },
    {
      title: "CRITERIA NAME",
      dataIndex: "name",
      key: "name",
      render: (val, record) => {
        const titleText = val || record.label || "-";
        return (
          <div style={{ padding: "4px 0" }}>
            <div style={{ fontWeight: 600, color: "#0f172a", fontSize: 13 }}>
              {titleText}
            </div>
            {record.description && (
              <div style={{ color: "#64748b", fontSize: 12, marginTop: 2 }}>
                {record.description}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: "WEIGHT (%)",
      dataIndex: "weight",
      key: "weight",
      width: 140,
      align: "center",
      render: (val) => (
        <Tag
          color={val !== null && val !== undefined && Number(val) > 0 ? "purple" : "default"}
          style={{
            fontWeight: 600,
            borderRadius: 12,
            padding: "2px 10px",
            fontSize: 12,
            margin: 0,
          }}
        >
          {val !== null && val !== undefined ? `${val}%` : "-"}
        </Tag>
      ),
    },
    {
      title: "MAX SCORE",
      dataIndex: "maxScore",
      key: "maxScore",
      width: 130,
      align: "center",
      render: (val) => (
        <span style={{ fontWeight: 600, color: "#334155", fontSize: 13 }}>
          {val !== null && val !== undefined && val !== "" ? val : "-"}
        </span>
      ),
    },
  ];

  return (
    <Modal
      title={
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
            Scoring Criteria — {stageTitle}
          </div>
          <div style={{ fontSize: 13, color: "#64748b", fontWeight: 400, marginTop: 2 }}>
            View defined scoring dimensions and weights for this evaluation stage.
          </div>
        </div>
      }
      open={open}
      onCancel={onClose}
      width={680}
      footer={[
        <Button key="close" onClick={onClose} style={{ borderRadius: 6 }}>
          Close
        </Button>,
      ]}
    >
      <div style={{ marginTop: 14 }}>
        <div
          style={{
            marginBottom: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: "#334155" }}>
              Criteria List ({criteria.length})
            </span>
            <Tag
              color={totalWeight === 100 ? "green" : totalWeight > 100 ? "red" : "orange"}
              style={{ borderRadius: 12, fontWeight: 600, fontSize: 12, margin: 0 }}
            >
              Total Weight: {totalWeight}%
            </Tag>
          </div>
          {onEditInSheet && (
            <Tooltip title="Edit">
              <Button
                type="default"
                icon={<EditOutlined style={{ color: "#7c3aed", fontSize: 15 }} />}
                onClick={onEditInSheet}
                style={{
                  borderRadius: 6,
                  borderColor: "#ddd6fe",
                  backgroundColor: "#f5f3ff",
                  padding: "0 10px",
                  height: 32,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                title="Edit"
              />
            </Tooltip>
          )}
        </div>

        {criteria.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No scoring criteria defined for this stage yet."
            style={{ margin: "28px 0" }}
          />
        ) : (
          <Table
            dataSource={criteria}
            rowKey={(r, idx) => r.criteriaId || idx}
            pagination={false}
            size="small"
            bordered
            columns={columns}
          />
        )}
      </div>
    </Modal>
  );
};

export default StageCriteriaModal;
