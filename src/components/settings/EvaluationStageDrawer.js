import React, { useState, useEffect } from "react";
import { Drawer, Button, Input, InputNumber, Radio, Tag } from "antd";
import { PlusOutlined, DeleteOutlined } from "@ant-design/icons";

const EvaluationStageDrawer = ({
  open,
  editingIndex,
  stagesCount,
  onClose,
  onSave,
  stageName,
  setStageName,
  stageObjective,
  setStageObjective,
  stageCriteria,
  onAddCriterion,
  onUpdateCriterion,
  onDeleteCriterion,
  blindReview,
  setBlindReview,
}) => {
  const [attemptedSave, setAttemptedSave] = useState(false);

  useEffect(() => {
    if (!open) {
      setAttemptedSave(false);
    }
  }, [open]);

  const totalWeight = (stageCriteria || []).reduce(
    (acc, c) => acc + (c.weight !== null && c.weight !== undefined && !isNaN(Number(c.weight)) ? Number(c.weight) : 0),
    0
  );

  const handleSaveClick = () => {
    setAttemptedSave(true);
    onSave();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={560}
      destroyOnClose
      closable={true}
      title={
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>
            {editingIndex !== null
              ? (stageName?.trim() ? `Edit ${stageName.trim()}` : `Edit Stage ${editingIndex + 1}`)
              : `Add stage ${stagesCount + 1}`}
          </div>
          <div style={{ fontSize: 13, color: "#64748b", fontWeight: 400 }}>
            Manage {editingIndex !== null ? (stageName?.trim() ? stageName.trim() : `Stage ${editingIndex + 1}`) : `Stage ${stagesCount + 1}`}&apos;s distinct scoring rubric right on this page.
          </div>
        </div>
      }
      footer={
        <div style={{ display: "flex", justifyContent: "flex-end", padding: "8px 0" }}>
          <Button
            type="primary"
            onClick={handleSaveClick}
            style={{
              backgroundColor: "#7c3aed",
              borderColor: "#7c3aed",
              borderRadius: 8,
              padding: "0 28px",
              height: 42,
              fontWeight: 600,
              fontSize: 15,
            }}
          >
            Save
          </Button>
        </div>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {/* Stage Name */}
        <div>
          <div style={{ fontSize: 13, fontWeight: 500, color: "#334155", marginBottom: 6 }}>
            <span style={{ color: "#ef4444", marginRight: 4 }}>*</span>
            Stage Name
          </div>
          <Input
            size="large"
            placeholder="e.g. Technical & Craft Assessment"
            value={stageName}
            status={attemptedSave && !stageName?.trim() ? "error" : undefined}
            onChange={(e) => setStageName(e.target.value)}
            style={{
              borderRadius: 8,
              borderColor: attemptedSave && !stageName?.trim() ? "#ef4444" : "#cbd5e1",
            }}
          />
          {attemptedSave && !stageName?.trim() && (
            <div style={{ color: "#ef4444", fontSize: 12, marginTop: 4 }}>
              Stage Name is required.
            </div>
          )}
        </div>

        {/* Stage Objective & Scope */}
        <div>
          <div style={{ fontSize: 13, fontWeight: 500, color: "#334155", marginBottom: 6 }}>
            Stage Objective & Scope
          </div>
          <Input.TextArea
            rows={3}
            placeholder="Deep dive evaluation on visual cinematography, sound mix, and technical delivery standard."
            value={stageObjective}
            onChange={(e) => setStageObjective(e.target.value)}
            style={{ borderRadius: 8, borderColor: "#cbd5e1" }}
          />
        </div>

        {/* Scoring Criteria inside Stage Drawer */}
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              >
                <span style={{ color: "#ef4444", marginRight: 4 }}>*</span>
                Scoring Criteria
              </span>
              {stageCriteria.length > 0 && (
                <Tag
                  color="purple"
                  style={{ borderRadius: 12, fontWeight: 500 }}
                >
                  {stageCriteria.length}{" "}
                  {stageCriteria.length === 1 ? "criterion" : "criteria"}
                </Tag>
              )}
              {stageCriteria.length > 0 && (
                <Tag
                  color={totalWeight > 100 ? "red" : totalWeight === 100 ? "green" : "blue"}
                  style={{ borderRadius: 12, fontWeight: 600 }}
                >
                  Total Weight: {totalWeight}%
                </Tag>
              )}
            </div>
            <Button
              type="dashed"
              size="small"
              icon={<PlusOutlined />}
              onClick={onAddCriterion}
              style={{ borderRadius: 6, fontWeight: 500 }}
            >
              Add Criterion
            </Button>
          </div>

          {stageCriteria.length > 0 && Math.abs(totalWeight - 100) > 0.01 && (
            <div
              style={{
                color: "#ef4444",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: 6,
                padding: "6px 12px",
                fontSize: 12,
                fontWeight: 500,
                marginBottom: 10,
              }}
            >
              Total criteria weight must be exactly 100% (currently {totalWeight}%).
            </div>
          )}

          {stageCriteria.length === 0 ? (
            <div
              style={{
                padding: "16px",
                background: attemptedSave ? "#fef2f2" : "#f8fafc",
                borderRadius: 8,
                border: attemptedSave ? "1px dashed #ef4444" : "1px dashed #cbd5e1",
                textAlign: "center",
                color: attemptedSave ? "#ef4444" : "#64748b",
                fontSize: 13,
              }}
            >
              {attemptedSave
                ? "At least one scoring criterion is required. Click \"Add Criterion\" below."
                : "No scoring criteria added for this stage yet. Click \"Add Criterion\" to define evaluation rubrics."}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {stageCriteria.map((crit, cIdx) => {
                const isNameInvalid = attemptedSave && !crit.name?.trim();
                const isWeightEmpty =
                  attemptedSave &&
                  (crit.weight === null ||
                    crit.weight === undefined ||
                    crit.weight === "" ||
                    isNaN(Number(crit.weight)));
                const isWeightOver100 =
                  crit.weight !== null &&
                  crit.weight !== undefined &&
                  !isNaN(Number(crit.weight)) &&
                  Number(crit.weight) > 100;
                const isMaxScoreInvalid =
                  attemptedSave &&
                  (crit.maxScore === null ||
                    crit.maxScore === undefined ||
                    crit.maxScore === "" ||
                    isNaN(Number(crit.maxScore)) ||
                    Number(crit.maxScore) <= 0);

                return (
                  <div
                    key={crit.criteriaId || cIdx}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      padding: "12px",
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 500,
                          color: "#64748b",
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ color: "#ef4444", marginRight: 2 }}>*</span>
                        Criterion Name
                      </div>
                      <Input
                        placeholder="e.g. Technical Feasibility"
                        value={crit.name}
                        status={isNameInvalid ? "error" : undefined}
                        onChange={(e) =>
                          onUpdateCriterion(cIdx, "name", e.target.value)
                        }
                        style={{ borderRadius: 6 }}
                      />
                      {isNameInvalid && (
                        <div style={{ color: "#ef4444", fontSize: 11, marginTop: 2 }}>
                          Name required
                        </div>
                      )}
                    </div>
                    <div style={{ width: 95 }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 500,
                          color: "#64748b",
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ color: "#ef4444", marginRight: 2 }}>*</span>
                        Weight (%)
                      </div>
                      <InputNumber
                        controls={false}
                        min={0}
                        precision={0}
                        step={1}
                        placeholder="0"
                        value={crit.weight}
                        status={isWeightEmpty || isWeightOver100 ? "error" : undefined}
                        onKeyDown={(e) => {
                          if (["-", "+", "e", "E", "."].includes(e.key)) {
                            e.preventDefault();
                            return;
                          }
                          const allowedNavKeys = [
                            "Backspace",
                            "Delete",
                            "Tab",
                            "Escape",
                            "Enter",
                            "ArrowLeft",
                            "ArrowRight",
                            "ArrowUp",
                            "ArrowDown",
                            "Home",
                            "End",
                          ];
                          if (allowedNavKeys.includes(e.key) || e.ctrlKey || e.metaKey) {
                            return;
                          }
                          if (!/^[0-9]$/.test(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        onKeyPress={(e) => {
                          if (!/[0-9]/.test(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        parser={(v) => (v ? String(v).replace(/\D/g, "") : "")}
                        onPaste={(e) => {
                          const pasteData = e.clipboardData?.getData("text") || "";
                          const digits = pasteData.replace(/\D/g, "");
                          e.preventDefault();
                          if (digits !== "") {
                            onUpdateCriterion(
                              cIdx,
                              "weight",
                              parseInt(digits, 10)
                            );
                          }
                        }}
                        onChange={(val) => {
                          if (val === null || val === undefined || val === "") {
                            onUpdateCriterion(cIdx, "weight", null);
                          } else {
                            const digits = String(val).replace(/\D/g, "");
                            onUpdateCriterion(
                              cIdx,
                              "weight",
                              digits === "" ? null : parseInt(digits, 10)
                            );
                          }
                        }}
                        style={{ width: "100%", borderRadius: 6 }}
                      />
                      {isWeightEmpty && (
                        <div style={{ color: "#ef4444", fontSize: 11, marginTop: 2 }}>
                          Required
                        </div>
                      )}
                      {isWeightOver100 && (
                        <div style={{ color: "#ef4444", fontSize: 11, marginTop: 2 }}>
                          Max 100%
                        </div>
                      )}
                    </div>
                    <div style={{ width: 95 }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 500,
                          color: "#64748b",
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ color: "#ef4444", marginRight: 2 }}>*</span>
                        Max Score
                      </div>
                      <InputNumber
                        controls={false}
                        min={1}
                        precision={0}
                        step={1}
                        placeholder="100"
                        value={crit.maxScore}
                        status={isMaxScoreInvalid ? "error" : undefined}
                        onKeyDown={(e) => {
                          if (["-", "+", "e", "E", "."].includes(e.key)) {
                            e.preventDefault();
                            return;
                          }
                          const allowedNavKeys = [
                            "Backspace",
                            "Delete",
                            "Tab",
                            "Escape",
                            "Enter",
                            "ArrowLeft",
                            "ArrowRight",
                            "ArrowUp",
                            "ArrowDown",
                            "Home",
                            "End",
                          ];
                          if (allowedNavKeys.includes(e.key) || e.ctrlKey || e.metaKey) {
                            return;
                          }
                          if (!/^[0-9]$/.test(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        onKeyPress={(e) => {
                          if (!/[0-9]/.test(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        parser={(v) => (v ? String(v).replace(/\D/g, "") : "")}
                        onPaste={(e) => {
                          const pasteData = e.clipboardData?.getData("text") || "";
                          const digits = pasteData.replace(/\D/g, "");
                          e.preventDefault();
                          if (digits !== "") {
                            onUpdateCriterion(
                              cIdx,
                              "maxScore",
                              Math.max(1, parseInt(digits, 10))
                            );
                          }
                        }}
                        onChange={(val) => {
                          if (val === null || val === undefined || val === "") {
                            onUpdateCriterion(cIdx, "maxScore", null);
                          } else {
                            const digits = String(val).replace(/\D/g, "");
                            onUpdateCriterion(
                              cIdx,
                              "maxScore",
                              digits === "" ? null : Math.max(0, parseInt(digits, 10))
                            );
                          }
                        }}
                        style={{ width: "100%", borderRadius: 6 }}
                      />
                      {isMaxScoreInvalid && (
                        <div style={{ color: "#ef4444", fontSize: 11, marginTop: 2 }}>
                          Must be &gt; 0
                        </div>
                      )}
                    </div>
                    <Button
                      type="text"
                      icon={<DeleteOutlined style={{ color: "#ef4444", fontSize: 16 }} />}
                      onClick={() => onDeleteCriterion(cIdx)}
                      style={{ marginTop: 20 }}
                      title="Delete Criterion"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Blind Review */}
        <div>
          <div style={{ fontSize: 13, fontWeight: 500, color: "#334155", marginBottom: 6 }}>
            Blind Review
          </div>
          <Radio.Group
            value={blindReview ? "on" : "off"}
            onChange={(e) => setBlindReview(e.target.value === "on")}
          >
            <Radio value="on" style={{ marginRight: 24, fontWeight: 500 }}>
              On
            </Radio>
            <Radio value="off" style={{ fontWeight: 500 }}>
              Off
            </Radio>
          </Radio.Group>
        </div>
      </div>
    </Drawer>
  );
};

export default EvaluationStageDrawer;
