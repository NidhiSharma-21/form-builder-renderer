import React from "react";
import dayjs from "dayjs";
import { message } from "antd";
import {
  FontSizeOutlined,
  NumberOutlined,
  UploadOutlined,
  BorderOutlined,
  AlignLeftOutlined,
  LinkOutlined,
  CheckCircleOutlined,
  DownSquareOutlined,
  CalendarOutlined,
} from "@ant-design/icons";

import globalGenerateSchema from "./globalGenerateSchema";
import fetchData from "../../utilities/commonUtilities";
import { urlsForms } from "../../constants/urlsForms";

export { globalGenerateSchema };

export const ICON_MAP = {
  text: <FontSizeOutlined className="toolbox-field-icon" />,
  textarea: <AlignLeftOutlined className="toolbox-field-icon" />,
  number: <NumberOutlined className="toolbox-field-icon" />,
  boolean: <BorderOutlined className="toolbox-field-icon" />,
  file: <UploadOutlined className="toolbox-field-icon" />,
  checkbox: <BorderOutlined className="toolbox-field-icon" />,
  radio: <CheckCircleOutlined className="toolbox-field-icon" />,
  select: <DownSquareOutlined className="toolbox-field-icon" />,
  date: <CalendarOutlined className="toolbox-field-icon" />,
  url: <LinkOutlined className="toolbox-field-icon" />,
};

// Helper to group fields sequentially by section name
export const getSectionsList = (fieldList) => {
  const grouped = [];
  let current = null;
  (fieldList || []).forEach((field) => {
    const gName = field.group || "";
    if (current && current.group === gName) {
      current.items.push(field);
    } else {
      current = { group: gName, items: [field] };
      grouped.push(current);
    }
  });
  return grouped;
};

// Helper to check if a field is missing a custom, valid label
export const isFieldLabelMissing = (field) => {
  if (!field) return true;
  const rawLabel = field.label;
  if (!rawLabel || typeof rawLabel !== "string") return true;
  const cleanLabel = rawLabel.trim().toLowerCase();
  if (!cleanLabel) return true;
  if (cleanLabel === "untitled" || cleanLabel === "untitled field") return true;
  const defaultTypeName = field.type ? `${field.type} field`.toLowerCase() : "";
  if (defaultTypeName && cleanLabel === defaultTypeName) return true;
  return false;
};

// Canonical unwrapper for form records from API responses or cached payloads
export const extractFormRecord = (res, targetId) => {
  if (!res) return null;
  if (res.formStructure || res.fields || (res.title && (res.formId || res._id))) {
    return res;
  }
  const data = res?.response?.data || res?.data || res;
  if (!data) return null;

  if (data.result && typeof data.result === "object") {
    return data.result;
  }
  if (data.formDetails && typeof data.formDetails === "object") {
    return data.formDetails;
  }
  if (data.form && typeof data.form === "object") {
    return data.form;
  }

  // If data itself is the form record
  if (data.formStructure || (data.title && (data.formId || data._id))) {
    return data;
  }

  // If data.listData is an array
  const list = data.listData || (Array.isArray(data) ? data : null);
  if (Array.isArray(list) && list.length > 0) {
    if (targetId) {
      const match = list.find(
        (item) =>
          String(item.formId) === String(targetId) ||
          String(item._id) === String(targetId) ||
          String(item.id) === String(targetId) ||
          String(item.slug) === String(targetId) ||
          String(item.metadata?.slug) === String(targetId) ||
          (item.shareableUrl && item.shareableUrl.includes(targetId))
      );
      if (match) return match;
    }
    return list[0];
  }

  return null;
};


// Comprehensive Form Submission Validation covering all edge cases
export const validateForm = (
  formTitle,
  fields,
  messageApi,
  onInvalidField,
  actionName = "saving or publishing"
) => {
  const title = formTitle ? formTitle.trim() : "";
  if (!title || title.toLowerCase() === "untitled form") {
    const errorMsg = `Please provide a valid form title before ${actionName}.`;
    if (messageApi?.error) messageApi.error(errorMsg);
    else message.error(errorMsg);
    return false;
  }

  if (!fields || fields.length === 0) {
    const errorMsg = `Cannot ${
      actionName === "previewing" ? "preview" : "save or publish"
    } an empty form. Please add at least one field.`;
    if (messageApi?.error) messageApi.error(errorMsg);
    else message.error(errorMsg);
    return false;
  }

  // Strict field label validation: every field must have a meaningful title/label
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    if (isFieldLabelMissing(field)) {
      const typeName = field.type
        ? `${field.type.charAt(0).toUpperCase() + field.type.slice(1)} Field`
        : `Field #${i + 1}`;
      const errorMsg = `Field "${typeName}" (Field #${
        i + 1
      }) is missing a title/label. Every field must have a valid title/label before ${actionName}.`;
      if (messageApi?.error) {
        messageApi.error(errorMsg);
      } else {
        message.error(errorMsg);
      }
      if (onInvalidField) {
        onInvalidField(field.id);
      }
      return false;
    }
  }

  const labelMap = {};
  for (const field of fields) {
    const cleanLabel = field.label.trim().toLowerCase();
    if (labelMap[cleanLabel]) {
      const errorMsg = `Duplicate field label detected: "${field.label.trim()}". All field labels must be unique.`;
      if (messageApi?.error) messageApi.error(errorMsg);
      else message.error(errorMsg);
      if (onInvalidField) {
        onInvalidField(field.id);
      }
      return false;
    }
    labelMap[cleanLabel] = true;
  }

  for (const field of fields) {
    if (["select", "radio"].includes(field.type)) {
      if (!field.options || field.options.length < 2) {
        messageApi.error(
          `Field "${field.label}" (${field.type}) must have at least 2 options defined.`
        );
        return false;
      }
      const hasEmptyOption = field.options.some(
        (opt) =>
          !opt.label ||
          !String(opt.label).trim() ||
          opt.value === undefined ||
          opt.value === null ||
          !String(opt.value).trim()
      );
      if (hasEmptyOption) {
        messageApi.error(
          `Field "${field.label}" contains options with empty label or value.`
        );
        return false;
      }
      const optValueMap = {};
      for (const opt of field.options) {
        const valStr = String(opt.value).trim().toLowerCase();
        if (optValueMap[valStr]) {
          messageApi.error(
            `Field "${field.label}" contains duplicate option value: "${opt.value}".`
          );
          return false;
        }
        optValueMap[valStr] = true;
      }
    }
  }

  for (const field of fields) {
    if (field.reactions && field.reactions.when) {
      if (field.reactions.when === field.id) {
        messageApi.error(
          `Field "${field.label}" cannot depend on itself in conditional reactions.`
        );
        return false;
      }
      const targetExists = fields.some((f) => f.id === field.reactions.when);
      if (!targetExists) {
        messageApi.error(
          `Field "${field.label}" depends on a field that does not exist in the form.`
        );
        return false;
      }
      if (
        field.reactions.is === undefined ||
        field.reactions.is === null ||
        String(field.reactions.is).trim() === ""
      ) {
        messageApi.error(
          `Field "${field.label}" conditional reaction requires a valid condition value.`
        );
        return false;
      }
    }
  }

  // Section / Group Validation
  const fieldsWithSection = fields.filter(
    (f) => typeof f.group === "string" && f.group.trim().length > 0
  );
  const isSectionCreated = fieldsWithSection.length > 0;

  if (isSectionCreated) {
    const ungroupedField = fields.find((f) => !f.group || !f.group.trim());
    if (ungroupedField) {
      messageApi.error(
        `When sections are created, all fields must belong to a section. Field "${ungroupedField.label}" is not assigned to any section.`
      );
      return false;
    }

    const groupCountMap = {};
    fields.forEach((f) => {
      const gName = f.group.trim();
      groupCountMap[gName] = (groupCountMap[gName] || 0) + 1;
    });

    for (const [groupName, count] of Object.entries(groupCountMap)) {
      if (count < 1) {
        messageApi.error(`Section "${groupName}" must contain at least 1 field.`);
        return false;
      }
    }
  }

  return true;
};

// Clear form edit & duplicate storage, drafts, and preview data
export const clearFormStorage = (formId) => {
  sessionStorage.removeItem("duplicate_form_data");
  sessionStorage.removeItem("edit_form_data");
  sessionStorage.removeItem("create_form_draft");
  sessionStorage.removeItem("form_preview_data");
  localStorage.removeItem("create_form_draft");
  localStorage.removeItem("form_preview_data");
  if (formId) {
    sessionStorage.removeItem(`edit_form_draft_${formId}`);
    sessionStorage.removeItem(`form_preview_${formId}`);
    localStorage.removeItem(`edit_form_draft_${formId}`);
    localStorage.removeItem(`form_preview_${formId}`);
  }
};

// Snapshot generation for change detection
export const createFormSnapshot = (state) => {
  const {
    formTitle,
    formType,
    fields,
    selectedEvent,
    eventStartDate,
    eventEndDate,
    registrationStartDate,
    registrationEndDate,
    formClosingDate,
    accessibilityOption,
    invitedEmails,
    allowMultipleSubmissions,
    allowEditResponse,
    isMultiStep,
    slug,
    isEvaluation,
    evaluationConfig,
    isRegistrationEnabled,
    registrationConfig,
  } = state;

  return JSON.stringify({
    title: (formTitle || "").trim(),
    formType: formType || "",
    fields: (fields || []).map((f) => ({
      id: String(f.id),
      type: f.type,
      label: (f.label || "").trim(),
      required: Boolean(f.required),
      group: (f.group || "").trim(),
      placeholder: (f.placeholder || "").trim(),
      options: (f.options || []).map((o) => ({
        value: o?.value,
        label: o?.label,
      })),
      validator: f.validator || "",
      fileTypes: f.fileTypes || [],
      maxLength: f.maxLength || "",
      maxWords: f.maxWords || "",
      reactions: f.reactions
        ? {
            when: f.reactions.when,
            is: f.reactions.is,
            action: f.reactions.action,
          }
        : null,
    })),
    selectedEvent: selectedEvent || "",
    eventStartDate: eventStartDate
      ? dayjs(eventStartDate).format("YYYY-MM-DDTHH:mm")
      : null,
    eventEndDate: eventEndDate
      ? dayjs(eventEndDate).format("YYYY-MM-DDTHH:mm")
      : null,
    registrationStartDate: registrationStartDate
      ? dayjs(registrationStartDate).format("YYYY-MM-DDTHH:mm")
      : null,
    registrationEndDate: registrationEndDate
      ? dayjs(registrationEndDate).format("YYYY-MM-DDTHH:mm")
      : null,
    formClosingDate: formClosingDate
      ? dayjs(formClosingDate).format("YYYY-MM-DDTHH:mm")
      : null,
    accessibilityOption: accessibilityOption || "public",
    invitedEmails: (invitedEmails || []).slice().sort(),
    allowMultipleSubmissions: Boolean(allowMultipleSubmissions),
    allowEditResponse: allowEditResponse !== false,
    isMultiStep: Boolean(isMultiStep),
    slug: slug || "",
    isEvaluation: Boolean(isEvaluation),
    evaluationConfig: evaluationConfig || null,
    isRegistrationEnabled: Boolean(isRegistrationEnabled),
    registrationConfig: registrationConfig || null,
  });
};

// Resolves first non-null/non-empty value from candidates
const pickFirst = (...values) => values.find((v) => v !== undefined && v !== null && v !== "");

// Resolves first valid Dayjs object from candidates
const pickDate = (...dates) => {
  for (const d of dates) {
    if (d && dayjs(d).isValid()) return dayjs(d);
  }
  return null;
};

// Parses API or stored form response into builder state
export const parseFormDataForBuilder = (formData) => {
  if (!formData) return null;

  const result = {};
  const formId = pickFirst(formData.formId, formData.id, formData._id);
  if (formId) {
    result.formId = formId;
    result.id = formId;
  }

  const title = pickFirst(
    formData.title,
    formData.formTitle,
    formData.formName,
    formData.formInfo?.title,
    formData.formInfo?.formName
  );
  if (title) result.formTitle = title;
  if (formData.slug) result.slug = formData.slug;

  const relEvent = typeof formData.relationships?.eventId === "object" ? formData.relationships?.eventId : null;
  const resolvedEvId = pickFirst(
    formData.event?.eventId,
    formData.eventId,
    relEvent?.eventId,
    relEvent?._id,
    formData.relationships?.eventId,
    formData.selectedEvent
  );

  result.formType = pickFirst(
    formData.formInfo?.formType,
    formData.formType,
    formData.type,
    resolvedEvId ? "event" : "standalone"
  );

  if (result.formType === "standalone") {
    result.eventId = "";
    result.selectedEvent = "";
    result.selectedEventName = "";
  } else if (resolvedEvId || formData.selectedEvent) {
    result.eventId = resolvedEvId ?? "";
    result.selectedEvent = formData.selectedEvent ?? resolvedEvId ?? "";

    const rawEvName = pickFirst(
      formData.event?.name,
      formData.event?.title,
      formData.event?.eventInfo?.title,
      relEvent?.eventInfo?.title,
      relEvent?.title,
      relEvent?.name,
      formData.selectedEventName,
      formData.eventName,
      formData.eventInfo?.title,
      formData.relationships?.eventName,
      formData.metadata?.eventName
    ) ?? "";

    const isLikelyId = (str) => {
      if (!str || typeof str !== "string") return true;
      const s = str.trim();
      return /^[0-9a-f-]{36}$/i.test(s) || s.startsWith("evt_") || (resolvedEvId && s === String(resolvedEvId));
    };

    if (rawEvName && rawEvName !== "-" && rawEvName !== "General" && !isLikelyId(rawEvName)) {
      result.selectedEventName = rawEvName.trim();
    }
  }

  // Schedule dates from registration config, form schedule, metadata schedule, or event schedule
  const regConfig = pickFirst(
    formData.registrationConfig,
    formData.registration,
    formData.formDetails?.registrationConfig
  );
  const scheduleObj = pickFirst(
    regConfig?.configuration?.schedule,
    regConfig?.configuration,
    regConfig?.schedule,
    formData.schedule,
    formData.metadata?.schedule,
    formData.event?.schedule
  );

  const startD = pickFirst(
    regConfig?.configuration?.opensAt,
    regConfig?.opensAt,
    scheduleObj?.opensAt,
    scheduleObj?.startsAt,
    scheduleObj?.startDate,
    formData.event?.startsAt,
    formData.event?.startDate,
    formData.startDate
  );

  const endD = pickFirst(
    regConfig?.configuration?.closesAt,
    regConfig?.configuration?.deadline,
    regConfig?.closesAt,
    regConfig?.deadline,
    scheduleObj?.deadline,
    scheduleObj?.closesAt,
    scheduleObj?.endsAt,
    scheduleObj?.endDate,
    formData.event?.endsAt,
    formData.event?.endDate,
    formData.endDate
  );

  if (startD) result.registrationStartDate = pickDate(startD);
  if (endD) {
    result.registrationEndDate = pickDate(endD);
    result.formClosingDate = pickDate(endD);
  }

  const evStart = pickDate(
    formData.event?.schedule?.startsAt,
    formData.event?.startsAt,
    formData.event?.schedule?.startDate,
    formData.event?.startDate,
    formData.eventStartDate,
    formData.formType === "event" ? startD : null
  );
  if (evStart) result.eventStartDate = evStart;

  const evEnd = pickDate(
    formData.event?.schedule?.endsAt,
    formData.event?.endsAt,
    formData.event?.schedule?.deadline,
    formData.event?.schedule?.endDate,
    formData.event?.endDate,
    formData.eventEndDate,
    formData.formType === "event" ? endD : null
  );
  if (evEnd) result.eventEndDate = evEnd;

  // Accessibility & submission rules from form or registration config
  const acc = pickFirst(
    formData.accessibility,
    regConfig?.configuration?.accessibility,
    regConfig?.accessibility
  );
  if (acc) {
    result.accessibilityOption = typeof acc === "string" ? acc : acc.type || "public";
    if (Array.isArray(acc.invitedEmails)) {
      result.invitedEmails = acc.invitedEmails;
    }
  }

  if (formData.allowMultipleSubmissions !== undefined) {
    result.allowMultipleSubmissions = Boolean(formData.allowMultipleSubmissions);
  } else if (regConfig?.configuration?.allowMultipleSubmissions !== undefined) {
    result.allowMultipleSubmissions = Boolean(regConfig.configuration.allowMultipleSubmissions);
  }

  if (formData.allowEditResponse !== undefined) {
    result.allowEditResponse = Boolean(formData.allowEditResponse);
  } else if (regConfig?.configuration?.allowEditResponse !== undefined) {
    result.allowEditResponse = Boolean(regConfig.configuration.allowEditResponse);
  }

  result.isMultiStep = Boolean(
    formData.formStructure?.isMultiStep ?? formData.isMultiStep
  );

  const evalCfg = pickFirst(formData.evaluationConfig, formData.evaluation);
  result.evaluationConfig = evalCfg || null;
  result.isEvaluation = Boolean(
    formData.flags?.isEvaluationEnabled ??
    formData.isEvaluation ??
    formData.evaluation?.enabled ??
    formData.evaluationConfig?.enabled ??
    (evalCfg && (Array.isArray(evalCfg.criteria) || Array.isArray(evalCfg.stages))) ??
    false
  );

  result.isRegistrationEnabled = Boolean(
    formData.flags?.isRegistrationEnabled ??
    formData.isRegistrationEnabled ??
    regConfig?.isRegistrationEnabled ??
    false
  );
  result.registrationConfig = regConfig || null;

  const rawStatus = formData.lifecycle?.status || formData.status;
  if (rawStatus) {
    result.status = String(rawStatus).toLowerCase();
  }
  if (formData.isSettingsSaved !== undefined) {
    result.isSettingsSaved = Boolean(formData.isSettingsSaved);
  } else if (
    [
      formId,
      formData.schedule?.startDate,
      formData.registrationStartDate,
      regConfig?.configuration?.opensAt,
    ].some(Boolean)
  ) {
    result.isSettingsSaved = true;
  }

  // Section-to-group mapping
  const sectionGroupMap = {};
  const rawSections = pickFirst(
    formData.formStructure?.sections,
    formData.sections,
    formData.formDetails?.formStructure?.sections,
    formData.formDetails?.sections
  ) || [];
  const fieldsFromSections = [];

  if (Array.isArray(rawSections) && rawSections.length > 0) {
    rawSections.forEach((sec) => {
      const gName =
        sec.title && sec.title !== "General" && sec.title !== "sec_default"
          ? sec.title
          : sec.name || sec.group || "";

      // Map fieldIds if present
      const idList = sec.fieldIds || [];
      if (Array.isArray(idList)) {
        idList.forEach((fId) => {
          const actualId =
            typeof fId === "object" && fId
              ? fId.id || fId.key || fId._id
              : fId;
          if (actualId !== undefined && actualId !== null) {
            sectionGroupMap[String(actualId)] = gName;
          }
        });
      }

      // Extract field objects if embedded in sec.fields
      if (Array.isArray(sec.fields)) {
        sec.fields.forEach((fld) => {
          if (fld && typeof fld === "object") {
            const actualId = fld.id || fld.key || fld._id;
            if (actualId) {
              sectionGroupMap[String(actualId)] = gName;
            }
            fieldsFromSections.push({
              ...fld,
              group: (fld.group && fld.group.trim()) || (gName ? gName.trim() : ""),
            });
          } else if (fld) {
            sectionGroupMap[String(fld)] = gName;
          }
        });
      }
    });
  }

  // Parse fields directly from sections.fields, formStructure.fields, or fields
  let loadedFields = [];
  const fieldSources = [
    fieldsFromSections,
    formData.formStructure?.fields,
    formData.fields,
    formData.formDetails?.formStructure?.fields,
    formData.formDetails?.fields,
  ];
  const sourceFields = fieldSources.find((arr) => Array.isArray(arr) && arr.length > 0) || null;

  if (Array.isArray(sourceFields) && sourceFields.length > 0) {
    loadedFields = sourceFields.map((f, idx) => {
      const fieldId = String(f.id || f.key || `field_${Date.now()}_${idx}`);
      const resolvedGroup =
        (f.group && f.group.trim()) ||
        sectionGroupMap[fieldId] ||
        (f.id ? sectionGroupMap[String(f.id)] : "") ||
        (f.key ? sectionGroupMap[String(f.key)] : "") ||
        "";
      return {
        ...f,
        id: fieldId,
        type: f.type || "text",
        label: f.label || f.title || "",
        placeholder: f.placeholder || f["ui:placeholder"] || "",
        required: Boolean(f.required),
        group: resolvedGroup,
        options: Array.isArray(f.options)
          ? f.options.map((opt) =>
              typeof opt === "string" ? { label: opt, value: opt } : opt
            )
          : [],
        fileTypes: f.fileTypes || f.accept || [],
        validator: f.validator || f.format,
        reactions: f.reactions || null,
        properties: f.properties || null,
        minWords: f.minWords,
        maxWords: f.maxWords,
        minLength: f.minLength,
        maxLength: f.maxLength,
        min: f.min,
        max: f.max,
      };
    });
  } else {
    // Fallback: parse schema properties (e.g. JSON schema based forms or legacy forms)
    const rawProperties =
      formData.formStructure?.properties ||
      formData.properties ||
      formData.formDetails?.formStructure?.properties ||
      formData.formDetails?.properties;

    if (rawProperties && typeof rawProperties === "object") {
      const conditions =
        formData.formStructure?.conditions ||
        formData.conditions ||
        formData.formDetails?.formStructure?.conditions ||
        [];
      const requiredList = Array.isArray(formData.formStructure?.required)
        ? formData.formStructure.required
        : Array.isArray(formData.required)
        ? formData.required
        : Array.isArray(formData.formDetails?.formStructure?.required)
        ? formData.formDetails.formStructure.required
        : [];

      loadedFields = Object.keys(rawProperties).map((key, idx) => {
        const prop = rawProperties[key] || {};
        const condition = conditions.find((c) => String(c.field) === String(key));

        let options = [];
        if (prop.enum && prop.enumNames) {
          options = prop.enum.map((val, i) => ({
            value: val,
            label: prop.enumNames[i] || val,
          }));
        } else if (Array.isArray(prop.enum)) {
          options = prop.enum.map((val) => ({ value: val, label: val }));
        } else if (prop.items && Array.isArray(prop.items.enum)) {
          options = prop.items.enum.map((val, i) => ({
            value: val,
            label: prop.items.enumNames?.[i] || val,
          }));
        } else if (Array.isArray(prop.options)) {
          options = prop.options;
        }

        let widgetType = prop.widget;
        if (!widgetType) {
          if (prop.format === "date" || prop.type === "date") widgetType = "date";
          else if (prop.format === "url") widgetType = "url";
          else if (prop.format === "file" || prop.type === "file") widgetType = "file";
          else if (prop.type === "number") widgetType = "number";
          else if (prop.type === "boolean") widgetType = "boolean";
          else if (prop.type === "array") widgetType = "checkbox";
          else widgetType = prop.type === "string" ? "text" : (prop.type || "text");
        }

        const fieldId = String(key || `field_${Date.now()}_${idx}`);
        const resolvedGroup =
          (prop.group && prop.group.trim()) ||
          sectionGroupMap[fieldId] ||
          "";

        return {
          id: fieldId,
          type: widgetType,
          label: prop.title || prop.label || key,
          placeholder: prop.placeholder || prop["ui:placeholder"] || "",
          required: requiredList.includes(key) || Boolean(prop.required),
          group: resolvedGroup,
          fileTypes: prop.accept || (prop.fileTypes ? prop.fileTypes : []),
          options,
          validator: prop.format || prop.validator,
          reactions: condition
            ? { when: condition.when, is: condition.is, action: condition.action || "show" }
            : prop.reactions,
        };
      });
    }
  }

  result.fields = loadedFields;
  return result;
};

// Creates a new field item when dragged from toolbox
export const createNewField = (type, targetGroup = "") => ({
  id: Date.now().toString(),
  type,
  label: "",
  required: false,
  group: targetGroup !== null && targetGroup !== undefined ? targetGroup : "",
  options: ["radio", "select", "checkbox"].includes(type)
    ? [
        { label: "Option 1", value: "option_1" },
        { label: "Option 2", value: "option_2" },
      ]
    : [],
  validator: ["url", "date", "number", "file"].includes(type) ? type : undefined,
});

// Inserts a new field into canvas fields list
export const insertFieldInCanvas = (fields, newField, targetGroup, targetIndex) => {
  const result = [...fields];
  if (
    typeof targetIndex === "number" &&
    targetIndex >= 0 &&
    targetIndex <= result.length
  ) {
    result.splice(targetIndex, 0, newField);
  } else if (targetGroup && targetGroup.trim()) {
    let lastSectionIdx = -1;
    for (let i = result.length - 1; i >= 0; i--) {
      if ((result[i].group || "").trim() === targetGroup.trim()) {
        lastSectionIdx = i;
        break;
      }
    }
    if (lastSectionIdx !== -1) {
      result.splice(lastSectionIdx + 1, 0, newField);
    } else {
      result.push(newField);
    }
  } else {
    result.push(newField);
  }
  return result;
};

// Reorders an existing field within canvas
export const reorderFieldInCanvas = (
  fields,
  fromIndex,
  targetGroup,
  targetIndex,
  overIndex
) => {
  const result = [...fields];
  const draggedItem = result.splice(fromIndex, 1)[0];
  if (!draggedItem) return result;

  if (targetGroup !== null && targetGroup !== undefined) {
    draggedItem.group = targetGroup;
  }

  let insertIdx;
  if (typeof targetIndex === "number" && targetIndex >= 0) {
    insertIdx = fromIndex < targetIndex ? targetIndex - 1 : targetIndex;
  } else if (targetGroup && targetGroup.trim()) {
    let lastSectionIdx = -1;
    for (let i = result.length - 1; i >= 0; i--) {
      if ((result[i].group || "").trim() === targetGroup.trim()) {
        lastSectionIdx = i;
        break;
      }
    }
    insertIdx = lastSectionIdx !== -1 ? lastSectionIdx + 1 : result.length;
  } else if (overIndex !== null && overIndex !== undefined) {
    insertIdx = fromIndex < overIndex ? overIndex - 1 : overIndex;
  } else {
    insertIdx = result.length;
  }

  insertIdx = Math.max(0, Math.min(insertIdx, result.length));
  result.splice(insertIdx, 0, draggedItem);
  return result;
};

// Reorders a section to a new index
export const reorderSections = (fields, fromIndex, toIndex) => {
  const grouped = getSectionsList(fields);
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    fromIndex >= grouped.length ||
    toIndex < 0 ||
    toIndex >= grouped.length
  ) {
    return fields;
  }

  const [moved] = grouped.splice(fromIndex, 1);
  grouped.splice(toIndex, 0, moved);
  return grouped.flatMap((sec) => sec.items);
};

// Swaps two sections
export const swapSections = (fields, indexA, indexB) => {
  if (indexA === indexB) return fields;
  const grouped = getSectionsList(fields);
  if (
    indexA < 0 ||
    indexA >= grouped.length ||
    indexB < 0 ||
    indexB >= grouped.length
  ) {
    return fields;
  }

  const temp = grouped[indexA];
  grouped[indexA] = grouped[indexB];
  grouped[indexB] = temp;
  return grouped.flatMap((sec) => sec.items);
};

// Unwraps API envelope to access data object
const unwrapApiData = (res) => {
  if (!res || typeof res !== "object") return null;
  const payload = res.response?.data ?? res.data ?? res;
  return payload.result ?? payload.listData?.[0] ?? payload;
};

// Extracts registration configuration object from various backend response envelope structures
export const extractRegConfigObject = (res) => {
  if (!res || typeof res !== "object") return null;
  const unwrapped = unwrapApiData(res);
  if (unwrapped?.registrationConfig && typeof unwrapped.registrationConfig === "object") {
    return unwrapped.registrationConfig;
  }
  if (res.registrationConfig && typeof res.registrationConfig === "object") {
    return res.registrationConfig;
  }
  if (res.configuration || res.pricing || (res.termsConfig && !res.registrationConfig)) {
    return res;
  }
  if (unwrapped?.configuration || unwrapped?.pricing || unwrapped?.termsConfig) {
    return unwrapped;
  }
  return null;
};

// Extracts evaluation configuration object from various backend response envelope structures
export const extractEvalConfigObject = (res) => {
  if (!res || typeof res !== "object") return null;
  if (
    res.stages ||
    res.criteria ||
    res.rubricVersion ||
    res.passingScore !== undefined
  ) {
    return res;
  }
  const unwrapped = unwrapApiData(res);
  let target = Array.isArray(unwrapped) ? (unwrapped[0] || null) : unwrapped;
  if (!target || typeof target !== "object") return null;

  if (Array.isArray(target.listData)) {
    if (target.listData.length === 0) return null;
    target = target.listData[0];
  }

  const candidate =
    target.evaluationConfig ??
    (target.stages || target.criteria
      ? target
      : (target.result && typeof target.result === "object" ? target.result : target));

  if (!candidate || typeof candidate !== "object") return null;

  const hasEvalFields = Boolean(
    candidate.stages ||
    candidate.criteria ||
    candidate.approvalMechanism ||
    candidate.approvalWorkflow ||
    candidate.evaluationConfigId ||
    candidate.rubricVersion ||
    candidate.passingScore !== undefined ||
    (candidate.ownerType && (candidate.ownerType === "EVENT" || candidate.ownerType === "FORM"))
  );

  return hasEvalFields ? candidate : null;
};

const enrichWithContext = (targetObj, id, locationState) => {
  if (!targetObj) return targetObj;
  const stateObj = locationState?.formBuilderState || null;
  let sessionObj = null;
  try {
    const raw = sessionStorage.getItem(`edit_form_draft_${id}`);
    if (raw) sessionObj = JSON.parse(raw);
  } catch (e) {}

  const sourceObj = stateObj || sessionObj || {};

  targetObj.isSettingsSaved = sourceObj.isSettingsSaved !== undefined ? Boolean(sourceObj.isSettingsSaved) : true;
  if (!targetObj.formType && sourceObj.formType) targetObj.formType = sourceObj.formType;
  if (!targetObj.selectedEvent && sourceObj.selectedEvent) targetObj.selectedEvent = sourceObj.selectedEvent;
  if (!targetObj.selectedEventName && sourceObj.selectedEventName) targetObj.selectedEventName = sourceObj.selectedEventName;
  if (!targetObj.registrationConfig && sourceObj.registrationConfig) targetObj.registrationConfig = sourceObj.registrationConfig;
  if (!targetObj.evaluationConfig && sourceObj.evaluationConfig) targetObj.evaluationConfig = sourceObj.evaluationConfig;
  return targetObj;
};

// Reusable loader for associated registration and evaluation configs
const fetchConfigsForForm = async (extracted, formId) => {
  if (!extracted || typeof extracted !== "object") return extracted;
  const evId =
    extracted.eventId ||
    extracted.selectedEvent ||
    extracted.relationships?.parentEventId ||
    extracted.relationships?.rootEventId ||
    extracted.relationships?.eventId;

  try {
    const regRes = await fetchData({
      method: "POST",
      endpoint: urlsForms.getRegistrationConfig,
      data: { formId, ...(evId ? { eventId: evId } : {}) },
    });
    const regData = extractRegConfigObject(regRes);
    if (regData && typeof regData === "object" && Object.keys(regData).length > 0) {
      extracted.registrationConfig = regData;
    }
  } catch (e) {
    // optional config
  }

  try {
    const evalRes = await fetchData({
      method: "POST",
      endpoint: urlsForms.getEvaluationConfig,
      data: { formId, ...(evId ? { eventId: evId } : {}) },
    });
    const evalData = extractEvalConfigObject(evalRes);
    if (evalData && typeof evalData === "object" && Object.keys(evalData).length > 0) {
      extracted.evaluationConfig = evalData;
    }
  } catch (e) {
    // optional config
  }

  return extracted;
};

// Fetches form data by ID directly through authoritative API endpoints (independent of stale session/local state)
export const loadFormDataById = async (formId, locationState) => {
  if (!formId) return null;

  // 1. Authoritative API fetch by formId (POST serveForm)
  try {
    const postRes = await fetchData({
      method: "POST",
      endpoint: urlsForms.serveForm,
      data: { formId, limit: 1, offset: 0 },
    });
    const extracted = extractFormRecord(postRes, formId);
    if (extracted && (extracted.formStructure || extracted.sections || extracted.fields || extracted.title || extracted.formId)) {
      await fetchConfigsForForm(extracted, formId);
      return enrichWithContext(extracted, formId, locationState);
    }
  } catch (postErr) {
    console.warn("POST serveForm by formId failed:", postErr);
  }

  // 2. Canonical GET quickGetForm fallback
  try {
    const quickRes = await fetchData({
      method: "GET",
      endpoint: urlsForms.quickGetForm(formId),
    });
    const extractedQuick = extractFormRecord(quickRes, formId);
    if (extractedQuick && (extractedQuick.formStructure || extractedQuick.sections || extractedQuick.fields || extractedQuick.title || extractedQuick.formId)) {
      await fetchConfigsForForm(extractedQuick, formId);
      return enrichWithContext(extractedQuick, formId, locationState);
    }
  } catch (quickErr) {
    console.warn("Quick get form failed:", quickErr);
  }

  // 3. Fallback to router state only if API could not be reached (offline/network error)
  if (locationState?.formData) {
    const stateForm = locationState.formData;
    if (String(stateForm.formId || stateForm._id) === String(formId)) {
      return stateForm;
    }
  }

  // 4. Fallback to session storage only if offline/network error
  try {
    const rawStoredEdit = sessionStorage.getItem("edit_form_data");
    if (rawStoredEdit) {
      const parsed = JSON.parse(rawStoredEdit);
      if (parsed && String(parsed.formId || parsed._id) === String(formId)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn("Error reading edit_form_data from sessionStorage:", e);
  }

  return null;
};

// Builds save / update payload for API request
export const buildSaveFormPayload = ({
  id,
  formId,
  status,
  formTitle,
  formType = "standalone",
  fields = [],
  isMultiStep = false,
  hasGroupSections,
  registrationStartDate,
  eventStartDate,
  registrationEndDate,
  formClosingDate,
  eventEndDate,
  accessibilityOption,
  invitedEmails,
  selectedEvent,
  eventId,
  allowMultipleSubmissions = false,
  allowEditResponse = true,
}) => {
  const effectiveFormId = id || formId;
  const isUpdate = Boolean(effectiveFormId);

  // Sanitize field objects for section structure
  const sanitizedFields = (fields || []).map((f) => ({
    id: String(f.id),
    type: f.type || "text",
    label: f.label || "Untitled Field",
    required: Boolean(f.required),
    ...(Array.isArray(f.options) && f.options.length > 0 ? { options: f.options } : {}),
    ...(f.placeholder ? { placeholder: f.placeholder } : {}),
    ...(f.validation ? { validation: f.validation } : {}),
    ...(f.reactions ? { reactions: f.reactions } : {}),
    ...(f.group ? { group: f.group.trim() } : {}),
  }));

  // Build sections strictly as per Use Cases 5A & 5B
  const groupedSections = getSectionsList(sanitizedFields);
  const sections =
    hasGroupSections && groupedSections.some((sec) => sec.group && sec.group.trim())
      ? groupedSections
          .filter((sec) => Boolean(sec.group && sec.group.trim()))
          .map((sec, idx) => ({
            id: `sec_${idx + 1}`,
            title: sec.group.trim(),
            fields: sec.items.map((it) => ({
              id: String(it.id),
              type: it.type || "text",
              label: it.label || "Untitled Field",
              required: Boolean(it.required),
              ...(Array.isArray(it.options) && it.options.length > 0 ? { options: it.options } : {}),
              ...(it.placeholder ? { placeholder: it.placeholder } : {}),
              ...(it.validation ? { validation: it.validation } : {}),
              ...(it.reactions ? { reactions: it.reactions } : {}),
            })),
          }))
      : [
          {
            id: "sec_general",
            title: "General",
            fields: sanitizedFields.map((it) => ({
              id: String(it.id),
              type: it.type || "text",
              label: it.label || "Untitled Field",
              required: Boolean(it.required),
              ...(Array.isArray(it.options) && it.options.length > 0 ? { options: it.options } : {}),
              ...(it.placeholder ? { placeholder: it.placeholder } : {}),
              ...(it.validation ? { validation: it.validation } : {}),
              ...(it.reactions ? { reactions: it.reactions } : {}),
            })),
          },
        ];

  const formStructure = {
    sections,
    isMultiStep: Boolean(isMultiStep),
  };

  const accessType = accessibilityOption || "public";
  const isInvite =
    accessType === "invite_only" ||
    accessType === "invite_only_logged_in" ||
    accessType === "invite_only_public" ||
    accessType.startsWith("invite_");
  const normalizedAccessType = accessType === "invite_only" ? "invite_only_logged_in" : accessType;

  const accessibility = {
    type: normalizedAccessType,
    ...(isInvite && Array.isArray(invitedEmails) && invitedEmails.length > 0
      ? { invitedEmails }
      : {}),
  };

  const isEventForm = formType === "event";
  const finalEventId =
    isEventForm ? (selectedEvent || eventId || undefined) : undefined;

  const statusUpper = status ? String(status).toUpperCase() : undefined;
  const statusLower = status ? String(status).toLowerCase() : undefined;

  return {
    ...(isUpdate ? { formId: effectiveFormId } : {}),
    ...(status
      ? {
          status: statusUpper,
          lifecycle: {
            status: statusLower,
          },
        }
      : {}),
    title: formTitle,
    formType: isEventForm ? "event" : "standalone",
    ...(isEventForm && finalEventId ? { eventId: finalEventId } : {}),
    accessibility,
    ...(isInvite && Array.isArray(invitedEmails) && invitedEmails.length > 0
      ? { invitedEmails }
      : {}),
    allowMultipleSubmissions: Boolean(allowMultipleSubmissions),
    allowEditResponse: allowEditResponse !== false,
    isMultiStep: Boolean(isMultiStep),
    formStructure,
  };
};

const stripConfigIdentity = (config, idKey) => {
  if (!config || typeof config !== "object") return config;
  // keep the data (dates, pricing, stages, criteria...), drop identity and owner: the copy's first save
  // creates a new config owned by the new form (the backend derives ownerType FORM from formId)
  const {
    [idKey]: _oldId, _id, id, relationships, ownerType, ownerId, eventId, formId,
    status, createdBy, createdAt, updatedAt, archivedAt, isArchived, rubricHistory, ...rest
  } = config;
  return rest;
};

export const sanitizeDuplicatedFormData = (data = {}) => {
  const metadata = { ...(data.metadata || {}) };
  delete metadata.slug;
  delete metadata.shareableUrl;
  return {
    ...data,
    formId: undefined,
    id: undefined,
    _id: undefined,
    slug: undefined,
    shareableUrl: undefined,
    metadata,
    status: "draft",
    lifecycle: { status: "draft" },
    formType: "standalone",
    eventId: "",
    selectedEvent: "",
    selectedEventName: "",
    eventName: "",
    event: null,
    relationships: {},
    registrationConfigId: undefined,
    evaluationConfigId: undefined,
    registrationConfig: stripConfigIdentity(data.registrationConfig, "registrationConfigId"),
    evaluationConfig: stripConfigIdentity(data.evaluationConfig, "evaluationConfigId"),
  };
};

export const extractApiErrorMessage = (
  err,
  fallback = "An error occurred. Please try again."
) => {
  if (!err) return fallback;
  if (typeof err === "string" && err.trim()) return err;
  if (err?.response?.success === 1 && !err?.error) return fallback;

  // 1. Validation details format: { validation: { success: 0, details: ... } }
  const valDetails =
    err?.validation?.details ||
    err?.response?.data?.validation?.details ||
    err?.error?.details ||
    err?.details;
  if (valDetails) {
    if (typeof valDetails === "string" && valDetails.trim()) return valDetails;
    if (typeof valDetails === "object") {
      const keys = Object.keys(valDetails);
      if (keys.length > 0) {
        const firstVal = valDetails[keys[0]];
        if (typeof firstVal === "string" && firstVal.trim()) {
          return `${keys[0]}: ${firstVal}`;
        }
        if (Array.isArray(firstVal) && firstVal.length > 0) {
          return `${keys[0]}: ${String(firstVal[0])}`;
        }
      }
    }
  }

  // 2. Direct error message strings
  if (typeof err?.error === "string" && err.error.trim()) return err.error;
  if (typeof err?.error?.message === "string" && err.error.message.trim()) return err.error.message;

  // 3. Axios response envelope errors
  if (typeof err?.response?.data?.error === "string" && err.response.data.error.trim()) {
    return err.response.data.error;
  }
  if (typeof err?.response?.data?.error?.message === "string" && err.response.data.error.message.trim()) {
    return err.response.data.error.message;
  }
  if (typeof err?.response?.data?.message === "string" && err.response.data.message.trim()) {
    return err.response.data.message;
  }
  if (typeof err?.response?.message === "string" && err.response.message.trim()) {
    return err.response.message;
  }

  // 4. Standard Error object message
  if (typeof err?.message === "string" && err.message.trim()) {
    return err.message;
  }

  return fallback;
};

// Filter form responses so that hidden conditional fields and empty/null fields are removed from the submission payload
export const filterResponsesByVisibility = (values, fieldsList = []) => {
  if (!values || typeof values !== "object") return values || {};
  const cleanValues = { ...values };

  // 1. Identify conditionally hidden fields based on field.reactions
  (fieldsList || []).forEach((field) => {
    if (field && field.reactions && field.reactions.when) {
      const dependentKey = field.reactions.when;
      const dependentValue =
        cleanValues[dependentKey] !== undefined
          ? cleanValues[dependentKey]
          : values[dependentKey];
      const targetValue = field.reactions.is;
      const action = field.reactions.action || "show";

      const normDep = String(dependentValue ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "");
      const normTgt = String(targetValue ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "");
      const isMatch = normDep !== "" && normDep === normTgt;
      const isVisible = action === "show" ? isMatch : !isMatch;

      if (!isVisible) {
        delete cleanValues[field.id];
        if (field.name) delete cleanValues[field.name];
        if (field.label) delete cleanValues[field.label];
      }
    }
  });

  // 2. Remove null, undefined, "null", "undefined", or empty string values
  Object.keys(cleanValues).forEach((key) => {
    const val = cleanValues[key];
    if (
      val === null ||
      val === undefined ||
      val === "" ||
      val === "null" ||
      val === "undefined" ||
      (Array.isArray(val) && val.length === 0)
    ) {
      delete cleanValues[key];
    }
  });

  return cleanValues;
};

// Download object/string as a formatted JSON file in browser
export const downloadJsonFile = (filename, data) => {
  try {
    const jsonStr = typeof data === "string" ? data : JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename.endsWith(".json") ? filename : `${filename}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (e) {
    console.error("Failed to download JSON file:", e);
  }
};

// Standard sample JSON template for forms
export const SAMPLE_FORM_JSON = {
  formTitle: "Sample Registration & Pitch Form",
  formType: "standalone",
  isMultiStep: true,
  accessibilityOption: "public",
  allowMultipleSubmissions: false,
  allowEditResponse: true,
  fields: [
    {
      id: "applicant_name",
      type: "text",
      label: "Full Name",
      placeholder: "Enter your full name",
      required: true,
      group: "Personal & Project Info"
    },
    {
      id: "applicant_email",
      type: "email",
      label: "Email Address",
      placeholder: "name@example.com",
      required: true,
      group: "Personal & Project Info"
    },
    {
      id: "pitch_category",
      type: "radio",
      label: "Content Category",
      placeholder: "Select track category",
      required: true,
      group: "Personal & Project Info",
      options: [
        { label: "Fiction", value: "Fiction" },
        { label: "Non-Fiction", value: "Non-Fiction" }
      ]
    },
    {
      id: "fiction_genre",
      type: "select",
      label: "Fiction Genre",
      placeholder: "Choose genre",
      required: true,
      group: "Personal & Project Info",
      reactions: {
        when: "pitch_category",
        is: "Fiction",
        action: "show"
      },
      options: [
        { label: "Drama", value: "Drama" },
        { label: "Rom-Com", value: "Rom-Com" },
        { label: "Thriller", value: "Thriller" }
      ]
    },
    {
      id: "show_logline",
      type: "textarea",
      label: "Show Logline",
      placeholder: "1-2 sentence hook describing your show...",
      required: true,
      group: "Pitch Concept & Synopsis"
    },
    {
      id: "show_synopsis",
      type: "textarea",
      label: "Show Synopsis",
      placeholder: "Brief outline and story premise...",
      required: true,
      group: "Pitch Concept & Synopsis"
    }
  ]
};

// Helper to construct a clean exportable JSON from form builder or saved record
export const buildExportFormPayload = ({
  formTitle,
  formType,
  isMultiStep,
  accessibilityOption,
  invitedEmails,
  allowMultipleSubmissions,
  allowEditResponse,
  evaluationConfig,
  registrationConfig,
  fields = [],
  slug,
}) => {
  return {
    formTitle: formTitle || "Untitled Form",
    formType: formType || "standalone",
    isMultiStep: Boolean(isMultiStep),
    accessibilityOption: accessibilityOption || "public",
    ...(Array.isArray(invitedEmails) && invitedEmails.length > 0 ? { invitedEmails } : {}),
    allowMultipleSubmissions: Boolean(allowMultipleSubmissions),
    allowEditResponse: Boolean(allowEditResponse),
    ...(slug ? { slug } : {}),
    ...(evaluationConfig ? { evaluationConfig } : {}),
    ...(registrationConfig ? { registrationConfig } : {}),
    fields: (fields || []).map((f) => ({
      id: f.id,
      type: f.type,
      label: f.label,
      placeholder: f.placeholder || "",
      required: Boolean(f.required),
      ...(f.group ? { group: f.group } : {}),
      ...(Array.isArray(f.options) && f.options.length > 0 ? { options: f.options } : {}),
      ...(f.reactions ? { reactions: f.reactions } : {}),
      ...(f.minWords ? { minWords: f.minWords } : {}),
      ...(f.maxWords ? { maxWords: f.maxWords } : {}),
      ...(f.minLength ? { minLength: f.minLength } : {}),
      ...(f.maxLength ? { maxLength: f.maxLength } : {}),
      ...(Array.isArray(f.fileTypes) && f.fileTypes.length > 0 ? { fileTypes: f.fileTypes } : {}),
    })),
  };
};

