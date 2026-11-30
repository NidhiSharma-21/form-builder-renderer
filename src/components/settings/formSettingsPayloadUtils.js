import dayjs from "dayjs";
import {
  isTncContentEmpty,
  normalizeRegistrationAccessType,
} from "./formSettingsUtils";

/**
 * Helper to determine if registration configuration has actual data filled
 */
export const isRegistrationDataFilledHelper = (state) => {
  const {
    isRegistrationEnabled,
    hasLimit,
    maxLimit,
    isPaid,
    defaultPrice,
    enablePriceTier,
    tiersList = [],
    enableSlotPricing,
    slotsList = [],
    tncList = [],
    registrationStartDate,
    registrationEndDate,
  } = state;

  if (!isRegistrationEnabled) return false;
  if (registrationStartDate || registrationEndDate) return true;
  if (hasLimit && maxLimit) return true;
  if (isPaid && defaultPrice !== null && defaultPrice !== undefined && defaultPrice !== "") return true;
  if (isPaid && enablePriceTier && tiersList.length > 0) return true;
  if (isPaid && enableSlotPricing && slotsList.length > 0) return true;
  const rawTnc = tncList[0]?.content || tncList[0]?.tncText || "";
  if (!isTncContentEmpty(rawTnc)) return true;
  return false;
};

/**
 * Validates required fields for Evaluation Configuration
 */
export const validateEvaluationFields = (state) => {
  const { isEvaluationEnabled, approvalWorkflow, enableJuryReviewer, stagesList = [] } = state;
  if (!isEvaluationEnabled) return null;
  const isManual = String(approvalWorkflow || "manual").toLowerCase() === "manual";
  if (isManual && Boolean(enableJuryReviewer)) {
    if (!stagesList || stagesList.length === 0) {
      return "At least one review stage is required when Jury Reviewer is enabled.";
    }
    for (let sIdx = 0; sIdx < stagesList.length; sIdx++) {
      const s = stagesList[sIdx];
      const stageName = (s.name || s.label || "").trim();
      if (!stageName) {
        return `Stage #${sIdx + 1} must have a name.`;
      }
      const criteria = s.criteria || [];
      if (criteria.length === 0) {
        return `Stage "${stageName}" must have at least one scoring criterion.`;
      }
      let stageWeight = 0;
      for (let cIdx = 0; cIdx < criteria.length; cIdx++) {
        const c = criteria[cIdx];
        const critName = (c.name || c.label || "").trim();
        if (!critName) {
          return `Criterion #${cIdx + 1} in Stage "${stageName}" must have a name.`;
        }
        if (c.weight === null || c.weight === undefined || c.weight === "" || isNaN(Number(c.weight))) {
          return `Weight (%) is required for criterion "${critName}" in Stage "${stageName}".`;
        }
        const w = Number(c.weight);
        if (w > 100) {
          return `Weight for criterion "${critName}" in Stage "${stageName}" cannot exceed 100% (currently ${w}%).`;
        }
        if (w < 0) {
          return `Weight for criterion "${critName}" in Stage "${stageName}" must be at least 0%.`;
        }
        stageWeight += w;
        if (c.maxScore === null || c.maxScore === undefined || c.maxScore === "" || isNaN(Number(c.maxScore)) || Number(c.maxScore) <= 0) {
          return `Max Score for criterion "${critName}" in Stage "${stageName}" must be greater than 0.`;
        }
      }
      if (stageWeight > 100) {
        return `Total criteria weight for Stage "${stageName}" cannot exceed 100% (currently ${stageWeight}%).`;
      }
    }
  }
  return null;
};

/**
 * Validates all required fields for Registration Configuration
 */
export const validateRegistrationFields = (state) => {
  const {
    isRegistrationEnabled,
    registrationStartDate,
    registrationEndDate,
    hasLimit,
    maxLimit,
    isPaid,
    enablePriceTier,
    tiersList = [],
    enableSlotPricing,
    slotsList = [],
    defaultPrice,
    requiresTnc,
    tncList = [],
  } = state;

  if (!isRegistrationEnabled) return null;

  // 1. Dates validation
  if (registrationStartDate && registrationEndDate) {
    if (!dayjs(registrationEndDate).isAfter(dayjs(registrationStartDate))) {
      return "Registration End Date & time must be after Registration Start Date & time.";
    }
  }

  // 2. Capacity validation
  if (hasLimit) {
    if (!maxLimit || isNaN(Number(maxLimit)) || Number(maxLimit) <= 0) {
      return "Please enter a valid Maximum Capacity greater than 0.";
    }
  }

  // 3. Pricing validation
  if (isPaid) {
    if (enablePriceTier) {
      if (!tiersList || tiersList.length === 0) {
        return "Please add at least one Price Tier or disable Price Tiers.";
      }
      for (let i = 0; i < tiersList.length; i++) {
        const tier = tiersList[i];
        const tierName = tier.name || tier.label || tier.tierName;
        if (!tierName || !tierName.trim()) {
          return `Price Tier #${i + 1} must have a name.`;
        }
        const tierPrice = tier.price !== undefined && tier.price !== null ? tier.price : tier.amount;
        if (
          tierPrice === null ||
          tierPrice === undefined ||
          tierPrice === "" ||
          isNaN(Number(tierPrice)) ||
          Number(tierPrice) < 0
        ) {
          return `Price Tier "${tierName.trim()}" must have a valid price (>= 0).`;
        }
        const tierOpens = tier.windowOpens || tier.startsAt;
        const tierCloses = tier.windowCloses || tier.validTill || tier.endsAt;
        if (
          tierOpens &&
          tierCloses &&
          !dayjs(tierCloses).isAfter(dayjs(tierOpens))
        ) {
          return `Price Tier "${tierName.trim()}" closing time must be after its opening time.`;
        }
      }
    } else if (enableSlotPricing) {
      if (!slotsList || slotsList.length === 0) {
        return "Please add at least one Slot or disable Slot Pricing.";
      }
      for (let i = 0; i < slotsList.length; i++) {
        const slot = slotsList[i];
        const slotName = slot.name || slot.slotName || slot.label;
        if (!slotName || !slotName.trim()) {
          return `Slot #${i + 1} must have a name.`;
        }
        const slotPrice = slot.price !== undefined && slot.price !== null ? slot.price : slot.amount;
        if (
          slotPrice === null ||
          slotPrice === undefined ||
          slotPrice === "" ||
          isNaN(Number(slotPrice)) ||
          Number(slotPrice) < 0
        ) {
          return `Slot "${slotName.trim()}" must have a valid price (>= 0).`;
        }
        if (!slot.duration || isNaN(Number(slot.duration)) || Number(slot.duration) <= 0) {
          return `Slot "${slotName.trim()}" must have a valid duration in minutes (> 0).`;
        }
      }
    } else {
      // Flat fee / default price
      if (
        defaultPrice === null ||
        defaultPrice === undefined ||
        defaultPrice === "" ||
        isNaN(Number(defaultPrice)) ||
        Number(defaultPrice) < 0
      ) {
        return "Default Amount / Fee is required and must be >= 0 when Pricing is enabled.";
      }
    }
  }

  // 4. Terms and conditions validation: if requiresTnc is enabled on UI, description content is required
  if (requiresTnc) {
    const termContent = tncList[0]?.content || tncList[0]?.tncText;
    if (isTncContentEmpty(termContent)) {
      return "Terms & Conditions description is required when Mandatory to Accept is enabled.";
    }
  }

  return null;
};

/**
 * Build Registration Configuration Payload
 */
export const buildRegistrationConfigPayload = ({
  regState,
  commonState,
}) => {
  const {
    isRegistrationEnabled,
    approvalMechanism = "MANUAL_APPROVE",
    allowGuestSubmission = false,
    hasLimit,
    maxLimit,
    waitlistEnabled,
    isPaid,
    currency,
    defaultPrice,
    enablePriceTier,
    enableSlotPricing,
    tiersList = [],
    slotsList = [],
    requiresTnc,
    tncList = [],
    registrationStartDate,
    registrationEndDate,
  } = regState;

  const {
    formId,
    selectedEvent,
    eventStartDate,
    eventEndDate,
    accessibilityOption,
    invitedEmails,
    allowMultipleSubmissions,
    allowEditResponse,
  } = commonState;

  if (!isRegistrationEnabled) return null;

  const scheduleStartDate = registrationStartDate || eventStartDate;
  const scheduleEndDate = registrationEndDate || eventEndDate;
  const normalizedMaxLimit =
    hasLimit && maxLimit !== null && maxLimit !== undefined && maxLimit !== ""
      ? Number(maxLimit)
      : null;

  const toIsoString = (date) =>
    date ? (dayjs.isDayjs(date) ? date.toISOString() : date) : undefined;
  const pricingModel = !isPaid
    ? "NONE"
    : enableSlotPricing
    ? "SLOT"
    : enablePriceTier
    ? "TIER"
    : "FLAT";

  return {
    ownerType: selectedEvent ? "EVENT" : "FORM",
    relationships: {
      ...(selectedEvent ? { eventId: selectedEvent } : {}),
      ...(formId ? { formId } : {}),
    },
    configuration: {
      approvalMechanism,
      allowGuestSubmission: Boolean(allowGuestSubmission),
      ...(scheduleStartDate ? { opensAt: toIsoString(scheduleStartDate) } : {}),
      ...(scheduleEndDate ? { closesAt: toIsoString(scheduleEndDate) } : {}),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
      capacity: {
        isWaitlistEnabled: Boolean(waitlistEnabled),
        maxRegistrations: normalizedMaxLimit,
      },
      accessibility: {
        type: normalizeRegistrationAccessType(accessibilityOption),
        invitedEmails: normalizeRegistrationAccessType(accessibilityOption).startsWith("invite_")
          ? (invitedEmails || [])
          : [],
      },
      allowMultipleSubmissions: Boolean(allowMultipleSubmissions),
      allowEditResponse: Boolean(allowEditResponse),
    },
    pricing: isPaid
      ? {
          pricingModel,
          ...(currency ? { currency } : {}),
          ...(defaultPrice !== null && defaultPrice !== undefined && defaultPrice !== ""
            ? { defaultPrice: Number(defaultPrice) }
            : {}),
          ...(enablePriceTier && tiersList?.length > 0
            ? {
                tiers: tiersList.map((t, i) => {
                  const sAt = t.windowOpens
                    ? (dayjs.isDayjs(t.windowOpens) ? t.windowOpens.toISOString() : t.windowOpens)
                    : (t.startsAt ? (dayjs.isDayjs(t.startsAt) ? t.startsAt.toISOString() : t.startsAt) : undefined);
                  const eAt = t.windowCloses
                    ? (dayjs.isDayjs(t.windowCloses) ? t.windowCloses.toISOString() : t.windowCloses)
                    : (t.validTill ? (dayjs.isDayjs(t.validTill) ? t.validTill.toISOString() : t.validTill) : (t.endsAt ? (dayjs.isDayjs(t.endsAt) ? t.endsAt.toISOString() : t.endsAt) : undefined));
                  const pr = Number(t.price ?? t.amount) || 0;
                  const lbl = t.name || t.label || t.tierName || `Tier ${i + 1}`;
                  return {
                    tierId: t.tierId || `tier_${i + 1}`,
                    tierCode: t.tierCode || `TIER_${i + 1}`,
                    label: lbl,
                    amount: pr,
                    ...(sAt ? { startsAt: sAt } : {}),
                    ...(eAt ? { endsAt: eAt } : {}),
                    description: t.description || "",
                    isActive: t.isActive !== false,
                  };
                }),
              }
            : {}),
          ...(enableSlotPricing && slotsList?.length > 0
            ? {
                slots: slotsList.map((s, i) => {
                  const sTitle = s.name || s.slotName || s.label || `Slot ${i + 1}`;
                  const sPrice = Number(s.price ?? s.amount) || 0;
                  const durationMinutes = s.durationMinutes ?? s.duration ?? 60;
                  return {
                    slotId: s.slotId || `slot_${i + 1}`,
                    label: sTitle,
                    ...(s.slotCode ? { slotCode: s.slotCode } : {}),
                    durationMinutes: Number.isFinite(Number(durationMinutes))
                      ? Number(durationMinutes)
                      : 60,
                    amount: sPrice,
                    minQuantity: s.minQuantity ?? null,
                    maxQuantity: s.maxQuantity ?? null,
                    slotCapacity: s.slotCapacity ?? null,
                    description: s.description || "",
                    isActive: s.isActive !== false,
                  };
                }),
              }
            : {}),
        }
      : { pricingModel },
    termsConfig: {
      requiresTnc: Boolean(requiresTnc),
      tnc: isTncContentEmpty(tncList[0]?.content || tncList[0]?.tncText || "")
        ? []
        : [
            {
              tncText: (tncList[0]?.content || tncList[0]?.tncText || "").trim(),
            },
          ],
    },
  };
};

export const buildRegistrationConfigPatch = ({
  payload,
  currentSnapshot,
  baselineSnapshot,
  formId,
  registrationConfigId,
}) => {
  const baseline = typeof baselineSnapshot === "string"
    ? JSON.parse(baselineSnapshot)
    : baselineSnapshot;
  const request = {
    formId,
    ...(registrationConfigId ? { registrationConfigId } : {}),
  };

  if (!baseline || !currentSnapshot || !payload || !registrationConfigId) {
    return { ...payload, ...request };
  }

  const configuration = {};
  const pricing = {};
  const termsConfig = {};
  const configPayload = payload.configuration || {};
  const pricingPayload = payload.pricing || {};
  const termsPayload = payload.termsConfig || {};
  const changed = (key) =>
    JSON.stringify(currentSnapshot[key]) !== JSON.stringify(baseline[key]);

  if (changed("registrationStartDate")) {
    configuration.opensAt = configPayload.opensAt ?? null;
  }
  if (changed("registrationEndDate")) {
    configuration.closesAt = configPayload.closesAt ?? null;
  }
  if (changed("waitlistEnabled")) {
    configuration.capacity = {
      ...configuration.capacity,
      isWaitlistEnabled: configPayload.capacity?.isWaitlistEnabled,
    };
  }
  if (changed("maxLimit") || changed("hasLimit")) {
    configuration.capacity = {
      ...configuration.capacity,
      maxRegistrations: configPayload.capacity?.maxRegistrations ?? null,
    };
  }
  if (changed("accessibilityOption")) {
    configuration.accessibility = {
      ...configuration.accessibility,
      type: configPayload.accessibility?.type,
      invitedEmails: configPayload.accessibility?.invitedEmails || [],
    };
  } else if (changed("invitedEmails")) {
    configuration.accessibility = {
      invitedEmails: configPayload.accessibility?.invitedEmails || [],
    };
  }
  if (changed("allowMultipleSubmissions")) {
    configuration.allowMultipleSubmissions = configPayload.allowMultipleSubmissions;
  }
  if (changed("allowEditResponse")) {
    configuration.allowEditResponse = configPayload.allowEditResponse;
  }
  if (changed("approvalMechanism")) {
    configuration.approvalMechanism = configPayload.approvalMechanism;
  }
  if (changed("allowGuestSubmission")) {
    configuration.allowGuestSubmission = configPayload.allowGuestSubmission;
  }

  if (
    changed("isPaid") ||
    changed("enablePriceTier") ||
    changed("enableSlotPricing")
  ) {
    pricing.pricingModel = pricingPayload.pricingModel;
  }
  if (changed("currency")) pricing.currency = pricingPayload.currency;
  if (changed("defaultPrice")) pricing.defaultPrice = pricingPayload.defaultPrice ?? null;
  if (changed("tiersList")) pricing.tiers = pricingPayload.tiers || [];
  if (changed("slotsList")) pricing.slots = pricingPayload.slots || [];

  if (changed("requiresTnc")) {
    termsConfig.requiresTnc = termsPayload.requiresTnc;
  }
  if (changed("tncList")) termsConfig.tnc = termsPayload.tnc || [];

  if (Object.keys(configuration).length) request.configuration = configuration;
  if (Object.keys(pricing).length) request.pricing = pricing;
  if (Object.keys(termsConfig).length) request.termsConfig = termsConfig;

  return request;
};

/**
 * Build Evaluation Configuration Payload
 */
export const buildEvaluationConfigPayload = ({
  evalState,
  commonState,
}) => {
  const {
    isEvaluationEnabled,
    approvalWorkflow,
    enableJuryReviewer,
    stagesList = [],
    metadata,
  } = evalState;

  const { formId, selectedEvent } = commonState;

  const isEvaluationActive = Boolean(isEvaluationEnabled);
  if (!isEvaluationActive) return null;

  const isManual = String(approvalWorkflow || "manual").toLowerCase() === "manual";
  const effectiveEnableJury = isManual && Boolean(enableJuryReviewer);
  const effectiveStages = isManual && effectiveEnableJury ? (stagesList || []) : [];

  return {
    ...(selectedEvent ? { eventId: selectedEvent } : {}),
    ownerType: selectedEvent ? "EVENT" : "FORM",
    status: "DRAFT",
    ...(formId ? { formId } : {}),
    ...(evalState.existingEvaluationConfigId
      ? { evaluationConfigId: evalState.existingEvaluationConfigId }
      : (evalState.evaluationConfigId ? { evaluationConfigId: evalState.evaluationConfigId } : {})),
    stages: effectiveStages.map((s, idx) => {
      const stageCode =
        s.stage ||
        (s.label || s.name || "").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "") ||
        `ROUND_${idx + 1}`;
      const stageLabel = (s.label || s.name || `Stage ${idx + 1}`).trim();
      const stageDesc = s.description || s.objective || "";
      const stageObj = s.objective || s.description || "";
      return {
        ...(s.stageId ? { stageId: s.stageId } : {}),
        stage: stageCode,
        stageIndex: s.stageIndex || idx + 1,
        label: stageLabel,
        name: stageLabel,
        objective: stageObj,
        description: stageDesc,
        isEnabled: s.isEnabled !== undefined ? Boolean(s.isEnabled) : true,
        isBlindReview: Boolean(s.isBlindReview),
        criteria: (s.criteria || []).map((c, cIdx) => {
          const critLabel = (c.label || c.name || `Criterion ${cIdx + 1}`).trim();
          const critKey =
            c.key ||
            critLabel.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") ||
            `crit_${cIdx + 1}`;
          return {
            ...(c.criteriaId ? { criteriaId: c.criteriaId } : {}),
            key: critKey,
            label: critLabel,
            name: critLabel,
            weight: c.weight !== undefined && c.weight !== null ? Number(c.weight) : 1,
            maxScore: c.maxScore !== undefined && c.maxScore !== null ? Math.max(0, parseInt(c.maxScore, 10)) : 100,
            description: c.description || "",
          };
        }),
      };
    }),
    metadata: {
      ...(metadata && typeof metadata === "object" ? metadata : {}),
    },
    approvalMechanism: isManual ? "manual" : "auto",
    enableJuryReviewer: effectiveEnableJury,
  };
};
