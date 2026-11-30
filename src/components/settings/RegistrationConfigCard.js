import React, { useMemo } from "react";
import dayjs from "dayjs";
import {
  Card,
  Switch,
  Row,
  Col,
  Form,
  DatePicker,
  InputNumber,
  Button,
  Table,
  Empty,
  Select,
  Tooltip,
  Popconfirm,
  message,
} from "antd";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";
import { getCurrencySymbol, CURRENCY_OPTIONS } from "../currencyData";
import { parseDateToIST } from "./formSettingsUtils";
import "../../styles/GlobalForms.scss";


const RegistrationConfigCard = ({
  isPublishedLocked,
  registrationStartDate,
  setRegistrationStartDate,
  registrationEndDate,
  setRegistrationEndDate,
  hasLimit,
  setHasLimit,
  maxLimit,
  setMaxLimit,
  waitlistEnabled,
  setWaitlistEnabled,
  isPaid,
  setIsPaid,
  setPricingModel,
  currency,
  setCurrency,
  defaultPrice,
  setDefaultPrice,
  enablePriceTier,
  setEnablePriceTier,
  enableSlotPricing,
  setEnableSlotPricing,
  tiersList,
  tierColumns,
  handleOpenAddTierModal,
  slotsList,
  slotColumns,
  handleOpenAddSlotModal,
  hasTnc,
  handleToggleHasTnc,
  tncList,
  handleUpdateTncContent,
  requiresTnc,
  handleToggleRequiresTnc,
  activeTncVersion,
  tncVersions,
  selectedTncVersion,
  handleSelectTncVersion,
  tncQuillModules,
  formId,
  hasRegistrationConfig,
  updatingRegistration,
  hasRegistrationChanged,
  isTncConfigValid,
  handleUpdateRegistrationOnly,
  deletingRegistration,
  handleDeleteRegistrationConfig,
}) => {
  const hidePricing = false;
  const canReset = true;
  const safeStartDate = useMemo(() => {
    if (!registrationStartDate) return null;
    return parseDateToIST(registrationStartDate);
  }, [registrationStartDate]);

  const safeEndDate = useMemo(() => {
    if (!registrationEndDate) return null;
    return parseDateToIST(registrationEndDate);
  }, [registrationEndDate]);

  const showImageNotAllowed = () => {
    message.open({
      key: "tnc-image-not-allowed",
      type: "error",
      content: "Images are not allowed in Terms & Conditions.",
    });
  };

  const handleTncPaste = (e) => {
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;

    let hasImage = false;

    if (clipboardData.files && clipboardData.files.length > 0) {
      for (let i = 0; i < clipboardData.files.length; i++) {
        if (clipboardData.files[i].type.startsWith("image/")) {
          hasImage = true;
          break;
        }
      }
    }

    if (!hasImage && clipboardData.items) {
      for (let i = 0; i < clipboardData.items.length; i++) {
        if (clipboardData.items[i].type.startsWith("image/")) {
          hasImage = true;
          break;
        }
      }
    }

    if (!hasImage) {
      const html = clipboardData.getData("text/html");
      if (html && /<img\b[^>]*>/i.test(html)) {
        hasImage = true;
      }
    }

    if (hasImage) {
      e.preventDefault();
      e.stopPropagation();
      showImageNotAllowed();

      const text = clipboardData.getData("text/plain");
      if (text && (!clipboardData.files || clipboardData.files.length === 0)) {
        document.execCommand("insertText", false, text);
      }
    }
  };

  const handleTncDrop = (e) => {
    const dataTransfer = e.dataTransfer;
    if (!dataTransfer) return;

    let hasImage = false;
    if (dataTransfer.files && dataTransfer.files.length > 0) {
      for (let i = 0; i < dataTransfer.files.length; i++) {
        if (dataTransfer.files[i].type.startsWith("image/")) {
          hasImage = true;
          break;
        }
      }
    }

    if (hasImage) {
      e.preventDefault();
      e.stopPropagation();
      showImageNotAllowed();
    }
  };

  return (
    <Card
      title={
        <span className="cic-section-title">Registration Configuration</span>
      }
      className="cic-section-card"
    >
      <>
          {/* Schedule: Opens At & Deadline */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: "#0f172a", marginBottom: 4 }}>
              Registration Schedule
            </div>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 14 }}>
              Configure the time window when registrations and submissions open and close
            </div>
            <Row gutter={16}>
              <Col xs={24} sm={12} span={12}>
                <Form.Item label={<span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>Opens At (Registration Start Date - IST)</span>} style={{ marginBottom: 0 }}>
                  <DatePicker
                    showTime
                    format="DD/MM/YYYY HH:mm"
                    size="large"
                    value={safeStartDate}
                    disabledDate={(current) => {
                      if (!current) return false;
                      if (current.isBefore(dayjs().startOf("day"))) return true;
                      if (safeEndDate) return current.isAfter(safeEndDate.endOf("day"));
                      return false;
                    }}
                    onChange={(d) => {
                      if (d && safeEndDate && d.isAfter(safeEndDate)) {
                        message.error("Registration start date cannot be later than deadline / end date.");
                        return;
                      }
                      setRegistrationStartDate(d);
                    }}
                    placeholder="Select start date & time"
                    className="cic-form-input-lg w-100"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} span={12}>
                <Form.Item label={<span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>Deadline (Registration End Date - IST)</span>} style={{ marginBottom: 0 }}>
                  <DatePicker
                    showTime
                    format="DD/MM/YYYY HH:mm"
                    size="large"
                    value={safeEndDate}
                    disabledDate={(current) => {
                      if (!current) return false;
                      if (current.isBefore(dayjs().startOf("day"))) return true;
                      if (safeStartDate) return current.isBefore(safeStartDate.startOf("day"));
                      return false;
                    }}
                    onChange={(d) => {
                      if (d && safeStartDate && d.isBefore(safeStartDate)) {
                        message.error("Registration deadline / end date cannot be earlier than start date.");
                        return;
                      }
                      setRegistrationEndDate(d);
                    }}
                    placeholder="Select end date & time"
                    className="cic-form-input-lg w-100"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* Capacity Limits & Waitlist */}
          <div className="pricing-toggles-grid" style={{ marginBottom: 20 }}>
            <div className="pricing-toggle-card">
              <div>
                <div className="pricing-toggle-title">Limit Registrations</div>
                <div className="pricing-toggle-subtitle">Cap the total number of registered applicants</div>
              </div>
              <Switch
                disabled={isPublishedLocked}
                className="pricing-green-switch"
                checked={hasLimit}
                onChange={(checked) => {
                  setHasLimit(checked);
                  if (!checked) setMaxLimit(null);
                }}
              />
            </div>

            <div className="pricing-toggle-card">
              <div>
                <div className="pricing-toggle-title">Enable Waitlist</div>
                <div className="pricing-toggle-subtitle">Allow applicants to join waitlist once capacity is reached</div>
              </div>
              <Switch
                disabled={isPublishedLocked}
                className="pricing-green-switch"
                checked={waitlistEnabled}
                onChange={(checked) => setWaitlistEnabled(checked)}
              />
            </div>
          </div>

          {hasLimit && (
            <div style={{ marginBottom: 20 }}>
              <Form.Item label={<span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>Maximum Registrations Cap</span>} style={{ marginBottom: 0 }}>
                <InputNumber
                  controls={false}
                  min={1}
                  size="large"
                  placeholder="e.g. 500"
                  value={maxLimit}
                  onChange={(val) => setMaxLimit(val)}
                  className="cic-form-input-lg w-100"
                  style={{ width: "100%" }}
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
                />
              </Form.Item>
            </div>
          )}

          {/* Pricing Models Configuration (not shown to CIC roles: challenge forms are free) */}
          {!hidePricing && (
          <>
          <div className="pricing-toggle-container">
            <div className="pricing-toggle-header">
              <div>
                <div className="pricing-toggle-title">Pricing & Paid Form Configuration</div>
                <div className="pricing-toggle-subtitle">
                  Configure whether submissions require a fee, flat price, tiered tickets, or session slots
                </div>
              </div>
              <Switch
                disabled={isPublishedLocked}
                className="pricing-green-switch"
                checked={isPaid}
                onChange={(checked) => {
                  setIsPaid(checked);
                  if (!checked) {
                    setEnablePriceTier(false);
                    setEnableSlotPricing(false);
                    setPricingModel("NONE");
                  } else {
                    setPricingModel(enableSlotPricing ? "SLOT" : enablePriceTier ? "TIER" : "FLAT");
                  }
                }}
              />
            </div>

            {isPaid && (
              <div style={{ marginTop: 16 }}>
                <Row gutter={16} style={{ marginBottom: 16 }}>
                  <Col xs={24} sm={12} span={12}>
                    <div className="pricing-amount-section" style={{ marginBottom: 0 }}>
                      <label className="pricing-amount-label">Currency</label>
                      <Select
                        showSearch
                        size="large"
                        value={currency || "INR"}
                        onChange={(val) => setCurrency(val)}
                        options={CURRENCY_OPTIONS}
                        filterOption={(input, option) =>
                          (option?.label || "").toLowerCase().includes(input.toLowerCase()) ||
                          (option?.value || "").toLowerCase().includes(input.toLowerCase())
                        }
                        disabled={isPublishedLocked}
                        style={{ width: "100%" }}
                      />
                    </div>
                  </Col>
                  <Col xs={24} sm={12} span={12}>
                    <div className="pricing-amount-section" style={{ marginBottom: 0 }}>
                      <label className="pricing-amount-label">Default Amount / Fee</label>
                      <InputNumber
                        controls={false}
                        className="pricing-amount-input w-100"
                        min={0}
                        size="large"
                        placeholder="2000"
                        value={defaultPrice}
                        disabled={isPublishedLocked || enableSlotPricing}
                        onChange={(val) => setDefaultPrice(val)}
                        prefix={getCurrencySymbol(currency)}
                        style={{ width: "100%" }}
                        onKeyDown={(e) => {
                          if (["-", "+", "e", "E"].includes(e.key)) {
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
                          if (!/^[0-9.]$/.test(e.key)) {
                            e.preventDefault();
                          }
                          if (e.key === "." && e.target.value?.includes(".")) {
                            e.preventDefault();
                          }
                        }}
                        onKeyPress={(e) => {
                          if (!/[0-9.]/.test(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        parser={(v) => (v ? String(v).replace(/[^0-9.]/g, "") : "")}
                        onPaste={(e) => {
                          const pasteData = e.clipboardData?.getData("text") || "";
                          if (!/^[0-9.]*$/.test(pasteData)) {
                            e.preventDefault();
                          }
                        }}
                      />
                    </div>
                  </Col>
                </Row>

                <div className="pricing-toggles-grid">
                  <div className="pricing-toggle-card">
                    <div>
                      <div className="pricing-toggle-title">Enable Price Tier</div>
                      <div className="pricing-toggle-subtitle">Allow Pricing Categorization based on types</div>
                    </div>
                    <Switch
                      disabled={isPublishedLocked}
                      className="pricing-green-switch"
                      checked={enablePriceTier}
                      onChange={(checked) => {
                        setEnablePriceTier(checked);
                        if (checked) {
                          setEnableSlotPricing(false);
                          setPricingModel("TIER");
                        } else {
                          setPricingModel(isPaid ? "FLAT" : "NONE");
                        }
                      }}
                    />
                  </div>

                  <div className="pricing-toggle-card">
                    <div>
                      <div className="pricing-toggle-title">Enable Slot Pricing</div>
                      <div className="pricing-toggle-subtitle">Allow slots booking based on sessions time window</div>
                    </div>
                    <Switch
                      disabled={isPublishedLocked}
                      className="pricing-green-switch"
                      checked={enableSlotPricing}
                      onChange={(checked) => {
                        setEnableSlotPricing(checked);
                        if (checked) {
                          setEnablePriceTier(false);
                          setPricingModel("SLOT");
                        } else {
                          setPricingModel(isPaid ? "FLAT" : "NONE");
                        }
                      }}
                    />
                  </div>
                </div>

                {enablePriceTier && (
                  <div className="pricing-tier-table-wrapper">
                    <Table
                      className="pricing-tier-table"
                      dataSource={tiersList}
                      columns={tierColumns}
                      rowKey={(r, idx) => r.tierId || idx}
                      pagination={false}
                      locale={{
                        emptyText: (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="No price tiers added yet."
                          />
                        ),
                      }}
                    />
                    <div className="add-pricing-item-action-row">
                      <button
                        type="button"
                        disabled={isPublishedLocked}
                        onClick={handleOpenAddTierModal}
                        className="add-pricing-purple-btn"
                        id="add-price-tier-btn"
                      >
                        + Add price tier
                      </button>
                    </div>
                  </div>
                )}

                {enableSlotPricing && (
                  <div className="pricing-tier-table-wrapper">
                    <Table
                      className="pricing-tier-table"
                      dataSource={slotsList}
                      columns={slotColumns}
                      rowKey={(r, idx) => r.slotId || idx}
                      pagination={false}
                      locale={{
                        emptyText: (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="No slot pricing added yet."
                          />
                        ),
                      }}
                    />
                    <div className="add-pricing-item-action-row">
                      <button
                        type="button"
                        disabled={isPublishedLocked}
                        onClick={handleOpenAddSlotModal}
                        className="add-pricing-purple-btn"
                        id="add-slot-pricing-btn"
                      >
                        + Add slot
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          </>
          )}

          {/* Terms and Conditions Configuration */}
          <div className="pricing-toggle-container" style={{ marginTop: 20 }}>
            <div className="pricing-toggle-header">
              <div>
                <div className="pricing-toggle-title">Terms & Conditions Agreement</div>
                <div className="pricing-toggle-subtitle">
                  Configure terms, conditions, privacy clauses, or consent text for applicants
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {activeTncVersion && (
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    Active Version: <strong style={{ color: "#0f172a" }}>{activeTncVersion}</strong>
                  </span>
                )}
                {tncVersions && tncVersions.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 12, color: "#64748b" }}>Switch Version:</span>
                    <Select
                      size="small"
                      disabled={isPublishedLocked}
                      style={{ minWidth: 120 }}
                      value={selectedTncVersion || activeTncVersion}
                      onChange={handleSelectTncVersion}
                      options={tncVersions.map((v) => {
                        const vVal = typeof v === "object" ? (v.version || v.id) : String(v);
                        const isAct = vVal === activeTncVersion;
                        return {
                          value: vVal,
                          label: `${vVal}${isAct ? " (Active)" : ""}`,
                        };
                      })}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Terms & Conditions Content Editor + Below Mandatory Toggle */}
            <div className="cic-tnc-list-container" style={{ marginTop: 14, marginBottom: 0 }}>
              <div style={{ marginBottom: 6, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>
                  Terms & Conditions Content / Description {requiresTnc && <span style={{ color: "#ef4444" }}>*</span>}
                </span>
                <span style={{ fontSize: 12, color: "#94a3b8" }}>
                  Detailed terms, clauses, rules, or policy text
                </span>
              </div>

              <div className="cic-tnc-card" style={{ padding: 0, border: "none", boxShadow: "none" }}>
                <div className="cic-tnc-card-body">
                  <div
                    className="cic-tnc-quill-wrapper"
                    onPasteCapture={handleTncPaste}
                    onDropCapture={handleTncDrop}
                  >
                    <ReactQuill
                      theme="snow"
                      value={tncList[0]?.tncText || tncList[0]?.content || ""}
                      onChange={handleUpdateTncContent}
                      readOnly={isPublishedLocked}
                      modules={isPublishedLocked ? { toolbar: false } : tncQuillModules}
                      placeholder="Write or paste detailed terms, legal clauses, rules, eligibility guidelines, or consent text..."
                      className="cic-tnc-quill-editor"
                    />
                  </div>
                </div>
              </div>

              {/* Below Toggle: Sent in requiresTnc (Mandatory to tick or not) */}
              <div
                style={{
                  marginTop: 16,
                  padding: "12px 16px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontWeight: 500, color: "#1e293b", fontSize: 13.5 }}>
                    Mandatory to Accept / Tick
                  </div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>
                    {requiresTnc
                      ? "Applicants must tick the checkbox to agree before submitting (mandatory)"
                      : "Optional: Terms are displayed to applicants, but checkbox agreement is not mandatory to submit"}
                  </div>
                </div>
                <Switch
                  disabled={isPublishedLocked}
                  checked={requiresTnc}
                  onChange={handleToggleRequiresTnc}
                />
              </div>
            </div>
          </div>

          {Boolean(formId) && (
            <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid #f1f5f9", display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12 }}>
              {hasRegistrationConfig && canReset && (
                <Popconfirm
                  title="Reset Registration Configuration?"
                  description={
                    isPublishedLocked
                      ? "Cannot reset registration configuration because this form/event is currently published."
                      : "Are you sure you want to reset this registration configuration? This will revert settings to default."
                  }
                  onConfirm={handleDeleteRegistrationConfig}
                  disabled={isPublishedLocked || deletingRegistration}
                  okText="Yes, Reset"
                  cancelText="Cancel"
                  okButtonProps={{ danger: true, loading: deletingRegistration }}
                >
                  <Button
                    danger
                    size="middle"
                    disabled={isPublishedLocked || deletingRegistration}
                    loading={deletingRegistration}
                    style={{ borderRadius: 6, fontWeight: 500 }}
                  >
                    Reset Registration Configuration
                  </Button>
                </Popconfirm>
              )}
              {requiresTnc && !isTncConfigValid && (
                <span style={{ fontSize: 13, color: "#ef4444", fontWeight: 500 }}>
                  * Terms & Conditions description is required when Mandatory to Accept is enabled.
                </span>
              )}
              {(() => {
                const registrationDisabledReason = isPublishedLocked
                  ? "Registration settings are locked because this form is published."
                  : updatingRegistration
                  ? "Updating registration..."
                  : requiresTnc && !isTncConfigValid
                  ? "Terms & Conditions description is required when Mandatory to Accept is enabled."
                  : hasRegistrationConfig && !hasRegistrationChanged
                  ? "No changes have been made to registration settings."
                  : "";
                return (
                  <Tooltip title={registrationDisabledReason}>
                    <span>
                      <Button
                        type="primary"
                        size="middle"
                        loading={updatingRegistration}
                        disabled={Boolean(registrationDisabledReason)}
                        onClick={handleUpdateRegistrationOnly}
                        style={{ borderRadius: 6, fontWeight: 500, minWidth: 160 }}
                      >
                        {hasRegistrationConfig ? "Update Registration Configuration" : "Save Registration Configuration"}
                      </Button>
                    </span>
                  </Tooltip>
                );
              })()}
            </div>
          )}
      </>
    </Card>
  );
};

export default RegistrationConfigCard;
