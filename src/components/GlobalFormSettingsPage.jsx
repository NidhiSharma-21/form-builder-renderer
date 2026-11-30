import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import dayjs from "dayjs";
import { Form, Row, Col, Button, Spin, Alert, Tooltip, message, Modal, Upload, Input } from "antd";
import { ArrowLeftOutlined, ImportOutlined, UploadOutlined, DownloadOutlined } from "@ant-design/icons";
import { useNavigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import fetchData from "../utilities/commonUtilities";
import { urlsForms } from "../constants/urlsForms";
import PageHeader from "./common/PageHeader";
import { loadFormDataById, parseFormDataForBuilder, extractRegConfigObject, extractEvalConfigObject, extractApiErrorMessage, downloadJsonFile, SAMPLE_FORM_JSON } from "./builder/formBuilderUtils";
import { getCurrencySymbol, CURRENCY_OPTIONS } from "./currencyData";
import { TNC_QUILL_MODULES as tncQuillModules, isLikelyId, resolveEventIsPrivate, extractEventDates, parseDateToIST, isTncContentEmpty, extractComparableFromReg, extractComparableFromEval, normalizeApprovalMechanism, normalizeRegistrationAccessType } from "./settings/formSettingsUtils";
import { buildRegistrationConfigPayload, buildRegistrationConfigPatch, buildEvaluationConfigPayload } from "./settings/formSettingsPayloadUtils";
import PriceTierModal from "./settings/PriceTierModal";
import SlotPricingModal from "./settings/SlotPricingModal";
import StageCriteriaModal from "./settings/StageCriteriaModal";
import EvaluationStageDrawer from "./settings/EvaluationStageDrawer";
import BasicInfoCard from "./settings/BasicInfoCard";
import RegistrationConfigCard from "./settings/RegistrationConfigCard";
import EvaluationConfigCard from "./settings/EvaluationConfigCard";
import FormSettingsSidebar from "./settings/FormSettingsSidebar";
import useRegistrationConfig from "./settings/useRegistrationConfig";
import useEvaluationConfig from "./settings/useEvaluationConfig";
import useFormSettingsSave from "./settings/useFormSettingsSave";
import "../styles/GlobalForms.scss";

export { getCurrencySymbol, CURRENCY_OPTIONS, isTncContentEmpty, extractComparableFromReg, extractComparableFromEval, resolveEventIsPrivate, extractEventDates };

const ensureConfigSaveSucceeded = (response) => {
  if (
    response?.response?.success === 0 ||
    response?.status === false ||
    (response?.error && response.error.message)
  ) {
    throw response;
  }
};

const GlobalFormSettingsPage = ({
  formId: propFormId,
  formBuilderState: propFormBuilderState,
  onBack,
  onSaveSuccess,
  embedded = false,
}) => {
  let navigate = null;
  try {
    navigate = useNavigate();
  } catch (e) {}

  let location = { search: "", state: {} };
  try {
    location = useLocation();
  } catch (e) {}

  let routeParams = {};
  try {
    routeParams = useParams() || {};
  } catch (e) {}

  const id = propFormId || routeParams?.id || "";

  let searchParams = new URLSearchParams("");
  try {
    const [sp] = useSearchParams();
    searchParams = sp;
  } catch (e) {}

  const queryFormId = searchParams.get("formId") || searchParams.get("id");
  const createdFormId = searchParams.get("createdFormId") || "";
  const isCreateFromScratch = searchParams.get("createFromScratch") === "1";
  const eventContextId =
    searchParams.get("eventId") ||
    propFormBuilderState?.selectedEvent ||
    location.state?.formBuilderState?.selectedEvent ||
    "";
  const eventContextName =
    searchParams.get("eventName") ||
    propFormBuilderState?.selectedEventName ||
    location.state?.formBuilderState?.selectedEventName ||
    "";
  const returnTo = searchParams.get("returnTo") || location.state?.returnTo || "";
  // Set when the builder was opened from the event creation stepper.
  const fromEvent =
    searchParams.get("fromEvent") === "1" || Boolean(location.state?.fromEvent);
  // Set only by the stepper Edit action (not by the builder's Settings button),
  // so Back can return to the originating step without opening the builder.
  const fromStepper =
    searchParams.get("fromStepper") === "1" || Boolean(location.state?.fromStepper);
  const isEventOrScratchFlow = Boolean(isCreateFromScratch || fromEvent || returnTo);

  // Keeps the event-stepper round trip alive through the settings step.
  const withFlowParams = useCallback(
    (path) => {
      if (!path || (!returnTo && !fromEvent)) return path;
      const hashIndex = path.indexOf("#");
      const base = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
      const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
      const [pathname, query = ""] = base.split("?");
      const params = new URLSearchParams(query);
      if (returnTo) params.set("returnTo", returnTo);
      if (fromEvent) params.set("fromEvent", "1");
      if (fromStepper) params.set("fromStepper", "1");
      return `${pathname}?${params.toString()}${hash}`;
    },
    [returnTo, fromEvent, fromStepper]
  );

  // Only the route/query id identifies an existing form. Navigation state can
  // still describe a previously selected form, which must not turn a fresh
  // "Create from scratch" session into an edit of that old form.
  const initialFormId = isCreateFromScratch
    ? createdFormId
    : id || queryFormId || "";

  const incomingDraft = useMemo(() => {
    if (propFormBuilderState) {
      return propFormBuilderState;
    }
    if (location.state?.formBuilderState) {
      return location.state.formBuilderState;
    }
    try {
      const draftKey = initialFormId ? `edit_form_draft_${initialFormId}` : "create_form_draft";
      const raw = sessionStorage.getItem(draftKey) || localStorage.getItem(draftKey);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }, [location.state?.formBuilderState, initialFormId]);

  const [formId, setFormId] = useState(initialFormId);
  const [scratchCreatePending, setScratchCreatePending] =
    useState(isCreateFromScratch && !createdFormId);
  useEffect(() => {
    setScratchCreatePending(isCreateFromScratch && !createdFormId);
  }, [isCreateFromScratch, createdFormId]);
  const effectiveFormId = scratchCreatePending
    ? ""
    : formId || id || createdFormId || queryFormId || "";
  const setSavedFormId = useCallback((savedFormId) => {
    setFormId(savedFormId);
    setScratchCreatePending(false);
  }, []);
  const [loading, setLoading] = useState(false);
  const isDataInitializedRef = useRef(false);
  const [messageApi, contextHolder] = message.useMessage();

  // General Form Settings State - prefill from header / incoming draft
  const [formTitle, setFormTitle] = useState(
    incomingDraft?.formTitle ||
    incomingDraft?.title ||
    ""
  );
  const [formType, setFormType] = useState(
    location.state?.formBuilderState?.formType ||
      incomingDraft?.formType ||
      (fromEvent ? "event" : "") ||
      searchParams.get("type") ||
      ""
  );
  const [selectedEvent, setSelectedEvent] = useState(
    isCreateFromScratch ? eventContextId : (incomingDraft?.selectedEvent || "")
  );
  const [selectedEventName, setSelectedEventName] = useState(
    isCreateFromScratch ? eventContextName : (incomingDraft?.selectedEventName || "")
  );
  const [eventStartDate, _setEventStartDate] = useState(
    incomingDraft?.eventStartDate && dayjs(incomingDraft.eventStartDate).isValid()
      ? dayjs(incomingDraft.eventStartDate)
      : null
  );
  const [eventEndDate, _setEventEndDate] = useState(
    incomingDraft?.eventEndDate && dayjs(incomingDraft.eventEndDate).isValid()
      ? dayjs(incomingDraft.eventEndDate)
      : null
  );

  const setEventStartDate = useCallback((val) => {
    if (!val) _setEventStartDate(null);
    else if (dayjs.isDayjs(val)) _setEventStartDate(val);
    else {
      const parsed = dayjs(val);
      _setEventStartDate(parsed.isValid() ? parsed : null);
    }
  }, []);

  const setEventEndDate = useCallback((val) => {
    if (!val) _setEventEndDate(null);
    else if (dayjs.isDayjs(val)) _setEventEndDate(val);
    else {
      const parsed = dayjs(val);
      _setEventEndDate(parsed.isValid() ? parsed : null);
    }
  }, []);

  const [hasGroupSections, setHasGroupSections] = useState(false);
  const [isMultiStep, setIsMultiStep] = useState(incomingDraft?.isMultiStep || false);

  // Accessibility State
  const [accessibilityOption, setAccessibilityOption] = useState("public");
  const [invitedEmails, setInvitedEmails] = useState([]);
  const [newEmailInput, setNewEmailInput] = useState("");

  // Submissions State
  const [allowMultipleSubmissions, setAllowMultipleSubmissions] = useState(false);
  const [allowEditResponse, setAllowEditResponse] = useState(true);

  // Backend Data State
  const [eventsList, setEventsList] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  // Canvas fields & Form Lifecycle State
  const [builderFields, setBuilderFields] = useState(() => {
    if (incomingDraft?.fields && Array.isArray(incomingDraft.fields) && incomingDraft.fields.length > 0) {
      return incomingDraft.fields;
    }
    if (incomingDraft?.formStructure?.fields && Array.isArray(incomingDraft.formStructure.fields) && incomingDraft.formStructure.fields.length > 0) {
      return incomingDraft.formStructure.fields;
    }
    return [];
  });
  const [builderStatus, setBuilderStatus] = useState("draft");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState("");

  const isSuper = true;
  const isPublished = String(builderStatus || "").toLowerCase() === "published";
  const isPublishedLocked = isPublished && !isSuper;

  const returnPath = withFlowParams(
    isCreateFromScratch
      ? `/forms/create?${new URLSearchParams({
          ...(effectiveFormId ? { createdFormId: effectiveFormId } : {}),
          createFromScratch: "1",
          ...(selectedEvent ? { eventId: selectedEvent } : {}),
          ...(selectedEventName ? { eventName: selectedEventName } : {}),
        }).toString()}`
      : effectiveFormId
        ? `/forms/edit/${effectiveFormId}`
        : location.state?.returnPath || "/forms/create"
  );
  // Event flow: the Settings page was opened from the stepper's Edit action, so
  // "Back" must return to that exact step. Routing through the builder would
  // reload the form and remount the stepper's steps for no reason.
  const backDestination = fromStepper && returnTo ? returnTo : returnPath;
  const returnToEventName = useMemo(() => {
    if (!returnTo) return "";
    try {
      const returnParams = new URL(returnTo, window.location.origin).searchParams;
      return (
        returnParams.get("eventName") ||
        returnParams.get("eventTitle") ||
        ""
      );
    } catch (error) {
      return "";
    }
  }, [returnTo]);
  const returnToEventId = useMemo(() => {
    if (!returnTo) return "";
    try {
      const returnParams = new URL(returnTo, window.location.origin).searchParams;
      return returnParams.get("eventId") || returnParams.get("id") || "";
    } catch (error) {
      return "";
    }
  }, [returnTo]);
  const [resolvedReturnEventName, setResolvedReturnEventName] = useState("");
  const eventBreadcrumbTitle =
    eventContextName ||
    returnToEventName ||
    resolvedReturnEventName ||
    selectedEventName;

  useEffect(() => {
    if (!returnToEventId || returnToEventName) {
      setResolvedReturnEventName("");
      return undefined;
    }

    let active = true;
    const loadReturnEventName = async () => {
      try {
        const response = await fetchData({
          method: "POST",
          endpoint: urlsForms.serveEvents,
          data: { eventId: returnToEventId },
        });
        const root = response?.response?.data || response?.data || response;
        const pending = [root];
        const visited = new Set();
        let eventRecord = null;

        while (pending.length > 0 && !eventRecord) {
          const candidate = pending.shift();
          if (!candidate || typeof candidate !== "object" || visited.has(candidate)) continue;
          visited.add(candidate);

          if (Array.isArray(candidate)) {
            const match = candidate.find((item) =>
              String(item?.eventId || item?._id || item?.id || "") === String(returnToEventId)
            );
            if (match) pending.unshift(match);
            continue;
          }

          const recordId = candidate.eventId || candidate._id || candidate.id;
          if (
            String(recordId || "") === String(returnToEventId) &&
            (candidate.eventInfo || candidate.title || candidate.name || candidate.eventName)
          ) {
            eventRecord = candidate;
            break;
          }
          ["result", "event", "record", "listData", "events", "data"].forEach((key) => {
            if (candidate[key] && typeof candidate[key] === "object") {
              pending.push(candidate[key]);
            }
          });
        }

        const eventName =
          eventRecord?.eventInfo?.title ||
          eventRecord?.eventName ||
          eventRecord?.eventTitle ||
          eventRecord?.title ||
          eventRecord?.name ||
          "";
        if (active && eventName && !isLikelyId(eventName)) {
          setResolvedReturnEventName(eventName);
        }
      } catch (error) {
        console.warn("Failed to load event name for the settings breadcrumb:", error);
      }
    };

    loadReturnEventName();
    return () => {
      active = false;
    };
  }, [returnToEventId, returnToEventName]);

  // Callback to sync external fields from Registration Config
  const handleUpdateExternalFromReg = useCallback(
    ({ accessibility, allowMultipleSubmissions: ams, allowEditResponse: aer }) => {
      if (accessibility) {
        if (accessibility.type) setAccessibilityOption(normalizeRegistrationAccessType(accessibility.type));
        if (Array.isArray(accessibility.invitedEmails)) setInvitedEmails(accessibility.invitedEmails);
      }
      if (ams !== undefined) setAllowMultipleSubmissions(Boolean(ams));
      if (aer !== undefined) setAllowEditResponse(Boolean(aer));
    },
    []
  );

  // Registration Configuration Hook
  const regConfig = useRegistrationConfig({
    formId: effectiveFormId,
    isPublishedLocked,
    onUpdateExternalFields: handleUpdateExternalFromReg,
    accessibilityOption,
    invitedEmails,
    allowMultipleSubmissions,
    allowEditResponse,
  });

  // Evaluation Configuration Hook
  const evalConfig = useEvaluationConfig({
    formId: effectiveFormId,
  });

  // Fetch Single Event Details if event name is not available
  const fetchSingleEventDetails = useCallback(
    async (eventId) => {
      if (!eventId) return null;
      try {
        const res = await fetchData({
          method: "POST",
          endpoint: urlsForms.serveEvents,
          data: { eventId },
        });
        const list =
          (Array.isArray(res?.response?.data?.listData) && res.response.data.listData) ||
          (Array.isArray(res?.data?.result) && res.data.result) ||
          (Array.isArray(res?.response?.data?.events) && res.response.data.events) ||
          (Array.isArray(res?.data?.events) && res.data.events) ||
          (Array.isArray(res?.response?.data) && res.response.data) ||
          (Array.isArray(res?.data) && res.data) ||
          (Array.isArray(res?.result) && res.result) ||
          (Array.isArray(res) ? res : null);

        const matched = Array.isArray(list)
          ? list.find((e) => String(e?.eventId || e?._id || e?.id) === String(eventId))
          : null;

        const evData =
          matched ||
          res?.response?.data?.event ||
          res?.data?.event ||
          (res?.response?.data && !Array.isArray(res.response.data) && String(res.response.data.eventId || res.response.data._id || res.response.data.id) === String(eventId) ? res.response.data : null) ||
          (res?.data && !Array.isArray(res.data) && String(res.data.eventId || res.data._id || res.data.id) === String(eventId) ? res.data : null);

        if (evData) {
          const rawName =
            evData.eventInfo?.title ||
            evData.name ||
            evData.title ||
            evData.eventName ||
            evData.eventTitle ||
            "";
          if (rawName && !isLikelyId(rawName)) {
            setSelectedEventName(rawName);
          }
          const { startDate, endDate } = extractEventDates(evData);
          setEventStartDate(startDate);
          setEventEndDate(endDate);
          regConfig.setRegistrationStartDate(startDate);
          regConfig.setRegistrationEndDate(endDate);
          return evData;
        }
      } catch (err) {
        console.warn("Failed to fetch event details for eventId:", eventId, err);
      }
      return null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Populate data from form record or draft
  const populateSettings = useCallback(
    (data, options = {}) => {
      if (!data) return;
      const {
        updateBaseline = true,
        skipRegistrationConfig = false,
      } = options;
      const parsed = parseFormDataForBuilder(data) || {};
      const resolvedFormTitle = parsed.formTitle || data.formTitle || data.title || "";
      if (resolvedFormTitle) {
        setFormTitle(resolvedFormTitle);
      }

      if (!scratchCreatePending && (data.formId || data.id || parsed.formId || parsed.id)) {
        setFormId((prev) => prev || data.formId || data.id || parsed.formId || parsed.id || "");
      }
      if (parsed.formType) {
        setFormType(parsed.formType);
      } else if (data.formType) {
        setFormType(data.formType);
      } else {
        setFormType((prev) => prev || "standalone");
      }
      if (parsed.formType === "standalone") {
        setSelectedEvent("");
        setSelectedEventName("");
        setEventStartDate(null);
        setEventEndDate(null);
      } else if (parsed.selectedEvent || (isCreateFromScratch && eventContextId)) {
        const associatedEventId = parsed.selectedEvent || eventContextId;
        const associatedEventName =
          parsed.selectedEventName || eventContextName;
        setSelectedEvent(associatedEventId);
        if (associatedEventName && !isLikelyId(associatedEventName)) {
          setSelectedEventName(associatedEventName);
        } else {
          fetchSingleEventDetails(associatedEventId);
        }
      }
      if (parsed.eventStartDate) setEventStartDate(parseDateToIST(parsed.eventStartDate));
      if (parsed.eventEndDate) setEventEndDate(parseDateToIST(parsed.eventEndDate));
      if (!skipRegistrationConfig) {
        if (parsed.registrationStartDate) regConfig.setRegistrationStartDate(parseDateToIST(parsed.registrationStartDate));
        if (parsed.registrationEndDate) regConfig.setRegistrationEndDate(parseDateToIST(parsed.registrationEndDate));
      }
      if (parsed.accessibilityOption) {
        const norm =
          parsed.accessibilityOption === "invite_only"
            ? "invite_only_logged_in"
            : parsed.accessibilityOption;
        setAccessibilityOption(norm);
      }
      if (Array.isArray(parsed.invitedEmails)) setInvitedEmails(parsed.invitedEmails);
      if (parsed.allowMultipleSubmissions !== undefined) {
        setAllowMultipleSubmissions(parsed.allowMultipleSubmissions);
      }
      if (parsed.allowEditResponse !== undefined) {
        setAllowEditResponse(parsed.allowEditResponse);
      }
      if (parsed.isMultiStep !== undefined) {
        setIsMultiStep(parsed.isMultiStep);
      }
      const rawFields = parsed.fields || data.fields || data.formStructure?.fields;
      if (Array.isArray(rawFields)) {
        setBuilderFields(rawFields);
        const groups = new Set(rawFields.map((f) => f.group).filter(Boolean));
        setHasGroupSections(groups.size > 0);
      }

      // Registration config resolution
      const regData = skipRegistrationConfig
        ? null
        : data.registrationConfig || data.registration || parsed.registrationConfig;
      if (regData && typeof regData === "object") {
        regConfig.populateRegistrationConfig(regData);
      }

      // Evaluation config resolution
      const evalData =
        data.evaluationConfig ||
        data.evaluation ||
        parsed.evaluationConfig;
      // The approval mechanism lives on the registration config response.
      const regConfiguration =
        regData?.configuration || (regData && !regData.registrationConfig ? regData : {});
      const approvalMechanism = String(
        regConfiguration.approvalMechanism || data.registrationConfig?.approvalMechanism || ""
      ).toUpperCase();
      const derivedWorkflow = approvalMechanism === "AUTO_APPROVE"
        ? "auto"
        : approvalMechanism.includes("MANUAL")
        ? "manual"
        : "";

      if (evalData && typeof evalData === "object") {
        evalConfig.populateEvaluationConfig({
          ...evalData,
          approvalMechanism:
            evalData.approvalMechanism ||
            evalData.approvalWorkflow ||
            derivedWorkflow ||
            undefined,
        });
      } else if (derivedWorkflow) {
        evalConfig.setIsEvaluationEnabled(true);
        evalConfig.setApprovalWorkflow(derivedWorkflow);
      } else {
        const evalFlag = Boolean(
          data.flags?.isEvaluationEnabled ??
          data.isEvaluation ??
          parsed.isEvaluation ??
          false
        );
        evalConfig.setIsEvaluationEnabled(evalFlag);
      }

      if (data.status || data.lifecycle?.status) {
        setBuilderStatus(data.lifecycle?.status || data.status);
      }

      // parsed first: it maps a CIC form reported as "event" back to its stored standalone type
      const rawType = parsed.formType || data.formType || "";
      const isEv = rawType.toLowerCase() === "event";
      const isStandalone = rawType.toLowerCase() === "standalone";
      const resolvedEvId = data.selectedEvent || data.eventId || parsed.selectedEvent || "";
      const resolvedAcc = data.accessibilityOption || data.accessibility?.type || "public";
      const resolvedEmails = [...(data.invitedEmails || data.accessibility?.invitedEmails || [])].sort();
      const resolvedMulti = Boolean(data.isMultiStep || parsed.isMultiStep || data.formStructure?.isMultiStep);
      const resolvedMultipleSub = Boolean(data.allowMultipleSubmissions ?? parsed.allowMultipleSubmissions);
      const resolvedEditResp = Boolean(data.allowEditResponse ?? parsed.allowEditResponse);

      if (updateBaseline) {
        settingsBaselineRef.current = JSON.stringify({
          formTitle: (data.title || data.formTitle || data.formName || data.formInfo?.title || data.formInfo?.formName || parsed.formTitle || "").trim(),
          formType: isEv ? "event" : isStandalone ? "standalone" : "",
          selectedEvent: resolvedEvId,
          accessibilityOption: resolvedAcc,
          invitedEmails: resolvedEmails,
          isMultiStep: resolvedMulti,
          allowMultipleSubmissions: resolvedMultipleSub,
          allowEditResponse: resolvedEditResp,
        });
        setSettingsBaselineVersion((v) => v + 1);
      }
    },
    [
      regConfig,
      evalConfig,
      fetchSingleEventDetails,
      scratchCreatePending,
      isCreateFromScratch,
      eventContextId,
      eventContextName,
      setEventStartDate,
      setEventEndDate,
    ]
  );

  const settingsBaselineRef = useRef(null);
  const [settingsBaselineVersion, setSettingsBaselineVersion] = useState(0);

  const getFormSettingsComparableSnapshot = useCallback(() => {
    return {
      formTitle: (formTitle || "").trim(),
      formType: (formType || "").toLowerCase() === "event" ? "event" : (formType || "").toLowerCase() === "standalone" ? "standalone" : "",
      selectedEvent: selectedEvent || "",
      accessibilityOption: accessibilityOption || "public",
      invitedEmails: [...(invitedEmails || [])].sort(),
      isMultiStep: Boolean(isMultiStep),
      allowMultipleSubmissions: Boolean(allowMultipleSubmissions),
      allowEditResponse: Boolean(allowEditResponse),
    };
  }, [
    formTitle,
    formType,
    selectedEvent,
    accessibilityOption,
    invitedEmails,
    isMultiStep,
    allowMultipleSubmissions,
    allowEditResponse,
  ]);

  const hasFormSettingsChanged = useMemo(() => {
    if (!settingsBaselineRef.current) return false;
    const currentJson = JSON.stringify(getFormSettingsComparableSnapshot());
    return currentJson !== settingsBaselineRef.current;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getFormSettingsComparableSnapshot, settingsBaselineVersion]);

  const isNewForm = !effectiveFormId;

  const hasAnySettingsChanged = useMemo(() => {
    if (isNewForm) {
      return Boolean(
        formTitle?.trim() &&
        formType &&
        (formType !== "event" || selectedEvent)
      );
    }
    return (
      hasFormSettingsChanged ||
      regConfig.hasRegistrationChanged ||
      evalConfig.hasEvaluationChanged
    );
  }, [
    isNewForm,
    formTitle,
    formType,
    selectedEvent,
    hasFormSettingsChanged,
    regConfig.hasRegistrationChanged,
    evalConfig.hasEvaluationChanged,
  ]);

  const populateSettingsRef = useRef(populateSettings);
  populateSettingsRef.current = populateSettings;
  const regConfigRef = useRef(regConfig);
  regConfigRef.current = regConfig;
  const evalConfigRef = useRef(evalConfig);
  evalConfigRef.current = evalConfig;

  // Fetch Events from API if configured
  useEffect(() => {
    let active = true;
    const fetchEvents = async () => {
      setLoadingEvents(true);
      try {
        const res = await fetchData({
          method: "POST",
          endpoint: urlsForms.serveEvents,
          data: { limit: 100, offset: 0 },
        });

        const list =
          (Array.isArray(res?.response?.data?.listData) && res.response.data.listData) ||
          (Array.isArray(res?.data?.response?.data?.listData) && res.data.response.data.listData) ||
          (Array.isArray(res?.data?.listData) && res.data.listData) ||
          (Array.isArray(res?.listData) && res.listData) ||
          (Array.isArray(res?.response?.data?.result) && res.response.data.result) ||
          (Array.isArray(res?.data?.result) && res.data.result) ||
          (Array.isArray(res?.response?.data?.events) && res.response.data.events) ||
          (Array.isArray(res?.data?.events) && res.data.events) ||
          (Array.isArray(res?.response?.data) && res.response.data) ||
          (Array.isArray(res?.data) && res.data) ||
          (Array.isArray(res?.result) && res.result) ||
          (Array.isArray(res) ? res : []);

        if (active && Array.isArray(list)) {
          setEventsList(list);
        }
      } catch (err) {
        console.error("Error fetching events:", err);
      } finally {
        if (active) setLoadingEvents(false);
      }
    };

    fetchEvents();

    return () => {
      active = false;
    };
  }, []);

  // Initial Load & Configs Fetch
  useEffect(() => {
    let active = true;

    // 1. Check draft in storage (captures latest saved/edited configs across refreshes)
    const draftKey = effectiveFormId ? `edit_form_draft_${effectiveFormId}` : "create_form_draft";
    const savedDraft = sessionStorage.getItem(draftKey) || localStorage.getItem(draftKey);
    let parsedDraft = null;
    if (savedDraft) {
      try {
        parsedDraft = JSON.parse(savedDraft);
      } catch (err) {
        console.warn("Failed to parse draft from storage:", err);
      }
    }

    const statePayload = propFormBuilderState || location.state?.formBuilderState;
    const initialSnapshotPayload = location.state?.initialSnapshot;
    const initialKey = effectiveFormId ? `edit_form_initial_${effectiveFormId}` : "create_form_initial";
    const savedInitial = sessionStorage.getItem(initialKey) || localStorage.getItem(initialKey);
    let parsedInitial = null;
    if (initialSnapshotPayload) {
      try {
        parsedInitial = typeof initialSnapshotPayload === "string" ? JSON.parse(initialSnapshotPayload) : initialSnapshotPayload;
      } catch (e) {}
    } else if (savedInitial) {
      try {
        parsedInitial = JSON.parse(savedInitial);
      } catch (e) {}
    }

    // Set baseline from initial snapshot if available (e.g. from builder before title was edited)
    if (parsedInitial) {
      const initTitle = (parsedInitial.title || parsedInitial.formTitle || parsedInitial.formName || parsedInitial.formInfo?.title || parsedInitial.formInfo?.formName || "").trim();
      const initType = (parsedInitial.formType || "").toLowerCase();
      const initEv = parsedInitial.selectedEvent || "";
      const initAcc = parsedInitial.accessibilityOption || "public";
      const initEmails = [...(parsedInitial.invitedEmails || [])].sort();
      const initMulti = Boolean(parsedInitial.isMultiStep);
      const initMultiSub = Boolean(parsedInitial.allowMultipleSubmissions);
      const initEditResp = Boolean(parsedInitial.allowEditResponse);

      settingsBaselineRef.current = JSON.stringify({
        formTitle: initTitle,
        formType: initType === "event" ? "event" : initType === "standalone" ? "standalone" : "",
        selectedEvent: initEv,
        accessibilityOption: initAcc,
        invitedEmails: initEmails,
        isMultiStep: initMulti,
        allowMultipleSubmissions: initMultiSub,
        allowEditResponse: initEditResp,
      });
      setSettingsBaselineVersion((v) => v + 1);
    }

    const mergedData = (parsedDraft || statePayload) ? { ...(statePayload || {}), ...(parsedDraft || {}) } : null;
    if (mergedData) {
      if (parsedDraft?.evaluationConfig) {
        mergedData.evaluationConfig = parsedDraft.evaluationConfig;
      }
      if (!effectiveFormId) {
        delete mergedData.id;
        delete mergedData.formId;
      }
      populateSettingsRef.current(mergedData, {
        updateBaseline: !parsedInitial && !effectiveFormId,
        skipRegistrationConfig: Boolean(effectiveFormId),
      });
      if (evalConfigRef.current?.initEvaluationBaseline && !evalConfigRef.current.savedEvaluationBaselineRef.current) {
        evalConfigRef.current.initEvaluationBaseline();
      }
      if (regConfigRef.current?.initRegistrationBaseline && !regConfigRef.current.savedRegistrationBaselineRef.current) {
        regConfigRef.current.initRegistrationBaseline();
      }
    }

    // 2. For new form without draft, default formType to standalone or event
    if (!effectiveFormId) {
      if (!mergedData) {
        setFormType((prev) => prev || (fromEvent ? "event" : "standalone"));
      }
      if (isCreateFromScratch && eventContextId) {
        setSelectedEvent((prev) => prev || eventContextId);
        if (eventContextName && !isLikelyId(eventContextName)) {
          setSelectedEventName((prev) => prev || eventContextName);
        }
      }
      if (!settingsBaselineRef.current) {
        settingsBaselineRef.current = JSON.stringify(getFormSettingsComparableSnapshot());
        setSettingsBaselineVersion((v) => v + 1);
      }
      setLoading(false);
      isDataInitializedRef.current = true;
      return;
    }

    setLoading(true);

    const loadAllConfigs = async () => {
      const clearDraftRegistrationConfig = () => {
        if (parsedDraft) {
          delete parsedDraft.registrationConfig;
          delete parsedDraft.registrationStartDate;
          delete parsedDraft.registrationEndDate;
        }
        [sessionStorage, localStorage].forEach((storage) => {
          try {
            const rawDraft = storage.getItem(draftKey);
            if (!rawDraft) return;
            const draft = JSON.parse(rawDraft);
            if (!draft || typeof draft !== "object") return;
            const hasRegistrationData = [
              "registrationConfig",
              "registrationStartDate",
              "registrationEndDate",
            ].some((key) => key in draft);
            if (!hasRegistrationData) return;
            delete draft.registrationConfig;
            delete draft.registrationStartDate;
            delete draft.registrationEndDate;
            storage.setItem(draftKey, JSON.stringify(draft));
          } catch (error) {
            console.warn("Failed to clear stale registration config from form draft:", error);
          }
        });
      };

      try {
        const formDoc = await loadFormDataById(effectiveFormId);
        if (!active) return;
        if (formDoc) {
          // If no initial snapshot was passed from builder, establish baseline from server formDoc
          if (!parsedInitial) {
            const serverTitle = (formDoc.title || formDoc.formTitle || formDoc.formName || formDoc.formInfo?.title || formDoc.formInfo?.formName || "").trim();
            const rawType = (formDoc.formType || "").toLowerCase();
            const serverEv = formDoc.selectedEvent || formDoc.eventId || formDoc.relationships?.parentEventId || "";
            const serverAcc = formDoc.accessibilityOption || formDoc.accessibility?.type || "public";
            const serverEmails = [...(formDoc.invitedEmails || formDoc.accessibility?.invitedEmails || [])].sort();
            const serverMulti = Boolean(formDoc.isMultiStep || formDoc.formStructure?.isMultiStep);
            const serverMultiSub = Boolean(formDoc.allowMultipleSubmissions);
            const serverEditResp = Boolean(formDoc.allowEditResponse);

            settingsBaselineRef.current = JSON.stringify({
              formTitle: serverTitle,
              formType: rawType === "event" ? "event" : rawType === "standalone" ? "standalone" : "",
              selectedEvent: serverEv,
              accessibilityOption: serverAcc,
              invitedEmails: serverEmails,
              isMultiStep: serverMulti,
              allowMultipleSubmissions: serverMultiSub,
              allowEditResponse: serverEditResp,
            });
            setSettingsBaselineVersion((v) => v + 1);
          }

          // If no draft was present, populate form inputs from server doc
          if (!mergedData) {
            populateSettingsRef.current(formDoc, {
              updateBaseline: false,
              skipRegistrationConfig: true,
            });
          }
        }

        const evId =
          formDoc?.eventId ||
          formDoc?.selectedEvent ||
          formDoc?.relationships?.parentEventId ||
          formDoc?.relationships?.rootEventId ||
          formDoc?.relationships?.eventId ||
          selectedEvent;

        // Fetch Registration Config from canonical endpoint (/api/serve/platform/config/registration)
        try {
          const regRes = await fetchData({
            method: "POST",
            endpoint: urlsForms.getRegistrationConfig,
            data: { formId: effectiveFormId },
          });
          let regResData = extractRegConfigObject(regRes);
          if (!regResData && evId) {
            const regResEvent = await fetchData({
              method: "POST",
              endpoint: urlsForms.getRegistrationConfig,
              data: { eventId: evId },
            });
            regResData = extractRegConfigObject(regResEvent);
          }
          if (active && regResData) {
            regConfigRef.current.populateRegistrationConfig(regResData);
          } else if (active) {
            regConfigRef.current.resetRegistrationConfig();
            clearDraftRegistrationConfig();
          }
        } catch (regErr) {
          console.warn("No registration config found for formId:", effectiveFormId);
          const errorMessage = String(
            regErr?.error?.message ||
            regErr?.response?.error?.message ||
            regErr?.message ||
            ""
          ).toLowerCase();
          if (active && errorMessage.includes("registration config not found")) {
            regConfigRef.current.resetRegistrationConfig();
            clearDraftRegistrationConfig();
          }
        }

        // Fetch Evaluation Config from canonical endpoint (/api/serve/platform/config/evaluation)
        try {
          const evalRes = await fetchData({
            method: "POST",
            endpoint: urlsForms.getEvaluationConfig,
            data: { formId: effectiveFormId },
          });
          let evalResData = extractEvalConfigObject(evalRes);
          if (!evalResData && evId) {
            const evalResEvent = await fetchData({
              method: "POST",
              endpoint: urlsForms.getEvaluationConfig,
              data: { eventId: evId },
            });
            evalResData = extractEvalConfigObject(evalResEvent);
          }
          if (active && evalResData) {
            const draftWorkflow =
              parsedDraft?.evaluationConfig?.approvalMechanism ||
              parsedDraft?.evaluationConfig?.metadata?.approvalMechanism ||
              parsedDraft?.approvalMechanism ||
              parsedDraft?.evaluationConfig?.metadata?.approvalWorkflow ||
              parsedDraft?.evaluationConfig?.metadata?.approval_workflow ||
              parsedDraft?.evaluationConfig?.approvalWorkflow ||
              parsedDraft?.evaluationConfig?.approval_workflow ||
              parsedDraft?.approvalWorkflow;
            const backendWf =
              evalResData?.approvalMechanism ||
              evalResData?.metadata?.approvalMechanism ||
              evalResData?.evaluationConfig?.approvalMechanism ||
              evalResData?.evaluationConfig?.metadata?.approvalMechanism ||
              evalResData?.metadata?.approvalWorkflow ||
              evalResData?.metadata?.approval_workflow ||
              evalResData?.evaluationConfig?.metadata?.approvalWorkflow ||
              evalResData?.approvalWorkflow ||
              evalResData?.approval_workflow;
            if (backendWf) {
              evalResData.approvalMechanism = normalizeApprovalMechanism(backendWf) || backendWf;
            } else if (draftWorkflow) {
              evalResData.approvalMechanism = normalizeApprovalMechanism(draftWorkflow) || draftWorkflow;
            }
            evalConfigRef.current.populateEvaluationConfig(evalResData);
          } else if (active && parsedDraft?.evaluationConfig) {
            evalConfigRef.current.populateEvaluationConfig(parsedDraft.evaluationConfig);
          }
        } catch (evalErr) {
          console.warn("No evaluation config found for formId:", effectiveFormId);
          if (active && parsedDraft?.evaluationConfig) {
            evalConfigRef.current.populateEvaluationConfig(parsedDraft.evaluationConfig);
          }
        }
      } catch (err) {
        console.error("Error loading form settings data:", err);
        if (active) {
          messageApi.error("Failed to load form settings.");
        }
      } finally {
        if (active) {
          if (!regConfigRef.current.savedRegistrationBaselineRef.current && regConfigRef.current.initRegistrationBaseline) {
            regConfigRef.current.initRegistrationBaseline();
          }
          if (!evalConfigRef.current.savedEvaluationBaselineRef.current && evalConfigRef.current.initEvaluationBaseline) {
            evalConfigRef.current.initEvaluationBaseline();
          }
          if (!settingsBaselineRef.current) {
            settingsBaselineRef.current = JSON.stringify(getFormSettingsComparableSnapshot());
            setSettingsBaselineVersion((v) => v + 1);
          }
          setLoading(false);
          isDataInitializedRef.current = true;
        }
      }
    };

    loadAllConfigs();

    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveFormId]);

  // Combined event options - ensure ID is never shown as label
  const combinedEventOptions = useMemo(() => {
    const options = (eventsList || []).map((e) => {
      const val = e.eventId || e._id || e.id || "";
      const label =
        e.eventInfo?.title ||
        e.name ||
        e.title ||
        e.eventName ||
        e.eventTitle ||
        (val);
      return { key: val, value: val, label, raw: e };
    });
    if (
      selectedEvent &&
      !options.some((opt) => String(opt.value) === String(selectedEvent))
    ) {
      const fallbackLabel =
        selectedEventName && !isLikelyId(selectedEventName)
          ? selectedEventName
          : "Selected Event";
      options.unshift({
        key: selectedEvent,
        value: selectedEvent,
        label: fallbackLabel,
      });
    }

    return options;
  }, [eventsList, selectedEvent, selectedEventName]);

  const currentEvent = combinedEventOptions.find(
    (e) => String(e.value) === String(selectedEvent)
  );

  const isEventPrivate = Boolean(
    resolveEventIsPrivate(currentEvent?.raw, eventsList)
  );

  // Handle Event Change
  const handleEventSelect = (val) => {
    setSelectedEvent(val);
    const ev = combinedEventOptions.find((e) => String(e.value) === String(val));
    if (ev) {
      if (ev.label && !isLikelyId(ev.label)) setSelectedEventName(ev.label);
      const { startDate, endDate } = extractEventDates(ev.raw);
      setEventStartDate(startDate);
      setEventEndDate(endDate);
      regConfig.setRegistrationStartDate(startDate);
      regConfig.setRegistrationEndDate(endDate);
      if (ev.raw && resolveEventIsPrivate(ev.raw, eventsList)) {
        setAccessibilityOption("invite_only_logged_in");
      } else if (val && (!ev.raw || !ev.raw.schedule)) {
        fetchSingleEventDetails(val);
      }
      if (val && (!evalConfig.stagesList || evalConfig.stagesList.length === 0)) {
        fetchData({ method: "POST", endpoint: urlsForms.getEvaluationConfig, data: { eventId: val } })
          .then((r) => {
            const ed = extractEvalConfigObject(r);
            if (ed) evalConfigRef.current.populateEvaluationConfig(ed);
          })
          .catch(() => {});
      }
    } else {
      setSelectedEventName("");
      setEventStartDate(null);
      setEventEndDate(null);
      regConfig.setRegistrationStartDate(null);
      regConfig.setRegistrationEndDate(null);
    }
  };

  // Keep event dates immediately in sync whenever selectedEvent or eventsList changes
  useEffect(() => {
    if (formType === "event" && selectedEvent && eventsList && eventsList.length > 0) {
      const ev = eventsList.find(
        (e) => String(e.eventId || e._id || e.id) === String(selectedEvent)
      );
      if (ev) {
        const { startDate, endDate } = extractEventDates(ev);
        setEventStartDate(startDate);
        setEventEndDate(endDate);
        const rawName =
          ev.eventInfo?.title ||
          ev.name ||
          ev.title ||
          ev.eventName ||
          ev.eventTitle ||
          "";
        if (rawName && !isLikelyId(rawName)) {
          setSelectedEventName(rawName);
        }
      }
    }
  }, [formType, selectedEvent, eventsList, setEventStartDate, setEventEndDate]);

  // Keep accessibility in sync if an event is detected as private
  useEffect(() => {
    if (formType === "event" && selectedEvent && isEventPrivate) {
      if (accessibilityOption === "public" || accessibilityOption === "invite_only_public") {
        setAccessibilityOption("invite_only_logged_in");
      }
    }
  }, [formType, selectedEvent, isEventPrivate, accessibilityOption]);

  // Email tags with validation
  const handleAddEmail = (rawInput) => {
    const inputVal = typeof rawInput === "string" ? rawInput : newEmailInput;
    const trimmed = (inputVal || "").trim();
    if (!trimmed) {
      messageApi.warning("Please enter an email address");
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const candidateList = trimmed.split(/[\s,;]+/).filter(Boolean);
    const updated = [...invitedEmails];
    let addedCount = 0;

    for (const email of candidateList) {
      const clean = email.trim().toLowerCase();
      if (!emailRegex.test(clean)) {
        messageApi.error(`"${email}" is not a valid email address`);
        return false;
      }
      if (updated.some((e) => e.toLowerCase() === clean)) {
        messageApi.warning(`"${clean}" is already added to the invited list`);
        continue;
      }
      updated.push(clean);
      addedCount++;
    }

    if (addedCount > 0) {
      setInvitedEmails(updated);
      setNewEmailInput("");
      if (addedCount === 1) {
        messageApi.success("Email added to invited list");
      } else {
        messageApi.success(`${addedCount} emails added to invited list`);
      }
      return true;
    }
    return false;
  };

  const handleRemoveEmail = (target) => {
    setInvitedEmails(invitedEmails.filter((e) => e !== target));
  };
  // Build payload matching API specification
  const buildCurrentSnapshot = useCallback(() => {
    const isEv = (formType || "").toLowerCase() === "event";
    const isStandalone = (formType || "").toLowerCase() === "standalone";
    const regPayload = buildRegistrationConfigPayload({
      regState: regConfig,
      commonState: {
        formId: effectiveFormId,
        selectedEvent,
        eventStartDate,
        eventEndDate,
        accessibilityOption,
        invitedEmails,
        allowMultipleSubmissions,
        allowEditResponse,
      },
    });

    const evalPayload = buildEvaluationConfigPayload({
      evalState: evalConfig,
      commonState: { formId: effectiveFormId, selectedEvent },
    });

    return {
      id: effectiveFormId || undefined,
      formId: effectiveFormId || undefined,
      title: formTitle,
      formTitle,
      formType: isEv ? "event" : isStandalone ? "standalone" : "",
      selectedEvent: isEv ? selectedEvent : "",
      selectedEventName: isEv ? selectedEventName : "",
      eventStartDate: isEv && eventStartDate ? eventStartDate.toISOString() : null,
      eventEndDate: isEv && eventEndDate ? eventEndDate.toISOString() : null,
      registrationStartDate: regConfig.registrationStartDate ? regConfig.registrationStartDate.toISOString() : null,
      registrationEndDate: regConfig.registrationEndDate ? regConfig.registrationEndDate.toISOString() : null,
      formClosingDate: regConfig.registrationEndDate ? regConfig.registrationEndDate.toISOString() : null,
      accessibilityOption,
      accessibility: {
        type: accessibilityOption,
        invitedEmails: accessibilityOption.startsWith("invite_") ? invitedEmails : [],
      },
      invitedEmails,
      allowMultipleSubmissions,
      allowEditResponse,
      isMultiStep,
      flags: {
        isRegistrationEnabled: Boolean(regConfig.isRegistrationEnabled),
        isEvaluationEnabled: Boolean(evalConfig.isEvaluationEnabled),
        isPaid: Boolean(regConfig.isPaid),
      },
      isRegistrationEnabled: Boolean(regConfig.isRegistrationEnabled),
      registrationConfig: regPayload,
      isEvaluation: Boolean(evalConfig.isEvaluationEnabled),
      evaluationConfig: evalPayload,
      fields: (builderFields && builderFields.length > 0) ? builderFields : (incomingDraft?.fields || incomingDraft?.formStructure?.fields || []),
      formStructure: {
        fields: (builderFields && builderFields.length > 0) ? builderFields : (incomingDraft?.fields || incomingDraft?.formStructure?.fields || []),
        isMultiStep,
      },
      status: builderStatus === "published" || String(builderStatus || "").toLowerCase() === "published" ? "published" : "draft",
      lifecycle: {
        status: builderStatus === "published" || String(builderStatus || "").toLowerCase() === "published" ? "published" : "draft",
      },
      isSettingsSaved: true,
    };
  }, [
    effectiveFormId,
    formTitle,
    formType,
    selectedEvent,
    selectedEventName,
    eventStartDate,
    eventEndDate,
    accessibilityOption,
    invitedEmails,
    allowMultipleSubmissions,
    allowEditResponse,
    isMultiStep,
    builderFields,
    builderStatus,
    regConfig,
    evalConfig,
    incomingDraft,
  ]);

  // Auto-sync settings draft snapshot to storage on changes so refresh preserves added stages
  useEffect(() => {
    if (isDataInitializedRef.current && !loading) {
      try {
        const snapshot = buildCurrentSnapshot();
        const draftKey = formId ? `edit_form_draft_${formId}` : "create_form_draft";
        sessionStorage.setItem(draftKey, JSON.stringify(snapshot));
        localStorage.setItem(draftKey, JSON.stringify(snapshot));
        try {
          window.history.replaceState(
            {
              ...(window.history.state || {}),
              usr: {
                ...(window.history.state?.usr || {}),
                formBuilderState: snapshot,
              },
            },
            ""
          );
        } catch (e) {}
      } catch (err) {
        // ignore
      }
    }
  }, [
    loading,
    formId,
    buildCurrentSnapshot,
    evalConfig.stagesList,
    evalConfig.approvalWorkflow,
    evalConfig.enableJuryReviewer,
    regConfig.tiersList,
    regConfig.slotsList,
    regConfig.isPaid,
  ]);

  // Form Settings Save Handler Hook
  const {
    saving,
    handleSaveSettings,
  } = useFormSettingsSave({
    formId: effectiveFormId,
    setFormId: setSavedFormId,
    isPublishedLocked,
    formTitle,
    formType,
    selectedEvent,
    selectedEventName,
    eventStartDate,
    eventEndDate,
    accessibilityOption,
    invitedEmails,
    allowMultipleSubmissions,
    allowEditResponse,
    builderFields,
    builderStatus,
    isMultiStep,
    hasGroupSections,
    isEventPrivate,
    regConfig,
    evalConfig,
    buildCurrentSnapshot,
    messageApi,
    navigate,
    returnPath,
    returnTo,
    fromEvent,
    forceCreate: scratchCreatePending,
    createFromScratch: isCreateFromScratch,
    settingsBaselineRef,
    setSettingsBaselineVersion,
    getFormSettingsComparableSnapshot,
    onSaveSuccess,
    onBack,
    embedded,
  });

  // Save / Update Registration Configuration Only (Direct from Registration Card)
  const handleUpdateRegistrationOnly = async () => {
    if (isPublishedLocked) {
      messageApi.error("Registration configuration cannot be modified once published (Super Admin only).");
      return;
    }

    if (!effectiveFormId) {
      messageApi.warning(
        `Please save the form first before ${regConfig.hasRegistrationConfig ? "updating" : "saving"} registration configuration.`
      );
      return;
    }


    const regValidationError = regConfig.validateRegistration();
    if (regValidationError) {
      messageApi.error(regValidationError);
      return;
    }

    if (!regConfig.isTncConfigValid) {
      messageApi.error("Terms & Conditions are enabled. Please add description content.");
      return;
    }

    const currentRegSnapshot = regConfig.getRegistrationComparableSnapshot();
    const currentRegJson = currentRegSnapshot ? JSON.stringify(currentRegSnapshot) : null;

    if (regConfig.hasRegistrationConfig && regConfig.savedRegistrationBaselineRef.current && currentRegJson === regConfig.savedRegistrationBaselineRef.current) {
      messageApi.info("No changes detected in registration configuration.");
      return;
    }

    regConfig.setUpdatingRegistration(true);
    try {
      const snapshot = buildCurrentSnapshot();
      const regPayload = buildRegistrationConfigPatch({
        payload: snapshot.registrationConfig,
        currentSnapshot: currentRegSnapshot,
        baselineSnapshot: regConfig.savedRegistrationBaselineRef.current,
        formId: effectiveFormId,
        registrationConfigId: regConfig.existingRegistrationConfigId,
      });

      const res = await fetchData({
        method: "POST",
        endpoint: urlsForms.saveRegistrationConfig,
        data: regPayload,
      });
      ensureConfigSaveSucceeded(res);

      const extractedSaved = extractRegConfigObject(res);
      const newRegId =
        extractedSaved?.registrationConfigId ||
        extractedSaved?._id ||
        extractedSaved?.id ||
        res?.registrationConfigId ||
        res?._id ||
        res?.id ||
        res?.data?.registrationConfigId ||
        res?.data?._id ||
        res?.result?.registrationConfigId ||
        res?.result?._id ||
        regConfig.existingRegistrationConfigId ||
        regPayload.registrationConfigId ||
        (formId ? `reg_${formId}` : "reg_saved");

      if (newRegId && regConfig.setExistingRegistrationConfigId) {
        regConfig.setExistingRegistrationConfigId(newRegId);
      }
      regConfig.setHasRegistrationConfig(true);

      regConfig.savedRegistrationBaselineRef.current = currentRegJson;
      regConfig.setSavedBaselineVersion((v) => v + 1);

      const draftKey = effectiveFormId ? `edit_form_draft_${effectiveFormId}` : "create_form_draft";
      const existingDraft = JSON.parse(sessionStorage.getItem(draftKey) || localStorage.getItem(draftKey) || "{}");
      const updatedDraft = {
        ...existingDraft,
        ...snapshot,
        registrationConfig: {
          ...regPayload,
          ...(extractedSaved && typeof extractedSaved === "object" ? extractedSaved : {}),
          registrationConfigId: newRegId,
        },
      };
      sessionStorage.setItem(draftKey, JSON.stringify(updatedDraft));
      localStorage.setItem(draftKey, JSON.stringify(updatedDraft));

      messageApi.success(
        regConfig.hasRegistrationConfig
          ? "Registration configuration updated successfully!"
          : "Registration configuration saved successfully!"
      );
    } catch (err) {
      console.error("Save/Update registration config error:", err);
      messageApi.error(
        extractApiErrorMessage(
          err,
          `Failed to ${regConfig.hasRegistrationConfig ? "update" : "save"} registration configuration.`
        )
      );
    } finally {
      regConfig.setUpdatingRegistration(false);
    }
  };

  // Save / Update Evaluation Configuration Only (Direct from Evaluation Card)
  const handleUpdateEvaluationOnly = async () => {
    if (isPublishedLocked) {
      messageApi.error("Evaluation configuration cannot be modified once published (Super Admin only).");
      return;
    }

    if (!effectiveFormId) {
      messageApi.warning(
        `Please save the form first before ${evalConfig.hasEvaluationConfig ? "updating" : "saving"} evaluation configuration.`
      );
      return;
    }

    if (!evalConfig.isEvaluationEnabled) {
      messageApi.warning("Evaluation configuration is currently disabled.");
      return;
    }

    if (evalConfig.validateEvaluation) {
      const evalValidationError = evalConfig.validateEvaluation();
      if (evalValidationError) {
        messageApi.error(evalValidationError);
        return;
      }
    }

    const currentEvalSnapshot = evalConfig.getEvaluationComparableSnapshot();
    const currentEvalJson = currentEvalSnapshot ? JSON.stringify(currentEvalSnapshot) : null;

    if (evalConfig.hasEvaluationConfig && !evalConfig.hasExplicitEvaluationChanges && evalConfig.savedEvaluationBaselineRef.current && currentEvalJson === evalConfig.savedEvaluationBaselineRef.current) {
      messageApi.info("No changes detected in evaluation configuration.");
      return;
    }

    evalConfig.setUpdatingEvaluation(true);
    try {
      const snapshot = buildCurrentSnapshot();
      const isEv = (formType || "").toLowerCase() === "event";
      const evalPayload = {
        ...(snapshot.evaluationConfig || {}),
        formId: effectiveFormId,
        ownerType: isEv && selectedEvent ? "EVENT" : "FORM",
        ...(selectedEvent ? { eventId: selectedEvent } : {}),
        ...(evalConfig.existingEvaluationConfigId ? { evaluationConfigId: evalConfig.existingEvaluationConfigId } : {}),
      };

      const evalEndpoint = evalConfig.existingEvaluationConfigId
        ? urlsForms.saveEvaluationConfig
        : urlsForms.dispenseEvaluationConfig;

      let res;
      try {
        res = await fetchData({
          method: "POST",
          endpoint: evalEndpoint,
          data: evalPayload,
        });
      } catch (postErr) {
        if (postErr?.response?.status === 409 || postErr?.status === 409) {
          res = await fetchData({
            method: "POST",
            endpoint: urlsForms.saveEvaluationConfig,
            data: evalPayload,
          });
        } else {
          throw postErr;
        }
      }
      ensureConfigSaveSucceeded(res);

      const extractedSaved = extractEvalConfigObject(res);
      const newEvalId =
        extractedSaved?.evaluationConfigId ||
        extractedSaved?._id ||
        extractedSaved?.id ||
        res?.evaluationConfigId ||
        res?._id ||
        res?.id ||
        res?.data?.evaluationConfigId ||
        res?.data?._id ||
        res?.result?.evaluationConfigId ||
        res?.result?._id ||
        evalConfig.existingEvaluationConfigId ||
        evalPayload.evaluationConfigId ||
        (formId ? `eval_${formId}` : "eval_saved");

      if (newEvalId && evalConfig.setExistingEvaluationConfigId) {
        evalConfig.setExistingEvaluationConfigId(newEvalId);
      }

      const updatedEval = {
        ...evalPayload,
        ...(extractedSaved && typeof extractedSaved === "object" ? extractedSaved : {}),
        evaluationConfigId: newEvalId,
        stages: (extractedSaved?.stages && extractedSaved.stages.length > 0)
          ? extractedSaved.stages
          : evalPayload.stages,
        enableJuryReviewer: evalPayload.enableJuryReviewer !== undefined
          ? Boolean(evalPayload.enableJuryReviewer)
          : Boolean(evalConfig.enableJuryReviewer),
      };
      evalConfig.populateEvaluationConfig(updatedEval);
      evalConfig.savedEvaluationBaselineRef.current = currentEvalJson;
      evalConfig.setSavedBaselineVersion((v) => v + 1);
      if (evalConfig.setHasExplicitEvaluationChanges) {
        evalConfig.setHasExplicitEvaluationChanges(false);
      }

      const draftKey = effectiveFormId ? `edit_form_draft_${effectiveFormId}` : "create_form_draft";
      const existingDraft = JSON.parse(sessionStorage.getItem(draftKey) || localStorage.getItem(draftKey) || "{}");
      const updatedDraft = { ...existingDraft, ...snapshot, evaluationConfig: updatedEval };
      sessionStorage.setItem(draftKey, JSON.stringify(updatedDraft));
      localStorage.setItem(draftKey, JSON.stringify(updatedDraft));

      messageApi.success(
        evalConfig.hasEvaluationConfig
          ? "Evaluation configuration updated successfully!"
          : "Evaluation configuration saved successfully!"
      );
    } catch (err) {
      console.error("Save/Update evaluation config error:", err);
      messageApi.error(
        extractApiErrorMessage(
          err,
          `Failed to ${evalConfig.hasEvaluationConfig ? "update" : "save"} evaluation configuration.`
        )
      );
    } finally {
      evalConfig.setUpdatingEvaluation(false);
    }
  };

  // Navigate back to where the page was opened from: the event stepper step
  // when launched via its Edit action, otherwise the Form Builder canvas.
  const handleImportJsonSubmit = () => {
    if (!importJsonText || !importJsonText.trim()) {
      message.error("Please paste or upload valid form JSON.");
      return;
    }
    try {
      const parsed = JSON.parse(importJsonText.trim());
      populateSettings(parsed);

      // Save to sessionStorage draft
      const draftKey = effectiveFormId ? `edit_form_draft_${effectiveFormId}` : "create_form_draft";
      const existingDraftStr = sessionStorage.getItem(draftKey);
      let mergedDraft = {};
      if (existingDraftStr) {
        try {
          mergedDraft = JSON.parse(existingDraftStr);
        } catch (e) {}
      }
      mergedDraft = {
        ...mergedDraft,
        ...parsed,
        fields: parsed.fields || mergedDraft.fields || [],
        formStructure: {
          fields: parsed.fields || mergedDraft.fields || [],
          isMultiStep:
            parsed.isMultiStep !== undefined ? parsed.isMultiStep : mergedDraft.isMultiStep,
        },
      };
      sessionStorage.setItem(draftKey, JSON.stringify(mergedDraft));

      message.success("Form settings and fields successfully loaded from JSON!");
      setImportModalOpen(false);
      setImportJsonText("");
    } catch (err) {
      message.error(`Failed to parse JSON: ${err.message}`);
    }
  };

  const handleBackToBuilder = () => {
    const snapshot = buildCurrentSnapshot();
    if (typeof onBack === "function") {
      onBack(snapshot);
      return;
    }
    if (navigate) {
      navigate(backDestination, {
        state: {
          formId: effectiveFormId || undefined,
          formBuilderState: snapshot,
          formData: snapshot,
          returnTo,
          fromEvent,
          fromStepper,
          createFromScratch: isCreateFromScratch,
        },
      });
    }
  };

  const formBuilderBreadcrumbState = {
    formId: effectiveFormId || undefined,
    formBuilderState: buildCurrentSnapshot(),
    returnTo,
    fromEvent,
    createFromScratch: isCreateFromScratch,
    restoreBuilderState: true,
  };
  const breadcrumbItems =
    (isCreateFromScratch || fromEvent) && returnTo && eventBreadcrumbTitle
      ? [
          { title: eventBreadcrumbTitle, path: returnTo },
          {
            title: formTitle || "Form Builder",
            path: returnPath,
            state: formBuilderBreadcrumbState,
          },
          { title: "Settings" },
        ]
      : [
          {
            title: "Forms",
            path: isEventOrScratchFlow ? undefined : "/forms",
            disabled: isEventOrScratchFlow,
          },
          {
            title: formTitle || "Form Builder",
            path: returnPath,
            state: formBuilderBreadcrumbState,
          },
          { title: "Settings" },
        ];

  const accessibilityOptions = [
    {
      value: "public",
      label: "Public (Anyone)",
      description: "Anyone can access and submit without logging in",
    },
    {
      value: "logged_in",
      label: "Logged In Only",
      description: "Only logged-in platform users can view and submit",
    },
    {
      value: "invite_only_logged_in",
      label: "Invite Only (Logged In)",
      description: "Only specified email addresses can submit (must be logged in)",
    },
    {
      value: "invite_only_public",
      label: "Invite Only (Public)",
      description: "Anyone with an invited email can submit without logging in",
    },
  ];

  const isInviteOnly = Boolean(
    accessibilityOption === "invite_only" ||
    accessibilityOption === "invite_only_logged_in" ||
    accessibilityOption === "invite_only_public" ||
    (typeof accessibilityOption === "string" && accessibilityOption.startsWith("invite_"))
  );
  const isInviteMissingEmails = isInviteOnly && (!invitedEmails || invitedEmails.length === 0);

  if (loading) {
    return (
      <div style={{ padding: 80, textAlign: "center" }}>
        <Spin size="large" />
        <div style={{ marginTop: 16, color: "#64748b", fontSize: 14, fontWeight: 500 }}>
          Loading Form Settings...
        </div>
      </div>
    );
  }

  return (
    <div className="global-form-settings-page" style={{ padding: "24px 32px" }}>
      {contextHolder}

      {/* Standard Form Settings Page Header */}
      <PageHeader
        title="Form Settings"
        breadcrumbItems={breadcrumbItems}
        actionButton={
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Button
              icon={<ImportOutlined />}
              onClick={() => {
                setImportJsonText("");
                setImportModalOpen(true);
              }}
              className="cic-btn-secondary"
              style={{ borderRadius: 6, fontWeight: 500 }}
            >
              Import JSON
            </Button>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={handleBackToBuilder}
              className="cic-btn-secondary"
              style={{ borderRadius: 6, fontWeight: 500 }}
            >
              {fromStepper && returnTo ? "Back" : "Back to Form Builder"}
            </Button>
            <Tooltip
              title={
                isPublishedLocked
                  ? "Form settings are locked because this form is published."
                  : saving
                  ? "Saving settings..."
                  : !formTitle?.trim()
                  ? "Form Title is required to save settings."
                  : !formType
                  ? "Please select a Form Type (Event Form or Standalone Form)."
                  : formType === "event" && !selectedEvent
                  ? "Please select an Associated Event for Event Form."
                  : isInviteMissingEmails
                  ? "Please add at least one invited email address before saving."
                  : !hasAnySettingsChanged
                  ? "No changes have been made to form settings."
                  : ""
              }
            >
              <span>
                <Button
                  type="primary"
                  onClick={handleSaveSettings}
                  loading={saving}
                  disabled={
                    isPublishedLocked ||
                    !hasAnySettingsChanged ||
                    saving ||
                    !formTitle?.trim() ||
                    !formType ||
                    (formType === "event" && !selectedEvent) ||
                    isInviteMissingEmails
                  }
                  className="cic-publish-btn"
                >
                  Save Settings
                </Button>
              </span>
            </Tooltip>
          </div>
        }
      />

      {isPublishedLocked && (
        <Alert
          type="warning"
          showIcon
          message="Published Form Settings Locked"
          description="This form is currently published and locked for modifications."
          style={{ marginBottom: 20, borderRadius: 8 }}
        />
      )}

      <Form layout="vertical" disabled={isPublishedLocked}>
        <Row gutter={24}>
          {/* Left Column: Core Form, Registration & Evaluation Config */}
          <Col xs={24} lg={15}>
            <BasicInfoCard
              formTitle={formTitle}
              setFormTitle={setFormTitle}
              formType={formType}
              setFormType={setFormType}
              hideFormIdentity={fromEvent}
              setSelectedEvent={setSelectedEvent}
              setSelectedEventName={setSelectedEventName}
              setEventStartDate={setEventStartDate}
              setEventEndDate={setEventEndDate}
              selectedEvent={selectedEvent}
              combinedEventOptions={combinedEventOptions}
              handleEventSelect={handleEventSelect}
              loadingEvents={loadingEvents}
            />

            <RegistrationConfigCard
              isPublishedLocked={isPublishedLocked}
              registrationStartDate={regConfig.registrationStartDate}
              setRegistrationStartDate={regConfig.setRegistrationStartDate}
              registrationEndDate={regConfig.registrationEndDate}
              setRegistrationEndDate={regConfig.setRegistrationEndDate}
              hasLimit={regConfig.hasLimit}
              setHasLimit={regConfig.setHasLimit}
              maxLimit={regConfig.maxLimit}
              setMaxLimit={regConfig.setMaxLimit}
              waitlistEnabled={regConfig.waitlistEnabled}
              setWaitlistEnabled={regConfig.setWaitlistEnabled}
              isPaid={regConfig.isPaid}
              setIsPaid={regConfig.setIsPaid}
              setPricingModel={regConfig.setPricingModel}
              currency={regConfig.currency}
              setCurrency={regConfig.setCurrency}
              defaultPrice={regConfig.defaultPrice}
              setDefaultPrice={regConfig.setDefaultPrice}
              enablePriceTier={regConfig.enablePriceTier}
              setEnablePriceTier={regConfig.setEnablePriceTier}
              enableSlotPricing={regConfig.enableSlotPricing}
              setEnableSlotPricing={regConfig.setEnableSlotPricing}
              tiersList={regConfig.tiersList}
              tierColumns={regConfig.tierColumns}
              handleOpenAddTierModal={regConfig.handleOpenAddTierModal}
              slotsList={regConfig.slotsList}
              slotColumns={regConfig.slotColumns}
              handleOpenAddSlotModal={regConfig.handleOpenAddSlotModal}
              hasTnc={regConfig.hasTnc}
              handleToggleHasTnc={regConfig.handleToggleHasTnc}
              tncList={regConfig.tncList}
              handleUpdateTncContent={regConfig.handleUpdateTncContent}
              requiresTnc={regConfig.requiresTnc}
              handleToggleRequiresTnc={regConfig.handleToggleRequiresTnc}
              activeTncVersion={regConfig.activeTncVersion}
              tncVersions={regConfig.tncVersions}
              selectedTncVersion={regConfig.selectedTncVersion}
              handleSelectTncVersion={regConfig.handleSelectTncVersion}
              tncQuillModules={tncQuillModules}
              formId={effectiveFormId}
              hasRegistrationConfig={regConfig.hasRegistrationConfig}
              updatingRegistration={regConfig.updatingRegistration}
              hasRegistrationChanged={regConfig.hasRegistrationChanged}
              isTncConfigValid={regConfig.isTncConfigValid}
              handleUpdateRegistrationOnly={handleUpdateRegistrationOnly}
              deletingRegistration={regConfig.deletingRegistration}
              handleDeleteRegistrationConfig={regConfig.handleDeleteRegistrationConfig}
            />

            <EvaluationConfigCard
                isEvaluationEnabled={evalConfig.isEvaluationEnabled}
                setIsEvaluationEnabled={evalConfig.setIsEvaluationEnabled}
                isPublishedLocked={isPublishedLocked}
                approvalWorkflow={evalConfig.approvalWorkflow}
                setApprovalWorkflow={evalConfig.setApprovalWorkflow}
                enableJuryReviewer={evalConfig.enableJuryReviewer}
                setEnableJuryReviewer={evalConfig.setEnableJuryReviewer}
                handleOpenAddStage={evalConfig.handleOpenAddStage}
                stagesList={evalConfig.stagesList}
                handleEditStage={evalConfig.handleEditStage}
                handleDeleteStage={evalConfig.handleDeleteStage}
                handleOpenCriteriaModal={evalConfig.handleOpenCriteriaModal}
                formId={effectiveFormId}
                updatingEvaluation={evalConfig.updatingEvaluation}
                hasEvaluationChanged={evalConfig.hasEvaluationChanged}
                hasEvaluationConfig={evalConfig.hasEvaluationConfig}
                handleUpdateEvaluationOnly={handleUpdateEvaluationOnly}
                deletingEvaluation={evalConfig.deletingEvaluation}
                handleDeleteEvaluationConfig={evalConfig.handleDeleteEvaluationConfig}
              />
          </Col>

          {/* Right Column: Event Schedule, Accessibility & Submission Settings */}
          <Col xs={24} lg={9}>
            <FormSettingsSidebar
              formType={formType}
              hideEventSchedule={fromEvent}
              eventStartDate={eventStartDate}
              eventEndDate={eventEndDate}
              selectedEvent={selectedEvent}
              isEventPrivate={isEventPrivate}
              accessibilityOption={accessibilityOption}
              setAccessibilityOption={setAccessibilityOption}
              accessibilityOptions={accessibilityOptions}
              invitedEmails={invitedEmails}
              newEmailInput={newEmailInput}
              setNewEmailInput={setNewEmailInput}
              handleAddEmail={handleAddEmail}
              handleRemoveEmail={handleRemoveEmail}
              isPublishedLocked={isPublishedLocked}
              hasGroupSections={hasGroupSections}
              isMultiStep={isMultiStep}
              setIsMultiStep={setIsMultiStep}
              allowMultipleSubmissions={allowMultipleSubmissions}
              setAllowMultipleSubmissions={setAllowMultipleSubmissions}
              allowEditResponse={allowEditResponse}
              setAllowEditResponse={setAllowEditResponse}
            />
          </Col>
        </Row>
      </Form>

      {/* Add / Edit Price Tier Modal */}
      <PriceTierModal
        open={regConfig.tierModalVisible}
        editingIndex={regConfig.editingTierIndex}
        form={regConfig.tierForm}
        currency={regConfig.currency}
        onOk={regConfig.handleSaveTierModal}
        onCancel={() => {
          regConfig.setTierModalVisible(false);
          regConfig.tierForm.resetFields();
        }}
      />

      {/* Add / Edit Slot Modal */}
      <SlotPricingModal
        open={regConfig.slotModalVisible}
        editingIndex={regConfig.editingSlotIndex}
        form={regConfig.slotForm}
        currency={regConfig.currency}
        onOk={regConfig.handleSaveSlotModal}
        onCancel={() => {
          regConfig.setSlotModalVisible(false);
          regConfig.slotForm.resetFields();
        }}
      />

      {/* Add / Edit Stage Drawer */}
      <EvaluationStageDrawer
        open={evalConfig.stageDrawerVisible}
        editingIndex={evalConfig.editingStageIndex}
        stagesCount={evalConfig.stagesList.length}
        onClose={evalConfig.handleCloseStageDrawer}
        onSave={evalConfig.handleSaveStageFromDrawer}
        stageName={evalConfig.stageFormName}
        setStageName={evalConfig.setStageFormName}
        stageObjective={evalConfig.stageFormObjective}
        setStageObjective={evalConfig.setStageFormObjective}
        stageCriteria={evalConfig.stageFormCriteria}
        onAddCriterion={evalConfig.handleAddCriterionToStageDrawer}
        onUpdateCriterion={evalConfig.handleUpdateStageDrawerCriterion}
        onDeleteCriterion={evalConfig.handleDeleteStageDrawerCriterion}
        blindReview={evalConfig.stageFormBlindReview}
        setBlindReview={evalConfig.setStageFormBlindReview}
      />

      {/* Stage Scoring Criteria Modal */}
      <StageCriteriaModal
          open={evalConfig.criteriaModalVisible}
          activeStage={evalConfig.activeStage}
          onClose={evalConfig.handleCloseCriteriaModal}
          onEditInSheet={() => {
            const idx = evalConfig.activeCriteriaStageIndex;
            evalConfig.handleCloseCriteriaModal();
            if (idx !== null && idx !== undefined) {
              evalConfig.handleEditStage(idx);
            }
          }}
        />

      {/* Import JSON Modal */}
      <Modal
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ImportOutlined style={{ color: "#7a00ff", fontSize: 18 }} />
            <span style={{ fontSize: 16, fontWeight: 700, color: "#1e293b" }}>
              Import Form JSON into Settings
            </span>
          </div>
        }
        open={importModalOpen}
        onCancel={() => {
          setImportModalOpen(false);
          setImportJsonText("");
        }}
        onOk={handleImportJsonSubmit}
        okText="Import & Populate Settings"
        cancelText="Cancel"
        width={720}
        okButtonProps={{
          style: {
            backgroundColor: "#7a00ff",
            borderColor: "#7a00ff",
            borderRadius: 6,
            fontWeight: 600,
          },
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
          <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
            Paste a Form JSON structure below or upload a .json file to populate general settings, access rules, evaluation criteria, and registration configs.
          </p>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#1e293b" }}>
              JSON Definition:
            </span>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Button
                size="small"
                icon={<DownloadOutlined />}
                onClick={() => {
                  downloadJsonFile("sample_form_template.json", SAMPLE_FORM_JSON);
                  message.success("Sample JSON template downloaded!");
                }}
              >
                Download Sample JSON
              </Button>
              <Upload
                accept=".json"
                beforeUpload={(file) => {
                  const reader = new FileReader();
                  reader.onload = (e) => {
                    setImportJsonText(e.target.result);
                    message.success(`${file.name} loaded into editor!`);
                  };
                  reader.readAsText(file);
                  return false;
                }}
                showUploadList={false}
              >
                <Button size="small" icon={<UploadOutlined />}>
                  Upload .json file
                </Button>
              </Upload>
            </div>
          </div>

          <Input.TextArea
            rows={14}
            placeholder='Paste JSON here, e.g. { "formTitle": "My Form", "isMultiStep": true, "fields": [...] }'
            value={importJsonText}
            onChange={(e) => setImportJsonText(e.target.value)}
            style={{
              fontFamily: 'Consolas, Monaco, "Courier New", monospace',
              fontSize: 12,
              borderRadius: 8,
              borderColor: "#cbd5e1",
            }}
          />
        </div>
      </Modal>
    </div>
  );
};

export default GlobalFormSettingsPage;