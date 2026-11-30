import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import dayjs from "dayjs";
import { Input, Button, message, Popover, Popconfirm, Tag, Tooltip, Modal, Upload, Spin } from "antd";
import {
  TabletOutlined,
  EyeOutlined,
  RocketOutlined,
  ExclamationCircleOutlined,
  SettingOutlined,
  ImportOutlined,
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";

import globalCustomFieldTypes from "./builder/globalCustomFieldTypes";
import GlobalFieldConfigPanel from "./builder/GlobalFieldConfigPanel";
import GlobalFormBuilderCanvas from "./builder/GlobalFormBuilderCanvas";
import GlobalFormSettingsPage from "./GlobalFormSettingsPage";
import GlobalFormPreviewPage from "./GlobalFormPreviewPage";
import {
  ICON_MAP,
  validateForm,
  clearFormStorage,
  createFormSnapshot,
  parseFormDataForBuilder,
  createNewField,
  insertFieldInCanvas,
  reorderFieldInCanvas,
  reorderSections,
  swapSections,
  loadFormDataById,
  buildSaveFormPayload,
  extractApiErrorMessage,
  sanitizeDuplicatedFormData,
  downloadJsonFile,
  SAMPLE_FORM_JSON,
  buildExportFormPayload,
} from "./builder/formBuilderUtils";

import { urlsForms } from "../constants/urlsForms";
import fetchData, { decodeUserToken } from "../utilities/commonUtilities";

const GlobalFormBuilder = ({
  formId: propFormId,
  useRouter = false,
  onSaveSuccess,
  onOpenSettings,
  onOpenPreview,
  onBack,
} = {}) => {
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

  const id = propFormId || routeParams?.id;
  const searchParams = new URLSearchParams(location.search || "");
  const returnTo = searchParams.get("returnTo") || "";
  const createdFormId = searchParams.get("createdFormId") || "";
  const isCreateFromScratch = searchParams.get("createFromScratch") === "1";
  const contextEventId = searchParams.get("eventId") || "";
  const contextEventName = searchParams.get("eventName") || "";
  const fromEvent =
    searchParams.get("fromEvent") === "1" || Boolean(location.state?.fromEvent);
  const isEventReturnFlow = Boolean(fromEvent && returnTo);

  const [currentView, setCurrentView] = useState("builder");
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewModalPayload, setPreviewModalPayload] = useState(null);
  const [internalSettingsDraft, setInternalSettingsDraft] = useState(null);

  const [currentFormId, setCurrentFormId] = useState(
    createdFormId || (isCreateFromScratch ? "" : id || "")
  );
  const effectiveFormId =
    createdFormId || (isCreateFromScratch ? "" : id || currentFormId);
  const isEditMode = Boolean(effectiveFormId);

  useEffect(() => {
    setCurrentFormId(createdFormId || (isCreateFromScratch ? "" : id || ""));
  }, [id, createdFormId, isCreateFromScratch]);

  const [formType, setFormType] = useState(() => {
    if (contextEventId) return "event";
    const qType = searchParams.get("type");
    if (qType) return qType;
    if (id || createdFormId) return "";
    try {
      const raw =
        sessionStorage.getItem("create_form_draft") ||
        localStorage.getItem("create_form_draft");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.formType) return parsed.formType;
      }
    } catch (e) {}
    return "standalone";
  });
  const [messageApi, contextHolder] = message.useMessage();
  const [fields, setFields] = useState(() => {
    if (id) return [];
    try {
      const raw = sessionStorage.getItem("create_form_draft") || localStorage.getItem("create_form_draft");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.fields) && parsed.fields.length > 0) {
          return parsed.fields;
        }
        if (Array.isArray(parsed.formStructure?.fields) && parsed.formStructure.fields.length > 0) {
          return parsed.formStructure.fields;
        }
      }
    } catch (e) {}
    return [];
  });
  const [selectedId, setSelectedId] = useState(null);
  const [formTitle, setFormTitle] = useState(() => {
    if (id) return "Untitled Form";
    try {
      const raw = sessionStorage.getItem("create_form_draft") || localStorage.getItem("create_form_draft");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.formTitle || parsed.title) {
          return parsed.formTitle || parsed.title;
        }
      }
    } catch (e) {}
    return "Untitled Form";
  });
  const [fetchingForm, setFetchingForm] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saveAttempted, setSaveAttempted] = useState(false);
  const [goBackPopoverOpen, setGoBackPopoverOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState("");
  const [autoSaving, setAutoSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);


  // Form Settings state
  const [selectedEvent, setSelectedEvent] = useState(contextEventId);
  const [selectedEventName, setSelectedEventName] = useState(contextEventName);
  const [eventStartDate, setEventStartDate] = useState(null);
  const [eventEndDate, setEventEndDate] = useState(null);
  const [registrationStartDate, setRegistrationStartDate] = useState(null);
  const [registrationEndDate, setRegistrationEndDate] = useState(null);
  const [formClosingDate, setFormClosingDate] = useState(null);

  const [accessibilityOption, setAccessibilityOption] = useState("public");
  const [isMultiStep, setIsMultiStep] = useState(true);
  const [invitedEmails, setInvitedEmails] = useState([]);
  const [slug, setSlug] = useState("");
  const [allowMultipleSubmissions, setAllowMultipleSubmissions] = useState(false);
  const [allowEditResponse, setAllowEditResponse] = useState(true);
  const [eventId, setEventId] = useState(contextEventId);
  const [isEvaluation, setIsEvaluation] = useState(false);
  const [evaluationConfig, setEvaluationConfig] = useState(null);
  const [isRegistrationEnabled, setIsRegistrationEnabled] = useState(false);
  const [registrationConfig, setRegistrationConfig] = useState(null);
  const [isSettingsSaved, setIsSettingsSaved] = useState(false);
  const [formStatus, setFormStatus] = useState("draft");
  const isEditLocked = false;

  const hasGroupSections = fields.some((f) => Boolean(f.group && f.group.trim()));

  const dragItem = useRef(null);
  const dragOverItem = useRef(null);
  const allowNavigationRef = useRef(false);
  const initialSnapshotRef = useRef(null);
  const isInitializedRef = useRef(false);

  // Snapshot generation
  const getFormSnapshot = useCallback(() => {
    return createFormSnapshot({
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
    });
  }, [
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
  ]);

  // Check if current form state differs from initial baseline snapshot
  const checkHasChanges = useCallback(() => {
    if (!isInitializedRef.current || !initialSnapshotRef.current) {
      return false;
    }
    return getFormSnapshot() !== initialSnapshotRef.current;
  }, [getFormSnapshot]);

  const getReturnDestination = useCallback(
    (formIdValue) => {
      if (!returnTo) return "/forms";

      const hashIndex = returnTo.indexOf("#");
      const base = hashIndex >= 0 ? returnTo.slice(0, hashIndex) : returnTo;
      const hash = hashIndex >= 0 ? returnTo.slice(hashIndex) : "";
      const [pathname, query = ""] = base.split("?");
      const params = new URLSearchParams(query);
      // Never accumulate stale form ids across repeated returns.
      params.delete("formId");
      if (formIdValue) params.set("formId", formIdValue);
      if (
        fromEvent &&
        pathname.startsWith("/events/") &&
        params.get("eventType") === "module" &&
        !params.get("step")
      ) {
        // Only default to the pricing step when the caller did not preserve the
        // originating step (e.g. settings opened from step 4/5/6).
        params.set("step", "3");
      }

      const nextQuery = params.toString();
      return `${pathname}${nextQuery ? `?${nextQuery}` : ""}${hash}`;
    },
    [fromEvent, returnTo]
  );

  // Back navigation handlers
  const handleGoBackSaveDraft = async () => {
    setGoBackPopoverOpen(false);
    allowNavigationRef.current = true;
    clearFormStorage(effectiveFormId);
    try {
      await handleSave("draft");
    } catch {
      allowNavigationRef.current = false;
    }
  };

  const handleGoBackDiscard = () => {
    allowNavigationRef.current = true;
    setGoBackPopoverOpen(false);
    clearFormStorage(effectiveFormId);
    if (typeof onBack === "function") {
      onBack();
      return;
    }
    if (navigate) navigate(getReturnDestination(), { replace: true });
  };

  const handleGoBackClick = () => {
    if (checkHasChanges()) {
      setGoBackPopoverOpen(true);
    } else {
      allowNavigationRef.current = true;
      clearFormStorage(effectiveFormId);
      if (typeof onBack === "function") {
        onBack();
        return;
      }
      if (navigate) navigate(getReturnDestination(), { replace: true });
    }
  };

  // Fetch Single Event Details if event name not available
  const fetchSingleEventDetails = useCallback(async (evId) => {
    if (!evId) return;
    try {
      const evRes = await fetchData({
        method: "POST",
        endpoint: urlsForms.serveEvents,
        data: { eventId: evId },
      });
      const resData = evRes?.response?.data ?? evRes?.data;
      const item = resData?.result ?? resData?.listData?.[0] ?? resData;
      if (item && typeof item === "object") {
        const name = item.eventInfo?.title ?? item.title ?? item.name ?? "";
        if (name && !/^[0-9a-f-]{36}$/i.test(name.trim()) && !name.startsWith("evt_")) {
          setSelectedEventName(name);
        }
      }
    } catch (err) {
      console.warn("Failed to fetch event title in builder:", err);
    }
  }, []);

  // Populate state from form data
  const populateFromFormData = useCallback((formData) => {
    const parsed = parseFormDataForBuilder(formData);
    if (!parsed) return;

    if (parsed.formTitle) setFormTitle(parsed.formTitle);
    if (parsed.slug) setSlug(parsed.slug);
    if (parsed.formType) {
      setFormType(parsed.formType);
    } else if (effectiveFormId || formData.formId || formData._id) {
      setFormType(parsed.selectedEvent || parsed.eventId ? "event" : "standalone");
    }

    const isStandaloneType = (parsed.formType || "").toLowerCase() === "standalone";
    if (isStandaloneType) {
      setEventId("");
      setSelectedEvent("");
      setSelectedEventName("");
    } else {
      if (parsed.eventId !== undefined) setEventId(parsed.eventId);
      if (parsed.selectedEvent !== undefined) {
        setSelectedEvent(parsed.selectedEvent);
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (
          parsed.selectedEventName &&
          !uuidRegex.test(parsed.selectedEventName.trim()) &&
          !parsed.selectedEventName.startsWith("evt_")
        ) {
          setSelectedEventName(parsed.selectedEventName);
        } else if (parsed.selectedEvent) {
          fetchSingleEventDetails(parsed.selectedEvent);
        }
      }
    }

    if (parsed.registrationStartDate) setRegistrationStartDate(dayjs(parsed.registrationStartDate).isValid() ? dayjs(parsed.registrationStartDate) : null);
    if (parsed.registrationEndDate) setRegistrationEndDate(dayjs(parsed.registrationEndDate).isValid() ? dayjs(parsed.registrationEndDate) : null);
    if (parsed.formClosingDate) setFormClosingDate(dayjs(parsed.formClosingDate).isValid() ? dayjs(parsed.formClosingDate) : null);
    if (parsed.eventStartDate) setEventStartDate(dayjs(parsed.eventStartDate).isValid() ? dayjs(parsed.eventStartDate) : null);
    if (parsed.eventEndDate) setEventEndDate(dayjs(parsed.eventEndDate).isValid() ? dayjs(parsed.eventEndDate) : null);

    if (parsed.accessibilityOption) {
      const norm =
        parsed.accessibilityOption === "invite_only"
          ? "invite_only_logged_in"
          : parsed.accessibilityOption;
      setAccessibilityOption(norm);
    }
    if (parsed.invitedEmails) setInvitedEmails(parsed.invitedEmails);
    if (parsed.allowMultipleSubmissions !== undefined) {
      setAllowMultipleSubmissions(parsed.allowMultipleSubmissions);
    }
    if (parsed.allowEditResponse !== undefined) {
      setAllowEditResponse(parsed.allowEditResponse);
    }
    if (parsed.isMultiStep !== undefined) {
      setIsMultiStep(parsed.isMultiStep);
    }
    if (parsed.isEvaluation !== undefined) {
      setIsEvaluation(Boolean(parsed.isEvaluation));
    }
    if (parsed.evaluationConfig !== undefined) {
      setEvaluationConfig(parsed.evaluationConfig);
    } else if (parsed.evaluation !== undefined) {
      setEvaluationConfig(parsed.evaluation);
    }
    if (parsed.isRegistrationEnabled !== undefined) {
      setIsRegistrationEnabled(Boolean(parsed.isRegistrationEnabled));
    }
    if (parsed.registrationConfig !== undefined) {
      setRegistrationConfig(parsed.registrationConfig);
    }
    if (parsed.status || formData.status || formData.lifecycle?.status) {
      const st = String(parsed.status || formData.lifecycle?.status || formData.status).toLowerCase();
      setFormStatus(st);
      if (st === "published") {
        setIsSettingsSaved(true);
      }
    }
    if (parsed.isSettingsSaved !== undefined) {
      setIsSettingsSaved(Boolean(parsed.isSettingsSaved));
    } else if (
      [
        effectiveFormId,
        formData.formId,
        formData._id,
        formData.schedule?.startDate,
        formData.registrationStartDate,
        formData.eventStartDate,
        parsed.registrationConfig,
        formData.registrationConfig,
      ].some(Boolean)
    ) {
      setIsSettingsSaved(true);
    }

    const parsedFields = Array.isArray(parsed.fields)
      ? parsed.fields
      : parsed.formStructure?.fields;
    if (Array.isArray(parsedFields)) {
      setFields(parsedFields);
      setSelectedId(parsedFields[0]?.id || null);
    }
  }, [effectiveFormId, fetchSingleEventDetails]);

  // Fetch form data for edit or duplicate mode directly from authoritative API
  const fetchFormData = async (formId, isDuplicate = false) => {
    setFetchingForm(true);
    try {
      const formData = await loadFormDataById(formId, location.state);
      if (formData) {
        if (isDuplicate) {
          const newTitle = formData.title
            ? `${formData.title} (Copy)`
            : "Untitled Form (Copy)";
          const duplicatedData = {
            ...sanitizeDuplicatedFormData(formData),
            title: newTitle,
            formTitle: newTitle,
          };
          sessionStorage.removeItem("create_form_draft");
          sessionStorage.setItem("duplicate_form_data", JSON.stringify(duplicatedData));
          populateFromFormData(duplicatedData);
          messageApi.info(
            "Duplicated form loaded into builder. Make any adjustments and Publish to list."
          );
          return;
        }

        const isPub =
          (formData.lifecycle?.status ?? formData.status) === "published";
        const isSuper = true;
        const isChallengeManager = false;
        const decoded = decodeUserToken();
        const currentUserId = decoded?.userId ?? decoded?._id ?? decoded?.id;
        const creatorId =
          formData.createdBy ??
          formData.creatorId ??
          formData.userId ??
          formData.metadata?.createdBy;
        const isCreator =
          !creatorId ||
          Boolean(
            currentUserId &&
              creatorId &&
              String(currentUserId) === String(creatorId)
          );

        if (isPub && !isSuper) {
          messageApi.error("The form is published cannot be edited.");
          navigate("/forms");
          return;
        }

        if (!isPub && !isSuper && !isChallengeManager && !isCreator) {
          messageApi.error("The form cannot be edited.");
          navigate("/forms");
          return;
        }

        populateFromFormData(formData);
      } else {
        messageApi.error("Failed to load form details from API.");
        navigate("/forms");
      }
    } catch (error) {
      console.error("Error fetching form:", error);
      messageApi.error("Network error loading form.");
    } finally {
      setFetchingForm(false);
    }
  };

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const duplicateId = searchParams.get("duplicateId") || location.state?.duplicateId;

    if (
      isCreateFromScratch &&
      !createdFormId &&
      !location.state?.formBuilderState
    ) {
      sessionStorage.removeItem("create_form_draft");
      sessionStorage.removeItem("duplicate_form_data");
      sessionStorage.removeItem("form_preview_data");
      setFields([]);
      setSelectedId(null);
      setFormTitle("Untitled Form");
      setFormType(contextEventId ? "event" : "");
      setSelectedEvent(contextEventId);
      setSelectedEventName(contextEventName);
      setEventId(contextEventId);
      setEventStartDate(null);
      setEventEndDate(null);
      setRegistrationStartDate(null);
      setRegistrationEndDate(null);
      setFormClosingDate(null);
      setAccessibilityOption("public");
      setIsMultiStep(true);
      setInvitedEmails([]);
      setSlug("");
      setAllowMultipleSubmissions(false);
      setAllowEditResponse(true);
      setIsEvaluation(false);
      setEvaluationConfig(null);
      setIsRegistrationEnabled(false);
      setRegistrationConfig(null);
      setIsSettingsSaved(false);
      setFormStatus("draft");
      initialSnapshotRef.current = null;
      isInitializedRef.current = false;
    } else if (id || createdFormId) {
      const targetFormId = createdFormId || id;
      if (location.state?.formBuilderState) {
        populateFromFormData(location.state.formBuilderState);
      }
      if (location.state?.successMessage) {
        messageApi.success(location.state.successMessage);
      }
      if (!location.state?.restoreBuilderState) {
        // Authoritative API fetch
        fetchFormData(targetFormId, false);
      }
    } else if (duplicateId) {
      // Map duplicate directly through API calls
      fetchFormData(duplicateId, true);
    } else if (location.state?.duplicateData) {
      sessionStorage.setItem(
        "duplicate_form_data",
        JSON.stringify(location.state.duplicateData)
      );
      sessionStorage.removeItem("create_form_draft");
      populateFromFormData(location.state.duplicateData);
      messageApi.info(
        "Duplicated form loaded into builder. Make any adjustments and Publish to list."
      );
    } else if (location.state?.formBuilderState) {
      const statePayload = { ...location.state.formBuilderState };
      if (
        (!statePayload.fields || statePayload.fields.length === 0) &&
        (!statePayload.formStructure?.fields || statePayload.formStructure.fields.length === 0)
      ) {
        try {
          const fallbackRaw =
            sessionStorage.getItem("create_form_draft") ||
            localStorage.getItem("create_form_draft");
          if (fallbackRaw) {
            const fallbackDraft = JSON.parse(fallbackRaw);
            if (fallbackDraft.fields && fallbackDraft.fields.length > 0) {
              statePayload.fields = fallbackDraft.fields;
            } else if (fallbackDraft.formStructure?.fields && fallbackDraft.formStructure.fields.length > 0) {
              statePayload.fields = fallbackDraft.formStructure.fields;
            }
          }
        } catch (e) {}
      }
      populateFromFormData(statePayload);
      if (location.state?.successMessage) {
        messageApi.success(location.state.successMessage);
      }
    } else {
      const rawDuplicate = sessionStorage.getItem("duplicate_form_data");
      const rawDraft =
        sessionStorage.getItem("create_form_draft") ||
        localStorage.getItem("create_form_draft");

      if (rawDuplicate) {
        try {
          const duplicateData = JSON.parse(rawDuplicate);
          sessionStorage.removeItem("create_form_draft");
          populateFromFormData(duplicateData);
          messageApi.info(
            "Duplicated form loaded into builder. Make any adjustments and Publish to list."
          );
        } catch (e) {
          console.warn("Error parsing duplicate_form_data:", e);
        }
      } else if (rawDraft) {
        try {
          const draftData = JSON.parse(rawDraft);
          populateFromFormData(draftData);
        } catch (e) {
          console.warn("Error parsing create_form_draft:", e);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    id,
    createdFormId,
    isCreateFromScratch,
    location.search,
    location.state,
    location.pathname,
    populateFromFormData,
    contextEventId,
    contextEventName,
  ]);

  // Auto-select first field when none is selected
  useEffect(() => {
    if (fields.length > 0) {
      if (!selectedId || !fields.some((f) => f.id === selectedId)) {
        setSelectedId(fields[0].id);
      }
    }
  }, [fields, selectedId]);

  // When the builder is launched from the event creation stepper, default to an
  // event form attached to that event (the form type can still be changed in
  // Form Settings).
  useEffect(() => {
    if (!contextEventId) return;
    setFormType("event");
    setSelectedEvent(contextEventId);
    setEventId(contextEventId);
    if (contextEventName) setSelectedEventName(contextEventName);
  }, [contextEventId, contextEventName]);

  // Baseline snapshot for unsaved changes
  useEffect(() => {
    if (fetchingForm || isInitializedRef.current) return;
    const hasDraft = sessionStorage.getItem(
      effectiveFormId
        ? `edit_form_draft_${effectiveFormId}`
        : "create_form_draft"
    );
    const hasDuplicate = sessionStorage.getItem("duplicate_form_data");
    if ((effectiveFormId || hasDraft || hasDuplicate) && fields.length === 0) return;

    initialSnapshotRef.current = getFormSnapshot();
    isInitializedRef.current = true;
  }, [effectiveFormId, fetchingForm, fields.length, formType, getFormSnapshot]);

  // Auto-save form draft and preview data to sessionStorage & localStorage for persistence
  useEffect(() => {
    if (!isInitializedRef.current) return;
    const storageKey = effectiveFormId
      ? `edit_form_draft_${effectiveFormId}`
      : "create_form_draft";
    if (fields.length > 0 || (formTitle && formTitle !== "Untitled Form")) {
      const draft = {
        title: formTitle,
        formTitle,
        formType: formType || "standalone",
        fields,
        formStructure: {
          fields,
          isMultiStep: Boolean(isMultiStep),
        },
        selectedEvent,
        selectedEventName,
        eventStartDate,
        eventEndDate,
        registrationStartDate,
        registrationEndDate,
        formClosingDate,
        accessibility: {
          type: accessibilityOption,
          invitedEmails,
        },
        accessibilityOption,
        invitedEmails,
        allowMultipleSubmissions,
        allowEditResponse,
        isMultiStep,
        slug,
        eventId,
        isEvaluation,
        evaluationConfig,
        flags: {
          isRegistrationEnabled: Boolean(isRegistrationEnabled),
          isEvaluationEnabled: Boolean(isEvaluation),
          isPaid: Boolean(registrationConfig?.pricing?.isPaid),
        },
        isRegistrationEnabled: Boolean(isRegistrationEnabled),
        registrationConfig,
      };
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
      localStorage.setItem(storageKey, JSON.stringify(draft));
      sessionStorage.setItem("form_preview_data", JSON.stringify(draft));
      if (effectiveFormId) {
        sessionStorage.setItem(`form_preview_${effectiveFormId}`, JSON.stringify(draft));
      }
    }
  }, [
    effectiveFormId,
    formTitle,
    formType,
    fields,
    selectedEvent,
    selectedEventName,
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
    eventId,
    isEvaluation,
    evaluationConfig,
    isRegistrationEnabled,
    registrationConfig,
  ]);

  const checkHasChangesRef = useRef(checkHasChanges);
  checkHasChangesRef.current = checkHasChanges;

  // Browser back navigation and tab close guarding
  useEffect(() => {
    window.history.pushState({ formGuard: true }, "", window.location.href);

    const handlePopState = () => {
      if (allowNavigationRef.current) {
        return;
      }

      if (checkHasChangesRef.current()) {
        window.history.pushState({ formGuard: true }, "", window.location.href);
        setGoBackPopoverOpen(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        allowNavigationRef.current = true;
        clearFormStorage(effectiveFormId);
        navigate(getReturnDestination(), { replace: true });
      }
    };

    const handleBeforeUnload = (e) => {
      if (!allowNavigationRef.current && checkHasChangesRef.current()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close Go Back popover on click outside
  useEffect(() => {
    if (!goBackPopoverOpen) return;

    const handleClickOutside = (e) => {
      const popoverEl = document.querySelector(".ant-popover");
      const targetEl = document.querySelector(".cic-go-back-link");
      if (popoverEl && popoverEl.contains(e.target)) return;
      if (targetEl && targetEl.contains(e.target)) return;
      setGoBackPopoverOpen(false);
    };

    const timer = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 50);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [goBackPopoverOpen]);

  // Section title change handler
  const handleGroupTitleChange = (oldTitle, newTitle) => {
    if (isEditLocked) return;
    setFields((prev) =>
      prev.map((field) =>
        field.group === oldTitle ? { ...field, group: newTitle } : field
      )
    );
  };

  // Drag and drop toolbox & canvas
  const onToolboxDragStart = (e, type) => {
    if (isEditLocked) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData("field-type", type);
    dragItem.current = null;
  };

  const handleToolboxClick = (type) => {
    if (isEditLocked) return;
    const newField = createNewField(type);
    const updatedFields = insertFieldInCanvas(fields, newField);
    setFields(updatedFields);
    setSelectedId(newField.id);
  };

  const onCanvasDrop = (e, targetGroup = null, targetIndex = null) => {
    e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    if (isEditLocked) {
      dragItem.current = null;
      dragOverItem.current = null;
      return;
    }
    if (e.dataTransfer && e.dataTransfer.getData("drag-type") === "section") {
      return;
    }
    const type = e.dataTransfer ? e.dataTransfer.getData("field-type") : null;

    if (type) {
      const newField = createNewField(type, targetGroup);
      const updatedFields = insertFieldInCanvas(
        fields,
        newField,
        targetGroup,
        targetIndex
      );
      setFields(updatedFields);
      setSelectedId(newField.id);
      dragItem.current = null;
      dragOverItem.current = null;
      return;
    }

    if (dragItem.current !== null) {
      const updatedFields = reorderFieldInCanvas(
        fields,
        dragItem.current,
        targetGroup,
        targetIndex,
        dragOverItem.current
      );
      setFields(updatedFields);
      dragItem.current = null;
      dragOverItem.current = null;
    }
  };

  const onCanvasDragOver = (e) => e.preventDefault();

  const selectField = (fieldId) => setSelectedId(fieldId);

  const onFieldDragStart = (e, index) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (isEditLocked) return;
    dragItem.current = index;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("drag-type", "field");
  };

  const onFieldDragEnter = (e, index) => {
    if (e && e.stopPropagation) e.stopPropagation();
    dragOverItem.current = index;
  };

  const onFieldDragEnd = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    dragItem.current = null;
    dragOverItem.current = null;
  };

  // Section movement
  const handleMoveSectionTo = (fromIndex, toIndex) => {
    if (isEditLocked) return;
    setFields(reorderSections(fields, fromIndex, toIndex));
  };

  const handleMoveSection = (fromIndex, direction) => {
    if (isEditLocked) return;
    const toIndex = direction === "up" ? fromIndex - 1 : fromIndex + 1;
    setFields(reorderSections(fields, fromIndex, toIndex));
  };

  const handleSwapSections = (indexA, indexB) => {
    if (isEditLocked) return;
    setFields(swapSections(fields, indexA, indexB));
  };

  // Field manipulation
  const updateField = (updated) => {
    if (isEditLocked) return;
    setFields((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
  };

  const removeField = (e, fieldId) => {
    e.stopPropagation();
    if (isEditLocked) return;
    setFields((prev) => prev.filter((f) => f.id !== fieldId));
    if (selectedId === fieldId) setSelectedId(null);
  };

  // Save / Publish form
  const handleSave = useCallback(
    async (status) => {
      setSaveAttempted(true);
      if (
        !validateForm(formTitle, fields, messageApi, (invalidId) =>
          setSelectedId(invalidId)
        )
      ) {
        return;
      }

      const targetId = effectiveFormId;
      const isUpdate = Boolean(targetId);

      const isPublishAction = status === "published";
      if (isPublishAction) {
        setPublishing(true);
      } else {
        setSavingDraft(true);
      }

      const endpoint = isUpdate ? urlsForms.updateForm : urlsForms.createForm;
      const effectiveFormType = (formType || "").toLowerCase() === "event" ? "event" : "standalone";
      const isEventForm = effectiveFormType === "event";
      const payload = buildSaveFormPayload({
        id: targetId || undefined,
        formId: targetId || undefined,
        status,
        formTitle,
        formType: effectiveFormType,
        fields,
        isMultiStep,
        hasGroupSections,
        registrationStartDate,
        eventStartDate,
        registrationEndDate,
        formClosingDate,
        eventEndDate,
        accessibilityOption,
        invitedEmails,
        selectedEvent: isEventForm ? selectedEvent : undefined,
        eventId: isEventForm ? eventId : undefined,
        selectedEventName: isEventForm ? selectedEventName : undefined,
        slug,
        allowMultipleSubmissions,
        allowEditResponse,
        isEvaluation,
        evaluationConfig,
        isRegistrationEnabled,
        registrationConfig,
        isSettingsSaved: status === "published" || isSettingsSaved,
      });

      const updateData = isUpdate ? { ...payload, formId: targetId } : payload;
      const effectiveStatus = status || formStatus || "draft";
      updateData.status = String(effectiveStatus).toUpperCase();
      updateData.lifecycle = {
        ...(updateData.lifecycle || {}),
        status: String(effectiveStatus).toLowerCase(),
      };
      if (!isEventForm) {
        delete updateData.eventId;
        delete updateData.selectedEvent;
        delete updateData.selectedEventName;
      }

      if (isUpdate) {
        delete updateData.registrationConfig;
        delete updateData.evaluationConfig;
        delete updateData.registration;
        delete updateData.evaluation;
      }

      try {
        const res = await fetchData({
          method: "POST",
          endpoint,
          data: updateData,
        });

        const isFailed =
          res?.response?.success === 0 ||
          res?.status === false ||
          (res?.error && typeof res.error === "object" && res?.error?.message);

        if (isFailed) {
          throw res;
        }

        const resData = res?.response?.data ?? res?.data ?? res;
        const createdFormId = resData?.result?.formId ?? resData?.formId;

        const targetFormId = isUpdate ? targetId : createdFormId;

        if (!isUpdate && createdFormId) {
          setCurrentFormId(createdFormId);
          if (isCreateFromScratch) {
            const nextParams = new URLSearchParams(location.search);
            nextParams.delete("formId");
            nextParams.set("createdFormId", createdFormId);
            nextParams.set("createFromScratch", "1");
            navigate(`/forms/create?${nextParams.toString()}`, { replace: true });
          } else {
            navigate(`/forms/edit/${createdFormId}${location.search}`, {
              replace: true,
            });
          }
        }

        // When publishing a newly created form, persist the shareableUrl and published status
        if (!isUpdate && createdFormId && status === "published") {
          try {
            const finalShareableUrl = urlsForms.getFormShareUrl(
              createdFormId,
              accessibilityOption
            );
            const targetEventId = selectedEvent || eventId;
            await fetchData({
              method: "POST",
              endpoint: urlsForms.updateForm,
              data: {
                formId: createdFormId,
                shareableUrl: finalShareableUrl,
                status: "PUBLISHED",
                lifecycle: {
                  status: "published",
                },
                metadata: {
                  shareableUrl: finalShareableUrl,
                  accessibility: payload.accessibility,
                },
                ...(targetEventId ? { eventId: targetEventId } : {}),
              },
            });
          } catch (syncErr) {
            console.warn("Could not sync published status and shareableUrl after creation:", syncErr);
          }
        }

        // Only call registration and evaluation config APIs on initial form creation (!isUpdate).
        // On publish or saving an existing form, only the form status is updated (no registration or evaluation APIs are called).
        if (!isUpdate) {
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
          const opensAt = registrationStartDate ? dayjs(registrationStartDate).toISOString() : undefined;
          const closesAt = registrationEndDate ? dayjs(registrationEndDate).toISOString() : undefined;
          const hasSchedule = Boolean(registrationStartDate || registrationEndDate);
          const scheduleObj = hasSchedule ? { opensAt, closesAt, timezone: tz } : undefined;

          const effectiveRegConfig = registrationConfig || (
            (hasSchedule || isRegistrationEnabled)
              ? {
                  formId: targetFormId,
                  ...(selectedEvent ? { eventId: selectedEvent } : {}),
                  ownerType: selectedEvent ? "EVENT" : "FORM",
                  isRegistrationEnabled: Boolean(isRegistrationEnabled),
                  configuration: {
                    opensAt,
                    closesAt,
                    timezone: tz,
                    ...(scheduleObj ? { schedule: scheduleObj } : {}),
                  },
                  ...(scheduleObj ? { schedule: scheduleObj } : {}),
                }
              : null
          );

          if (targetFormId && effectiveRegConfig) {
            try {
              const regPayload = {
                ...effectiveRegConfig,
                formId: targetFormId,
                ...(selectedEvent ? { eventId: selectedEvent } : {}),
              };
              const tncText =
                regPayload.termsConfig?.tnc?.[0]?.tncText ||
                regPayload.termsConfig?.tnc?.[0]?.content ||
                "";
              if (!tncText || !tncText.replace(/<[^>]*>/g, "").trim()) {
                delete regPayload.termsConfig;
                delete regPayload.requiresTnc;
                delete regPayload.terms;
                if (regPayload.configuration) {
                  delete regPayload.configuration.termsConfig;
                  delete regPayload.configuration.requiresTnc;
                }
              }
              await fetchData({
                method: "POST",
                endpoint: urlsForms.saveRegistrationConfig,
                data: regPayload,
              });
            } catch (regErr) {
              console.warn("Registration config save warning:", regErr);
            }
          }

          if (targetFormId && isEvaluation && evaluationConfig) {
            try {
              await fetchData({
                method: "POST",
                endpoint: urlsForms.saveEvaluationConfig,
                data: {
                  ...evaluationConfig,
                  formId: targetFormId,
                  ...(selectedEvent ? { eventId: selectedEvent } : {}),
                },
              });
            } catch (evalErr) {
              console.warn("Evaluation config save warning:", evalErr);
            }
          }
        }

        // If this is an Event Form being published, link it to the event.
        // When the builder was opened from the event creation stepper, publishing the
        // form must not publish the event itself; the user is still mid-configuration.
        if (isEventForm && status === "published") {
          const targetEventId = selectedEvent || eventId;
          if (targetEventId) {
            try {
              // Ensure bidirectional link
              await fetchData({
                method: "POST",
                endpoint: urlsForms.updateEvent,
                data: {
                  eventId: targetEventId,
                  step: "FORM",
                  relationships: {
                    formId: targetFormId,
                  },
                  formId: targetFormId,
                },
              });
            } catch (linkErr) {
              console.warn("Event form link sync error:", linkErr);
            }

            // try {
            //   await fetchData({
            //     method: "POST",
            //     endpoint: urlsForms.updateEvent,
            //     data: {
            //       eventId: targetEventId,
            //       step: "FINAL",
            //       status: "PUBLISHED",
            //       note: "Published from Form Builder",
            //     },
            //   });
            // } catch (eventPubErr) {
            //   console.warn("Event publish transition warning:", eventPubErr);
            //   if (eventPubErr?.message) {
            //     messageApi.warning(eventPubErr.message);
            //   }
            // }
          }
        }

        // Sync to module session storage if returning to an event module
        if (returnTo && targetFormId) {
          try {
            const hashIdx = returnTo.indexOf("#");
            const cleanRet = hashIdx >= 0 ? returnTo.slice(0, hashIdx) : returnTo;
            const queryIdx = cleanRet.indexOf("?");
            if (queryIdx >= 0) {
              const retParams = new URLSearchParams(cleanRet.slice(queryIdx + 1));
              const modKey = (retParams.get("module") || retParams.get("eventType") || "")
                .trim()
                .toLowerCase()
                .replace(/[\s-]+/g, "_");
              const parentScope = retParams.get("parentEventId") ||
                retParams.get("parantEvantId") ||
                retParams.get("parentId") ||
                "no-parent";
              if (modKey && modKey !== "parent" && modKey !== "module") {
                const storageKey = `eventModuleState:${modKey}:${parentScope}`;
                const rawModule = sessionStorage.getItem(storageKey);
                if (rawModule) {
                  const parsedModule = JSON.parse(rawModule);
                  if (parsedModule && typeof parsedModule === "object") {
                    parsedModule.step5 = {
                      ...(parsedModule.step5 || {}),
                      selectedForm: targetFormId,
                      pricingConfigFormId: String(targetFormId),
                    };
                    if (!parsedModule.relationships) parsedModule.relationships = {};
                    parsedModule.relationships.formId = targetFormId;
                    parsedModule.formId = targetFormId;
                    sessionStorage.setItem(storageKey, JSON.stringify(parsedModule));
                  }
                }
              }
            }
          } catch (sessionErr) {
            console.warn("Could not sync created form to module session:", sessionErr);
          }
        }

        messageApi.success(
          `Form ${isUpdate ? "updated" : "saved"} successfully!`
        );
        setIsSettingsSaved(true);
        if (status === "published") {
          setFormStatus("published");
        }
        clearFormStorage(effectiveFormId);

        allowNavigationRef.current = true;
        navigate(getReturnDestination(targetFormId), { replace: true });
      } catch (error) {
        console.error("Error saving form:", error);
        const errorMsg = extractApiErrorMessage(
          error,
          `Failed to ${status === "published" ? "publish" : "save"} form. Please try again.`
        );
        messageApi.error(errorMsg);
      } finally {
        setSavingDraft(false);
        setPublishing(false);
      }
    },
    [
      fields,
      formTitle,
      navigate,
      getReturnDestination,
      effectiveFormId,
      messageApi,
      formType,
      formStatus,
      slug,
      eventId,
      selectedEvent,
      selectedEventName,
      eventStartDate,
      eventEndDate,
      registrationStartDate,
      registrationEndDate,
      formClosingDate,
      accessibilityOption,
      invitedEmails,
      allowMultipleSubmissions,
      allowEditResponse,
      hasGroupSections,
      isMultiStep,
      isSettingsSaved,
      isEvaluation,
      evaluationConfig,
      isRegistrationEnabled,
      registrationConfig,
      location.search,
      returnTo,
      isCreateFromScratch,
    ]
  );

  // Helper to build draft object for settings navigation and autosave
  const buildCurrentDraft = useCallback(() => {
    const isEv = (formType || "").toLowerCase() === "event";
    // After saving a brand-new form the URL is replaced via history.replaceState,
    // so the route param may still be empty while currentFormId holds the id.
    const activeId = effectiveFormId || undefined;
    return {
      id: activeId,
      formId: activeId,
      title: formTitle,
      formTitle,
      formType: isEv ? "event" : "standalone",
      selectedEvent: isEv ? selectedEvent : "",
      selectedEventName: isEv ? selectedEventName : "",
      eventStartDate: isEv && eventStartDate ? eventStartDate.toISOString() : null,
      eventEndDate: isEv && eventEndDate ? eventEndDate.toISOString() : null,
      registrationStartDate: registrationStartDate
        ? registrationStartDate.toISOString()
        : null,
      registrationEndDate: registrationEndDate
        ? registrationEndDate.toISOString()
        : null,
      formClosingDate: formClosingDate
        ? formClosingDate.toISOString()
        : null,
      accessibilityOption,
      invitedEmails,
      allowMultipleSubmissions,
      allowEditResponse,
      isMultiStep,
      isEvaluation,
      evaluationConfig,
      flags: {
        isRegistrationEnabled: Boolean(isRegistrationEnabled),
        isEvaluationEnabled: Boolean(isEvaluation),
        isPaid: Boolean(registrationConfig?.pricing?.isPaid),
      },
      isRegistrationEnabled: Boolean(isRegistrationEnabled),
      registrationConfig,
      fields,
      formStructure: {
        fields,
        isMultiStep,
      },
      status: formStatus,
      isSettingsSaved,
    };
  }, [
    effectiveFormId,
    formTitle,
    formType,
    selectedEvent,
    selectedEventName,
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
    isEvaluation,
    evaluationConfig,
    isRegistrationEnabled,
    registrationConfig,
    fields,
    formStatus,
    isSettingsSaved,
  ]);

  const navigateToSettings = useCallback(() => {
    const currentDraft = buildCurrentDraft();
    const activeId = effectiveFormId;
    const draftKey = activeId ? `edit_form_draft_${activeId}` : "create_form_draft";
    sessionStorage.setItem(draftKey, JSON.stringify(currentDraft));
    localStorage.setItem(draftKey, JSON.stringify(currentDraft));
    const initialKey = activeId ? `edit_form_initial_${activeId}` : "create_form_initial";
    if (initialSnapshotRef.current) {
      sessionStorage.setItem(
        initialKey,
        typeof initialSnapshotRef.current === "string"
          ? initialSnapshotRef.current
          : JSON.stringify(initialSnapshotRef.current)
      );
    }

    if (typeof onOpenSettings === "function") {
      onOpenSettings(currentDraft);
      return;
    }

    if (useRouter && navigate) {
      const settingsParams = new URLSearchParams();
      if (returnTo) settingsParams.set("returnTo", returnTo);
      if (fromEvent) settingsParams.set("fromEvent", "1");
      if (isCreateFromScratch) {
        settingsParams.set("createFromScratch", "1");
        if (activeId) settingsParams.set("createdFormId", activeId);
        const associatedEventId = selectedEvent || contextEventId;
        const associatedEventName = selectedEventName || contextEventName;
        if (associatedEventId) settingsParams.set("eventId", associatedEventId);
        if (associatedEventName) settingsParams.set("eventName", associatedEventName);
      }
      const settingsQuery = settingsParams.toString();
      const settingsUrl = `${activeId ? `/forms/settings/${activeId}` : "/forms/settings"}${
        settingsQuery ? `?${settingsQuery}` : ""
      }`;

      navigate(settingsUrl, {
        state: {
          formId: activeId,
          formBuilderState: currentDraft,
          returnPath: isCreateFromScratch
            ? `/forms/create?${new URLSearchParams({
                ...(activeId ? { createdFormId: activeId } : {}),
                createFromScratch: "1",
                ...(selectedEvent || contextEventId
                  ? { eventId: selectedEvent || contextEventId }
                  : {}),
                ...(selectedEventName || contextEventName
                  ? { eventName: selectedEventName || contextEventName }
                  : {}),
                ...(returnTo ? { returnTo } : {}),
                ...(fromEvent ? { fromEvent: "1" } : {}),
              }).toString()}`
            : activeId
              ? `/forms/edit/${activeId}`
              : "/forms/create",
          returnTo,
          fromEvent,
          createFromScratch: isCreateFromScratch,
          initialSnapshot: initialSnapshotRef.current,
        },
      });
      return;
    }

    setInternalSettingsDraft(currentDraft);
    setCurrentView("settings");
  }, [
    buildCurrentDraft,
    effectiveFormId,
    useRouter,
    navigate,
    onOpenSettings,
    returnTo,
    fromEvent,
    isCreateFromScratch,
    selectedEvent,
    selectedEventName,
    contextEventId,
    contextEventName,
  ]);

  const ensureSettingsReady = useCallback(
    (actionName) => {
      setSaveAttempted(true);
      if (
        !validateForm(formTitle, fields, messageApi, (invalidId) =>
          setSelectedId(invalidId)
        )
      ) {
        return false;
      }

      const activeId = effectiveFormId;
      const isAlreadyPublished =
        String(formStatus || "").toLowerCase() === "published";

      if (!isAlreadyPublished) {
        const settingsAreSaved = Boolean(activeId || isSettingsSaved);

        if (!settingsAreSaved || !formType || (formType === "event" && !selectedEvent)) {
          if (!formType) {
            messageApi.warning(
              `Please configure Form Settings and select a Form Type before ${actionName}.`
            );
          } else if (formType === "event" && !selectedEvent) {
            messageApi.warning(
              `Please select an Associated Event in Form Settings before ${actionName}.`
            );
          } else {
            messageApi.warning(
              `Please configure and save Form Settings before ${actionName}.`
            );
          }

          setTimeout(navigateToSettings, 400);
          return false;
        }
      }

      return true;
    },
    [
      formTitle,
      fields,
      messageApi,
      effectiveFormId,
      formStatus,
      isSettingsSaved,
      formType,
      selectedEvent,
      navigateToSettings,
    ]
  );

  const handleSaveDraftClick = () => {
    if (ensureSettingsReady("saving as draft")) {
      handleSave("draft");
    }
  };

  const handlePublishClick = () => {
    if (ensureSettingsReady("publishing")) {
      handleSave("published");
    }
  };

  const handleEventSaveClick = () => {
    if (ensureSettingsReady("publishing")) {
      handleSave("draft");
    }
  };

  const isPublished = useMemo(() => {
    return String(formStatus || "").toLowerCase() === "published";
  }, [formStatus]);
  const selectedField = fields.find((field) => field?.id === selectedId);

  const hasChanges = useMemo(() => {
    if (!isInitializedRef.current || !initialSnapshotRef.current) {
      return false;
    }
    return getFormSnapshot() !== initialSnapshotRef.current;
  }, [getFormSnapshot]);

  // Periodic autosave in draft mode every 30s if there are unsaved changes
  const autoSaveDraft = useCallback(async () => {
    // 1. Only autosave if initialized and baseline snapshot exists
    if (!isInitializedRef.current || !initialSnapshotRef.current) return;

    // 2. Do not autosave while another save, publish, or fetch operation is in flight
    if (savingDraft || publishing || fetchingForm || autoSaving) return;

    // 3. Autosave is strictly for forms in draft state; do NOT autosave if published
    const isAlreadyPublished = String(formStatus || "").toLowerCase() === "published";
    if (isAlreadyPublished || isPublished) return;

    // 4. Do not autosave if there are NO changes from baseline snapshot
    const currentSnapshot = getFormSnapshot();
    if (currentSnapshot === initialSnapshotRef.current) return;

    // 5. EDGE CASE: Nothing added in the form
    // A form MUST have at least one field added. Never autosave an empty form with 0 fields to backend.
    if (!fields || fields.length === 0) return;

    // 6. Form title must be non-empty
    const trimmedTitle = (formTitle || "").trim();
    if (!trimmedTitle) return;

    // 7. EDGE CASE: Do not attempt backend save if any field label is blank or whitespace-only
    const hasInvalidEmptyLabel = fields.some(
      (f) => !f || !f.label || !String(f.label).trim()
    );
    if (hasInvalidEmptyLabel) {
      return;
    }

    // 8. EDGE CASE: Event form without selected event cannot be saved
    const effectiveType = formType || "standalone";
    if (effectiveType === "event" && !selectedEvent) {
      return;
    }

    // Build current draft object
    const currentDraft = buildCurrentDraft();
    const activeId = effectiveFormId;
    const draftKey = activeId ? `edit_form_draft_${activeId}` : "create_form_draft";

    // Update local storage so offline / crash recovery works immediately
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(currentDraft));
      localStorage.setItem(draftKey, JSON.stringify(currentDraft));
    } catch (e) {
      console.warn("Autosave storage warning:", e);
    }

    // Determine endpoint
    const isUpdate = Boolean(activeId);
    const endpoint = isUpdate ? urlsForms.updateForm : urlsForms.createForm;

    // Status is always DRAFT for autosaved forms
    const effectiveStatus = "DRAFT";

    setAutoSaving(true);
    try {
      const isEv = effectiveType === "event";
      const payload = buildSaveFormPayload({
        formTitle: trimmedTitle,
        formType: effectiveType,
        fields,
        isMultiStep,
        hasGroupSections,
        registrationStartDate,
        eventStartDate,
        registrationEndDate,
        formClosingDate,
        eventEndDate,
        accessibilityOption,
        invitedEmails,
        selectedEvent: isEv ? selectedEvent : undefined,
        eventId: isEv ? eventId : undefined,
        selectedEventName: isEv ? selectedEventName : undefined,
        slug,
        allowMultipleSubmissions,
        allowEditResponse,
        isEvaluation,
        evaluationConfig,
        isRegistrationEnabled,
        registrationConfig,
        isSettingsSaved: isSettingsSaved || Boolean(activeId),
      });

      const updateData = isUpdate ? { ...payload, formId: activeId } : payload;
      updateData.status = effectiveStatus;
      updateData.lifecycle = {
        ...(updateData.lifecycle || {}),
        status: effectiveStatus.toLowerCase(),
      };

      if (!isEv) {
        delete updateData.eventId;
        delete updateData.selectedEvent;
        delete updateData.selectedEventName;
      }

      if (isUpdate) {
        delete updateData.registrationConfig;
        delete updateData.evaluationConfig;
        delete updateData.registration;
        delete updateData.evaluation;
      }

      const res = await fetchData({
        method: "POST",
        endpoint,
        data: updateData,
      });

      const isFailed =
        res?.response?.success === 0 ||
        res?.status === false ||
        (res?.error && typeof res.error === "object" && res?.error?.message);

      if (!isFailed) {
        const resData = res?.response?.data ?? res?.data ?? res;
        const createdFormId = resData?.result?.formId ?? resData?.formId;
        if (!isUpdate && createdFormId) {
          setCurrentFormId(createdFormId);
          if (isCreateFromScratch) {
            const nextParams = new URLSearchParams(location.search);
            nextParams.delete("formId");
            nextParams.set("createdFormId", createdFormId);
            nextParams.set("createFromScratch", "1");
            navigate(`/forms/create?${nextParams.toString()}`, { replace: true });
          } else {
            navigate(`/forms/edit/${createdFormId}${location.search}`, {
              replace: true,
            });
          }
        }

        // Sync initial snapshot to current snapshot so hasChanges becomes false
        initialSnapshotRef.current = getFormSnapshot();
        setLastSavedAt(dayjs().format("h:mm:ss A"));
      }
    } catch (err) {
      console.warn("Autosave backend sync warning:", err);
    } finally {
      setAutoSaving(false);
    }
  }, [
    savingDraft,
    publishing,
    fetchingForm,
    autoSaving,
    formStatus,
    isPublished,
    getFormSnapshot,
    buildCurrentDraft,
    effectiveFormId,
    formTitle,
    fields,
    formType,
    selectedEvent,
    isMultiStep,
    hasGroupSections,
    registrationStartDate,
    eventStartDate,
    registrationEndDate,
    formClosingDate,
    eventEndDate,
    accessibilityOption,
    invitedEmails,
    eventId,
    selectedEventName,
    slug,
    allowMultipleSubmissions,
    allowEditResponse,
    isEvaluation,
    evaluationConfig,
    isRegistrationEnabled,
    registrationConfig,
    isSettingsSaved,
    isCreateFromScratch,
    location.search,
    navigate,
  ]);

  // Periodic autosave every 30 seconds if there are changes (strictly for DRAFT forms)
  useEffect(() => {
    if (isPublished) return;

    const interval = setInterval(() => {
      // Guard: only execute if initialized and changes actually exist
      if (
        isInitializedRef.current &&
        initialSnapshotRef.current &&
        getFormSnapshot() !== initialSnapshotRef.current
      ) {
        autoSaveDraft();
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [autoSaveDraft, getFormSnapshot, isPublished]);

  const isSuperAdmin = true;

  const areSettingsSaved = useMemo(() => {
    const hasSavedFlag = Boolean(effectiveFormId || isSettingsSaved);
    const hasValidType = Boolean(formType);
    const hasValidEvent = formType !== "event" || Boolean(selectedEvent);
    return Boolean(hasSavedFlag && hasValidType && hasValidEvent);
  }, [effectiveFormId, isSettingsSaved, formType, selectedEvent]);

  const isBusy = fetchingForm || savingDraft || publishing;

  const isPreviewDisabled = isBusy || fields.length === 0;

  const previewDisabledReason = useMemo(() => {
    if (isBusy) return "Processing, please wait...";
    if (fields.length === 0) return "Please add at least one field to preview the form.";
    return "";
  }, [isBusy, fields.length]);

  const isSaveDraftDisabled = useMemo(() => {
    if (isBusy) return true;
    if (isPublished) {
      // Only superadmin can save as draft when already published
      return !isSuperAdmin;
    }
    if (!effectiveFormId && fields.length === 0 && !formTitle?.trim()) return true;
    if (effectiveFormId && !hasChanges) return true;
    return false;
  }, [
    isBusy,
    isPublished,
    isSuperAdmin,
    effectiveFormId,
    fields.length,
    formTitle,
    hasChanges,
  ]);

  const saveDraftDisabledReason = useMemo(() => {
    if (isBusy) return "Processing, please wait...";
    if (isPublished) {
      if (!isSuperAdmin) return "Published forms cannot be changed to draft.";
      return "";
    }
    if (!effectiveFormId && fields.length === 0 && !formTitle?.trim()) {
      return "Please add form fields or title before saving draft.";
    }
    if (effectiveFormId && !hasChanges) {
      return "No unsaved changes to save.";
    }
    return "";
  }, [
    isBusy,
    isPublished,
    isSuperAdmin,
    effectiveFormId,
    fields.length,
    formTitle,
    hasChanges,
  ]);

  const isPublishDisabled = useMemo(() => {
    if (isBusy) return true;
    if (isPublished) return true;
    if (!formTitle || !formTitle.trim()) return true;
    if (fields.length === 0) return true;
    if (!areSettingsSaved) return true;
    return false;
  }, [isBusy, isPublished, formTitle, fields.length, areSettingsSaved]);

  const publishDisabledReason = useMemo(() => {
    const action = isEventReturnFlow ? "save" : "publish";
    if (isBusy) return "Processing, please wait...";
    if (isPublished) return isEventReturnFlow ? "This form is already published." : "Form is already published.";
    if (!formTitle || !formTitle.trim()) return "Please enter a form title.";
    if (fields.length === 0) return `Please add at least one field to ${action} the form.`;
    if (!areSettingsSaved) {
      if (!formType) return "Please configure Form Settings and select a Form Type.";
      if (formType === "event" && !selectedEvent) return "Please select an Associated Event in Form Settings.";
      return `Please configure and save Form Settings before ${action === "save" ? "saving" : "publishing"}.`;
    }
    return "";
  }, [isEventReturnFlow, isBusy, isPublished, formTitle, fields.length, areSettingsSaved, formType, selectedEvent]);

  const showPreview = () => {
    setSaveAttempted(true);
    if (
      !validateForm(
        formTitle,
        fields,
        messageApi,
        (invalidId) => setSelectedId(invalidId),
        "previewing"
      )
    ) {
      return;
    }

    const previewPayload = {
      title: formTitle,
      formType,
      fields,
      formStructure: {
        fields,
        isMultiStep: Boolean(isMultiStep),
      },
      isMultiStep: Boolean(isMultiStep),
      accessibility: {
        type: accessibilityOption,
        invitedEmails,
      },
      accessibilityOption,
      eventId: selectedEvent || eventId,
      selectedEvent: selectedEvent || eventId,
      eventName: selectedEventName,
      slug,
      registrationConfig,
      termsConfig: registrationConfig?.termsConfig,
    };

    sessionStorage.setItem("form_preview_data", JSON.stringify(previewPayload));
    if (effectiveFormId) {
      sessionStorage.setItem(`form_preview_${effectiveFormId}`, JSON.stringify(previewPayload));
    }

    if (typeof onOpenPreview === "function") {
      onOpenPreview(previewPayload);
      return;
    }

    if (useRouter) {
      window.open(
        effectiveFormId ? `/forms/preview/${effectiveFormId}` : "/forms/preview",
        "_blank"
      );
      return;
    }

    setPreviewModalPayload(previewPayload);
    setPreviewModalOpen(true);
  };

  const handleImportJsonSubmit = () => {
    if (!importJsonText || !importJsonText.trim()) {
      message.error("Please paste or upload valid form JSON.");
      return;
    }
    try {
      const parsed = JSON.parse(importJsonText.trim());
      const builderData = parseFormDataForBuilder(parsed);

      let importedFields = [];
      let importedTitle = "";
      let importedMultiStep = isMultiStep;

      if (builderData && Array.isArray(builderData.fields) && builderData.fields.length > 0) {
        importedFields = builderData.fields;
        if (builderData.formTitle) importedTitle = builderData.formTitle;
        if (builderData.isMultiStep !== undefined) importedMultiStep = builderData.isMultiStep;
        if (builderData.formType) setFormType(builderData.formType);
        if (builderData.slug) setSlug(builderData.slug);
        if (builderData.accessibilityOption) setAccessibilityOption(builderData.accessibilityOption);
        if (builderData.allowMultipleSubmissions !== undefined) {
          setAllowMultipleSubmissions(builderData.allowMultipleSubmissions);
        }
        if (builderData.allowEditResponse !== undefined) {
          setAllowEditResponse(builderData.allowEditResponse);
        }
        if (builderData.evaluationConfig) {
          setEvaluationConfig(builderData.evaluationConfig);
          setIsEvaluation(true);
        }
        if (builderData.registrationConfig) {
          setRegistrationConfig(builderData.registrationConfig);
          setIsRegistrationEnabled(true);
        }
      } else if (Array.isArray(parsed)) {
        importedFields = parsed;
      } else if (parsed.fields && Array.isArray(parsed.fields)) {
        importedFields = parsed.fields;
        if (parsed.formTitle || parsed.title) importedTitle = parsed.formTitle || parsed.title;
        if (parsed.isMultiStep !== undefined) importedMultiStep = Boolean(parsed.isMultiStep);
      }

      if (!importedFields || importedFields.length === 0) {
        message.error("No valid fields found in the provided JSON.");
        return;
      }

      const seenLabels = new Map();
      const normalizedFields = importedFields.map((f, idx) => {
        const rawLabel = (f.label || f.title || `Field ${idx + 1}`).trim();
        const cleanKey = rawLabel.toLowerCase();
        let finalLabel = rawLabel;
        if (seenLabels.has(cleanKey)) {
          const count = seenLabels.get(cleanKey) + 1;
          seenLabels.set(cleanKey, count);
          finalLabel = `${rawLabel} (${count})`;
        } else {
          seenLabels.set(cleanKey, 1);
        }

        return {
          id: String(f.id || `field_${Date.now()}_${idx}`),
          type: f.type || "text",
          label: finalLabel,
          placeholder: f.placeholder || f["ui:placeholder"] || "",
          required: Boolean(f.required),
          group: (f.group && f.group.trim()) || "",
          options: Array.isArray(f.options)
            ? f.options.map((opt) =>
                typeof opt === "string" ? { label: opt, value: opt } : opt
              )
            : [],
          fileTypes: f.fileTypes || f.accept || [],
          validator: f.validator || f.format,
          reactions: f.reactions || null,
          minWords: f.minWords,
          maxWords: f.maxWords,
          minLength: f.minLength,
          maxLength: f.maxLength,
        };
      });

      const resolvedTitle = importedTitle || parsed.formTitle || parsed.title || "";
      const resolvedFormType = builderData?.formType || parsed.formType || "standalone";
      const resolvedMultiStep =
        importedMultiStep !== undefined
          ? importedMultiStep
          : parsed.isMultiStep !== undefined
          ? Boolean(parsed.isMultiStep)
          : isMultiStep;
      const resolvedAccessibility =
        builderData?.accessibilityOption || parsed.accessibilityOption || "public";
      const resolvedMultipleSubs =
        builderData?.allowMultipleSubmissions !== undefined
          ? builderData.allowMultipleSubmissions
          : parsed.allowMultipleSubmissions !== undefined
          ? Boolean(parsed.allowMultipleSubmissions)
          : false;
      const resolvedEditResp =
        builderData?.allowEditResponse !== undefined
          ? builderData.allowEditResponse
          : parsed.allowEditResponse !== undefined
          ? Boolean(parsed.allowEditResponse)
          : true;
      const resolvedEval = builderData?.evaluationConfig || parsed.evaluationConfig || null;
      const resolvedReg = builderData?.registrationConfig || parsed.registrationConfig || null;

      setFields(normalizedFields);
      if (resolvedTitle) setFormTitle(resolvedTitle);
      if (resolvedFormType) setFormType(resolvedFormType);
      setIsMultiStep(resolvedMultiStep);
      setAccessibilityOption(resolvedAccessibility);
      setAllowMultipleSubmissions(resolvedMultipleSubs);
      setAllowEditResponse(resolvedEditResp);
      if (resolvedEval) {
        setEvaluationConfig(resolvedEval);
        setIsEvaluation(true);
      }
      if (resolvedReg) {
        setRegistrationConfig(resolvedReg);
        setIsRegistrationEnabled(true);
      }
      setIsSettingsSaved(true);

      const activeId = id || currentFormId;
      const draftKey = activeId ? `edit_form_draft_${activeId}` : "create_form_draft";
      const importedDraft = {
        id: activeId,
        formId: activeId,
        title: resolvedTitle,
        formTitle: resolvedTitle,
        formType: resolvedFormType,
        selectedEvent: selectedEvent || "",
        selectedEventName: selectedEventName || "",
        eventStartDate: eventStartDate ? eventStartDate.toISOString() : null,
        eventEndDate: eventEndDate ? eventEndDate.toISOString() : null,
        registrationStartDate: registrationStartDate
          ? registrationStartDate.toISOString()
          : null,
        registrationEndDate: registrationEndDate
          ? registrationEndDate.toISOString()
          : null,
        formClosingDate: formClosingDate
          ? formClosingDate.toISOString()
          : null,
        accessibilityOption: resolvedAccessibility,
        invitedEmails: invitedEmails || [],
        allowMultipleSubmissions: resolvedMultipleSubs,
        allowEditResponse: resolvedEditResp,
        isMultiStep: resolvedMultiStep,
        isEvaluation: Boolean(resolvedEval),
        evaluationConfig: resolvedEval,
        flags: {
          isRegistrationEnabled: Boolean(resolvedReg),
          isEvaluationEnabled: Boolean(resolvedEval),
        },
        isRegistrationEnabled: Boolean(resolvedReg),
        registrationConfig: resolvedReg,
        fields: normalizedFields,
        formStructure: {
          fields: normalizedFields,
          isMultiStep: resolvedMultiStep,
        },
        status: formStatus || "draft",
        isSettingsSaved: true,
      };
      sessionStorage.setItem(draftKey, JSON.stringify(importedDraft));

      setSelectedId(normalizedFields[0]?.id || null);
      message.success(`Successfully imported form with ${normalizedFields.length} fields!`);
      setImportModalOpen(false);
      setImportJsonText("");
    } catch (err) {
      message.error(`Failed to parse JSON: ${err.message}`);
    }
  };

  const handleExportJson = useCallback(() => {
    if (!fields || fields.length === 0) {
      message.warning("No fields to export.");
      return;
    }
    const exportPayload = buildExportFormPayload({
      formTitle,
      formType,
      isMultiStep,
      accessibilityOption,
      invitedEmails,
      allowMultipleSubmissions,
      allowEditResponse,
      evaluationConfig,
      registrationConfig,
      fields,
      slug,
    });
    const cleanName = (formTitle || "form")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_");
    const fileName = `${cleanName || "form"}_schema.json`;
    downloadJsonFile(fileName, exportPayload);
    message.success(`Exported ${fileName} successfully!`);
  }, [
    formTitle,
    formType,
    isMultiStep,
    accessibilityOption,
    invitedEmails,
    allowMultipleSubmissions,
    allowEditResponse,
    evaluationConfig,
    registrationConfig,
    fields,
    slug,
  ]);

  if (currentView === "settings") {
    return (
      <GlobalFormSettingsPage
        embedded
        formId={effectiveFormId}
        formBuilderState={internalSettingsDraft}
        onBack={(updatedSnapshot) => {
          setCurrentView("builder");
          if (updatedSnapshot) {
            populateFromFormData(updatedSnapshot);
          }
        }}
        onSaveSuccess={(updatedSnapshot) => {
          setCurrentView("builder");
          if (updatedSnapshot) {
            populateFromFormData(updatedSnapshot);
          }
          messageApi.success("Form Settings saved successfully. You can now publish the form.");
        }}
      />
    );
  }

  return (
    <div className="cic-builder-wrapper">
      {contextHolder}

      {/* Top Header Navigation Bar */}
      <div className="cic-builder-top-header">
        <div className="cic-header-left">
          <Popover
            overlayStyle={{ zIndex: 9999 }}
            content={
              <div style={{ maxWidth: 280, padding: "4px 2px" }}>
                <p
                  style={{
                    margin: "0 0 14px 0",
                    fontSize: 13,
                    color: "#334155",
                    fontWeight: 500,
                    lineHeight: 1.5,
                  }}
                >
                  You have unsaved changes. Would you like to save this form as a
                  draft or discard changes?
                </p>
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    justifyContent: "flex-end",
                  }}
                >
                  <Button
                    size="small"
                    danger
                    onClick={handleGoBackDiscard}
                    style={{ borderRadius: 6, fontWeight: 500 }}
                  >
                    Discard
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    onClick={handleGoBackSaveDraft}
                    style={{
                      backgroundColor: "var(--waves-primary, #6366f1)",
                      borderColor: "var(--waves-primary, #6366f1)",
                      borderRadius: 6,
                      fontWeight: 600,
                    }}
                  >
                    Save as draft
                  </Button>
                </div>
              </div>
            }
            title={
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 14,
                  color: "#0f172a",
                  marginBottom: 6,
                }}
              >
                Unsaved Changes
              </div>
            }
            trigger="click"
            open={goBackPopoverOpen}
            onOpenChange={(visible) => {
              if (visible) {
                if (checkHasChanges()) {
                  setGoBackPopoverOpen(true);
                } else {
                  setGoBackPopoverOpen(false);
                  handleGoBackClick();
                }
              } else {
                setGoBackPopoverOpen(false);
              }
            }}
            placement="bottomLeft"
          >
            <span className="cic-go-back-link" onClick={handleGoBackClick}>
              Go Back
            </span>
          </Popover>
          <div className="cic-header-divider" />
          <div className="cic-title-input-wrapper">
            <Input
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              variant="borderless"
              placeholder="Untitled Form"
            />
          </div>
          {!isPublished && (
            autoSaving ? (
              <span
                style={{
                  fontSize: 11,
                  color: "#7a00ff",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  marginLeft: 10,
                  fontWeight: 500,
                }}
              >
                <Spin size="small" style={{ transform: "scale(0.7)" }} />
                Autosaving draft...
              </span>
            ) : lastSavedAt ? (
              <span
                style={{
                  fontSize: 11,
                  color: "#94a3b8",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  marginLeft: 10,
                }}
                title={`Last autosaved at ${lastSavedAt}`}
              >
                <CheckCircleOutlined style={{ color: "#10b981", fontSize: 12 }} />
                Draft saved at {lastSavedAt}
              </span>
            ) : hasChanges ? (
              <span
                style={{
                  fontSize: 11,
                  color: "#f59e0b",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  marginLeft: 10,
                }}
              >
                • Unsaved changes
              </span>
            ) : null
          )}
          {isPublished && hasChanges && (
            <span
              style={{
                fontSize: 11,
                color: "#f59e0b",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                marginLeft: 10,
              }}
            >
              • Unsaved changes (Publish to apply)
            </span>
          )}
          {isEditMode && !isSuperAdmin && (
            <Tag
              icon={<ExclamationCircleOutlined className="chip-warning-icon" />}
              className="edit-mode-chip-warning"
              title={
                isEditLocked
                  ? "Published: this form is locked and cannot be edited"
                  : "Warning: Once published, the form is locked and cannot be edited"
              }
            >
              {isEditLocked
                ? "Published: form is locked"
                : "Warning: form locks once published"}
            </Tag>
          )}
        </div>

        <div className="cic-header-actions">
          <Tooltip title={isPreviewDisabled ? previewDisabledReason : ""}>
            <span className={isPreviewDisabled ? "cic-btn-disabled-wrapper" : ""}>
              <Button
                icon={<EyeOutlined />}
                onClick={showPreview}
                disabled={isPreviewDisabled}
                className="cic-btn-secondary"
              >
                Preview Form
              </Button>
            </span>
          </Tooltip>

          {!isEventReturnFlow && (
            <Tooltip title={isSaveDraftDisabled ? saveDraftDisabledReason : ""}>
              <span className={isSaveDraftDisabled ? "cic-btn-disabled-wrapper" : ""}>
                <Button
                  onClick={handleSaveDraftClick}
                  loading={savingDraft}
                  disabled={isSaveDraftDisabled}
                  className="cic-btn-secondary"
                >
                  Save as draft
                </Button>
              </span>
            </Tooltip>
          )}

          <Button
            onClick={() => {
              setImportJsonText("");
              setImportModalOpen(true);
            }}
            className="cic-btn-secondary"
            icon={<ImportOutlined />}
          >
            Import JSON
          </Button>

          <Tooltip
            title={
              !effectiveFormId
                ? "Save form as draft or publish before exporting JSON"
                : fields.length === 0
                ? "Add at least one field to export JSON"
                : ""
            }
          >
            <span
              className={
                !effectiveFormId || fields.length === 0
                  ? "cic-btn-disabled-wrapper"
                  : ""
              }
            >
              <Button
                onClick={handleExportJson}
                disabled={!effectiveFormId || fields.length === 0}
                className="cic-btn-secondary"
                icon={<ExportOutlined />}
              >
                Export JSON
              </Button>
            </span>
          </Tooltip>

          <Button
            onClick={navigateToSettings}
            className="cic-btn-secondary"
            icon={<SettingOutlined />}
          >
            Form Settings
          </Button>

          {isEventReturnFlow ? (
            <Tooltip title={isPublishDisabled ? publishDisabledReason : ""}>
              <span className={isPublishDisabled ? "cic-btn-disabled-wrapper" : ""}>
                <Button
                  type="primary"
                  onClick={handleEventSaveClick}
                  loading={savingDraft}
                  disabled={isPublishDisabled}
                  className="cic-btn-primary"
                >
                  Save
                </Button>
              </span>
            </Tooltip>
          ) : (
            <Tooltip title={isPublishDisabled ? publishDisabledReason : ""}>
              <span className={isPublishDisabled ? "cic-btn-disabled-wrapper" : ""}>
                <Popconfirm
                  title="Are you sure you want to publish this form?"
                  description="Once published, the form is locked: fields, sections and their properties cannot be added, moved or edited."
                  onConfirm={handlePublishClick}
                  okText="Yes, Publish"
                  cancelText="Cancel"
                  placement="bottomRight"
                  disabled={isPublishDisabled}
                  icon={
                    <ExclamationCircleOutlined className="warning-popconfirm-icon" />
                  }
                  okButtonProps={{
                    className: "popconfirm-primary-ok-btn",
                  }}
                >
                  <Button
                    type="primary"
                    loading={publishing}
                    disabled={isPublishDisabled}
                    icon={
                      <RocketOutlined
                        style={isPublished ? { color: "#ffffff" } : undefined}
                      />
                    }
                    className={`cic-btn-primary ${
                      isPublished ? "cic-btn-published-disabled" : ""
                    }`}
                    style={
                      isPublished
                        ? {
                            color: "#ffffff",
                            backgroundColor: "var(--waves-primary, #6366f1)",
                            borderColor: "var(--waves-primary, #6366f1)",
                            opacity: 0.85,
                          }
                        : undefined
                    }
                  >
                    <span style={isPublished ? { color: "#ffffff" } : undefined}>
                      {isPublished ? "Published" : "Publish"}
                    </span>
                  </Button>
                </Popconfirm>
              </span>
            </Tooltip>
          )}
        </div>
      </div>

      {/* Main 3-Column Content Layout */}
      <div className="cic-form-builder-custom cic-builder-main-content">
        {/* Left Panel: Components Toolbox */}
        <div className="cic-panel-left">
          <div className="cic-toolbox-header">
            <div className="cic-toolbox-main-title">Components</div>
            <div className="cic-toolbox-section-title">BASIC FIELDS</div>
          </div>
          <div className="cic-toolbox-content">
            <div className="cic-toolbox-grid">
              {globalCustomFieldTypes.map((ft) => (
                <div
                  key={ft.type}
                  draggable={!isEditLocked}
                  onDragStart={(e) => onToolboxDragStart(e, ft.type)}
                  onClick={() => handleToolboxClick(ft.type)}
                  className="cic-toolbox-item"
                  title={isEditLocked ? "Published form is locked" : `Click or drag to add ${ft.title}`}
                  style={isEditLocked ? { cursor: "not-allowed", opacity: 0.5 } : { cursor: "pointer" }}
                >
                  {ICON_MAP[ft.type] || <TabletOutlined />}
                  <span className="cic-item-title">{ft.title}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Center Panel: Canvas */}
        <GlobalFormBuilderCanvas
          fields={fields}
          selectedId={selectedId}
          onSelectField={selectField}
          onRemoveField={removeField}
          onGroupTitleChange={handleGroupTitleChange}
          onMoveSection={handleMoveSection}
          onMoveSectionTo={handleMoveSectionTo}
          onSwapSections={handleSwapSections}
          onCanvasDrop={onCanvasDrop}
          onCanvasDragOver={onCanvasDragOver}
          onFieldDragStart={onFieldDragStart}
          onFieldDragEnter={onFieldDragEnter}
          onFieldDragEnd={onFieldDragEnd}
          saveAttempted={saveAttempted}
          readOnly={isEditLocked}
        />

        {/* Right Panel: Field Properties */}
        <div className="cic-panel-right">
          <div className="cic-config-header-panel">
            <div className="cic-config-main-title">Field Properties</div>
            {!selectedId && (
              <div className="cic-config-sub-text">
                Select a field on the canvas to configure
              </div>
            )}
          </div>
          <div className="cic-config-content cic-config-scroll-area">
            {selectedField ? (
              <GlobalFieldConfigPanel
                key={selectedId}
                field={selectedField}
                fields={fields}
                onChange={updateField}
                disabled={isEditLocked}
              />
            ) : null}
          </div>
        </div>
      </div>

      {/* Import JSON Modal */}
      <Modal
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ImportOutlined style={{ color: "#7a00ff", fontSize: 18 }} />
            <span style={{ fontSize: 16, fontWeight: 700, color: "#1e293b" }}>
              Import Form JSON
            </span>
          </div>
        }
        open={importModalOpen}
        onCancel={() => {
          setImportModalOpen(false);
          setImportJsonText("");
        }}
        onOk={handleImportJsonSubmit}
        okText="Import & Load Form"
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
            Paste a valid Form JSON structure below or upload a .json file to automatically populate all steps, sections, fields, options, and conditional logic.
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

      {/* Full-Screen In-Library Form Preview Modal */}
      <Modal
        open={previewModalOpen}
        width="100%"
        style={{ top: 0, paddingBottom: 0, maxWidth: "100vw" }}
        styles={{
          body: {
            padding: 0,
            height: "100vh",
            overflow: "auto",
            backgroundColor: "#f8fafc",
          },
        }}
        footer={null}
        closable={false}
        destroyOnClose
        onCancel={() => setPreviewModalOpen(false)}
      >
        <GlobalFormPreviewPage
          embedded
          previewData={previewModalPayload}
          onClose={() => setPreviewModalOpen(false)}
        />
      </Modal>
    </div>
  );
};

export default GlobalFormBuilder;
