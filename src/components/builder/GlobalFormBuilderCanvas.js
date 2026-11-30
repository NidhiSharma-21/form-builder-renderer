import React, { useRef, useState } from "react";
import "../../styles/GlobalForms.scss";
import {
  Form,
  Input,
  InputNumber,
  Switch,
  Upload,
  Button,
  Tooltip,
  Checkbox,
  DatePicker,
  Dropdown,
} from "antd";
import {
  UploadOutlined,
  DeleteOutlined,
  DragOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  SwapOutlined,
  HolderOutlined,
  VerticalAlignTopOutlined,
  VerticalAlignBottomOutlined,
} from "@ant-design/icons";
import { isFieldLabelMissing } from "./formBuilderUtils";

export const renderFieldInput = (field, interactive = false) => {
  const placeholderText = field.placeholder || "";
  const commonProps = {
    placeholder: placeholderText,
    readOnly: !interactive,
    className: "w-100",
    style: !interactive
      ? { pointerEvents: "none", cursor: "pointer", backgroundColor: "#fff" }
      : undefined,
  };

  const wordLimitNote = field.maxWords ? (
    <div className="cic-word-limit-text">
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
      return (
        <InputNumber
          {...commonProps}
          placeholder={placeholderText || "Enter number"}
        />
      );
    case "boolean":
    case "switch":
    case "toggle":
      return <Switch checked={field.required} disabled={!interactive} />;
    case "checkbox":
      if (field.options && field.options.length > 0) {
        return (
          <div className="cic-radio-preview-row">
            {field.options.map((opt, idx) => (
              <div key={opt?.value || idx}>
                <Checkbox disabled={!interactive}>{opt?.label || "Option"}</Checkbox>
              </div>
            ))}
          </div>
        );
      }
      return <Checkbox disabled={!interactive} />;
    case "radio":
      return (
        <div className="cic-radio-preview-row">
          {(field.options || []).map((opt, idx) => (
            <div key={opt?.value || idx}>
              <input
                type="radio"
                disabled={!interactive}
                name={field.id}
              />{" "}
              {opt?.label || "Option"}
            </div>
          ))}
        </div>
      );
    case "select":
      return (
        <div
          className="cic-select-preview-box"
          style={{
            color: placeholderText ? "#334155" : "#94a3b8",
            fontSize: "14px",
            display: "flex",
            alignItems: "center",
          }}
        >
          {placeholderText || (field.options && field.options.length > 0 ? "Select..." : "Dropdown")}
        </div>
      );
    case "date":
      return (
        <DatePicker
          {...commonProps}
          placeholder={placeholderText || "Select date"}
        />
      );
    case "file":
      return (
        <Upload disabled={!interactive}>
          <Button icon={<UploadOutlined />}>
            {placeholderText || "Click to Upload"}
            {field.fileTypes &&
              field.fileTypes.length > 0 &&
              ` (${field.fileTypes.join(", ")})`}
          </Button>
        </Upload>
      );
    default:
      return (
        <Input
          {...commonProps}
          placeholder={placeholderText || `Enter ${field.label || field.type}`}
        />
      );
  }
};

const GlobalFormBuilderCanvas = ({
  fields,
  selectedId,
  onSelectField,
  onRemoveField,
  onGroupTitleChange,
  onMoveSection,
  onMoveSectionTo,
  onSwapSections,
  onCanvasDrop,
  onCanvasDragOver,
  onFieldDragStart,
  onFieldDragEnter,
  onFieldDragEnd,
  saveAttempted = false,
  // published form (non super admin): view only, no drag & drop, reorder, rename or delete
  readOnly = false,
}) => {
  const dragSectionItem = useRef(null);
  const dragOverSectionItem = useRef(null);
  const [dragOverSectionIdx, setDragOverSectionIdx] = useState(null);
  const [dragOverFieldIdx, setDragOverFieldIdx] = useState(null);

  // Compute grouped sections
  const groupedSections = [];
  let currentGroup = null;
  fields.forEach((field, index) => {
    const groupName = (field.group || "").trim();
    if (currentGroup && currentGroup.group === groupName) {
      currentGroup.items.push({ field, index });
    } else {
      currentGroup = {
        group: groupName,
        items: [{ field, index }],
      };
      groupedSections.push(currentGroup);
    }
  });

  // Calculate 1-based display numbers for named sections only
  let namedSectionCount = 0;
  const sectionDisplayNumbers = groupedSections.map((sec) => {
    if (sec.group && sec.group.trim()) {
      namedSectionCount += 1;
      return namedSectionCount;
    }
    return null;
  });

  const onSectionDragStart = (e, index) => {
    e.stopPropagation();
    if (readOnly) {
      e.preventDefault();
      return;
    }
    dragSectionItem.current = index;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("drag-type", "section");
  };

  const onSectionDragEnter = (e, index) => {
    // Only intercept when dragging a section
    if (dragSectionItem.current !== null) {
      e.stopPropagation();
      dragOverSectionItem.current = index;
    }
  };

  const onSectionDragEnd = (e) => {
    e.stopPropagation();
    if (
      dragSectionItem.current !== null &&
      dragOverSectionItem.current !== null &&
      dragSectionItem.current !== dragOverSectionItem.current
    ) {
      if (onMoveSectionTo) {
        onMoveSectionTo(dragSectionItem.current, dragOverSectionItem.current);
      }
    }
    dragSectionItem.current = null;
    dragOverSectionItem.current = null;
    setDragOverSectionIdx(null);
  };

  const handleSectionDragOver = (e, sectionIdx) => {
    e.preventDefault();
    if (dragSectionItem.current === null && dragOverSectionIdx !== sectionIdx) {
      setDragOverSectionIdx(sectionIdx);
    }
  };

  const handleSectionDragLeave = (e, sectionIdx) => {
    if (dragOverSectionIdx === sectionIdx) {
      setDragOverSectionIdx(null);
    }
  };

  const handleSectionDrop = (e, section, sectionIdx) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSectionIdx(null);
    setDragOverFieldIdx(null);

    if (dragSectionItem.current !== null) {
      if (onMoveSectionTo && dragSectionItem.current !== sectionIdx) {
        onMoveSectionTo(dragSectionItem.current, sectionIdx);
      }
      dragSectionItem.current = null;
      dragOverSectionItem.current = null;
      return;
    }

    const lastItem =
      section.items && section.items.length > 0
        ? section.items[section.items.length - 1]
        : null;
    const targetIdx = lastItem ? lastItem.index + 1 : fields.length;

    if (onCanvasDrop) {
      onCanvasDrop(e, section.group, targetIdx);
    }
  };

  const handleFieldDrop = (e, fieldIndex, groupName) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSectionIdx(null);
    setDragOverFieldIdx(null);
    if (onCanvasDrop) {
      onCanvasDrop(e, groupName, fieldIndex);
    }
  };

  const getSwapMenuItems = (currentIdx) => {
    const items = [];

    groupedSections.forEach((s, idx) => {
      if (idx !== currentIdx && s.group && s.group.trim()) {
        const sNum = sectionDisplayNumbers[idx];
        items.push({
          key: `swap-${idx}`,
          icon: <SwapOutlined />,
          label: `Swap with Section ${sNum}: ${s.group}`,
          onClick: () => {
            if (onSwapSections) onSwapSections(currentIdx, idx);
          },
        });
      }
    });

    if (items.length > 0) {
      items.push({ type: "divider" });
    }

    if (currentIdx > 0) {
      items.push({
        key: "move-top",
        icon: <VerticalAlignTopOutlined />,
        label: "Move to Top",
        onClick: () => {
          if (onMoveSectionTo) onMoveSectionTo(currentIdx, 0);
        },
      });
    }

    if (currentIdx < groupedSections.length - 1) {
      items.push({
        key: "move-bottom",
        icon: <VerticalAlignBottomOutlined />,
        label: "Move to Bottom",
        onClick: () => {
          if (onMoveSectionTo)
            onMoveSectionTo(currentIdx, groupedSections.length - 1);
        },
      });
    }

    return items;
  };

  return (
    <div className="cic-panel-center">
      <div
        className="cic-canvas-area"
        onDrop={(e) => {
          setDragOverSectionIdx(null);
          setDragOverFieldIdx(null);
          if (onCanvasDrop) onCanvasDrop(e, "", fields.length);
        }}
        onDragOver={onCanvasDragOver}
      >
        {fields.length === 0 && (
          <div className="cic-empty-state">
            <p>Drag items from the left into this canvas</p>
          </div>
        )}
        <div className="cic-form-container">
          <Form layout="vertical">
            {groupedSections.map((section, sectionIdx) => {
              const isSectioned = Boolean(
                section.group && section.group.trim()
              );
              const sectionNumber = sectionDisplayNumbers[sectionIdx];
              return (
                <div
                  key={`section-${sectionIdx}-${section.group || "unsectioned"}`}
                  className={`${isSectioned ? "cic-section-block" : ""} ${
                    dragOverSectionIdx === sectionIdx ? "drag-over-section" : ""
                  }`}
                  onDragEnter={(e) => onSectionDragEnter(e, sectionIdx)}
                  onDragOver={(e) => handleSectionDragOver(e, sectionIdx)}
                  onDragLeave={(e) => handleSectionDragLeave(e, sectionIdx)}
                  onDrop={(e) => handleSectionDrop(e, section, sectionIdx)}
                >
                  {isSectioned && (
                    <div className="cic-section-header-row">
                      <div className="cic-section-header-left">
                        <span
                          className="cic-section-drag-handle"
                          title={readOnly ? "Published form is locked" : "Drag to reposition section"}
                          draggable={!readOnly}
                          style={readOnly ? { cursor: "not-allowed", opacity: 0.4 } : undefined}
                          onDragStart={(e) => onSectionDragStart(e, sectionIdx)}
                          onDragEnd={onSectionDragEnd}
                        >
                          <HolderOutlined className="drag-handle-icon" />
                        </span>
                        <span className="cic-section-badge">
                          Section {sectionNumber}
                        </span>
                        <Input
                          value={section.group}
                          placeholder={`Section ${sectionNumber} Title`}
                          onChange={(e) => {
                            onGroupTitleChange(section.group, e.target.value);
                          }}
                          variant="borderless"
                          readOnly={readOnly}
                          className="cic-section-title-field"
                        />
                      </div>

                      <div className="cic-section-header-actions">
                        <Tooltip
                          title={
                            sectionIdx === 0
                              ? "Already at top"
                              : "Move section up"
                          }
                        >
                          <Button
                            size="small"
                            icon={<ArrowUpOutlined />}
                            disabled={readOnly || sectionIdx === 0}
                            onClick={() => {
                              if (onMoveSection) onMoveSection(sectionIdx, "up");
                            }}
                            className="cic-section-action-btn"
                          />
                        </Tooltip>
                        <Tooltip
                          title={
                            sectionIdx === groupedSections.length - 1
                              ? "Already at bottom"
                              : "Move section down"
                          }
                        >
                          <Button
                            size="small"
                            icon={<ArrowDownOutlined />}
                            disabled={
                              readOnly || sectionIdx === groupedSections.length - 1
                            }
                            onClick={() => {
                              if (onMoveSection)
                                onMoveSection(sectionIdx, "down");
                            }}
                            className="cic-section-action-btn"
                          />
                        </Tooltip>
                        {namedSectionCount > 1 && !readOnly && (
                          <Dropdown
                            menu={{
                              items: getSwapMenuItems(sectionIdx),
                            }}
                            trigger={["click"]}
                            placement="bottomRight"
                          >
                            <Button
                              size="small"
                              icon={<SwapOutlined />}
                              className="cic-section-action-btn cic-section-swap-btn"
                            >
                              Swap
                            </Button>
                          </Dropdown>
                        )}
                      </div>
                    </div>
                  )}
                {section.items.map(({ field, index }) => {
                  const isSelected = selectedId === field.id;
                  const isMissing = isFieldLabelMissing(field);
                  const showValidationError = saveAttempted && isMissing;
                  return (
                    <div
                      key={field.id}
                      className={`cic-field-wrapper cic-field-card-item ${
                        isSelected ? "selected" : ""
                      } ${dragOverFieldIdx === index ? "drag-over-field" : ""}`}
                      onClick={() => onSelectField(field.id)}
                      draggable={!readOnly}
                      onDragStart={(e) => {
                        e.stopPropagation();
                        if (readOnly) {
                          e.preventDefault();
                          return;
                        }
                        onFieldDragStart(e, index);
                      }}
                      onDragEnter={(e) => {
                        e.stopPropagation();
                        setDragOverFieldIdx(index);
                        onFieldDragEnter(e, index);
                      }}
                      onDragLeave={() => {
                        if (dragOverFieldIdx === index) setDragOverFieldIdx(null);
                      }}
                      onDragEnd={(e) => {
                        e.stopPropagation();
                        setDragOverFieldIdx(null);
                        onFieldDragEnd(e);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={(e) => handleFieldDrop(e, index, section.group)}
                    >
                      {isSelected && (
                        <div className="cic-field-actions">
                          <div className="cic-action-tag">
                            <DragOutlined className="drag-icon" />
                            {field.type}
                          </div>
                          {!readOnly && (
                            <Tooltip title="Delete">
                              <span
                                className="cic-action-btn delete"
                                onClick={(e) => onRemoveField(e, field.id)}
                              >
                                <DeleteOutlined />
                              </span>
                            </Tooltip>
                          )}
                        </div>
                      )}

                      <Form.Item
                        label={
                          field.label && field.label.trim()
                            ? field.label
                            : `${field.type.charAt(0).toUpperCase() + field.type.slice(1)} Field`
                        }
                        required={field.required}
                        validateStatus={showValidationError ? "error" : ""}
                        help={
                          showValidationError
                            ? "Field title/label is required"
                            : undefined
                        }
                        className="cic-preview-form-item"
                      >
                        {renderFieldInput(field)}
                      </Form.Item>
                    </div>
                  );
                })}
              </div>
            );
          })}
          </Form>
        </div>
      </div>
    </div>
  );
};

export default GlobalFormBuilderCanvas;
