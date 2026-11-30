import React from "react";
import {
  Form,
  Input,
  InputNumber,
  Switch,
  DatePicker,
  Upload,
  Checkbox,
  Tag,
  Spin,
  Select,
  Radio,
  Space,
} from "antd";
import {
  LockOutlined,
  PaperClipOutlined,
  DeleteOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import {
  checkIsEmailField,
  checkIsFirstNameField,
  checkIsLastNameField,
  isFieldVisible,
  buildPreviewValidationRules,
} from "./globalFormPreviewUtils";

const { Dragger } = Upload;

const GlobalFormFieldPreviewRenderer = ({
  fields = [],
  isPrivate = false,
  loggedInEmail = "",
  storedUser = null,
  form,
  uploadedFiles = {},
  uploadingFiles = {},
  onFileUpload,
  onRemoveFile,
}) => {
  const renderFieldInput = (field) => {
    const isEmail = checkIsEmailField(field);

    if (isPrivate && isEmail) {
      const displayEmail = loggedInEmail || storedUser?.email || "user@example.com";
      return (
        <div className="autofilled-email-wrapper">
          <Input
            placeholder="Your verified account email"
            className="field-input field-input-disabled-email"
            type="email"
            value={displayEmail}
            disabled={true}
            prefix={<LockOutlined style={{ color: "#94a3b8", marginRight: 6 }} />}
          />
        </div>
      );
    }

    const fieldType = String(field.type || "").toLowerCase().trim();
    const validatorType = String(field.validationType || field.validator || "").toLowerCase().trim();
    const fieldIdLower = String(field.id || "").toLowerCase().trim();
    const labelLower = String(field.label || "").toLowerCase().trim();

    const isNumeric =
      fieldType === "number" ||
      fieldType === "numeric" ||
      fieldType === "integer" ||
      fieldType === "float" ||
      fieldType === "decimal" ||
      validatorType === "number";

    const isPhone =
      fieldType === "phone" ||
      fieldType === "tel" ||
      validatorType === "phone" ||
      fieldIdLower.includes("phone") ||
      fieldIdLower.includes("mobile") ||
      labelLower.includes("phone") ||
      labelLower.includes("mobile");

    const commonProps = {
      placeholder: field.placeholder || "",
      className: `field-input ${
        fieldType === "textarea" || fieldType === "long-text" ? "field-textarea" : ""
      }`,
    };

    const wordLimitNote = field.maxWords ? (
      <div className="field-help-text">
        Word limit: max {field.maxWords} words
      </div>
    ) : null;

    if (isNumeric) {
      return (
        <>
          <InputNumber
            {...commonProps}
            min={field.min !== undefined && field.min !== null && field.min !== "" ? Number(field.min) : undefined}
            max={field.max !== undefined && field.max !== null && field.max !== "" ? Number(field.max) : undefined}
            className="field-input-number"
            style={{ width: "100%" }}
          />
          {wordLimitNote}
        </>
      );
    }

    if (isPhone) {
      return (
        <>
          <Input
            {...commonProps}
            type="tel"
            maxLength={field.maxLength || 20}
            showCount={Boolean(field.maxLength)}
          />
          {wordLimitNote}
        </>
      );
    }

    switch (fieldType) {
      case "text":
      case "email":
      case "url":
      case "alphanumeric":
        return (
          <>
            <Input
              {...commonProps}
              type={fieldType === "email" ? "email" : fieldType === "url" ? "url" : "text"}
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
              rows={4}
              {...commonProps}
              maxLength={field.maxLength}
              showCount={Boolean(field.maxLength)}
            />
            {wordLimitNote}
          </>
        );
      case "boolean":
      case "switch":
      case "toggle":
        return <Switch className="field-switch" />;
      case "checkbox":
        if (field.options && field.options.length > 0) {
          return (
            <Checkbox.Group className="field-checkbox-group">
              <Space direction="vertical" style={{ width: "100%" }}>
                {field.options.map((opt) => (
                  <Checkbox key={opt.value} value={opt.value} className="field-checkbox">
                    {opt.label || opt.value}
                  </Checkbox>
                ))}
              </Space>
            </Checkbox.Group>
          );
        }
        return <Checkbox className="field-checkbox">{field.label}</Checkbox>;
      case "radio":
        return (
          <Radio.Group className="field-radio-group">
            <Space direction="vertical" style={{ width: "100%" }}>
              {(field.options || []).map((opt) => (
                <Radio key={opt.value} value={opt.value} className="field-radio">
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
            className="field-select"
            placeholder={field.placeholder || "Select an option"}
            allowClear
            options={(field.options || []).map((opt) => ({
              value: opt.value,
              label: opt.label || opt.value,
            }))}
          />
        );
      case "date":
        return <DatePicker {...commonProps} className="field-date-picker" />;
      case "file": {
        const isUploading = Boolean(uploadingFiles[field.id]);
        const currentValue = form?.getFieldValue(field.id);
        const fileInfo =
          uploadedFiles[field.id] ||
          (typeof currentValue === "string" && currentValue.startsWith("http")
            ? {
                name: currentValue.split("/").pop()?.replace(/^\d+_/, "") || "Uploaded Document",
                url: currentValue,
              }
            : null);

        if (fileInfo?.url) {
          return (
            <div className="uploaded-file-card">
              <div className="file-card-info">
                <PaperClipOutlined className="file-card-icon" />
                <span className="file-card-name" title={fileInfo.name}>
                  {fileInfo.name}
                </span>
                <Tag color="success" style={{ borderRadius: 4, margin: 0, padding: "0 6px", fontSize: "11px" }}>
                  Uploaded
                </Tag>
              </div>
              <div className="file-card-actions">
                <a
                  href={fileInfo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="view-file-link"
                >
                  View
                </a>
                <button
                  type="button"
                  className="remove-file-btn"
                  onClick={() => onRemoveFile && onRemoveFile(field.id)}
                  title="Remove file"
                >
                  <DeleteOutlined />
                </button>
              </div>
            </div>
          );
        }

        return (
          <div className="form-file-dragger-container">
            <Dragger
              name="file"
              accept={field.fileTypes?.map((t) => "." + t.replace(/^\./, "")).join(",")}
              beforeUpload={(file) => {
                if (onFileUpload) {
                  onFileUpload(field, file);
                }
                return false;
              }}
              showUploadList={false}
              multiple={false}
              maxCount={1}
              disabled={isUploading}
              className="form-file-dragger"
            >
              {isUploading ? (
                <div style={{ padding: "20px 0", textAlign: "center" }}>
                  <Spin size="default" />
                </div>
              ) : (
                <div style={{ padding: "16px 0", textAlign: "center" }}>
                  <p className="ant-upload-drag-icon" style={{ marginBottom: 8 }}>
                    <InboxOutlined style={{ fontSize: 32, color: "#E81A97" }} />
                  </p>
                  <p className="ant-upload-text">
                    Click or drag file to this area to upload
                  </p>
                  <p className="ant-upload-hint">
                    {field.fileTypes && field.fileTypes.length > 0
                      ? `Supported formats: ${field.fileTypes.map((t) => t.toUpperCase()).join(", ")}`
                      : "Supported formats: PDF, DOCX, JPEG, PNG, WEBP"}
                    {field.maxFileSize || field.maxSize ? ` (Max: ${field.maxFileSize || field.maxSize} MB)` : ""}
                  </p>
                </div>
              )}
            </Dragger>
          </div>
        );
      }
      default:
        return <Input {...commonProps} />;
    }
  };

  const renderField = (field) => {
    const isSwitchField = field.type === "boolean" || field.type === "switch" || field.type === "toggle";

    const content = (
      <Form.Item
        preserve={true}
        label={
          field.type === "checkbox" && !(field.options && field.options.length > 0) ? null : (
            <span className="form-field-label">{field.label || "Untitled Field"}</span>
          )
        }
        name={field.id}
        initialValue={
          isSwitchField
            ? (field.defaultValue !== undefined ? Boolean(field.defaultValue) : false)
            : undefined
        }
        required={Boolean(field.required) && !Boolean(field.isSplitFromName || field.isDefaultFirstName || field.isDefaultLastName)}
        valuePropName={
          (field.type === "checkbox" && (!field.options || field.options.length === 0)) ||
          isSwitchField
            ? "checked"
            : "value"
        }
        rules={buildPreviewValidationRules(field)}
        style={{ marginBottom: 20 }}
      >
        {renderFieldInput(field)}
      </Form.Item>
    );

    if (field.reactions && field.reactions.when) {
      return (
        <Form.Item
          noStyle
          preserve={true}
          shouldUpdate={(prev, curr) => prev[field.reactions.when] !== curr[field.reactions.when]}
          key={field.id}
        >
          {({ getFieldValue }) => {
            const isVisible = isFieldVisible(field, { [field.reactions?.when]: getFieldValue(field.reactions?.when) });
            if (!isVisible) return null;
            return content;
          }}
        </Form.Item>
      );
    }

    return <React.Fragment key={field.id}>{content}</React.Fragment>;
  };

  const elements = [];
  let skipNext = false;

  for (let i = 0; i < fields.length; i++) {
    if (skipNext) {
      skipNext = false;
      continue;
    }

    const field = fields[i];
    const nextField = fields[i + 1];

    const isFirstAndLast =
      nextField &&
      ((checkIsFirstNameField(field) && checkIsLastNameField(nextField)) ||
        (checkIsLastNameField(field) && checkIsFirstNameField(nextField)));

    if (isFirstAndLast) {
      const leftField = checkIsFirstNameField(field) ? field : nextField;
      const rightField = checkIsLastNameField(field) ? field : nextField;

      elements.push(
        <div className="name-fields-row" key={`name_row_${leftField.id}_${rightField.id}`}>
          <div className="name-field-col">{renderField(leftField)}</div>
          <div className="name-field-col">{renderField(rightField)}</div>
        </div>
      );
      skipNext = true;
    } else {
      elements.push(renderField(field));
    }
  }

  return <>{elements}</>;
};

export default GlobalFormFieldPreviewRenderer;
