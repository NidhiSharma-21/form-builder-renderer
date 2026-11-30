import { useState, useRef, useCallback, useMemo } from "react";
import { Form, message } from "antd";
import dayjs from "dayjs";
import fetchData from "../../utilities/commonUtilities";
import { urlsForms } from "../../constants/urlsForms";
import { extractRegConfigObject } from "../builder/formBuilderUtils";
import {
  extractComparableFromReg,
  isTncContentEmpty,
  normalizeRegistrationAccessType,
  parseDateToIST,
} from "./formSettingsUtils";
import {
  isRegistrationDataFilledHelper,
  validateRegistrationFields,
} from "./formSettingsPayloadUtils";
import { getTierColumns, getSlotColumns } from "./registrationColumns";

export const useRegistrationConfig = ({
  formId,
  isPublishedLocked,
  onUpdateExternalFields,
  accessibilityOption,
  invitedEmails,
  allowMultipleSubmissions,
  allowEditResponse,
}) => {
  // Registration is always on for forms: the registration config is always saved, since it also holds
  // accessibility and submission rules (allow multiple / allow edit).
  const isRegistrationEnabled = true;
  const [registrationStartDate, _setRegistrationStartDate] = useState(null);
  const [registrationEndDate, _setRegistrationEndDate] = useState(null);

  const setRegistrationStartDate = useCallback((val) => {
    _setRegistrationStartDate(parseDateToIST(val));
  }, []);

  const setRegistrationEndDate = useCallback((val) => {
    _setRegistrationEndDate(parseDateToIST(val));
  }, []);
  const [hasLimit, setHasLimit] = useState(false);
  const [maxLimit, setMaxLimit] = useState(null);
  const [waitlistEnabled, setWaitlistEnabled] = useState(false);
  const [approvalMechanism, setApprovalMechanism] = useState("MANUAL_APPROVE");
  const [allowGuestSubmission, setAllowGuestSubmission] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [pricingModel, setPricingModel] = useState("NONE");
  const [currency, setCurrency] = useState("INR");
  const [defaultPrice, setDefaultPrice] = useState(null);
  const [enablePriceTier, setEnablePriceTier] = useState(false);
  const [enableSlotPricing, setEnableSlotPricing] = useState(false);
  const [tiersList, setTiersList] = useState([]);
  const [slotsList, setSlotsList] = useState([]);
  const [hasTnc, setHasTnc] = useState(false);
  const [requiresTnc, setRequiresTnc] = useState(false);
  const [tncList, setTncList] = useState([]);
  const [tncVersions, setTncVersions] = useState([]);
  const [activeTncVersion, setActiveTncVersion] = useState("1.0");
  const [selectedTncVersion, setSelectedTncVersion] = useState("1.0");

  const [existingRegistrationConfigId, setExistingRegistrationConfigId] = useState("");
  const [hasSavedRegistration, setHasSavedRegistration] = useState(false);
  const [updatingRegistration, setUpdatingRegistration] = useState(false);
  const [deletingRegistration, setDeletingRegistration] = useState(false);
  const savedRegistrationBaselineRef = useRef(null);
  const [savedBaselineVersion, setSavedBaselineVersion] = useState(0);

  const hasRegistrationConfig = Boolean(existingRegistrationConfigId || hasSavedRegistration);

  // Modals state
  const [tierModalVisible, setTierModalVisible] = useState(false);
  const [editingTierIndex, setEditingTierIndex] = useState(null);
  const [tierForm] = Form.useForm();

  const [slotModalVisible, setSlotModalVisible] = useState(false);
  const [editingSlotIndex, setEditingSlotIndex] = useState(null);
  const [slotForm] = Form.useForm();

  // Populate registration config into state
  const populateRegistrationConfig = useCallback((regResData) => {
    if (!regResData || typeof regResData !== "object") return;
    const actualReg = extractRegConfigObject(regResData) || regResData;

    const regId =
      actualReg.registrationConfigId ||
      actualReg.registrationConfig?.registrationConfigId ||
      regResData?.registrationConfigId ||
      regResData?.registrationConfig?.registrationConfigId ||
      regResData?.result?.registrationConfigId ||
      regResData?.result?.registrationConfig?.registrationConfigId ||
      regResData?.data?.registrationConfigId ||
      regResData?.data?.registrationConfig?.registrationConfigId ||
      regResData?.response?.data?.registrationConfigId ||
      regResData?.response?.data?.registrationConfig?.registrationConfigId ||
      actualReg.configuration?.registrationConfigId ||
      "";
    if (regId) {
      setExistingRegistrationConfigId(regId);
    }


    const configuration = actualReg.configuration || {};
    const cap = configuration.capacity || actualReg.capacity || {};
    setApprovalMechanism(configuration.approvalMechanism || "MANUAL_APPROVE");
    setAllowGuestSubmission(Boolean(configuration.allowGuestSubmission));
    const resolvedLimit =
      cap.maxRegistrations !== undefined && cap.maxRegistrations !== null
        ? cap.maxRegistrations
        : cap.maxLimit !== undefined && cap.maxLimit !== null
        ? cap.maxLimit
        : null;

    if (cap.hasLimit !== undefined) {
      setHasLimit(Boolean(cap.hasLimit));
    } else if (resolvedLimit !== null) {
      setHasLimit(true);
    }

    if (resolvedLimit !== null) {
      setMaxLimit(resolvedLimit);
    }

    const resolvedWaitlist =
      cap.isWaitlistEnabled !== undefined
        ? Boolean(cap.isWaitlistEnabled)
        : cap.waitlistEnabled !== undefined
        ? Boolean(cap.waitlistEnabled)
        : false;
    setWaitlistEnabled(resolvedWaitlist);

    const opensAtVal =
      actualReg.configuration?.opensAt ||
      actualReg.configuration?.schedule?.opensAt ||
      actualReg.schedule?.opensAt ||
      actualReg.schedule?.startsAt ||
      actualReg.opensAt;
    if (opensAtVal) {
      setRegistrationStartDate(opensAtVal);
    }

    const closesAtVal =
      actualReg.configuration?.closesAt ||
      actualReg.configuration?.schedule?.closesAt ||
      actualReg.configuration?.deadline ||
      actualReg.schedule?.closesAt ||
      actualReg.schedule?.deadline ||
      actualReg.schedule?.endsAt ||
      actualReg.closesAt;
    if (closesAtVal) {
      setRegistrationEndDate(closesAtVal);
    }

    const acc = actualReg.configuration?.accessibility || actualReg.accessibility;
    if (onUpdateExternalFields) {
      onUpdateExternalFields({
        accessibility: acc,
        allowMultipleSubmissions: actualReg.configuration?.allowMultipleSubmissions,
        allowEditResponse: actualReg.configuration?.allowEditResponse,
      });
    }

    const pricing = actualReg.pricing || {};
    const pModel = String(pricing.pricingModel || "").toUpperCase();
    const hasPaid = Boolean(
      pricing.isPaid ??
      (pModel === "FLAT" || pModel === "TIER" || pModel === "SLOT" || (pricing.amount !== undefined && pricing.amount > 0) || (pricing.defaultPrice !== undefined && pricing.defaultPrice > 0))
    );
    setIsPaid(hasPaid);

    const hasSlots = pModel === "SLOT" || Boolean(pricing.enableSlotPricing);
    const hasTiers = !hasSlots && (pModel === "TIER" || Boolean(pricing.enablePriceTier));

    setEnableSlotPricing(hasSlots);
    setEnablePriceTier(hasTiers);
    setPricingModel(hasSlots ? "SLOT" : hasTiers ? "TIER" : hasPaid ? "FLAT" : "NONE");

    if (pricing.currency) setCurrency(pricing.currency || "INR");
    const rawAmt = pricing.amount !== undefined && pricing.amount !== null
      ? pricing.amount
      : pricing.defaultPrice;
    if (rawAmt !== undefined && rawAmt !== null) {
      setDefaultPrice(rawAmt);
    }

    if (Array.isArray(pricing.tiers)) {
      setTiersList(
        pricing.tiers.map((t, idx) => {
          const tierPrice = t.amount !== undefined ? t.amount : t.price !== undefined ? t.price : null;
          const tierTitle = t.label || t.name || t.tierName || "";
          return {
            tierId: t.tierId || t.tierCode || `tier_${Date.now()}_${idx}`,
            tierCode: t.tierCode || t.name || `TIER_${idx + 1}`,
            name: tierTitle,
            label: tierTitle,
            tierName: tierTitle,
            price: tierPrice,
            amount: tierPrice,
            windowOpens: t.startsAt
              ? parseDateToIST(t.startsAt)
              : t.windowOpens
              ? parseDateToIST(t.windowOpens)
              : null,
            windowCloses: t.endsAt
              ? parseDateToIST(t.endsAt)
              : t.windowCloses
              ? parseDateToIST(t.windowCloses)
              : t.validTill
              ? parseDateToIST(t.validTill)
              : null,
            validTill: t.endsAt
              ? parseDateToIST(t.endsAt)
              : t.windowCloses
              ? parseDateToIST(t.windowCloses)
              : t.validTill
              ? parseDateToIST(t.validTill)
              : null,
            description: t.description || "",
            quota:
              t.quota !== undefined
                ? t.quota
                : t.availableSeats !== undefined
                ? t.availableSeats
                : null,
            availableSeats:
              t.quota !== undefined
                ? t.quota
                : t.availableSeats !== undefined
                ? t.availableSeats
                : null,
            minQuantity: t.minQuantity !== undefined && t.minQuantity !== null ? Number(t.minQuantity) : 1,
            _id: t._id,
            isActive: t.isActive !== false,
          };
        })
      );
    }

    if (Array.isArray(pricing.slots)) {
      setSlotsList(
        pricing.slots.map((s, idx) => {
          const slotPrice = s.price !== undefined ? s.price : s.amount !== undefined ? s.amount : null;
          const slotTitle = s.name || s.slotName || s.label || "";
          return {
            slotId: s.slotId || `slot_${Date.now()}_${idx}`,
            slotCode: s.slotCode,
            name: slotTitle,
            slotName: slotTitle,
            label: slotTitle,
            duration: s.durationMinutes !== undefined && s.durationMinutes !== null
              ? s.durationMinutes
              : s.duration !== undefined
                ? s.duration
                : 60,
            durationMinutes: s.durationMinutes ?? s.duration ?? 60,
            price: slotPrice,
            amount: slotPrice,
            minQuantity: s.minQuantity !== undefined ? s.minQuantity : null,
            maxQuantity: s.maxQuantity !== undefined ? s.maxQuantity : null,
            slotCapacity: s.slotCapacity ?? null,
            description: s.description || "",
            isActive: s.isActive !== false,
          };
        })
      );
    }

    const terms = actualReg.termsConfig || actualReg.terms || {};
    const isReqTnc = Boolean(terms.requiresTnc);
    setRequiresTnc(isReqTnc);

    const activeItem = Array.isArray(terms.tnc) && terms.tnc.length > 0 ? terms.tnc[0] : null;
    const initialText = typeof activeItem === "string"
      ? activeItem
      : (activeItem?.content || activeItem?.tncText || "");

    setHasTnc(Boolean(initialText));

    if (initialText) {
      setTncList([
        {
          id: activeItem?.id || activeItem?._id || `tnc_${Date.now()}`,
          content: initialText,
          tncText: initialText,
        },
      ]);
    } else {
      setTncList([]);
    }

    const vMap = new Map();
    if (Array.isArray(terms.tnc)) {
      terms.tnc.forEach((item) => {
        if (item && typeof item === "object") {
          if (Array.isArray(item.versions)) {
            item.versions.forEach((iv) => {
              const ivVer = typeof iv === "object" ? (iv.version || iv.id) : String(iv);
              if (ivVer && !vMap.has(String(ivVer))) {
                vMap.set(String(ivVer), {
                  version: String(ivVer),
                  content: typeof iv === "object" ? (iv.content || iv.tncText || "") : "",
                  isRequired: typeof iv === "object" ? (iv.isRequired !== false) : true,
                  isActive: typeof iv === "object" ? Boolean(iv.isActive) : false,
                });
              }
            });
          } else if (item.version) {
            const ver = String(item.version);
            if (!vMap.has(ver)) {
              vMap.set(ver, {
                version: ver,
                content: item.content || item.tncText || "",
                isRequired: item.isRequired !== false,
                isActive: true,
              });
            }
          }
        }
      });
    }

    const historyList = Array.isArray(terms.tncHistory)
      ? terms.tncHistory
      : Array.isArray(terms.history)
      ? terms.history
      : [];

    historyList.forEach((histItem, hIdx) => {
      if (!histItem) return;
      const hVer =
        histItem.version ||
        (Array.isArray(histItem.tnc) && histItem.tnc[0]?.version) ||
        (histItem.tnc && typeof histItem.tnc === "object" && histItem.tnc.version) ||
        `v${hIdx + 1}`;
      let hContent = histItem.content || histItem.tncText || "";
      if (!hContent && Array.isArray(histItem.tnc) && histItem.tnc.length > 0) {
        hContent = histItem.tnc[0]?.tncText || histItem.tnc[0]?.content || "";
      } else if (!hContent && histItem.tnc && typeof histItem.tnc === "object") {
        hContent = histItem.tnc.tncText || histItem.tnc.content || "";
      }

      if (hVer && !vMap.has(String(hVer))) {
        vMap.set(String(hVer), {
          version: String(hVer),
          content: hContent,
          isRequired: histItem.isRequired !== false,
          isActive: false,
        });
      }
    });

    if (Array.isArray(terms.versions)) {
      terms.versions.forEach((v, i) => {
        const vVer = typeof v === "object" ? (v.version || v.versionName || v.id || `v${i + 1}`) : String(v);
        if (vVer && !vMap.has(String(vVer))) {
          vMap.set(String(vVer), {
            version: String(vVer),
            content: typeof v === "object" ? (v.content || v.tncText || v.text || "") : "",
            isRequired: typeof v === "object" ? (v.isRequired !== false) : true,
            isActive: typeof v === "object" ? Boolean(v.isActive) : false,
          });
        }
      });
    }

    let parsedVersions = Array.from(vMap.values());
    const determinedActive =
      terms.tnc?.[0]?.version ||
      terms.activeVersion ||
      terms.currentVersion ||
      parsedVersions.find((v) => v.isActive)?.version ||
      (parsedVersions.length > 0 ? parsedVersions[0]?.version : "1.0");

    if (parsedVersions.length === 0 && (terms.tnc?.[0]?.version || terms.version || terms.activeVersion)) {
      parsedVersions = [
        {
          version: terms.tnc?.[0]?.version || terms.activeVersion || terms.version || "1.0",
          content: terms.tnc?.[0]?.tncText || terms.tnc?.[0]?.content || "",
          tncText: terms.tnc?.[0]?.tncText || terms.tnc?.[0]?.content || "",
          isRequired: true,
          isActive: true,
        },
      ];
    }

    setTncVersions(parsedVersions);
    setActiveTncVersion(determinedActive || "1.0");
    setSelectedTncVersion(determinedActive || "1.0");

    try {
      savedRegistrationBaselineRef.current = JSON.stringify(extractComparableFromReg(actualReg));
      setSavedBaselineVersion((v) => v + 1);
    } catch (e) {
      console.warn("Failed to set savedRegistrationBaselineRef:", e);
    }
  }, [onUpdateExternalFields, setRegistrationStartDate, setRegistrationEndDate]);

  const resetRegistrationConfig = useCallback(() => {
    setRegistrationStartDate(null);
    setRegistrationEndDate(null);
    setHasLimit(false);
    setMaxLimit(null);
    setWaitlistEnabled(false);
    setApprovalMechanism("MANUAL_APPROVE");
    setAllowGuestSubmission(false);
    setIsPaid(false);
    setPricingModel("NONE");
    setCurrency("INR");
    setDefaultPrice(null);
    setEnablePriceTier(false);
    setEnableSlotPricing(false);
    setTiersList([]);
    setSlotsList([]);
    setHasTnc(false);
    setRequiresTnc(false);
    setTncList([]);
    setTncVersions([]);
    setActiveTncVersion("1.0");
    setSelectedTncVersion("1.0");
    setExistingRegistrationConfigId("");
    setHasSavedRegistration(false);
    savedRegistrationBaselineRef.current = null;
    setSavedBaselineVersion((version) => version + 1);
  }, [setRegistrationStartDate, setRegistrationEndDate]);

  // Generates normalized comparable object for registration configuration state
  const getRegistrationComparableSnapshot = useCallback(() => {
    if (!isRegistrationEnabled) return null;
    return {
      isRegistrationEnabled: true,
      registrationStartDate: registrationStartDate && dayjs.isDayjs(registrationStartDate)
        ? registrationStartDate.toISOString()
        : registrationStartDate ? dayjs(registrationStartDate).toISOString() : null,
      registrationEndDate: registrationEndDate && dayjs.isDayjs(registrationEndDate)
        ? registrationEndDate.toISOString()
        : registrationEndDate ? dayjs(registrationEndDate).toISOString() : null,
      hasLimit: Boolean(hasLimit),
      maxLimit: hasLimit && maxLimit !== null && maxLimit !== undefined ? Number(maxLimit) : null,
      waitlistEnabled: Boolean(waitlistEnabled),
      accessibilityOption: normalizeRegistrationAccessType(accessibilityOption),
      invitedEmails: Array.isArray(invitedEmails) ? [...invitedEmails].sort() : [],
      allowMultipleSubmissions: Boolean(allowMultipleSubmissions),
      allowEditResponse: allowEditResponse === undefined ? true : Boolean(allowEditResponse),
      isPaid: Boolean(isPaid),
      currency: currency || "INR",
      defaultPrice: isPaid && defaultPrice !== null && defaultPrice !== undefined ? Number(defaultPrice) : 0,
      enablePriceTier: Boolean(enablePriceTier),
      enableSlotPricing: Boolean(enableSlotPricing),
      tiersList: (isPaid && enablePriceTier && Array.isArray(tiersList))
        ? tiersList.map((t) => ({
            name: (t.name || t.label || t.tierName || "").trim(),
            price: Number(t.price !== undefined && t.price !== null ? t.price : t.amount !== undefined && t.amount !== null ? t.amount : 0),
            quota: t.quota !== undefined && t.quota !== null ? Number(t.quota) : (t.availableSeats !== undefined && t.availableSeats !== null ? Number(t.availableSeats) : null),
            minQuantity: t.minQuantity !== undefined && t.minQuantity !== null ? Number(t.minQuantity) : 1,
            windowOpens: (t.windowOpens || t.startsAt) && dayjs(t.windowOpens || t.startsAt).isValid()
              ? dayjs(t.windowOpens || t.startsAt).toISOString()
              : null,
            windowCloses: (t.windowCloses || t.validTill || t.endsAt) && dayjs(t.windowCloses || t.validTill || t.endsAt).isValid()
              ? dayjs(t.windowCloses || t.validTill || t.endsAt).toISOString()
              : null,
          }))
        : [],
      slotsList: (isPaid && enableSlotPricing && Array.isArray(slotsList))
        ? slotsList.map((s) => ({
            name: (s.name || s.slotName || s.label || "").trim(),
            price: Number(s.price !== undefined && s.price !== null ? s.price : s.amount !== undefined && s.amount !== null ? s.amount : 0),
            duration: s.duration !== undefined && s.duration !== null ? Number(s.duration) : 60,
            minQuantity: s.minQuantity !== undefined && s.minQuantity !== null ? Number(s.minQuantity) : null,
            maxQuantity: s.maxQuantity !== undefined && s.maxQuantity !== null ? Number(s.maxQuantity) : null,
          }))
        : [],
      requiresTnc: (Array.isArray(tncList) && tncList.length > 0 && !isTncContentEmpty(tncList[0].content || tncList[0].tncText))
        ? Boolean(requiresTnc)
        : false,
      tncList: (Array.isArray(tncList) && tncList.length > 0 && !isTncContentEmpty(tncList[0].content || tncList[0].tncText))
        ? [
            {
              content: (tncList[0].content || tncList[0].tncText || "").trim(),
            },
          ]
        : [],
    };
  }, [
    isRegistrationEnabled,
    registrationStartDate,
    registrationEndDate,
    hasLimit,
    maxLimit,
    waitlistEnabled,
    accessibilityOption,
    invitedEmails,
    allowMultipleSubmissions,
    allowEditResponse,
    isPaid,
    currency,
    defaultPrice,
    enablePriceTier,
    enableSlotPricing,
    tiersList,
    slotsList,
    requiresTnc,
    tncList,
  ]);

  const initRegistrationBaseline = useCallback(() => {
    savedRegistrationBaselineRef.current = JSON.stringify(getRegistrationComparableSnapshot());
    setSavedBaselineVersion((v) => v + 1);
  }, [getRegistrationComparableSnapshot]);

  const hasRegistrationChanged = useMemo(() => {
    if (!formId || !isRegistrationEnabled) return false;
    if (!savedRegistrationBaselineRef.current || savedBaselineVersion < 0) return false;
    const current = getRegistrationComparableSnapshot();
    const currentJson = current ? JSON.stringify(current) : null;
    return currentJson !== savedRegistrationBaselineRef.current;
  }, [
    formId,
    isRegistrationEnabled,
    getRegistrationComparableSnapshot,
    savedBaselineVersion,
  ]);

  // Validate Terms & Conditions: If requiresTnc is enabled, description content is needed
  const isTncConfigValid = useMemo(() => {
    if (!requiresTnc) return true;
    const termContent = tncList[0]?.content || tncList[0]?.tncText;
    return !isTncContentEmpty(termContent);
  }, [requiresTnc, tncList]);

  const isRegistrationDataFilled = useCallback(() => {
    return isRegistrationDataFilledHelper({
      isRegistrationEnabled,
      hasLimit,
      maxLimit,
      isPaid,
      defaultPrice,
      enablePriceTier,
      tiersList,
      enableSlotPricing,
      slotsList,
      hasTnc,
      tncList,
      registrationStartDate,
      registrationEndDate,
    });
  }, [
    isRegistrationEnabled,
    hasLimit,
    maxLimit,
    isPaid,
    defaultPrice,
    enablePriceTier,
    tiersList,
    enableSlotPricing,
    slotsList,
    hasTnc,
    tncList,
    registrationStartDate,
    registrationEndDate,
  ]);

  const validateRegistration = useCallback(() => {
    return validateRegistrationFields({
      isRegistrationEnabled,
      registrationStartDate,
      registrationEndDate,
      hasLimit,
      maxLimit,
      isPaid,
      enablePriceTier,
      tiersList,
      enableSlotPricing,
      slotsList,
      defaultPrice,
      hasTnc,
      tncList,
    });
  }, [
    isRegistrationEnabled,
    registrationStartDate,
    registrationEndDate,
    hasLimit,
    maxLimit,
    isPaid,
    enablePriceTier,
    tiersList,
    enableSlotPricing,
    slotsList,
    defaultPrice,
    hasTnc,
    tncList,
  ]);

  // Terms & Conditions Management
  const handleToggleHasTnc = (checked) => {
    setHasTnc(checked);
    if (!checked) {
      setRequiresTnc(false);
    } else {
      if (tncList.length === 0) {
        setTncList([{ id: `tnc_${Date.now()}`, content: "", tncText: "" }]);
      }
    }
  };

  const handleToggleRequiresTnc = (checked) => {
    setRequiresTnc(checked);
  };

  const handleUpdateTncContent = (value) => {
    setTncList((prev) => {
      const updated = [...prev];
      if (updated.length === 0) {
        return [{ id: `tnc_${Date.now()}`, content: value, tncText: value }];
      }
      updated[0] = { ...updated[0], content: value, tncText: value };
      return updated;
    });
  };

  const handleSelectTncVersion = (versionVal) => {
    setSelectedTncVersion(versionVal);
    const found = tncVersions.find((v) => String(v.version) === String(versionVal));
    if (found) {
      setTncList([
        {
          id: `tnc_${Date.now()}`,
          content: found.content || found.tncText || "",
          tncText: found.content || found.tncText || "",
        },
      ]);
    }
  };

  // Tiers Modal and Action Handlers
  const handleOpenAddTierModal = () => {
    setEditingTierIndex(null);
    tierForm.resetFields();
    tierForm.setFieldsValue({
      price: defaultPrice ? Number(defaultPrice) : 2000,
      minQuantity: 1,
    });
    setTierModalVisible(true);
  };

  const handleOpenEditTierModal = useCallback((record, idx) => {
    setEditingTierIndex(idx);
    tierForm.setFieldsValue({
      name: record.name || record.label || record.tierName || "",
      windowOpens: record.windowOpens
        ? parseDateToIST(record.windowOpens)
        : record.startsAt
        ? parseDateToIST(record.startsAt)
        : null,
      windowCloses: record.windowCloses
        ? parseDateToIST(record.windowCloses)
        : record.validTill
        ? parseDateToIST(record.validTill)
        : record.endsAt
        ? parseDateToIST(record.endsAt)
        : null,
      price: record.price !== null && record.price !== undefined ? record.price : (record.amount !== undefined ? record.amount : null),
      quota: record.quota !== null && record.quota !== undefined ? record.quota : null,
      minQuantity: record.minQuantity !== null && record.minQuantity !== undefined ? record.minQuantity : 1,
    });
    setTierModalVisible(true);
  }, [tierForm]);

  const handleDeleteTier = useCallback((idx) => {
    setTiersList((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const handleSaveTierModal = async () => {
    try {
      const values = await tierForm.validateFields();
      if (
        values.windowOpens &&
        values.windowCloses &&
        !values.windowCloses.isAfter(values.windowOpens)
      ) {
        message.warning("Window closes must be after window opens.");
        return;
      }
      const existing = editingTierIndex !== null ? tiersList[editingTierIndex] : {};
      const formattedTier = {
        tierId: existing?.tierId || `tier_${Date.now()}`,
        tierCode: existing?.tierCode || `TIER_${(editingTierIndex !== null ? editingTierIndex : tiersList.length) + 1}`,
        _id: existing?._id,
        name: values.name.trim(),
        label: values.name.trim(),
        tierName: values.name.trim(),
        windowOpens: values.windowOpens ? values.windowOpens.toISOString() : null,
        windowCloses: values.windowCloses ? values.windowCloses.toISOString() : null,
        startsAt: values.windowOpens ? values.windowOpens.toISOString() : null,
        endsAt: values.windowCloses ? values.windowCloses.toISOString() : null,
        validTill: values.windowCloses ? values.windowCloses.toISOString() : null,
        price: values.price !== null && values.price !== undefined ? Number(values.price) : 0,
        amount: values.price !== null && values.price !== undefined ? Number(values.price) : 0,
        quota: values.quota ? Number(values.quota) : undefined,
        minQuantity: values.minQuantity !== null && values.minQuantity !== undefined ? Number(values.minQuantity) : 1,
        isActive: existing?.isActive !== false,
      };

      if (editingTierIndex !== null) {
        setTiersList((prev) => {
          const updated = [...prev];
          updated[editingTierIndex] = formattedTier;
          return updated;
        });
      } else {
        setTiersList((prev) => [...prev, formattedTier]);
      }
      setTierModalVisible(false);
      tierForm.resetFields();
    } catch (err) {
      console.warn("Tier validation failed:", err);
    }
  };

  const tierColumns = useMemo(
    () =>
      getTierColumns({
        isPublishedLocked,
        currency,
        handleOpenEditTierModal,
        handleDeleteTier,
      }),
    [isPublishedLocked, currency, handleOpenEditTierModal, handleDeleteTier]
  );

  // Slot Modal Handlers
  const handleOpenAddSlotModal = () => {
    setEditingSlotIndex(null);
    slotForm.resetFields();
    slotForm.setFieldsValue({
      name: "",
      duration: 60,
      price: null,
      minQuantity: null,
      maxQuantity: null,
    });
    setSlotModalVisible(true);
  };

  const handleOpenEditSlotModal = useCallback((record, idx) => {
    setEditingSlotIndex(idx);
    slotForm.setFieldsValue({
      name: record.name || record.slotName || "",
      duration: record.duration !== undefined ? record.duration : 60,
      price: record.price !== null && record.price !== undefined ? record.price : null,
      minQuantity: record.minQuantity !== null && record.minQuantity !== undefined ? record.minQuantity : null,
      maxQuantity: record.maxQuantity !== null && record.maxQuantity !== undefined ? record.maxQuantity : null,
    });
    setSlotModalVisible(true);
  }, [slotForm]);

  const handleDeleteSlot = useCallback((idx) => {
    setSlotsList((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const handleSaveSlotModal = async () => {
    try {
      const values = await slotForm.validateFields();
      const formattedSlot = {
        slotId:
          editingSlotIndex !== null && slotsList[editingSlotIndex]?.slotId
            ? slotsList[editingSlotIndex].slotId
            : `slot_${Date.now()}`,
        ...(editingSlotIndex !== null && slotsList[editingSlotIndex]?.slotCode
          ? { slotCode: slotsList[editingSlotIndex].slotCode }
          : {}),
        name: values.name.trim(),
        slotName: values.name.trim(),
        duration: values.duration !== undefined && values.duration !== null ? Number(values.duration) : 60,
        durationMinutes: values.duration !== undefined && values.duration !== null ? Number(values.duration) : 60,
        price: values.price !== null && values.price !== undefined ? Number(values.price) : 0,
        minQuantity: values.minQuantity !== null && values.minQuantity !== undefined ? Number(values.minQuantity) : null,
        maxQuantity: values.maxQuantity !== null && values.maxQuantity !== undefined ? Number(values.maxQuantity) : null,
        slotCapacity: editingSlotIndex !== null ? slotsList[editingSlotIndex]?.slotCapacity ?? null : null,
        description: editingSlotIndex !== null ? slotsList[editingSlotIndex]?.description || "" : "",
        isActive: editingSlotIndex !== null ? slotsList[editingSlotIndex]?.isActive !== false : true,
      };

      if (editingSlotIndex !== null) {
        setSlotsList((prev) => {
          const updated = [...prev];
          updated[editingSlotIndex] = formattedSlot;
          return updated;
        });
      } else {
        setSlotsList((prev) => [...prev, formattedSlot]);
      }
      setSlotModalVisible(false);
      slotForm.resetFields();
    } catch (err) {
      console.warn("Slot validation failed:", err);
    }
  };

  const slotColumns = useMemo(
    () =>
      getSlotColumns({
        isPublishedLocked,
        currency,
        handleOpenEditSlotModal,
        handleDeleteSlot,
      }),
    [isPublishedLocked, currency, handleOpenEditSlotModal, handleDeleteSlot]
  );

  const handleDeleteRegistrationConfig = useCallback(async () => {
    if (isPublishedLocked) {
      message.error("Cannot delete registration configuration because this form/event is currently published.");
      return;
    }
    if (!existingRegistrationConfigId) {
      setRegistrationStartDate(null);
      setRegistrationEndDate(null);
      setHasLimit(false);
      setMaxLimit(null);
      setWaitlistEnabled(false);
      setIsPaid(false);
      setPricingModel("NONE");
      setDefaultPrice(null);
      setEnablePriceTier(false);
      setEnableSlotPricing(false);
      setTiersList([]);
      setSlotsList([]);
      setHasTnc(false);
      setRequiresTnc(false);
      setTncList([]);
      savedRegistrationBaselineRef.current = null;
      setSavedBaselineVersion((v) => v + 1);
      message.info("Registration configuration reset to default.");
      return;
    }
    setDeletingRegistration(true);
    try {
      await fetchData({
        method: "POST",
        endpoint: urlsForms.deleteRegistrationConfig,
        data: { registrationConfigId: existingRegistrationConfigId },
      });
      setExistingRegistrationConfigId("");
      setRegistrationStartDate(null);
      setRegistrationEndDate(null);
      setHasLimit(false);
      setMaxLimit(null);
      setWaitlistEnabled(false);
      setIsPaid(false);
      setPricingModel("NONE");
      setDefaultPrice(null);
      setEnablePriceTier(false);
      setEnableSlotPricing(false);
      setTiersList([]);
      setSlotsList([]);
      setHasTnc(false);
      setRequiresTnc(false);
      setTncList([]);
      savedRegistrationBaselineRef.current = null;
      setSavedBaselineVersion((v) => v + 1);
      if (formId) {
        try {
          const draftKey = `edit_form_draft_${formId}`;
          const existing = JSON.parse(sessionStorage.getItem(draftKey) || "{}");
          delete existing.registrationConfig;
          sessionStorage.setItem(draftKey, JSON.stringify(existing));
        } catch (e) {
          // ignore
        }
      }
      message.success("Registration configuration reset successfully.");
    } catch (err) {
      console.error("Reset registration config error:", err);
      message.error(err?.message || "Failed to reset registration configuration.");
    } finally {
      setDeletingRegistration(false);
    }
  }, [
    existingRegistrationConfigId,
    isPublishedLocked,
    formId,
    setRegistrationStartDate,
    setRegistrationEndDate,
  ]);

  return {
    isRegistrationEnabled,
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
    approvalMechanism,
    allowGuestSubmission,
    isPaid,
    setIsPaid,
    pricingModel,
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
    setTiersList,
    slotsList,
    setSlotsList,
    hasTnc,
    setHasTnc,
    requiresTnc,
    setRequiresTnc,
    tncList,
    setTncList,
    tncVersions,
    setTncVersions,
    activeTncVersion,
    setActiveTncVersion,
    selectedTncVersion,
    setSelectedTncVersion,
    existingRegistrationConfigId,
    setExistingRegistrationConfigId,
    updatingRegistration,
    setUpdatingRegistration,
    deletingRegistration,
    handleDeleteRegistrationConfig,
    savedRegistrationBaselineRef,
    setSavedBaselineVersion,
    hasRegistrationConfig,
    setHasRegistrationConfig: setHasSavedRegistration,
    tierModalVisible,
    setTierModalVisible,
    editingTierIndex,
    tierForm,
    slotModalVisible,
    setSlotModalVisible,
    editingSlotIndex,
    slotForm,
    populateRegistrationConfig,
    resetRegistrationConfig,
    getRegistrationComparableSnapshot,
    initRegistrationBaseline,
    hasRegistrationChanged,
    isTncConfigValid,
    isRegistrationDataFilled,
    validateRegistration,
    handleToggleHasTnc,
    handleToggleRequiresTnc,
    handleUpdateTncContent,
    handleSelectTncVersion,
    handleOpenAddTierModal,
    handleOpenEditTierModal,
    handleDeleteTier,
    handleSaveTierModal,
    tierColumns,
    handleOpenAddSlotModal,
    handleOpenEditSlotModal,
    handleDeleteSlot,
    handleSaveSlotModal,
    slotColumns,
  };
};

export default useRegistrationConfig;
