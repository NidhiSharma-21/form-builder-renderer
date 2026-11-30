import React, { useMemo, useState } from "react";
import dayjs from "dayjs";
import { Card, Form, DatePicker, Alert, Radio, Input, Button, Switch } from "antd";
import { parseDateToIST } from "./formSettingsUtils";

const FormSettingsSidebar = ({
  formType,
  eventStartDate,
  eventEndDate,
  selectedEvent,
  isEventPrivate,
  accessibilityOption,
  setAccessibilityOption,
  accessibilityOptions = [],
  invitedEmails = [],
  newEmailInput,
  setNewEmailInput,
  handleAddEmail,
  handleRemoveEmail,
  isPublishedLocked,
  hasGroupSections,
  isMultiStep,
  setIsMultiStep,
  allowMultipleSubmissions,
  setAllowMultipleSubmissions,
  allowEditResponse,
  setAllowEditResponse,
  // Event-launched flow: the stepper owns the event schedule, so the settings
  // page does not need to show it again.
  hideEventSchedule = false,
}) => {
  const [emailError, setEmailError] = useState("");

  const safeEventStart = useMemo(() => {
    if (!eventStartDate) return null;
    return parseDateToIST(eventStartDate);
  }, [eventStartDate]);

  const safeEventEnd = useMemo(() => {
    if (!eventEndDate) return null;
    return parseDateToIST(eventEndDate);
  }, [eventEndDate]);

  const isInviteOnly = Boolean(
    accessibilityOption === "invite_only" ||
    accessibilityOption === "invite_only_logged_in" ||
    accessibilityOption === "invite_only_public" ||
    (typeof accessibilityOption === "string" && accessibilityOption.startsWith("invite_"))
  );

  const activeAccessValue =
    accessibilityOption === "invite_only" ? "invite_only_logged_in" : accessibilityOption;

  const onAddClick = () => {
    if (isPublishedLocked) return;
    const trimmed = (newEmailInput || "").trim();
    if (!trimmed) {
      setEmailError("Please enter an email address");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const parts = trimmed.split(/[\s,;]+/).filter(Boolean);
    for (const p of parts) {
      if (!emailRegex.test(p.toLowerCase())) {
        setEmailError(`"${p}" is not a valid email address`);
        return;
      }
      if (invitedEmails.some((e) => e.toLowerCase() === p.toLowerCase())) {
        setEmailError(`"${p}" is already in the invited list`);
        return;
      }
    }
    setEmailError("");
    handleAddEmail(trimmed);
  };

  return (
    <>
      {!hideEventSchedule && formType === "event" && Boolean(selectedEvent) && (
        <Card
          title={<span className="cic-section-title">Event Schedule</span>}
          className="cic-section-card"
        >
          {!eventStartDate && !eventEndDate ? (
            <Alert
              type="info"
              showIcon
              message="Dates not declared yet"
              description="The associated event does not have scheduled dates announced yet."
              style={{ margin: "4px 0" }}
            />
          ) : (
            <>
              <Form.Item label="Event Start Date (IST)">
                <DatePicker
                  showTime
                  disabled
                  format="DD/MM/YYYY HH:mm"
                  size="large"
                  value={safeEventStart}
                  placeholder="Start date not set"
                  className="cic-form-input-lg w-100"
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item label="Event End Date (IST)">
                <DatePicker
                  showTime
                  disabled
                  format="DD/MM/YYYY HH:mm"
                  size="large"
                  value={safeEventEnd}
                  placeholder="End date not set"
                  className="cic-form-input-lg w-100"
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </>
          )}
        </Card>
      )}

      <Card
        title={<span className="cic-section-title">Accessibility</span>}
        className="cic-section-card"
      >
        {(formType === "event" || selectedEvent) && isEventPrivate && (
          <Alert
            type="warning"
            showIcon
            message="Private Event"
            style={{ marginBottom: 16 }}
          />
        )}

        <Form.Item label="Access Mode">
          <Radio.Group
            value={activeAccessValue}
            onChange={(e) => setAccessibilityOption(e.target.value)}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            {accessibilityOptions.filter((opt) => {
              const optId = opt.id || opt.value;
              if ((formType === "event" || selectedEvent) && isEventPrivate) {
                return optId === "logged_in" || optId === "invite_only_logged_in" || optId === "invite_only";
              }
              return true;
            }).map((opt) => {
              const optId = opt.id || opt.value;
              return (
                <Radio key={optId} value={optId}>
                  <span style={{ fontWeight: 500 }}>{opt.title || opt.label}</span>
                  <div style={{ fontSize: 12, color: "#64748b" }}>{opt.desc || opt.description}</div>
                </Radio>
              );
            })}
          </Radio.Group>
        </Form.Item>

        {isInviteOnly && (
          <Form.Item
            label={`Invited Emails (${invitedEmails.length})`}
            validateStatus={emailError ? "error" : ""}
            help={emailError || undefined}
          >
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <Input
                placeholder="Add applicant email (e.g. user@example.com)"
                value={newEmailInput}
                onChange={(e) => {
                  setNewEmailInput(e.target.value);
                  if (emailError) setEmailError("");
                }}
                onPressEnter={(e) => {
                  e.preventDefault();
                  onAddClick();
                }}
                disabled={isPublishedLocked}
                className="cic-form-input-lg"
              />
              <Button
                disabled={isPublishedLocked || !newEmailInput?.trim()}
                onClick={onAddClick}
                type="primary"
                className="cic-btn-add-email"
                style={{
                  backgroundColor: !newEmailInput?.trim()
                    ? "#f1f5f9"
                    : "var(--waves-primary, #5f249e)",
                  borderColor: !newEmailInput?.trim()
                    ? "#e2e8f0"
                    : "var(--waves-primary, #5f249e)",
                  color: !newEmailInput?.trim() ? "#94a3b8" : "#ffffff",
                  fontWeight: 600,
                  height: "40px",
                  padding: "0 18px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span
                  style={{
                    color: !newEmailInput?.trim() ? "#94a3b8" : "#ffffff",
                    fontWeight: 600,
                  }}
                >
                  + Add
                </span>
              </Button>
            </div>
            <div style={{ maxHeight: 150, overflowY: "auto", display: "flex", flexWrap: "wrap", gap: 6 }}>
              {invitedEmails.map((email) => (
                <span
                  key={email}
                  style={{
                    background: "#f1f5f9",
                    padding: "3px 8px",
                    borderRadius: 12,
                    fontSize: 12,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {email}
                  {!isPublishedLocked && (
                    <span
                      style={{ cursor: "pointer", color: "#94a3b8", fontWeight: 600, fontSize: 14 }}
                      onClick={() => handleRemoveEmail(email)}
                      title="Remove email"
                    >
                      ×
                    </span>
                  )}
                </span>
              ))}
            </div>
          </Form.Item>
        )}
      </Card>

      <Card
        title={<span className="cic-section-title">Submission Settings</span>}
        className="cic-section-card"
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <div style={{ fontWeight: 500 }}>Multi-Step Form Layout</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>Divide questions into sequential pages by section groups</div>
          </div>
          <Switch
            disabled={isPublishedLocked || !hasGroupSections}
            checked={Boolean(hasGroupSections && isMultiStep)}
            onChange={(checked) => setIsMultiStep(checked)}
          />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <div style={{ fontWeight: 500 }}>Allow Multiple Submissions</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>Allow applicants to submit more than once</div>
          </div>
          <Switch
            disabled={isPublishedLocked}
            checked={allowMultipleSubmissions}
            onChange={(checked) => setAllowMultipleSubmissions(checked)}
          />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontWeight: 500 }}>Allow Response Editing</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>Allow applicants to edit submitted responses</div>
          </div>
          <Switch
            disabled={isPublishedLocked}
            checked={allowEditResponse}
            onChange={(checked) => setAllowEditResponse(checked)}
          />
        </div>
      </Card>
    </>
  );
};

export default FormSettingsSidebar;
