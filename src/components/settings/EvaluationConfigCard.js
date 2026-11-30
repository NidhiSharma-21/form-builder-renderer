import { Card, Switch, Typography, Button, Empty, Popconfirm, Tooltip, Tag } from "antd";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";
import "../../styles/GlobalForms.scss";

const { Text } = Typography;

const EvaluationConfigCard = ({
  isEvaluationEnabled,
  setIsEvaluationEnabled,
  isPublishedLocked,
  approvalWorkflow,
  setApprovalWorkflow,
  enableJuryReviewer,
  setEnableJuryReviewer,
  handleOpenAddStage,
  stagesList,
  handleEditStage,
  handleDeleteStage,
  handleOpenCriteriaModal,
  formId,
  updatingEvaluation,
  hasEvaluationChanged,
  hasEvaluationConfig,
  handleUpdateEvaluationOnly,
  deletingEvaluation,
  handleDeleteEvaluationConfig,
}) => {
  const canReset = true;

  const currentWorkflow = String(approvalWorkflow || "manual").toLowerCase();

  return (
    <Card
      title={
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="cic-section-title">Evaluation Configuration</span>
          <Switch
            disabled={isPublishedLocked}
            checked={isEvaluationEnabled}
            onChange={(checked) => {
              setIsEvaluationEnabled(checked);
              if (checked) {
                setApprovalWorkflow((prev) => prev || "auto");
              }
            }}
          />
        </div>
      }
      className="cic-section-card"
    >
      {!isEvaluationEnabled ? (
        <Text type="secondary">
          Evaluation is disabled for this form. Toggle above to configure approval workflows, jury reviewers, and evaluation stages.
        </Text>
      ) : (
        <div className="evaluation-workflow-section">
          {/* Choose Approval Workflow */}
          <div style={{ fontSize: 16, fontWeight: 600, color: "#0f172a", marginBottom: 4 }}>
            Choose Approval Workflow
          </div>
          <div style={{ fontSize: 13, color: "#64748b", marginBottom: 14 }}>
            Select how submissions are reviewed and approved for this form
          </div>
          <div className="workflow-cards-grid">
            <div
              className={`workflow-option-card ${currentWorkflow === "auto" ? "active" : ""}`}
              style={isPublishedLocked ? { cursor: "not-allowed", opacity: 0.8 } : {}}
              onClick={!isPublishedLocked ? () => setApprovalWorkflow("auto") : undefined}
            >
              <div className="workflow-radio-indicator">
                <div className="workflow-radio-inner" />
              </div>
              <div className="workflow-card-content">
                <div className="workflow-card-title">Auto Approval</div>
                <div className="workflow-card-desc">
                  Submission is approved on receipt. Best for workshops, general registrations and webinars.
                </div>
              </div>
            </div>

            {/* Manual Approval Card */}
            <div
              className={`workflow-option-card ${currentWorkflow === "manual" ? "active" : ""}`}
              style={isPublishedLocked ? { cursor: "not-allowed", opacity: 0.8 } : {}}
              onClick={!isPublishedLocked ? () => setApprovalWorkflow("manual") : undefined}
            >
              <div className="workflow-radio-indicator">
                <div className="workflow-radio-inner" />
              </div>
              <div className="workflow-card-content">
                <div className="workflow-card-title">Manual Approval</div>
                <div className="workflow-card-desc">
                  Submissions enter a reviewers queue. Best for applications, WIP Labs & Co-Pro-Markets.
                </div>
              </div>
            </div>
          </div>

          {/* Jury Reviewer & Stages: Only visible when approval workflow is manual */}
          {currentWorkflow === "manual" && (
            <>
              {/* Enable Jury Reviewer Toggle Card */}
              <div className="jury-toggle-card">
                <div className="jury-toggle-left">
                  <div className="jury-toggle-title">Enable Jury reviewer</div>
                  <div className="jury-toggle-desc">Allow jury reviewer&apos;s for this event</div>
                </div>
                <Switch
                  disabled={isPublishedLocked}
                  checked={Boolean(enableJuryReviewer)}
                  onChange={(checked) => setEnableJuryReviewer(checked)}
                />
              </div>

              {/* Jury Review Stages (Visible when enableJuryReviewer is true) */}
              {Boolean(enableJuryReviewer) && (
                <>
                  <div className="jury-stages-header">
                    <span className="jury-stages-title">Jury Review Stages</span>
                    <Button
                      type="link"
                      className="add-stage-link"
                      disabled={isPublishedLocked}
                      onClick={handleOpenAddStage}
                    >
                      Add Review Stages
                    </Button>
                  </div>

                  {stagesList.length === 0 ? (
                    <>
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="No review stages added yet. Click 'Add Review Stages' above to create one."
                        style={{ margin: "16px 0 8px 0" }}
                      />
                      <div style={{ textAlign: "center", marginBottom: 16 }}>
                        <span style={{ fontSize: 13, color: "#ef4444", fontWeight: 500 }}>
                          * At least one review stage is required when Jury Reviewer is enabled.
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="jury-stages-grid">
                      {stagesList.map((stage, idx) => {
                        const criteria = stage.criteria || [];
                        const criteriaCount = criteria.length;
                        const totalWeight = criteria.reduce(
                          (acc, c) => acc + (c.weight !== null && c.weight !== undefined && !isNaN(Number(c.weight)) ? Number(c.weight) : 0),
                          0
                        );

                        return (
                          <div key={stage.stageId || idx} className="jury-stage-card">
                            <div className="stage-card-body">
                              <div className="stage-index-badge">{stage.stageIndex || idx + 1}</div>
                              <div className="stage-info-content" style={{ flex: 1 }}>
                                <div className="stage-title-row">
                                  <span className="stage-title-text">{stage.label || stage.name || `Stage ${idx + 1}`}</span>
                                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <Button
                                      type="text"
                                      size="small"
                                      disabled={isPublishedLocked}
                                      icon={<EditOutlined style={{ color: isPublishedLocked ? "#94a3b8" : "#64748b", fontSize: 16 }} />}
                                      onClick={() => handleEditStage(idx)}
                                      style={{ padding: 0, minWidth: "auto", height: "auto" }}
                                      title="Edit Stage"
                                    />
                                    <Popconfirm
                                      title="Delete this stage?"
                                      description="Are you sure you want to remove this stage?"
                                      onConfirm={() => handleDeleteStage(idx)}
                                      disabled={isPublishedLocked}
                                      okText="Yes, Reset"
                                      cancelText="No"
                                    >
                                      <Button
                                        type="text"
                                        size="small"
                                        disabled={isPublishedLocked}
                                        icon={<DeleteOutlined style={{ color: isPublishedLocked ? "#94a3b8" : "#ef4444", fontSize: 16 }} />}
                                        style={{ padding: 0, minWidth: "auto", height: "auto" }}
                                        title="Reset Stage"
                                      />
                                    </Popconfirm>
                                  </div>
                                </div>
                                <div className="stage-desc-text">
                                  {stage.objective || stage.description || "Screen submissions for compliance, format standards & documents."}
                                </div>

                                {/* Scoring Rubric Summary & View Criteria */}
                                <div
                                  className="stage-scoring-card"
                                  style={{
                                    marginTop: 12,
                                    paddingTop: 10,
                                    borderTop: "1px dashed #e2e8f0",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                  }}
                                >
                                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                    <Tag
                                      color={criteriaCount > 0 ? "purple" : "default"}
                                      style={{ margin: 0, borderRadius: 12, fontSize: 11, fontWeight: 500, padding: "2px 8px" }}
                                    >
                                      {criteriaCount} {criteriaCount === 1 ? "criterion" : "criteria"}
                                    </Tag>
                                    {criteriaCount > 0 && (
                                      <Tag
                                        color={totalWeight === 100 ? "green" : totalWeight > 100 ? "red" : "orange"}
                                        style={{ margin: 0, borderRadius: 12, fontSize: 11, fontWeight: 500, padding: "2px 8px" }}
                                      >
                                        Total Weight: {totalWeight}%
                                      </Tag>
                                    )}
                                  </div>
                                  <Button
                                    type="link"
                                    size="small"
                                    onClick={() => handleOpenCriteriaModal?.(idx)}
                                    style={{ padding: 0, fontSize: 12, fontWeight: 600, color: "#7c3aed", height: "auto" }}
                                  >
                                    View Criteria
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {Boolean(formId) && (
            <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid #f1f5f9", display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12 }}>
              {hasEvaluationConfig && canReset && (
                <Popconfirm
                  title="Reset Evaluation Configuration?"
                  description={
                    isPublishedLocked
                      ? "Cannot reset evaluation configuration because this form/event is currently published."
                      : "Are you sure you want to reset this evaluation configuration? This will revert settings to default."
                  }
                  onConfirm={handleDeleteEvaluationConfig}
                  disabled={isPublishedLocked || deletingEvaluation}
                  okText="Yes, Reset"
                  cancelText="Cancel"
                  okButtonProps={{ danger: true, loading: deletingEvaluation }}
                >
                  <Button
                    danger
                    size="middle"
                    disabled={isPublishedLocked || deletingEvaluation}
                    loading={deletingEvaluation}
                    style={{ borderRadius: 6, fontWeight: 500 }}
                  >
                    Reset Evaluation Configuration
                  </Button>
                </Popconfirm>
              )}
              {(() => {
                const evaluationDisabledReason = isPublishedLocked
                  ? "Evaluation settings are locked because this form is published (Super Admin only)."
                  : updatingEvaluation
                  ? "Updating evaluation..."
                  : Boolean(enableJuryReviewer) && (!stagesList || stagesList.length === 0)
                  ? "At least one review stage is required when Jury Reviewer is enabled."
                  : hasEvaluationConfig && !hasEvaluationChanged
                  ? "No changes have been made to evaluation settings."
                  : "";
                return (
                  <Tooltip title={evaluationDisabledReason}>
                    <span>
                      <Button
                        type="primary"
                        size="middle"
                        loading={updatingEvaluation}
                        disabled={Boolean(evaluationDisabledReason)}
                        onClick={handleUpdateEvaluationOnly}
                        style={{ borderRadius: 6, fontWeight: 500, minWidth: 160 }}
                      >
                        {hasEvaluationConfig ? "Update Evaluation Configuration" : "Save Evaluation Configuration"}
                      </Button>
                    </span>
                  </Tooltip>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

export default EvaluationConfigCard;
