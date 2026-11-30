import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import {
  getCurrencySymbol,
  POPULAR_CURRENCY_CODES,
  CURRENCY_OPTIONS,
} from "../currencyData";

dayjs.extend(utc);
dayjs.extend(timezone);

export { getCurrencySymbol, POPULAR_CURRENCY_CODES, CURRENCY_OPTIONS };

export const normalizeApprovalMechanism = (value) => {
  const mechanism = String(value || "").trim().toLowerCase();
  if (mechanism.includes("manual")) return "manual";
  if (mechanism.includes("auto")) return "auto";
  return "";
};

// Parses UTC or date representation to Indian Standard Time (IST / Asia/Kolkata)
export const parseDateToIST = (dateVal) => {
  if (!dateVal) return null;
  if (dayjs.isDayjs(dateVal)) {
    return dateVal.tz ? dateVal.tz("Asia/Kolkata") : dateVal;
  }
  const parsed = dayjs.utc(dateVal).tz("Asia/Kolkata");
  return parsed.isValid() ? parsed : null;
};

// Quill modules for Terms and conditions rich text editor
export const TNC_QUILL_MODULES = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline", "strike"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["link", "clean"],
  ],
};

export const isLikelyId = (str) => {
  if (!str || typeof str !== "string") return true;
  const s = str.trim();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(s) || s.startsWith("evt_");
};

export const resolveEventIsPrivate = (item) => {
  if (!item) return false;
  const vis = String(
    item.eventInfo?.visibility ||
    item.behaviour?.visibility ||
    item.visibility ||
    item.raw?.eventInfo?.visibility ||
    item.raw?.behaviour?.visibility ||
    item.raw?.visibility ||
    ""
  ).toLowerCase();

  return (
    vis === "private" ||
    Boolean(item.isPrivate) ||
    Boolean(item.is_private) ||
    Boolean(item.raw?.isPrivate) ||
    Boolean(item.raw?.is_private) ||
    item.behaviour?.accessType === "private" ||
    item.accessType === "private" ||
    item.raw?.behaviour?.accessType === "private"
  );
};

export const extractEventDates = (item) => {
  if (!item || typeof item !== "object") return { startDate: null, endDate: null };
  const raw = item.raw || item;
  if (raw.schedule?.isDatesAnnounced === false) {
    return { startDate: null, endDate: null };
  }
  const evStart = raw.schedule?.startsAt || raw.startDate || raw.schedule?.startDate;
  const evEnd = raw.schedule?.endsAt || raw.endDate || raw.schedule?.endDate;
  return {
    startDate: parseDateToIST(evStart),
    endDate: parseDateToIST(evEnd),
  };
};

// Validates whether rich text / HTML content has actual text
export const isTncContentEmpty = (raw) => {
  if (!raw || typeof raw !== "string") return true;
  const textOnly = raw
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&#160;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return textOnly.length === 0;
};

export const normalizeRegistrationAccessType = (value) => {
  const normalized = value === "invite_only" ? "invite_only_logged_in" : value;
  return ["public", "logged_in", "invite_only_public", "invite_only_logged_in"].includes(normalized)
    ? normalized
    : "public";
};

// Extracts comparable normalized registration snapshot from backend response or raw object
export const extractComparableFromReg = (actualReg) => {
  if (!actualReg || typeof actualReg !== "object") return null;
  const configuration = actualReg.configuration || {};
  const cap = configuration.capacity || actualReg.capacity || {};
  const accessibility = configuration.accessibility || actualReg.accessibility || {};
  const resolvedLimit =
    cap.maxRegistrations !== undefined && cap.maxRegistrations !== null
      ? cap.maxRegistrations
      : cap.maxLimit !== undefined && cap.maxLimit !== null
      ? cap.maxLimit
      : null;
  const hasLimitVal = cap.hasLimit !== undefined ? Boolean(cap.hasLimit) : resolvedLimit !== null;

  const opensAtVal =
    actualReg.configuration?.opensAt ||
    actualReg.configuration?.schedule?.opensAt ||
    actualReg.schedule?.opensAt ||
    actualReg.schedule?.startsAt ||
    actualReg.opensAt;
  const closesAtVal =
    actualReg.configuration?.closesAt ||
    actualReg.configuration?.schedule?.closesAt ||
    actualReg.configuration?.deadline ||
    actualReg.schedule?.closesAt ||
    actualReg.schedule?.deadline ||
    actualReg.schedule?.endsAt ||
    actualReg.closesAt;

  const pricing = actualReg.pricing || {};
  const pModel = String(pricing.pricingModel || "").toUpperCase();
  const hasPaid = Boolean(
    pricing.isPaid ??
    (pModel === "FLAT" || pModel === "TIER" || pModel === "SLOT" || (pricing.amount !== undefined && pricing.amount > 0) || (pricing.defaultPrice !== undefined && pricing.defaultPrice > 0))
  );
  const hasSlots = pModel === "SLOT" || Boolean(pricing.enableSlotPricing);
  const hasTiers = !hasSlots && (pModel === "TIER" || Boolean(pricing.enablePriceTier));
  const resolvedAmount = pricing.amount !== undefined && pricing.amount !== null
    ? Number(pricing.amount)
    : pricing.defaultPrice !== undefined && pricing.defaultPrice !== null
    ? Number(pricing.defaultPrice)
    : 0;

  const terms = actualReg.termsConfig || actualReg.terms || {};

  return {
    isRegistrationEnabled: true,
    registrationStartDate: opensAtVal && dayjs(opensAtVal).isValid() ? dayjs(opensAtVal).toISOString() : null,
    registrationEndDate: closesAtVal && dayjs(closesAtVal).isValid() ? dayjs(closesAtVal).toISOString() : null,
    hasLimit: Boolean(hasLimitVal),
    maxLimit: hasLimitVal && resolvedLimit !== null && resolvedLimit !== undefined ? Number(resolvedLimit) : null,
    waitlistEnabled: cap.isWaitlistEnabled !== undefined ? Boolean(cap.isWaitlistEnabled) : Boolean(cap.waitlistEnabled),
    accessibilityOption: normalizeRegistrationAccessType(accessibility.type),
    invitedEmails: Array.isArray(accessibility.invitedEmails) ? [...accessibility.invitedEmails].sort() : [],
    allowMultipleSubmissions: Boolean(configuration.allowMultipleSubmissions),
    allowEditResponse: configuration.allowEditResponse === undefined
      ? true
      : Boolean(configuration.allowEditResponse),
    isPaid: Boolean(hasPaid),
    currency: pricing.currency || "INR",
    defaultPrice: hasPaid && resolvedAmount ? Number(resolvedAmount) : 0,
    enablePriceTier: Boolean(hasTiers),
    enableSlotPricing: Boolean(hasSlots),
    tiersList: (hasPaid && hasTiers && Array.isArray(pricing.tiers))
      ? pricing.tiers.map((t) => ({
          name: (t.label || t.name || t.tierName || "").trim(),
          price: Number(t.amount !== undefined && t.amount !== null ? t.amount : t.price !== undefined && t.price !== null ? t.price : 0),
          quota: t.quota !== undefined && t.quota !== null ? Number(t.quota) : (t.availableSeats !== undefined && t.availableSeats !== null ? Number(t.availableSeats) : null),
          minQuantity: t.minQuantity !== undefined && t.minQuantity !== null ? Number(t.minQuantity) : 1,
          windowOpens: (t.startsAt || t.windowOpens) && dayjs(t.startsAt || t.windowOpens).isValid() ? dayjs(t.startsAt || t.windowOpens).toISOString() : null,
          windowCloses: (t.endsAt || t.windowCloses || t.validTill) && dayjs(t.endsAt || t.windowCloses || t.validTill).isValid() ? dayjs(t.endsAt || t.windowCloses || t.validTill).toISOString() : null,
        }))
      : [],
    slotsList: (hasPaid && hasSlots && Array.isArray(pricing.slots))
      ? pricing.slots.map((s) => ({
          name: (s.name || s.slotName || s.label || "").trim(),
          price: Number(s.price !== undefined && s.price !== null ? s.price : s.amount !== undefined && s.amount !== null ? s.amount : 0),
          duration: s.duration !== undefined && s.duration !== null ? Number(s.duration) : 60,
          minQuantity: s.minQuantity !== undefined && s.minQuantity !== null ? Number(s.minQuantity) : null,
          maxQuantity: s.maxQuantity !== undefined && s.maxQuantity !== null ? Number(s.maxQuantity) : null,
        }))
      : [],
    requiresTnc: Boolean(terms.requiresTnc),
    tncList: (Array.isArray(terms.tnc) && terms.tnc.length > 0 && !isTncContentEmpty(typeof terms.tnc[0] === "string" ? terms.tnc[0] : (terms.tnc[0]?.content || terms.tnc[0]?.tncText || "")))
      ? [
          {
            content: (typeof terms.tnc[0] === "string" ? terms.tnc[0] : (terms.tnc[0]?.content || terms.tnc[0]?.tncText || "")).trim(),
          },
        ]
      : [],
  };
};

// Extracts comparable normalized evaluation snapshot from backend response or raw object
export const extractComparableFromEval = (actualEval) => {
  if (!actualEval || typeof actualEval !== "object") return null;
  const isEvalOn = actualEval.isEvaluationEnabled !== undefined ? Boolean(actualEval.isEvaluationEnabled) : true;
  const stages = Array.isArray(actualEval.stages) ? actualEval.stages : [];
  const approvalMechanism =
    actualEval.approvalMechanism ||
    actualEval.metadata?.approvalMechanism ||
    actualEval.metadata?.approvalWorkflow ||
    actualEval.metadata?.approval_workflow ||
    actualEval.approvalWorkflow ||
    actualEval.approval_workflow ||
    actualEval.workflow;
  return {
    isEvaluationEnabled: isEvalOn,
    approvalWorkflow:
      normalizeApprovalMechanism(approvalMechanism) ||
      (stages.length > 0 ? "manual" : ""),
    enableJuryReviewer: actualEval.enableJuryReviewer !== undefined
      ? Boolean(actualEval.enableJuryReviewer)
      : (Array.isArray(actualEval.stages) && actualEval.stages.length > 0),
    stages: stages.map((s, idx) => ({
          ...(s.stageId ? { stageId: s.stageId } : {}),
          stage: s.stage || (s.label || s.name || "").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "") || `ROUND_${idx + 1}`,
          label: (s.label || s.name || `Stage ${idx + 1}`).trim(),
          description: s.description || s.objective || "",
          isEnabled: s.isEnabled !== undefined ? Boolean(s.isEnabled) : true,
          isBlindReview: Boolean(s.isBlindReview),
          criteria: (s.criteria || []).map((c, cIdx) => {
            const critLabel = (c.label || c.name || `Criterion ${cIdx + 1}`).trim();
            const critKey =
              c.key ||
              critLabel.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") ||
              `crit_${cIdx + 1}`;
            return {
              key: critKey,
              label: critLabel,
              weight: c.weight !== undefined && c.weight !== null ? Number(c.weight) : 1,
              maxScore: c.maxScore !== undefined && c.maxScore !== null ? Math.max(0, parseInt(c.maxScore, 10)) : 100,
              description: c.description || "",
            };
          }),
        })),
  };
};
