import React, { useState, useEffect } from "react";
import { Form, Button, Input, InputNumber, Switch, DatePicker, Upload, Checkbox, Select, Radio, Space, message as antMessage } from "antd";
import { UploadOutlined, EditOutlined, CheckOutlined, ArrowLeftOutlined } from "@ant-design/icons";
import fetchData from "../utilities/commonUtilities";
import { urlsForms } from "../constants/urlsForms";
import "../styles/GlobalForms.scss";

const GlobalFormRenderer = ({
  formId,
  title,
  fields = [],
  isMultiStep = false,
  accessibilityOption = "public",
  prefilledUserData = {},
  onSubmit,
  registrationStartDate,
  registrationEndDate,
  formClosingDate,
  eventEndDate,
  nextButtonColor,
  nextButtonTextColor,
  prevButtonColor,
  submitButtonColor,
  submitButtonTextColor,
  stepperColor,
  stepperActiveTextColor,
  stepperCompletedBgColor,
  stepperPendingBgColor,
  stepperPendingBorderColor,
  stepperPendingTextColor,
}) => {
  const [form] = Form.useForm();
  const [currentStep, setCurrentStep] = useState(0);

  const isPrivate =
    accessibilityOption === "logged_in" ||
    accessibilityOption === "invite_only_logged_in" ||
    accessibilityOption === "invite_logged_in" ||
    accessibilityOption === "invite_only" ||
    accessibilityOption === "private";
  const hasGroupSections = fields.some((field) => {
    const g = (field.group || "").trim().toLowerCase();
    return g.length > 0 && g !== "general" && g !== "form" && g !== "default" && g !== "sec_default";
  });

  const effectiveClosing = registrationEndDate || formClosingDate || eventEndDate;
  const effectiveOpening = registrationStartDate;

  let isFormClosed = false;
  let isNotStarted = false;

  if (effectiveOpening) {
    const openingTime = effectiveOpening.valueOf ? effectiveOpening.valueOf() : new Date(effectiveOpening).getTime();
    if (Date.now() < openingTime) isNotStarted = true;
  }

  if (effectiveClosing) {
    const closingTime = effectiveClosing.valueOf ? effectiveClosing.valueOf() : new Date(effectiveClosing).getTime();
    if (Date.now() > closingTime) isFormClosed = true;
  }

  // Compute steps based on field group sections
  const getStepSections = () => {
    const groups = [];
    const groupMap = {};
    const groupDisplayNameMap = {};

    fields.forEach((field) => {
      const rawGroup = (field.group || "").trim();
      const isGeneric = !rawGroup || ["general", "form", "default", "sec_default"].includes(rawGroup.toLowerCase());
      const keyName = !isGeneric ? rawGroup.toUpperCase() : "GENERAL";
      if (!groupMap[keyName]) {
        groupMap[keyName] = [];
        groups.push(keyName);
        if (!isGeneric) {
          groupDisplayNameMap[keyName] = rawGroup;
        }
      }
      groupMap[keyName].push(field);
    });

    const validCustomGroups = groups.filter((g) => g !== "GENERAL" && Boolean(groupDisplayNameMap[g]));

    if (validCustomGroups.length === 0) {
      return [
        { title: "FORM", heading: title || "Form Details", subtitle: "", hasExplicitName: false, items: fields },
      ];
    }

    return groups.map((g) => {
      const displayName = groupDisplayNameMap[g] || (g === "GENERAL" ? "General" : g.charAt(0).toUpperCase() + g.slice(1).toLowerCase());
      const hasExplicitName = Boolean(groupDisplayNameMap[g]);
      return {
        title: displayName,
        heading: displayName,
        hasExplicitName,
        subtitle:
          g === "GENERAL" || g === "FORM"
            ? ""
            : `Please fill out the required details for ${displayName.toLowerCase()}.`,
        items: groupMap[g] || [],
      };
    });
  };

  const stepSections = getStepSections();
  const totalSteps = stepSections.length;
  
  const showMultiStep = Boolean(isMultiStep) && hasGroupSections && totalSteps > 1;

  useEffect(() => {
    setCurrentStep(0);
    if (isPrivate) {
      // Prefill basic details for Private forms (Logged In / Invite Only)
      const initialVals = {};
      fields.forEach((field) => {
        const fieldIdLower = (field.id || "").toLowerCase();
        const labelLower = (field.label || "").toLowerCase();

        if (fieldIdLower.includes("first") || labelLower.includes("first name")) {
          initialVals[field.id] = prefilledUserData.firstName || "";
        } else if (fieldIdLower.includes("last") || labelLower.includes("last name")) {
          initialVals[field.id] = prefilledUserData.lastName || "";
        } else if (field.type === "email" || fieldIdLower.includes("email") || labelLower.includes("email")) {
          initialVals[field.id] = prefilledUserData.email || "";
        } else if (fieldIdLower.includes("location") || labelLower.includes("location") || labelLower.includes("city")) {
          initialVals[field.id] = prefilledUserData.location || "";
        } else if (fieldIdLower.includes("company") || labelLower.includes("company") || labelLower.includes("organization")) {
          initialVals[field.id] = prefilledUserData.company || "";
        }
      });
      form.setFieldsValue(initialVals);
    } else {
      // Public form: empty initial values
      form.resetFields();
    }
  }, [isPrivate, fields, form, prefilledUserData]);

  if (isNotStarted) {
    return (
      <div className="global-form-renderer-closed">
        <h2>Registration Opens Soon</h2>
        <p>Registration for this form has not started yet. Please check back later.</p>
      </div>
    );
  }

  if (isFormClosed) {
    return (
      <div className="global-form-renderer-closed">
        <h2>Form Closed</h2>
        <p>This form is no longer accepting submissions as the deadline has passed.</p>
      </div>
    );
  }

  const handleNextStep = async () => {
    try {
      // Validate current step fields
      const currentFields = stepSections[currentStep]?.items || [];
      const fieldNames = currentFields.map((f) => f.id);
      if (fieldNames.length > 0) {
        await form.validateFields(fieldNames);
      }

      if (currentStep < totalSteps - 1) {
        setCurrentStep((prev) => prev + 1);
      } else {
        // Final Step: submit form
        form.submit();
      }
    } catch {
      // Step fields failed validation
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const renderFieldInput = (field) => {
    const commonProps = {
      placeholder: field.placeholder || field.label,
      className: `preview-input-field ${field.type === "textarea" ? "preview-textarea" : ""}`,
    };

    const wordLimitNote = field.maxWords ? (
      <div className="preview-field-help">
        Word limit: max {field.maxWords} words
      </div>
    ) : null;

    switch (field.type) {
      case "text":
      case "email":
        return (
          <>
            <Input
              {...commonProps}
              maxLength={field.maxLength}
              showCount={Boolean(field.maxLength)}
            />
            {wordLimitNote}
          </>
        );
      case "textarea":
      case "long-text":
        return (
          <>
            <Input.TextArea
              {...commonProps}
              rows={4}
              maxLength={field.maxLength}
              showCount={Boolean(field.maxLength)}
            />
            {wordLimitNote}
          </>
        );
      case "url":
        return (
          <>
            <Input
              {...commonProps}
              prefix="https://"
              type="url"
              maxLength={field.maxLength}
              showCount={Boolean(field.maxLength)}
            />
            {wordLimitNote}
          </>
        );
      case "number":
        return <InputNumber {...commonProps} className="preview-input-number" />;
      case "boolean":
      case "switch":
      case "toggle":
        return <Switch className="preview-switch" />;
      case "checkbox":
        if (field.options && field.options.length > 0) {
          return (
            <Checkbox.Group className="preview-checkbox-group">
              {field.options.map((opt) => (
                <Checkbox key={opt.value} value={opt.value} className="preview-checkbox">
                  {opt.label}
                </Checkbox>
              ))}
            </Checkbox.Group>
          );
        }
        return <Checkbox className="preview-checkbox">{field.label}</Checkbox>;
      case "checkbox-group":
        return (
          <Checkbox.Group className="preview-checkbox-group">
            {(field.options || []).map((opt) => (
              <Checkbox key={opt.value} value={opt.value} className="preview-checkbox">
                {opt.label}
              </Checkbox>
            ))}
          </Checkbox.Group>
        );
      case "radio":
        return (
          <Radio.Group className="preview-radio-group">
            <Space direction="vertical" style={{ width: "100%" }}>
              {(field.options || []).map((opt) => (
                <Radio key={opt.value} value={opt.value} className="preview-radio">
                  {opt.label || opt.value}
                </Radio>
              ))}
            </Space>
          </Radio.Group>
        );
      case "select":
        return (
          <Select
            {...commonProps}
            className="preview-select"
            placeholder={field.placeholder || "Select..."}
            allowClear
            options={(field.options || []).map((opt) => ({
              value: opt.value,
              label: opt.label || opt.value,
            }))}
          />
        );
      case "date":
        return <DatePicker {...commonProps} className="preview-date-picker" />;
      case "file":
        return (
          <Upload accept={field.fileTypes?.map((t) => "." + t).join(",")}>
            <Button icon={<UploadOutlined />} className="preview-upload-btn">
              Click to Upload
              {field.fileTypes && field.fileTypes.length > 0 && ` (${field.fileTypes.join(", ")})`}
            </Button>
          </Upload>
        );
      default:
        return <Input {...commonProps} />;
    }
  };

  const activeStepData = stepSections[currentStep] || { heading: title || "Form", subtitle: "", items: fields };

  const customThemeVars = {
    ...(nextButtonColor ? { "--renderer-next-btn-bg": nextButtonColor } : {}),
    ...(nextButtonTextColor ? { "--renderer-next-btn-color": nextButtonTextColor } : {}),
    ...(prevButtonColor ? { "--renderer-prev-btn-color": prevButtonColor } : {}),
    ...(submitButtonColor
      ? { "--renderer-submit-btn-bg": submitButtonColor }
      : nextButtonColor
      ? { "--renderer-submit-btn-bg": nextButtonColor }
      : {}),
    ...(submitButtonTextColor
      ? { "--renderer-submit-btn-color": submitButtonTextColor }
      : nextButtonTextColor
      ? { "--renderer-submit-btn-color": nextButtonTextColor }
      : {}),
    ...(stepperColor ? { "--renderer-stepper-color": stepperColor } : {}),
    ...(stepperActiveTextColor ? { "--renderer-stepper-active-text": stepperActiveTextColor } : {}),
    ...(stepperCompletedBgColor ? { "--renderer-stepper-completed-bg": stepperCompletedBgColor } : {}),
    ...(stepperPendingBgColor ? { "--renderer-stepper-pending-bg": stepperPendingBgColor } : {}),
    ...(stepperPendingBorderColor ? { "--renderer-stepper-pending-border": stepperPendingBorderColor } : {}),
    ...(stepperPendingTextColor ? { "--renderer-stepper-pending-text": stepperPendingTextColor } : {}),
  };

  return (
    <div
      className="global-form-preview-modal global-form-renderer-wrapper"
      style={customThemeVars}
    >
      {/* Main Form Title Header */}
      <div className="preview-header" style={{ marginBottom: showMultiStep ? 24 : 32 }}>
        <h1 className={`preview-title ${showMultiStep ? "" : "single"}`}>
          {title || "Untitled Form"}
        </h1>
      </div>

      {showMultiStep && (
        <div>
          {/* Top Multi-Step Stepper Bar */}
          <div className="preview-steps-container">
            {stepSections.map((step, idx) => {
              const isActive = idx === currentStep;
              const isCompleted = idx < currentStep;

              return (
                <React.Fragment key={idx}>
                  <div
                    className="preview-step-item"
                    onClick={() => {
                      if (idx < currentStep) setCurrentStep(idx);
                    }}
                  >
                    {/* Circle */}
                    <div
                      className={`preview-step-circle ${isActive ? 'active' : isCompleted ? 'completed' : 'pending'}`}
                    >
                      {isActive && idx === 0 ? (
                        <EditOutlined style={{ fontSize: 13 }} />
                      ) : isCompleted ? (
                        <CheckOutlined style={{ fontSize: 13 }} />
                      ) : (
                        idx + 1
                      )}
                    </div>
                    {/* Label inline with circle */}
                    <span className={`preview-step-label ${isActive ? 'active' : isCompleted ? 'completed' : 'pending'}`}>
                      {step.title}
                    </span>
                  </div>

                  {/* Connecting Line */}
                  {idx < totalSteps - 1 && (
                    <div className={`preview-step-line ${idx < currentStep ? 'completed' : 'pending'}`} />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Step Subtitle */}
          {activeStepData.subtitle && (
            <div className="preview-step-section-header">
              <p className="preview-subtitle">
                {activeStepData.subtitle}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Form Content */}
      <Form
        layout="vertical"
        form={form}
        onFinish={async (values) => {
          if (onSubmit) {
            onSubmit(values);
            return;
          }

          if (formId) {
            try {
              const payload = {
                formId: formId,
                applicantEmail: values.email || prefilledUserData?.email || "",
                formResponses: values,
                status: "applied",
              };
              await fetchData({
                method: "POST",
                endpoint: urlsForms.submitResponse,
                data: payload,
              });
              antMessage.success("Form submitted successfully!");
            } catch (err) {
              console.error("Submission error:", err);
              antMessage.error(err?.message || "Failed to submit form response.");
            }
          } else {
            antMessage.success("Form submitted successfully!");
          }
        }}
      >
        {(() => {
          if (showMultiStep && currentStep === totalSteps - 1 && activeStepData.items.length === 0) {
            // Confirmation / Review Step
            return (
              <div className="preview-summary-box">
                <div className="summary-title">
                  Summary Preview
                </div>
                <div className="summary-desc">
                  You have completed all sections. Click <strong>Submit Form</strong> below to finish your application.
                </div>
              </div>
            );
          }

          // Build comprehensive input validation rules
          const buildValidationRules = (field) => {
            const rules = [];
            const fieldIdLower = String(field.id || "").toLowerCase();
            const labelLower = String(field.label || "").toLowerCase();
            const fieldType = String(field.type || "").toLowerCase();
            const validatorType = String(field.validator || "").toLowerCase();

            const isEmailField =
              fieldType === "email" ||
              validatorType === "email" ||
              fieldIdLower === "email" ||
              fieldIdLower === "applicantemail" ||
              labelLower.includes("email");

            const isUrlField =
              fieldType === "url" ||
              validatorType === "url" ||
              fieldIdLower.includes("url") ||
              fieldIdLower.includes("website") ||
              labelLower.includes("website") ||
              labelLower.includes("url") ||
              labelLower.includes("link");

            const isPhoneField =
              fieldType === "phone" ||
              validatorType === "phone" ||
              fieldIdLower.includes("phone") ||
              fieldIdLower.includes("mobile") ||
              labelLower.includes("phone") ||
              labelLower.includes("mobile");

            const isNumberField =
              fieldType === "number" ||
              validatorType === "number";

            const isSingleCheckbox =
              fieldType === "checkbox" && (!field.options || field.options.length === 0);

            const isCheckboxGroup =
              fieldType === "checkbox" && Array.isArray(field.options) && field.options.length > 0;

            const isSwitchField =
              fieldType === "switch" ||
              fieldType === "boolean" ||
              fieldType === "toggle";

            const isFileField = fieldType === "file";

            // 1. Required Check
            if (field.required) {
              if (isSingleCheckbox) {
                rules.push({
                  validator: (_, value) => {
                    if (value !== true) {
                      return Promise.reject(new Error(`Please check ${field.label || "this checkbox"} to proceed`));
                    }
                    return Promise.resolve();
                  },
                });
              } else if (isSwitchField) {
                rules.push({
                  validator: (_, value) => {
                    if (value !== true) {
                      return Promise.reject(new Error(field.errorMessage || `${field.label || "This field"} is required`));
                    }
                    return Promise.resolve();
                  },
                });
              } else if (isCheckboxGroup) {
                rules.push({
                  validator: (_, value) => {
                    if (!Array.isArray(value) || value.length === 0) {
                      return Promise.reject(new Error(`Please select at least one option for ${field.label || "this field"}`));
                    }
                    return Promise.resolve();
                  },
                });
              } else if (isFileField) {
                rules.push({
                  validator: (_, value) => {
                    const hasFile = Array.isArray(value) ? value.length > 0 : Boolean(value);
                    if (!hasFile) {
                      return Promise.reject(new Error(`Please upload a file for ${field.label || "this field"}`));
                    }
                    return Promise.resolve();
                  },
                });
              } else if (isNumberField) {
                rules.push({
                  validator: (_, value) => {
                    if (value === undefined || value === null || value === "") {
                      return Promise.reject(new Error(`${field.label || "This field"} is required`));
                    }
                    return Promise.resolve();
                  },
                });
              } else {
                rules.push({
                  required: true,
                  whitespace: true,
                  message: `${field.label || "This field"} is required`,
                });
              }
            }

            // 2. Strict RFC Email Validation
            if (isEmailField) {
              rules.push({
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  const trimmed = String(value).trim();
                  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
                  if (!emailRegex.test(trimmed)) {
                    return Promise.reject(new Error("Please enter a valid email address (e.g. name@example.com)"));
                  }
                  return Promise.resolve();
                },
              });
            }

            // 3. Strict URL Validation
            if (isUrlField) {
              rules.push({
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  const trimmed = String(value).trim();
                  const urlRegex = /^(https?:\/\/)?(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{2,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/i;
                  if (!urlRegex.test(trimmed)) {
                    return Promise.reject(new Error("Please enter a valid URL (e.g. https://example.com)"));
                  }
                  return Promise.resolve();
                },
              });
            }

            // 4. Strict Phone Validation
            if (isPhoneField) {
              rules.push({
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  const trimmed = String(value).trim();
                  if (!/^\+?[0-9\s\-()]{7,20}$/.test(trimmed)) {
                    return Promise.reject(new Error("Please enter a valid phone number (digits and optional + only)"));
                  }
                  const digitsOnly = trimmed.replace(/\D/g, "");
                  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
                    return Promise.reject(new Error("Phone number must contain between 7 and 15 digits"));
                  }
                  return Promise.resolve();
                },
              });
            }

            // 5. Number Validation
            if (isNumberField) {
              rules.push({
                validator: (_, value) => {
                  if (value === undefined || value === null || value === "") return Promise.resolve();
                  const num = Number(value);
                  if (isNaN(num)) {
                    return Promise.reject(new Error("Please enter a valid number"));
                  }
                  if (field.min !== undefined && field.min !== null && field.min !== "" && num < Number(field.min)) {
                    return Promise.reject(new Error(`Minimum value is ${field.min}`));
                  }
                  if (field.max !== undefined && field.max !== null && field.max !== "" && num > Number(field.max)) {
                    return Promise.reject(new Error(`Maximum value is ${field.max}`));
                  }
                  return Promise.resolve();
                },
              });
            }

            // 6. Alphanumeric / Text-only Validators
            if (validatorType === "alphanumeric") {
              rules.push({
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  if (!/^[a-zA-Z0-9\s.,'’"()_-]+$/.test(String(value).trim())) {
                    return Promise.reject(new Error("Only letters, numbers, and basic punctuation allowed"));
                  }
                  return Promise.resolve();
                },
              });
            } else if (validatorType === "text" || validatorType === "alpha") {
              rules.push({
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  if (!/^[a-zA-Z\s.,'’"-]+$/.test(String(value).trim())) {
                    return Promise.reject(new Error("Only letters and spaces allowed"));
                  }
                  return Promise.resolve();
                },
              });
            }

            // 7. Character Length Limits
            if (field.minLength) {
              rules.push({
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  if (String(value).trim().length < Number(field.minLength)) {
                    return Promise.reject(new Error(`Minimum ${field.minLength} characters required`));
                  }
                  return Promise.resolve();
                },
              });
            }
            if (field.maxLength) {
              rules.push({
                max: Number(field.maxLength),
                message: `Maximum ${field.maxLength} characters allowed`,
              });
            }

            // 8. Word Count Limits
            if (field.maxWords) {
              rules.push({
                validator: (_, value) => {
                  if (!value) return Promise.resolve();
                  const words = String(value).trim().split(/\s+/).filter(Boolean);
                  if (words.length > Number(field.maxWords)) {
                    return Promise.reject(
                      new Error(`Maximum ${field.maxWords} words allowed (currently ${words.length})`)
                    );
                  }
                  return Promise.resolve();
                },
              });
            }

            // 9. File validations
            if (isFileField) {
              if (field.fileTypes && field.fileTypes.length > 0) {
                rules.push({
                  validator: (_, value) => {
                    if (Array.isArray(value) && value.length > 0) {
                      const allowedExts = field.fileTypes.map((ext) => ext.toLowerCase().replace(/^\./, ""));
                      for (const f of value) {
                        const fileName = f.name || "";
                        const ext = fileName.split(".").pop()?.toLowerCase();
                        if (ext && !allowedExts.includes(ext)) {
                          return Promise.reject(new Error(`Only allowed file types: ${field.fileTypes.join(", ")}`));
                        }
                      }
                    }
                    return Promise.resolve();
                  },
                });
              }

              if (field.maxFileSize || field.maxSize) {
                const maxMb = Number(field.maxFileSize || field.maxSize);
                rules.push({
                  validator: (_, value) => {
                    if (Array.isArray(value) && value.length > 0) {
                      for (const f of value) {
                        const sizeBytes = f.size || f.originFileObj?.size;
                        if (sizeBytes && sizeBytes > maxMb * 1024 * 1024) {
                          return Promise.reject(new Error(`File size must not exceed ${maxMb} MB`));
                        }
                      }
                    }
                    return Promise.resolve();
                  },
                });
              }
            }

            return rules;
          };

          const renderField = (field) => (
            <Form.Item
              noStyle
              shouldUpdate={(prev, curr) => {
                if (field.reactions && field.reactions.when) {
                  return prev[field.reactions.when] !== curr[field.reactions.when];
                }
                return false;
              }}
              key={field.id}
            >
              {({ getFieldValue }) => {
                let isVisible = true;
                if (field.reactions && field.reactions.when) {
                  const dependentValue = getFieldValue(field.reactions.when);
                  const targetValue = field.reactions.is;
                  const action = field.reactions.action || "show";
                  const isMatch = String(dependentValue) === String(targetValue);
                  if (action === "show") isVisible = isMatch;
                  else if (action === "hide") isVisible = !isMatch;
                }

                if (!isVisible) return null;

                return (
                  <Form.Item
                    label={
                      field.type === "checkbox" && !(field.options && field.options.length > 0) ? null : (
                        <span className="preview-field-label">
                          {field.label}
                        </span>
                      )
                    }
                    name={field.id}
                    valuePropName={
                      field.type === "file"
                        ? "fileList"
                        : (field.type === "checkbox" && !(field.options && field.options.length > 0)) ||
                          field.type === "boolean" ||
                          field.type === "switch" ||
                          field.type === "toggle"
                        ? "checked"
                        : "value"
                    }
                    getValueFromEvent={
                      field.type === "file"
                        ? (e) => (Array.isArray(e) ? e : e && e.fileList)
                        : undefined
                    }
                    rules={buildValidationRules(field)}
                    className="preview-field-container"
                  >
                    {renderFieldInput(field)}
                  </Form.Item>
                );
              }}
            </Form.Item>
          );

          if (showMultiStep) {
            if (activeStepData.items.length === 0) {
              return (
                <div className="preview-empty-state">
                  No fields added to this step yet.
                </div>
              );
            }
            return activeStepData.items.map(renderField);
          }

          // Non-multistep (Single page layout with optional group sections)
          if (fields.length === 0) {
             return (
              <div className="preview-empty-state">
                No fields added to this form yet.
              </div>
            );
          }

          return stepSections.map((section, idx) => (
            <div key={idx} className="preview-section form-single-step-section">
              {(section.hasExplicitName || (hasGroupSections && stepSections.length > 1)) && (
                <div className="preview-section-title form-section-title">
                  {section.heading}
                </div>
              )}
              {section.items.map(renderField)}
            </div>
          ));
        })()}

        {/* Action Buttons Footer */}
        {showMultiStep ? (
          <div className="preview-footer-multi">
            <Button
              type="primary"
              onClick={handleNextStep}
              className={currentStep < totalSteps - 1 ? "next-btn" : "next-btn submit-btn"}
            >
              {currentStep < totalSteps - 1 ? "Save & Next" : "Submit Form"}
            </Button>

            {currentStep > 0 && (
              <div className="preview-back-nav">
                <Button
                  type="link"
                  onClick={handlePrevStep}
                  icon={<ArrowLeftOutlined />}
                  className="back-btn"
                >
                  Back to Previous Step
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="preview-footer-single">
            <Button
              type="primary"
              onClick={() => form.submit()}
              className="submit-btn"
            >
              Submit Form
            </Button>
          </div>
        )}
      </Form>
    </div>
  );
};

export default GlobalFormRenderer;
