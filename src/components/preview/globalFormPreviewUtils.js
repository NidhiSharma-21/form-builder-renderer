// Waves Bazaar Form Preview Utilities
// Aligns form schema parsing, section steps, and validation with published forms

export const extractFormRecord = (apiRes, targetId) => {
  if (!apiRes) return null;
  if (apiRes.response?.success === 0) return null;
  if (apiRes.error && typeof apiRes.error === "object" && Object.keys(apiRes.error).length > 0) return null;

  const payload = apiRes.response?.data || apiRes.responseData || apiRes.data || apiRes;
  if (!payload || typeof payload !== "object") return null;
  if (payload.response?.success === 0) return null;
  if (payload.error && typeof payload.error === "object" && Object.keys(payload.error).length > 0) return null;

  if (payload.result) return payload.result;
  if (payload.form) return payload.form;
  if (Array.isArray(payload)) {
    if (targetId) {
      return (
        payload.find(
          (f) =>
            String(f.formId || f.id || f._id) === String(targetId) ||
            String(f.slug) === String(targetId)
        ) || payload[0]
      );
    }
    return payload[0];
  }
  if (payload.listData && Array.isArray(payload.listData)) {
    if (targetId) {
      return (
        payload.listData.find(
          (f) =>
            String(f.formId || f.id || f._id) === String(targetId) ||
            String(f.slug) === String(targetId)
        ) || payload.listData[0]
      );
    }
    return payload.listData[0];
  }
  if (payload.formId || payload._id || payload.id || payload.formStructure || payload.fields) {
    return payload;
  }
  return null;
};

export const checkRequiresAuth = (accessibility) => {
  if (!accessibility) return false;
  if (typeof accessibility === "string") {
    const s = accessibility.toLowerCase().trim();
    return (
      s === "logged_in" ||
      s === "invite_only_logged_in" ||
      s === "invite_only" ||
      s === "private" ||
      s.startsWith("invite_") ||
      s.includes("logged_in")
    );
  }
  if (accessibility.requiresAuth === true) return true;
  const type = String(accessibility.type || accessibility.accessMode || "").toLowerCase().trim();
  return (
    type === "logged_in" ||
    type === "invite_only_logged_in" ||
    type === "invite_only" ||
    type === "private" ||
    type.startsWith("invite_") ||
    type.includes("logged_in")
  );
};

export const checkIsEmailField = (field) => {
  if (!field) return false;
  const fieldIdLower = String(field.id || "").toLowerCase().trim();
  const labelLower = String(field.label || "").toLowerCase().trim();
  return (
    field.type === "email" ||
    field.validator === "email" ||
    fieldIdLower === "email" ||
    fieldIdLower === "applicantemail" ||
    fieldIdLower.includes("email") ||
    labelLower.includes("email")
  );
};

export const checkIsFirstNameField = (field) => {
  if (!field) return false;
  const fieldIdLower = String(field.id || "").toLowerCase().trim();
  const labelLower = String(field.label || "").toLowerCase().trim();
  return (
    fieldIdLower === "firstname" ||
    fieldIdLower === "first_name" ||
    fieldIdLower === "fname" ||
    labelLower === "first name" ||
    labelLower.includes("first name") ||
    fieldIdLower.includes("firstname") ||
    fieldIdLower.includes("first_name")
  );
};

export const checkIsLastNameField = (field) => {
  if (!field) return false;
  const fieldIdLower = String(field.id || "").toLowerCase().trim();
  const labelLower = String(field.label || "").toLowerCase().trim();
  return (
    fieldIdLower === "lastname" ||
    fieldIdLower === "last_name" ||
    fieldIdLower === "lname" ||
    fieldIdLower === "surname" ||
    labelLower === "last name" ||
    labelLower.includes("last name") ||
    labelLower === "surname" ||
    fieldIdLower.includes("lastname") ||
    fieldIdLower.includes("last_name")
  );
};

export const checkIsFullNameField = (field) => {
  if (!field) return false;
  if (checkIsFirstNameField(field) || checkIsLastNameField(field)) return false;
  const fieldIdLower = String(field.id || "").toLowerCase().trim();
  const labelLower = String(field.label || "").toLowerCase().trim();
  return (
    fieldIdLower === "name" ||
    fieldIdLower === "fullname" ||
    fieldIdLower === "full_name" ||
    fieldIdLower === "applicantname" ||
    fieldIdLower === "applicant_name" ||
    fieldIdLower.includes("fullname") ||
    fieldIdLower.includes("full_name") ||
    field.id === "1791806288828" ||
    labelLower === "name" ||
    labelLower === "full name" ||
    labelLower === "applicant name" ||
    labelLower === "your name" ||
    labelLower.includes("full name") ||
    labelLower.includes("applicant name") ||
    labelLower === "name of the applicant" ||
    labelLower === "name of applicant"
  );
};

export const deduplicateAndNormalizeFields = (rawFields, isPublic) => {
  let fields = [...rawFields];
  const firstGroup = (fields[0]?.group || "").trim();

  const hasGenuineEmail = fields.some((f) => checkIsEmailField(f) && !f.isDefaultEmail);
  const hasGenuineFirstName = fields.some((f) => checkIsFirstNameField(f) && !f.isDefaultFirstName);
  const hasGenuineLastName = fields.some((f) => checkIsLastNameField(f) && !f.isDefaultLastName);

  if (hasGenuineEmail) {
    fields = fields.filter((f) => !f.isDefaultEmail);
  }
  if (hasGenuineFirstName) {
    fields = fields.filter((f) => !f.isDefaultFirstName);
  }
  if (hasGenuineLastName) {
    fields = fields.filter((f) => !f.isDefaultLastName);
  }

  const curHasFirst = fields.some((f) => checkIsFirstNameField(f));
  const curHasLast = fields.some((f) => checkIsLastNameField(f));
  const curHasFull = fields.some((f) => checkIsFullNameField(f));
  const hasAnyNameField =
    curHasFirst ||
    curHasLast ||
    curHasFull ||
    fields.some((f) => {
      const l = String(f.label || "").toLowerCase();
      const id = String(f.id || "").toLowerCase();
      return l.includes("name") || id.includes("name");
    });

  // Keep single Name field intact — DO NOT split Full Name into First Name & Last Name!

  // In Public Forms ONLY: Prepend First Name and Last Name ONLY IF absolutely no name field exists
  if (isPublic) {
    if (!hasAnyNameField) {
      const toPrepend = [];
      if (!fields.some((f) => checkIsFirstNameField(f))) {
        toPrepend.push({
          id: "firstName",
          type: "text",
          label: "First Name",
          placeholder: "Enter your first name",
          required: false,
          group: firstGroup,
          isDefaultFirstName: true,
        });
      }
      if (!fields.some((f) => checkIsLastNameField(f))) {
        toPrepend.push({
          id: "lastName",
          type: "text",
          label: "Last Name",
          placeholder: "Enter your last name",
          required: false,
          group: firstGroup,
          isDefaultLastName: true,
        });
      }
      if (toPrepend.length > 0) {
        fields = [...toPrepend, ...fields];
      }
    }
  } else {
    fields = fields.filter((f) => !f.isDefaultFirstName && !f.isDefaultLastName);
  }

  // Ensure an Email field exists (if none exists in schema)
  if (!fields.some((f) => checkIsEmailField(f))) {
    const defaultEmailField = {
      id: "applicantEmail",
      type: "email",
      label: "Email Address",
      placeholder: "Enter your email address",
      required: true,
      validator: "email",
      group: firstGroup,
      isDefaultEmail: true,
    };
    fields = [defaultEmailField, ...fields];
  }

  const finalHasFirstAndLast =
    fields.some((f) => checkIsFirstNameField(f)) &&
    fields.some((f) => checkIsLastNameField(f));

  let seenEmail = false;
  let seenFirstName = false;
  let seenLastName = false;
  let seenFullName = false;
  const seenIds = new Set();
  const deduplicated = [];

  for (const f of fields) {
    const fId = String(f.id || "").toLowerCase();
    if (fId && seenIds.has(fId)) continue;

    if (checkIsEmailField(f)) {
      if (seenEmail) continue;
      seenEmail = true;
    } else if (checkIsFirstNameField(f)) {
      if (seenFirstName) continue;
      seenFirstName = true;
    } else if (checkIsLastNameField(f)) {
      if (seenLastName) continue;
      seenLastName = true;
    } else if (checkIsFullNameField(f)) {
      if (finalHasFirstAndLast || seenFullName) continue;
      seenFullName = true;
    }

    if (fId) seenIds.add(fId);
    deduplicated.push(f);
  }

  const fName = deduplicated.find((f) => checkIsFirstNameField(f));
  const lName = deduplicated.find((f) => checkIsLastNameField(f));
  const mail = deduplicated.find((f) => checkIsEmailField(f));
  const fullNameField = deduplicated.find(
    (f) =>
      checkIsFullNameField(f) ||
      (!checkIsFirstNameField(f) &&
        !checkIsLastNameField(f) &&
        String(f.label || "").toLowerCase().includes("name"))
  );

  // If separate First Name and Last Name exist: Email first, then First Name + Last Name (matching user-fe)
  if (fName && lName && mail) {
    const targetGroup = mail.group || fName.group || firstGroup;
    fName.group = targetGroup;
    lName.group = targetGroup;
    mail.group = targetGroup;

    const others = deduplicated.filter(
      (f) => !checkIsFirstNameField(f) && !checkIsLastNameField(f) && !checkIsEmailField(f)
    );
    const targetGroupOthers = others.filter((f) => (f.group || "") === targetGroup);
    const remainingGroups = others.filter((f) => (f.group || "") !== targetGroup);

    return [mail, fName, lName, ...targetGroupOthers, ...remainingGroups];
  }

  // If single Full Name / Name field exists with Email: Email first, then Name field (exact same as user-fe)
  if (mail && fullNameField && !fName && !lName) {
    const targetGroup = mail.group || fullNameField.group || firstGroup;
    mail.group = targetGroup;
    fullNameField.group = targetGroup;

    const others = deduplicated.filter((f) => f !== mail && f !== fullNameField);
    const targetGroupOthers = others.filter((f) => (f.group || "") === targetGroup);
    const remainingGroups = others.filter((f) => (f.group || "") !== targetGroup);

    return [mail, fullNameField, ...targetGroupOthers, ...remainingGroups];
  }

  return deduplicated;
};

export const isFieldVisible = (field, values) => {
  if (!field.reactions) return true;
  const { when, is, action } = field.reactions;
  const targetVal = values?.[when];
  const isMatch = String(targetVal) === String(is);
  if (action === "show") return isMatch;
  if (action === "hide") return !isMatch;
  return true;
};

export const parseFormSchema = (fetched, fallbackId) => {
  let loadedFields = [];

  if (fetched.formStructure?.fields && Array.isArray(fetched.formStructure.fields) && fetched.formStructure.fields.length > 0) {
    loadedFields = fetched.formStructure.fields;
  } else if (fetched.fields && Array.isArray(fetched.fields) && fetched.fields.length > 0) {
    loadedFields = fetched.fields;
  } else if (fetched.formStructure?.properties && typeof fetched.formStructure.properties === "object") {
    const conditions = fetched.formStructure.conditions || [];
    const rawRequiredList = [
      ...(Array.isArray(fetched.formStructure?.required) ? fetched.formStructure.required : []),
      ...(Array.isArray(fetched.required) ? fetched.required : []),
      ...(Array.isArray(fetched.metadata?.required) ? fetched.metadata.required : []),
    ];
    const requiredSet = new Set(rawRequiredList.map((r) => String(r).trim().toLowerCase()));

    const isItemRequired = (p, k) => {
      if (!p && !k) return false;
      if (p?.required === true || p?.required === "true" || p?.required === 1) return true;
      if (p?.isRequired === true || p?.isRequired === "true") return true;
      if (p?.validation?.required === true || p?.validation?.required === "true") return true;
      if (Array.isArray(p?.rules) && p.rules.some((r) => r && (r.required === true || r.required === "true"))) return true;
      const candidateKeys = [k, p?.id, p?.key, p?.name, p?._id, p?.label, p?.title]
        .filter(Boolean)
        .map((s) => String(s).trim().toLowerCase());
      return candidateKeys.some((ck) => requiredSet.has(ck));
    };

    loadedFields = Object.keys(fetched.formStructure.properties).map((key) => {
      const prop = fetched.formStructure.properties[key];
      const condition = conditions.find((c) => c.field === key);
      let options = [];
      if (prop.enum && prop.enumNames) {
        options = prop.enum.map((val, idx) => ({
          value: val,
          label: prop.enumNames[idx] || val,
        }));
      } else if (Array.isArray(prop.enum)) {
        options = prop.enum.map((val) => ({ value: val, label: val }));
      }
      return {
        id: key,
        type: prop.widget || (prop.type === "string" ? (prop.format === "file" ? "file" : "text") : prop.type || "text"),
        label: prop.title || key,
        required: isItemRequired(prop, key),
        group: prop.group || "",
        fileTypes: prop.accept || (prop.fileTypes ? prop.fileTypes : []),
        options,
        validator: prop.format,
        reactions: condition
          ? { when: condition.when, is: condition.is, action: condition.action || "show" }
          : undefined,
      };
    });
  }

  const sectionGroupMap = {};
  const rawSections = fetched.formStructure?.sections || fetched.sections || [];
  const isDefaultSingleSection =
    Array.isArray(rawSections) &&
    rawSections.length <= 1 &&
    (!rawSections[0] ||
      !rawSections[0].title ||
      String(rawSections[0].title).toLowerCase().trim() === "general" ||
      String(rawSections[0].title).toLowerCase().trim() === "default" ||
      String(rawSections[0].title).toLowerCase().trim() === "sec_default" ||
      String(rawSections[0].id).toLowerCase().trim() === "sec_general" ||
      String(rawSections[0].id).toLowerCase().trim() === "sec_default");

  if (Array.isArray(rawSections) && !isDefaultSingleSection) {
    rawSections.forEach((sec) => {
      const gName = sec.title || sec.name || sec.group || "";
      const idList = sec.fieldIds || sec.fields || [];
      if (Array.isArray(idList)) {
        idList.forEach((fId) => {
          const actualId = typeof fId === "object" && fId ? (fId.id || fId.key || fId._id) : fId;
          if (actualId !== undefined && actualId !== null) {
            sectionGroupMap[String(actualId)] = gName;
          }
        });
      }
    });
  }

  if (loadedFields.length === 0 && Array.isArray(rawSections)) {
    const embedded = rawSections.flatMap((sec) =>
      (Array.isArray(sec.fields) ? sec.fields : [])
        .filter((f) => typeof f === "object" && f !== null && (f.id || f.title || f.label))
        .map((f) => ({
          ...f,
          group: isDefaultSingleSection ? "" : (f.group || sec.title || sec.name || ""),
        }))
    );
    if (embedded.length > 0) loadedFields = embedded;
  }

  loadedFields = loadedFields.map((f, idx) => {
    const fieldId = String(f.id || f.key || f.name || f._id || `field_${idx}`);
    const rawMappedGroup = (f.group && f.group.trim()) || sectionGroupMap[fieldId] || "";
    const mappedGroup =
      isDefaultSingleSection ||
      ["general", "form", "default", "sec_default"].includes(rawMappedGroup.toLowerCase())
        ? ""
        : rawMappedGroup;
    return {
      ...f,
      id: fieldId,
      group: mappedGroup,
    };
  });

  const effectiveAccessibility =
    fetched.accessibilityOption ||
    fetched.metadata?.accessibilityOption ||
    fetched.metadata?.accessibility?.type ||
    fetched.metadata?.accessibility ||
    fetched.accessibility?.type ||
    fetched.accessibility ||
    fetched.configuration?.accessibility?.type ||
    fetched.configuration?.accessibility ||
    "public";

  const isFormPrivateEffective =
    checkRequiresAuth(effectiveAccessibility) ||
    Boolean(fetched.isPrivate) ||
    Boolean(fetched.isEventPrivate) ||
    Boolean(fetched.selectedEvent && fetched.isEventPrivate);
  const isFormPublic = !isFormPrivateEffective;

  loadedFields = deduplicateAndNormalizeFields(loadedFields, isFormPublic);
  const isMultiStep = Boolean(
    fetched.isMultiStep !== undefined
      ? fetched.isMultiStep
      : fetched.formStructure?.isMultiStep !== undefined
      ? fetched.formStructure.isMultiStep
      : false
  );

  const rawEventId =
    (typeof fetched.relationships?.eventId === "object" && fetched.relationships?.eventId !== null
      ? fetched.relationships.eventId.eventId || fetched.relationships.eventId._id || fetched.relationships.eventId.id
      : fetched.relationships?.eventId) ||
    fetched.eventId ||
    fetched.selectedEvent ||
    "";

  const embeddedEventTitle =
    (typeof fetched.relationships?.eventId === "object" && fetched.relationships?.eventId !== null
      ? fetched.relationships.eventId.eventInfo?.title || fetched.relationships.eventId.title || fetched.relationships.eventId.name
      : "") ||
    fetched.eventName ||
    fetched.relationships?.eventName ||
    fetched.eventInfo?.title ||
    fetched.eventTitle ||
    "";

  const formType =
    fetched.formInfo?.formType ||
    fetched.formType ||
    (rawEventId ? "event" : "standalone");

  const termsConfig = (() => {
    const rawTerms =
      fetched.registrationConfig?.termsConfig ||
      fetched.termsConfig ||
      fetched.registration?.termsConfig ||
      fetched.settings?.termsConfig ||
      fetched.configuration?.registrationConfig?.termsConfig ||
      fetched.configuration?.termsConfig ||
      fetched.metadata?.registrationConfig?.termsConfig ||
      fetched.metadata?.termsConfig ||
      fetched.terms;

    let rawList = Array.isArray(rawTerms?.tnc)
      ? rawTerms.tnc
      : Array.isArray(rawTerms?.tncList)
      ? rawTerms.tncList
      : Array.isArray(fetched.tncList)
      ? fetched.tncList
      : Array.isArray(fetched.tnc)
      ? fetched.tnc
      : [];

    if (rawList.length === 0 && (rawTerms?.content || rawTerms?.tncText)) {
      rawList = [{ content: rawTerms.content || rawTerms.tncText }];
    }

    const list = rawList.map((item, idx) => ({
      title: (typeof item === "string" ? item : (item.title || item.tncText || "Term " + (idx + 1))).trim(),
      content: (typeof item === "string" ? item : (item.content || item.tncText || item.title || "")).trim(),
      isRequired: typeof item === "string" ? true : (item.isRequired !== false),
    }));

    const hasExplicitHasTnc = rawTerms?.hasTnc !== undefined ? Boolean(rawTerms.hasTnc) : null;
    const hasExplicitRequiresTnc = rawTerms?.requiresTnc !== undefined ? Boolean(rawTerms.requiresTnc) : null;

    const hasTnc = Boolean(
      hasExplicitHasTnc ??
      (list.length > 0 || hasExplicitRequiresTnc || fetched.hasTnc)
    );

    const requiresTnc = Boolean(
      hasExplicitRequiresTnc ??
      fetched.requiresTnc ??
      fetched.registrationConfig?.requiresTnc ??
      false
    );

    return {
      hasTnc,
      requiresTnc,
      tncList: list,
    };
  })();

  return {
    formId: fetched.formId || fetched._id || fallbackId,
    title: fetched.title || "Form Preview",
    description: fetched.description || fetched.metadata?.description || "",
    eventId: rawEventId,
    eventName: embeddedEventTitle,
    formType,
    isMultiStep,
    allowMultipleSubmissions: Boolean(
      fetched.allowMultipleSubmissions ??
      fetched.settings?.allowMultipleSubmissions ??
      false
    ),
    accessibility: effectiveAccessibility,
    fields: loadedFields,
    isPrivate: isFormPrivateEffective,
    termsConfig,
    registrationConfig: fetched.registrationConfig || null,
  };
};

export const getStepSections = (fields = [], formTitle = "Form") => {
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
      { title: "FORM", heading: formTitle || "Form Details", subtitle: "", hasExplicitName: false, items: fields },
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

export const buildPreviewValidationRules = (field) => {
  const rules = [];
  const fieldType = String(field.type || "").toLowerCase().trim();
  const validatorType = String(field.validationType || field.validator || "").toLowerCase().trim();
  const fieldIdLower = String(field.id || "").toLowerCase().trim();
  const labelLower = String(field.label || "").toLowerCase().trim();

  const isEmailField =
    fieldType === "email" ||
    validatorType === "email" ||
    fieldIdLower.includes("email") ||
    labelLower.includes("email");

  const isUrlField =
    fieldType === "url" ||
    validatorType === "url" ||
    fieldIdLower.includes("url") ||
    fieldIdLower.includes("website") ||
    labelLower.includes("website") ||
    labelLower.includes("link");

  const isPhoneField =
    fieldType === "phone" ||
    fieldType === "tel" ||
    validatorType === "phone" ||
    fieldIdLower.includes("phone") ||
    fieldIdLower.includes("mobile") ||
    labelLower.includes("phone") ||
    labelLower.includes("mobile");

  const isNumberField =
    fieldType === "number" ||
    fieldType === "numeric" ||
    fieldType === "integer" ||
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
  const isAutoNameField = Boolean(field.isSplitFromName || field.isDefaultFirstName || field.isDefaultLastName);

  if (field.required && !isAutoNameField) {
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
