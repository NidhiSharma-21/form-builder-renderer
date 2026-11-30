import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Form,
  Button,
  Tag,
  Modal,
  Spin,
  Tooltip,
  message as antMessage,
} from "antd";
import {
  EditOutlined,
  CheckOutlined,
  ArrowLeftOutlined,
  CloseOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import fetchData, { decodeUserToken } from "../utilities/commonUtilities";
import { urlsForms } from "../constants/urlsForms";
import {
  extractFormRecord,
  parseFormSchema,
  getStepSections,
  checkIsFirstNameField,
  checkIsLastNameField,
  checkIsFullNameField,
  checkIsEmailField,
} from "./preview/globalFormPreviewUtils";
import GlobalFormFieldPreviewRenderer from "./preview/GlobalFormFieldPreviewRenderer";
import GlobalFormPreviewTermsAndConditions from "./preview/GlobalFormPreviewTermsAndConditions";
import "../styles/GlobalForms.scss";

const GlobalFormPreviewPage = ({
  formId: propFormId,
  previewData: propPreviewData,
  onClose,
  embedded = false,
}) => {
  let routeParams = {};
  try {
    routeParams = useParams() || {};
  } catch (e) {}
  const id = propFormId || routeParams.id;

  let navigate = null;
  try {
    navigate = useNavigate();
  } catch (e) {}

  let location = { search: "" };
  try {
    location = useLocation();
  } catch (e) {}

  const [form] = Form.useForm();
  const returnTo = new URLSearchParams(location.search).get("returnTo") || "";

  const handleClosePreview = () => {
    if (typeof onClose === "function") {
      onClose();
      return;
    }
    if (returnTo && navigate) {
      navigate(returnTo, { replace: true });
      return;
    }
    window.close();
  };

  const [loading, setLoading] = useState(false);
  const [previewData, setPreviewData] = useState(propPreviewData || null);
  const [currentStep, setCurrentStep] = useState(0);
  const [uploadedFiles, setUploadedFiles] = useState({});
  const [uploadingFiles, setUploadingFiles] = useState({});

  useEffect(() => {
    if (propPreviewData) {
      applyFormData(propPreviewData);
      return;
    }
    if (id) {
      loadFormById(id);
    } else {
      const localPreview = sessionStorage.getItem("form_preview_data");
      if (localPreview) {
        try {
          const parsed = JSON.parse(localPreview);
          applyFormData(parsed);
        } catch (err) {
          console.warn("Failed to parse local session preview data:", err);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, propPreviewData]);

  const applyFormData = (rawInput) => {
    const fetched = extractFormRecord(rawInput, id) || rawInput;
    if (!fetched) return;
    const parsed = parseFormSchema(fetched, id);
    if (!parsed.termsConfig && rawInput.termsConfig) {
      parsed.termsConfig = rawInput.termsConfig;
    }
    setPreviewData(parsed);
  };

  const loadFormById = async (formId) => {
    setLoading(true);
    try {
      let fetched = null;

      // 1. Primary: POST /api/serve/platform/forms with { formId }
      try {
        const res = await fetchData({
          method: "POST",
          endpoint: urlsForms.serveForm,
          data: { formId },
        });
        fetched = extractFormRecord(res, formId);
      } catch (postErr) {
        console.warn("POST serveForm by formId failed:", postErr);
      }

      // 2. Fallback: POST with slug
      if (!fetched) {
        try {
          const slugRes = await fetchData({
            method: "POST",
            endpoint: urlsForms.serveForm,
            data: { slug: formId },
          });
          fetched = extractFormRecord(slugRes, formId);
        } catch (slugErr) {
          console.warn("POST serveForm by slug failed:", slugErr);
        }
      }

      // 3. Fallback: Quick GET API
      if (!fetched) {
        try {
          const quickRes = await fetchData({
            method: "GET",
            endpoint: urlsForms.quickGetForm(formId),
          });
          fetched = extractFormRecord(quickRes, formId);
        } catch (quickErr) {
          console.warn("GET quickGetForm failed:", quickErr);
        }
      }

      // 4. Fallback or draft overlay: Session storage
      try {
        const sessionData =
          sessionStorage.getItem(`form_preview_${formId}`) ||
          sessionStorage.getItem(`edit_form_draft_${formId}`) ||
          sessionStorage.getItem("form_preview_data") ||
          sessionStorage.getItem("edit_form_data");
        if (sessionData) {
          const parsed = JSON.parse(sessionData);
          if (parsed && (String(parsed.formId || parsed._id || parsed.id) === String(formId) || !formId)) {
            if (!fetched) {
              fetched = parsed;
            } else {
              // Overlay latest draft termsConfig or registrationConfig if present locally
              if (parsed.termsConfig || parsed.registrationConfig?.termsConfig) {
                fetched = {
                  ...fetched,
                  registrationConfig: parsed.registrationConfig || fetched.registrationConfig,
                  termsConfig: parsed.termsConfig || parsed.registrationConfig?.termsConfig || fetched.termsConfig,
                };
              }
            }
          }
        }
      } catch (sessErr) {
        console.warn("Session preview fallback error:", sessErr);
      }

      if (fetched) {
        applyFormData(fetched);
      } else {
        antMessage.error("Could not find requested form details to preview.");
      }
    } catch (err) {
      console.error("Preview load error:", err);
      antMessage.error("Failed to load form for preview.");
    } finally {
      setLoading(false);
    }
  };

  const fields = useMemo(() => previewData?.fields || [], [previewData]);
  const isPrivate = Boolean(previewData?.isPrivate);
  const title = previewData?.title || "Untitled Form";
  const stepSections = useMemo(() => getStepSections(fields, title), [fields, title]);
  const totalSteps = stepSections.length;
  const hasGroupSections = (fields || []).some((f) => {
    const g = (f.group || "").trim().toLowerCase();
    return g.length > 0 && g !== "general" && g !== "form" && g !== "default" && g !== "sec_default";
  });
  const isMultiStep = Boolean(previewData?.isMultiStep);
  const showMultiStep = isMultiStep && hasGroupSections && totalSteps > 1;

  const activeUser = useMemo(() => {
    const tokenUser = decodeUserToken() || {};
    let storedDetails = {};
    try {
      storedDetails = JSON.parse(localStorage.getItem("userDetails") || "{}");
    } catch (e) {}
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      storedDetails = { ...storedDetails, ...user };
    } catch (e) {}
    const storedEmail = localStorage.getItem("email") || "";
    return {
      email: tokenUser.email || storedDetails.email || storedEmail || "applicant@example.com",
      firstName: tokenUser.firstName || storedDetails.firstName || "",
      lastName: tokenUser.lastName || storedDetails.lastName || "",
      ...storedDetails,
      ...tokenUser,
    };
  }, []);

  const activeUserEmail = activeUser.email || "";

  useEffect(() => {
    setCurrentStep(0);
    const user = activeUser;
    const initialVals = {};
    fields.forEach((field) => {
      if (checkIsFirstNameField(field)) {
        if (user.firstName) initialVals[field.id] = user.firstName;
      } else if (checkIsLastNameField(field)) {
        if (user.lastName) initialVals[field.id] = user.lastName;
      } else if (checkIsFullNameField(field)) {
        const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
        if (fullName) initialVals[field.id] = fullName;
      } else if (checkIsEmailField(field)) {
        if (isPrivate && user.email) initialVals[field.id] = user.email;
      }
    });
    form.setFieldsValue(initialVals);
  }, [previewData, isPrivate, fields, form, activeUser]);

  const handleFileUpload = (field, file) => {
    if (field.fileTypes && field.fileTypes.length > 0) {
      const allowedExts = field.fileTypes.map((t) => t.toLowerCase().replace(/^\./, ""));
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext && !allowedExts.includes(ext)) {
        antMessage.error(`File type not allowed. Supported formats: ${field.fileTypes.join(", ")}`);
        return;
      }
    }

    if (field.maxFileSize || field.maxSize) {
      const maxMb = Number(field.maxFileSize || field.maxSize);
      if (file.size > maxMb * 1024 * 1024) {
        antMessage.error(`File size exceeds maximum allowed size of ${maxMb} MB`);
        return;
      }
    }

    setUploadingFiles((prev) => ({ ...prev, [field.id]: true }));
    setTimeout(() => {
      const simulatedUrl = URL.createObjectURL(file);
      setUploadedFiles((prev) => ({
        ...prev,
        [field.id]: {
          name: file.name,
          url: simulatedUrl,
        },
      }));
      setUploadingFiles((prev) => ({ ...prev, [field.id]: false }));
      form.setFieldsValue({ [field.id]: simulatedUrl });
      antMessage.success(`${file.name} uploaded (preview mode)`);
    }, 350);
  };

  const handleRemoveFile = (fieldId) => {
    setUploadedFiles((prev) => {
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
    form.setFieldsValue({ [fieldId]: undefined });
  };

  const handleNextStep = async () => {
    try {
      const currentFields = stepSections[currentStep]?.items || [];
      const fieldNames = currentFields.map((f) => f.id);
      if (fieldNames.length > 0) {
        await form.validateFields(fieldNames);
      }

      if (currentStep < totalSteps - 1) {
        setCurrentStep((prev) => prev + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        if (previewData?.termsConfig?.requiresTnc) {
          await form.validateFields(["tncAccepted"]);
        }
        form.submit();
      }
    } catch {
      // Step validation failed
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const goToStep = (targetStep) => {
    if (targetStep >= 0 && targetStep < totalSteps) {
      setCurrentStep(targetStep);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const activeStepData = stepSections[currentStep] || {
    heading: title || "Form",
    subtitle: "",
    items: fields,
  };

  if (loading) {
    return (
      <div className="preview-standalone-loading">
        <Spin size="large" />
        <div style={{ marginTop: 18, color: "#DE0F8F", fontWeight: 600, fontSize: "15px" }}>
          Loading form preview...
        </div>
      </div>
    );
  }

  return (
    <div className="preview-page-fullscreen-wrapper">
      {/* Top Preview Banner with Color Codes */}
      <div className="preview-mode-top-banner">
        <div className="preview-banner-left">
          <div className="preview-mode-pill">
            <InfoCircleOutlined className="pulse-icon" />
            <span>PREVIEW MODE</span>
          </div>
          <div className="preview-banner-message">
            Applicant view — Styled with the applicant portal's brand colors:
          </div>
          <div className="preview-theme-badges">
            <span className="theme-badge-item primary" title="Pink (#DE0F8F) is used for action buttons">
              <span className="badge-swatch" style={{ background: "#DE0F8F" }} />
              Buttons: <code>#DE0F8F</code>
            </span>
            <span className="theme-badge-item secondary" title="Purple (#A100FF) is used for section headings and highlights">
              <span className="badge-swatch" style={{ background: "#A100FF" }} />
              Section Headers: <code>#A100FF</code>
            </span>
          </div>
          <Tooltip title="This preview uses the applicant portal's standard brand colors (#DE0F8F on action buttons and #A100FF on section headings) so you can see exactly how applicants will experience your form.">
            <span className="preview-theme-info-btn">
              <InfoCircleOutlined style={{ marginRight: 4 }} />
              Why these colors?
            </span>
          </Tooltip>
        </div>

        <div className="preview-banner-right">
          <Tag className="preview-type-tag">
            {previewData?.formType === "event" ? (previewData?.eventName ? `Event: ${previewData.eventName}` : "Event Form") : "Standalone Form"}
          </Tag>
          <Button
            type="text"
            icon={<CloseOutlined />}
            onClick={handleClosePreview}
            className="preview-close-btn"
          >
            Close Preview
          </Button>
        </div>
      </div>

      {/* Main Form Center Container (Matches GlobalFormUserPage & GlobalFormLandingPage) */}
      <div className="global-form-user-wrapper" style={{ minHeight: "calc(100vh - 50px)" }}>
        <div className="global-form-container">
          <div className="global-form-card">
            {/* Header: Event Badge, Title, Multiple Submissions Tag, Description */}
            <div className="form-header">
              {previewData?.eventName && (
                <span className="form-event-badge">Event: {previewData.eventName}</span>
              )}
              <h1 className="form-title">{title}</h1>
              {previewData?.allowMultipleSubmissions && (
                <div style={{ margin: "6px 0 10px" }}>
                  <Tag color="cyan" style={{ borderRadius: 6, fontWeight: 500, fontSize: "12px", padding: "2px 10px" }}>
                    Multiple Submissions Allowed
                  </Tag>
                </div>
              )}
              {previewData?.description && (
                <p className="form-description">{previewData.description}</p>
              )}
            </div>

            {/* Stepper: Shown ONLY when multi-step with > 1 steps */}
            {showMultiStep && (
              <div>
                <div className="form-steps-container">
                  {stepSections.map((step, idx) => {
                    const isActive = idx === currentStep;
                    const isCompleted = idx < currentStep;

                    return (
                      <React.Fragment key={idx}>
                        <div className="form-step-item">
                          <div
                            onClick={() => {
                              if (idx < currentStep) goToStep(idx);
                            }}
                            className={`form-step-circle ${
                              isActive ? "active" : isCompleted ? "completed" : "pending"
                            }`}
                            style={{ cursor: idx < currentStep ? "pointer" : "default" }}
                          >
                            {isActive && idx === 0 ? (
                              <EditOutlined style={{ fontSize: 16 }} />
                            ) : isCompleted ? (
                              <CheckOutlined style={{ fontSize: 15 }} />
                            ) : (
                              idx + 1
                            )}
                          </div>
                          <span
                            className={`form-step-label ${
                              isActive ? "active" : isCompleted ? "completed" : "pending"
                            }`}
                          >
                            {step.title}
                          </span>
                        </div>

                        {idx < totalSteps - 1 && (
                          <div
                            className={`form-step-line ${
                              idx < currentStep ? "completed" : "pending"
                            }`}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {activeStepData.subtitle && (
                  <div className="step-subtitle">{activeStepData.subtitle}</div>
                )}
              </div>
            )}

            {/* Form & Controls */}
            <Form
              layout="vertical"
              form={form}
              preserve={true}
              onFinish={(values) => {
                if (previewData?.termsConfig?.requiresTnc && !values.tncAccepted) {
                  antMessage.error("Please accept the terms and conditions to proceed");
                  return;
                }
                antMessage.info("Form submission simulated in preview mode");
                Modal.info({
                  title: "Form Submission (Preview Mode)",
                  icon: <CheckCircleOutlined style={{ color: "#DE0F8F" }} />,
                  width: 560,
                  content: (
                    <div style={{ marginTop: 12 }}>
                      <p style={{ color: "#334155", fontWeight: 600, marginBottom: 6 }}>
                        All validation rules passed!
                      </p>
                      <p style={{ color: "#64748b", fontSize: 13, marginBottom: 12 }}>
                        This is a preview. Form submissions and uploads to the server are disabled. In live mode, applicant responses will be recorded and visible in the Responses tab.
                      </p>
                      <div style={{ maxHeight: 200, overflowY: "auto", background: "#f8fafc", padding: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}>
                        <pre style={{ margin: 0, fontSize: 12, color: "#334155" }}>
                          {JSON.stringify(values, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ),
                  okText: "Got it",
                });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.target?.tagName !== "TEXTAREA") {
                  e.preventDefault();
                }
              }}
            >
              {fields.length === 0 ? (
                <div className="preview-empty-state">
                  <p>No fields added to this form yet.</p>
                  <Button type="primary" onClick={handleClosePreview}>
                    Return to Form Builder
                  </Button>
                </div>
              ) : showMultiStep ? (
                <GlobalFormFieldPreviewRenderer
                  fields={activeStepData.items}
                  isPrivate={isPrivate}
                  loggedInEmail={isPrivate ? activeUserEmail : ""}
                  storedUser={isPrivate ? activeUser : null}
                  form={form}
                  uploadedFiles={uploadedFiles}
                  uploadingFiles={uploadingFiles}
                  onFileUpload={handleFileUpload}
                  onRemoveFile={handleRemoveFile}
                />
              ) : hasGroupSections ? (
                stepSections.map((section, sIdx) => (
                  <div key={`section_${sIdx}`} className="form-single-step-section">
                    {(section.hasExplicitName || stepSections.length > 1) && (
                      <div
                        className="form-section-header"
                        style={{
                          marginBottom: "20px",
                          paddingBottom: "8px",
                          borderBottom: "2px solid #A100FF",
                        }}
                      >
                        <h3
                          className="form-section-title"
                          style={{
                            fontSize: "18px",
                            fontWeight: 700,
                            color: "#A100FF",
                            margin: 0,
                            lineHeight: 1.35,
                            borderBottom: "none",
                          }}
                        >
                          {section.heading}
                        </h3>
                      </div>
                    )}
                    <GlobalFormFieldPreviewRenderer
                      fields={section.items}
                      isPrivate={isPrivate}
                      loggedInEmail={isPrivate ? activeUserEmail : ""}
                      storedUser={isPrivate ? activeUser : null}
                      form={form}
                      uploadedFiles={uploadedFiles}
                      uploadingFiles={uploadingFiles}
                      onFileUpload={handleFileUpload}
                      onRemoveFile={handleRemoveFile}
                    />
                  </div>
                ))
              ) : (
                <GlobalFormFieldPreviewRenderer
                  fields={fields}
                  isPrivate={isPrivate}
                  loggedInEmail={isPrivate ? activeUserEmail : ""}
                  storedUser={isPrivate ? activeUser : null}
                  form={form}
                  uploadedFiles={uploadedFiles}
                  uploadingFiles={uploadingFiles}
                  onFileUpload={handleFileUpload}
                  onRemoveFile={handleRemoveFile}
                />
              )}

              {/* Terms and conditions if configured */}
              {(!showMultiStep || currentStep === totalSteps - 1) &&
                Boolean(
                  previewData?.termsConfig?.hasTnc ||
                  previewData?.termsConfig?.requiresTnc ||
                  (Array.isArray(previewData?.termsConfig?.tncList) && previewData.termsConfig.tncList.length > 0)
                ) && (
                  <GlobalFormPreviewTermsAndConditions termsConfig={previewData.termsConfig} />
                )}

              {/* Step Navigation Action Buttons */}
              {fields.length > 0 && (
                <div className="form-nav-actions">
                  {showMultiStep && currentStep > 0 ? (
                    <Button
                      onClick={handlePrevStep}
                      icon={<ArrowLeftOutlined />}
                      className="btn-prev"
                    >
                      Previous
                    </Button>
                  ) : (
                    <div />
                  )}

                  <div className="form-nav-right-group">
                    {showMultiStep && currentStep < totalSteps - 1 ? (
                      <Button
                        type="primary"
                        onClick={handleNextStep}
                        className="btn-next"
                      >
                        Next Step
                      </Button>
                    ) : (
                      <Button
                        type="primary"
                        htmlType="submit"
                        className="btn-submit"
                      >
                        Submit Application
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalFormPreviewPage;
