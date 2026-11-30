import React, { useState, useEffect, useCallback } from "react";
import {
  Table,
  Button,
  Card,
  Typography,
  Space,
  Tag,
  message,
  Row,
  Col,
  Input,
  Modal,
  Tooltip,
  Select,
  Tabs,
  Popconfirm,
} from "antd";
import {
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  ExclamationCircleOutlined,
  SearchOutlined,
  CopyOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  UsergroupAddOutlined,
  FormOutlined,
  AuditOutlined,
  LinkOutlined,
  SettingOutlined,
  ExportOutlined,
} from "@ant-design/icons";
import { useNavigate, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";
import fetchData, { decodeUserToken } from "../utilities/commonUtilities";
import { urlsForms } from "../constants/urlsForms";
import ReusableStatsRow from "./common/ReusableStatsRow";
import {
  parseFormDataForBuilder,
  loadFormDataById,
  getSectionsList,
  extractApiErrorMessage,
  sanitizeDuplicatedFormData,
  downloadJsonFile,
  buildExportFormPayload,
} from "./builder/formBuilderUtils";
import "../styles/GlobalForms.scss";

const { Title } = Typography;
const { Option } = Select;

const VALID_TABS = ["all", "event", "standalone"];

const GlobalFormManagement = ({
  onCreateForm,
  onEditForm,
  onViewDetails,
  onOpenSettings,
} = {}) => {
  const decodedToken = decodeUserToken();
  const isSuperAdminUser = true;
  const isChallengeManagerUser = false;
  const currentUserId = decodedToken?.userId || decodedToken?.id || "";

  const [searchParams, setSearchParams] = useSearchParams();
  const getInitialTab = () => {
    const fromUrl = searchParams.get("tab");
    if (fromUrl && VALID_TABS.includes(fromUrl)) {
      return fromUrl;
    }
    try {
      const fromSession = sessionStorage.getItem("global_forms_active_tab");
      if (fromSession && VALID_TABS.includes(fromSession)) {
        return fromSession;
      }
    } catch (e) {}
    return "all";
  };
  const [activeTab, setActiveTab] = useState(getInitialTab);

  const handleTabChange = (key) => {
    setActiveTab(key);
    try {
      sessionStorage.setItem("global_forms_active_tab", key);
    } catch (e) {}
    const newParams = new URLSearchParams(searchParams);
    if (key === "all") {
      newParams.delete("tab");
    } else {
      newParams.set("tab", key);
    }
    setSearchParams(newParams, { replace: true });
  };

  useEffect(() => {
    const tabFromUrl = searchParams.get("tab") || "all";
    if (VALID_TABS.includes(tabFromUrl) && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
      try {
        sessionStorage.setItem("global_forms_active_tab", tabFromUrl);
      } catch (e) {}
    }
  }, [searchParams, activeTab]);
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all_status");
  const [formCreatorFilter, setFormCreatorFilter] = useState("");
  const [adminUsersMap, setAdminUsersMap] = useState({});
  const [formCreators, setFormCreators] = useState([]);
  const [searchTimeoutId, setSearchTimeoutId] = useState(null);
  const navigate = useNavigate();
  const [, contextHolder] = Modal.useModal();
  const [messageApi, messageContextHolder] = message.useMessage();

  useEffect(() => {
    const fetchAdminUsers = async () => {
      try {
        const res = await fetchData({
          method: "POST",
          endpoint: urls.allAdminUsers,
          data: { limit: 1000, offset: 0, filters: {} },
        });
        if (res?.response?.data?.listData) {
          const map = {};
          const creatorsList = [];
          res.response.data.listData.forEach((u) => {
            const uid = u.userId || u._id || u.id;
            const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ").trim()
              || (u.userName || u.name || u.email || 'Admin');
            if (u.userId) map[String(u.userId).trim()] = fullName;
            if (u._id) map[String(u._id).trim()] = fullName;
            if (u.id) map[String(u.id).trim()] = fullName;
            if (u.email) map[String(u.email).toLowerCase().trim()] = fullName;
            if (uid) {
              creatorsList.push({ id: String(uid).trim(), name: fullName });
            }
          });
          setAdminUsersMap(map);
          setFormCreators((prev) => {
            const existingIds = new Set(prev.map((c) => c.id));
            const merged = [...prev];
            creatorsList.forEach((c) => {
              if (!existingIds.has(c.id)) {
                existingIds.add(c.id);
                merged.push(c);
              }
            });
            return merged;
          });
        }
      } catch (e) {}
    };
    fetchAdminUsers();
  }, []);

  useEffect(() => {
    if (Object.keys(adminUsersMap).length === 0) return;
    setFormCreators((prev) =>
      prev.map((c) => ({
        ...c,
        name: adminUsersMap[c.id] || c.name,
      }))
    );
  }, [adminUsersMap]);

  // Resolve any form creator names missing from admin directory
  useEffect(() => {
    const missingIds = Array.from(new Set(
      forms
        .map(item => String(item.createdBy || item.metadata?.createdBy || "").trim())
        .filter(id => id && id !== currentUserId && !adminUsersMap[id])
    ));
    if (missingIds.length === 0) return;

    let isMounted = true;
    Promise.allSettled(
      missingIds.map(async (uid) => {
        try {
          const res = await fetchData({
            method: "POST",
            endpoint: urls.getUserinfo,
            data: { userId: uid },
          });
          const userDoc = res?.response?.data?.result?.[0] || res?.response?.data?.user || res?.data?.result?.[0] || res?.data;
          if (userDoc) {
            const name = [userDoc.firstName, userDoc.lastName].filter(Boolean).join(" ").trim()
              || userDoc.userName || userDoc.name || userDoc.email || null;
            if (name) return { uid, name };
          }
        } catch (e) {}
        return null;
      })
    ).then(results => {
      if (!isMounted) return;
      const updates = {};
      results.forEach(r => {
        if (r.status === "fulfilled" && r.value && r.value.name) {
          updates[r.value.uid] = r.value.name;
        }
      });
      if (Object.keys(updates).length > 0) {
        setAdminUsersMap(prev => ({ ...prev, ...updates }));
      }
    });

    return () => { isMounted = false; };
  }, [forms, adminUsersMap, currentUserId]);

  useEffect(() => {
    fetchForms(
      1,
      pagination.pageSize,
      searchTerm,
      activeTab,
      statusFilter
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const debouncedSearch = useCallback(
    (searchValue) => {
      if (searchTimeoutId) {
        clearTimeout(searchTimeoutId);
      }

      const timeoutId = setTimeout(() => {
        fetchForms(
          pagination.current,
          pagination.pageSize,
          searchValue,
          activeTab,
          statusFilter
        );
      }, 400);

      setSearchTimeoutId(timeoutId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pagination, searchTimeoutId, activeTab, statusFilter]
  );

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    debouncedSearch(value);
  };

  const fetchForms = async (
    page,
    pageSize,
    search = searchTerm,
    currentTab = activeTab,
    currentStatus = statusFilter,
    creatorFilter = formCreatorFilter
  ) => {
    try {
      setLoading(true);
      const offset = (page - 1) * pageSize;
      const isFilteredTab = currentTab !== "all";

      const payload = {
        limit: isFilteredTab ? 1000 : pageSize,
        offset: isFilteredTab ? 0 : offset,
        search: search || undefined,
        status: (currentStatus !== "all_status" && currentStatus) ? currentStatus : undefined,
        filters: {},
      };

      if (creatorFilter === "me" && currentUserId) {
        payload.createdBy = currentUserId;
      } else if (creatorFilter && creatorFilter !== "all") {
        payload.createdBy = creatorFilter;
      }

      let fetchedList = [];
      let totalDocs = 0;

      try {
        const formsRes = await fetchData({
          method: "POST",
          endpoint: urlsForms.serveForm,
          data: payload,
        });

        const listData =
          formsRes?.response?.data?.listData ||
          formsRes?.data?.listData ||
          (Array.isArray(formsRes?.data) ? formsRes.data : null);

        if (listData && listData.length > 0) {
          const distinctCreators = new Map();
          listData.forEach((item) => {
            const cId = String(item.createdBy || item.metadata?.createdBy || "").trim();
            if (cId && !distinctCreators.has(cId)) {
              const name = adminUsersMap[cId] || item.creatorName || (cId === currentUserId ? "You" : `User (${cId.slice(-6)})`);
              distinctCreators.set(cId, name);
            }
          });
          setFormCreators((prev) => {
            const map = new Map(prev.map((c) => [c.id, c.name]));
            distinctCreators.forEach((name, id) => {
              if (!map.has(id)) {
                map.set(id, name);
              }
            });
            return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
          });

          const isLikelyId = (str) => {
            if (!str || typeof str !== "string") return true;
            const s = str.trim();
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            return uuidRegex.test(s) || s.startsWith("evt_");
          };

          fetchedList = listData.map((item) => {
            const rawEventId =
              item.event?.eventId ||
              (typeof item.relationships?.eventId === "object" && item.relationships?.eventId !== null
                ? item.relationships.eventId.eventId || item.relationships.eventId._id || item.relationships.eventId.id
                : item.relationships?.eventId) ||
              item.eventId ||
              "";

            const rawEventTitle =
              item.event?.name ||
              item.event?.title ||
              item.event?.eventInfo?.title ||
              (typeof item.relationships?.eventId === "object" && item.relationships?.eventId !== null
                ? item.relationships.eventId.eventInfo?.title || item.relationships.eventId.title || item.relationships.eventId.name
                : "") ||
              item.eventName ||
              item.relationships?.eventName ||
              item.eventInfo?.title ||
              item.eventTitle ||
              item.metadata?.eventName ||
              "";

            const embeddedEventTitle =
              rawEventTitle && !isLikelyId(rawEventTitle) && rawEventTitle !== "-"
                ? rawEventTitle.trim()
                : "";

            const formType =
              item.formInfo?.formType ||
              item.formType ||
              (rawEventId ? "event" : "standalone");

            const eventName = embeddedEventTitle || "-";

            const rawStartDate =
              item.registrationConfig?.configuration?.opensAt ||
              item.registrationConfig?.configuration?.schedule?.opensAt ||
              item.registrationConfig?.schedule?.opensAt ||
              item.registrationConfig?.opensAt ||
              item.configuration?.opensAt ||
              item.configuration?.schedule?.opensAt ||
              item.event?.schedule?.startsAt ||
              item.event?.startsAt ||
              item.event?.schedule?.startDate ||
              item.event?.startDate ||
              item.schedule?.opensAt ||
              item.metadata?.schedule?.opensAt ||
              item.schedule?.startDate ||
              item.metadata?.schedule?.startDate ||
              item.startDate ||
              (Array.isArray(item.event?.schedule?.allDates) && item.event.schedule.allDates.length > 0
                ? item.event.schedule.allDates[0]
                : undefined) ||
              (Array.isArray(item.schedule?.allDates) && item.schedule.allDates.length > 0
                ? item.schedule.allDates[0]
                : undefined);

            const rawEndDate =
              item.registrationConfig?.configuration?.closesAt ||
              item.registrationConfig?.configuration?.schedule?.closesAt ||
              item.registrationConfig?.configuration?.deadline ||
              item.registrationConfig?.schedule?.closesAt ||
              item.registrationConfig?.schedule?.deadline ||
              item.registrationConfig?.closesAt ||
              item.registrationConfig?.deadline ||
              item.configuration?.closesAt ||
              item.configuration?.schedule?.closesAt ||
              item.configuration?.deadline ||
              item.event?.schedule?.endsAt ||
              item.event?.endsAt ||
              item.event?.schedule?.deadline ||
              item.event?.schedule?.endDate ||
              item.event?.endDate ||
              item.schedule?.deadline ||
              item.metadata?.schedule?.deadline ||
              item.schedule?.closesAt ||
              item.metadata?.schedule?.closesAt ||
              item.schedule?.endDate ||
              item.metadata?.schedule?.endDate ||
              item.endDate ||
              (Array.isArray(item.event?.schedule?.allDates) && item.event.schedule.allDates.length > 0
                ? item.event.schedule.allDates[item.event.schedule.allDates.length - 1]
                : undefined) ||
              (Array.isArray(item.schedule?.allDates) && item.schedule.allDates.length > 0
                ? item.schedule.allDates[item.schedule.allDates.length - 1]
                : undefined);

            const isMultiStep = Boolean(item.formStructure?.isMultiStep);
            const itemStatusStr =
              typeof item.status === "string"
                ? item.status
                : typeof item.status === "object"
                ? item.status?.status || ""
                : "";
            const lifecycleStatusStr =
              typeof item.lifecycle === "string"
                ? item.lifecycle
                : typeof item.lifecycle === "object"
                ? item.lifecycle?.status || ""
                : "";

            const isPublished =
              itemStatusStr.toLowerCase().trim() === "published" ||
              lifecycleStatusStr.toLowerCase().trim() === "published";
            const status = isPublished
              ? "published"
              : (lifecycleStatusStr || itemStatusStr || "draft").toLowerCase().trim();

            return {
              ...item,
              key: item.formId,
              formId: item.formId,
              title: item.title || "Form",
              slug: item.slug || item.metadata?.slug || "",
              eventId: rawEventId,
              eventName,
              formType,
              isMultiStep,
              status,
              formattedStartDate: rawStartDate && dayjs(rawStartDate).isValid()
                ? dayjs(rawStartDate).format("ddd, MMM DD, YYYY")
                : "-",
              formattedEndDate: rawEndDate && dayjs(rawEndDate).isValid()
                ? dayjs(rawEndDate).format("ddd, MMM DD, YYYY")
                : "-",
              submissionsCount: item.submissionsCount || 0,
              accessibilityType: item.accessibility?.type || item.metadata?.accessibility?.type || "public",
            };
          });

          totalDocs =
            formsRes?.response?.data?.total?.[0]?.totalDocs ||
            fetchedList.length;

          if (currentTab !== "all") {
            fetchedList = fetchedList.filter((item) => {
              const itemCreatorId = String(item.createdBy || item.metadata?.createdBy || "").trim();
              if (creatorFilter === "me" && currentUserId && itemCreatorId !== currentUserId) {
                return false;
              } else if (creatorFilter && creatorFilter !== "all" && creatorFilter !== "me" && itemCreatorId !== creatorFilter) {
                return false;
              }
              if (currentTab === "event") {
                return (item.formType === "event" || Boolean(item.eventId));
              }
              if (currentTab === "standalone") {
                return (
                  item.formType === "standalone" ||
                  (!item.eventId && item.formType !== "event")
                );
              }
              return true;
            });
            totalDocs = fetchedList.length;
            fetchedList = fetchedList.slice(offset, offset + pageSize);
          } else if (creatorFilter && creatorFilter !== "all") {
            fetchedList = fetchedList.filter((item) => {
              const itemCreatorId = String(item.createdBy || item.metadata?.createdBy || "").trim();
              if (creatorFilter === "me" && currentUserId) {
                return itemCreatorId === currentUserId;
              }
              return itemCreatorId === creatorFilter;
            });
            totalDocs = fetchedList.length;
          }
        }
      } catch (err) {
        console.warn("Backend API error fetching forms:", err);
      }

      setForms(fetchedList);
      setPagination((prev) => ({
        ...prev,
        current: page,
        pageSize: pageSize,
        total: totalDocs,
      }));
    } catch (err) {
      console.error("Fetch error:", err);
      messageApi.error("Error loading forms list");
    } finally {
      setLoading(false);
    }
  };

  const handleDuplicate = async (record) => {
    try {
      const formId = record.formId || record._id || record.id;
      let fullRecord = record;

      // Always fetch complete, authoritative form structure and fields from the API
      if (formId) {
        try {
          const fetched = await loadFormDataById(formId);
          if (fetched) {
            fullRecord = { ...record, ...fetched };
          }
        } catch (apiErr) {
          console.warn("Duplicate fetch fallback:", apiErr);
        }
      }

      // Parse complete fields, schema, and sections using builder parser
      const parsed = parseFormDataForBuilder(fullRecord);
      const formFields =
        parsed?.fields && parsed.fields.length > 0 ? parsed.fields : [];

      const formSections =
        fullRecord.formStructure?.sections?.length > 0
          ? fullRecord.formStructure.sections
          : fullRecord.sections?.length > 0
          ? fullRecord.sections
          : formFields.some((f) => f.group)
          ? getSectionsList(formFields)
              .filter((s) => Boolean(s.group && s.group.trim()))
              .map((s, idx) => ({
                id: `section_${idx + 1}`,
                title: s.group.trim(),
                description: "",
                fieldIds: s.items.map((it) => it.id),
              }))
          : [];

      const newTitle = fullRecord.title
        ? `${fullRecord.title} (Copy)`
        : "Untitled Form (Copy)";

      const duplicatedData = {
        ...fullRecord,
        title: newTitle,
        formTitle: newTitle,
        // the list API reports CIC forms as "event"; a copy without a platform event is standalone
        formType:
          fullRecord.eventId || fullRecord.relationships?.eventId
            ? parsed?.formType ||
              fullRecord.formInfo?.formType ||
              fullRecord.formType ||
              "event"
            : "standalone",
        fields: formFields,
        sections: formSections,
        formStructure: {
          ...(fullRecord.formStructure || {}),
          sections: formSections,
          fields: formFields,
          isMultiStep: Boolean(
            parsed?.isMultiStep ??
              fullRecord.formStructure?.isMultiStep ??
              fullRecord.isMultiStep
          ),
        },
        eventId:
          fullRecord.eventId ||
          fullRecord.relationships?.eventId ||
          fullRecord.selectedEvent ||
          "",
        selectedEvent:
          fullRecord.selectedEvent ||
          fullRecord.eventName ||
          fullRecord.eventId ||
          fullRecord.relationships?.eventId ||
          "",
        partnerId: fullRecord.partnerId,
        schedule: fullRecord.schedule || {
          startDate: fullRecord.startDate,
          endDate: fullRecord.endDate,
          timezone: "Asia/Kolkata",
          isClosed: false,
        },
        eventStartDate:
          fullRecord.schedule?.startDate ||
          fullRecord.startDate,
        eventEndDate:
          fullRecord.schedule?.endDate ||
          fullRecord.endDate,
        accessibility: fullRecord.accessibility || {
          type: "public",
          invitedEmails: [],
          invitedUserIds: [],
        },
        accessibilityOption:
          fullRecord.metadata?.accessibility?.type ||
          fullRecord.accessibility?.type ||
          fullRecord.accessibility ||
          "public",
        allowMultipleSubmissions: Boolean(fullRecord.allowMultipleSubmissions),
        allowEditResponse: fullRecord.allowEditResponse !== false,
        isMultiStep: Boolean(
          parsed?.isMultiStep ??
            fullRecord.formStructure?.isMultiStep ??
            fullRecord.isMultiStep
        ),
      };
      // new unlinked draft: no published lifecycle, ids, slug, config ids, event or CIC link
      Object.assign(duplicatedData, sanitizeDuplicatedFormData(duplicatedData), {
        title: newTitle,
        formTitle: newTitle,
      });

      // Clear any prior draft so duplicated canvas is loaded cleanly
      sessionStorage.removeItem("create_form_draft");
      sessionStorage.setItem(
        "duplicate_form_data",
        JSON.stringify(duplicatedData)
      );
      messageApi.success(
        `Form "${record.title}" duplicated. Opening form builder...`
      );
      if (typeof onCreateForm === "function") {
        onCreateForm(duplicatedData);
        return;
      }
      if (navigate) {
        navigate(`/forms/create?duplicateId=${formId}`, {
          state: { duplicateId: formId, duplicateData: duplicatedData },
        });
      }
    } catch (err) {
      console.error("Duplicate error:", err);
      messageApi.error("Failed to duplicate form");
    }
  };

  const handleTogglePublishStatus = async (record, nextStatus) => {
    const targetId = record.formId || record._id || record.id;
    const uppercaseStatus = String(nextStatus).toUpperCase();
    const lowercaseStatus = String(nextStatus).toLowerCase();

    // Optimistically update the listing state immediately
    const prevForms = [...forms];
    setForms((currentList) =>
      currentList.map((item) => {
        const itemId = item.formId || item._id || item.id;
        if (itemId === targetId) {
          return {
            ...item,
            status: lowercaseStatus,
            lifecycle: {
              ...(typeof item.lifecycle === "object" ? item.lifecycle : {}),
              status: lowercaseStatus,
            },
          };
        }
        return item;
      })
    );

    try {
      const res = await fetchData({
        method: "POST",
        endpoint: urlsForms.updateForm,
        data: {
          formId: targetId,
          status: uppercaseStatus,
          lifecycle: {
            ...(record.lifecycle || {}),
            status: lowercaseStatus,
          },
        },
      });

      const isFailed =
        res?.response?.success === 0 ||
        res?.status === false ||
        (typeof res?.error === "string" && res.error.trim().length > 0) ||
        (res?.error &&
          typeof res.error === "object" &&
          Object.keys(res.error).length > 0 &&
          res?.response?.success !== 1);

      if (isFailed) {
        throw res;
      }

      messageApi.success(
        `Form successfully ${lowercaseStatus === "published" ? "published" : "unpublished"}!`
      );
      await fetchForms(pagination.current, pagination.pageSize, searchTerm, activeTab, statusFilter);
    } catch (err) {
      console.error("Toggle publish status error:", err);
      // Revert optimistic update on failure
      setForms(prevForms);
      const errorMsg = extractApiErrorMessage(
        err,
        "Failed to update form status. Please try again."
      );
      messageApi.error(errorMsg);
    }
  };

  const handleDelete = async (formId) => {
    if (isChallengeManagerUser && !isSuperAdminUser) {
      messageApi.warning("Challenge managers cannot delete forms.");
      return;
    }
    try {
      await fetchData({
        method: "POST",
        endpoint: urlsForms.deleteForm,
        data: { formId },
      });
      messageApi.success("Form deleted successfully");
      setForms((prev) => prev.filter((f) => f.formId !== formId && f.key !== formId));
    } catch (e) {
      console.error("Delete error:", e);
      messageApi.error(e?.message || "Failed to delete form");
    }
  };

  const handlePreview = (record) => {
    const targetId = record.formId || record._id || record.id || "";
    window.open(targetId ? `/forms/preview/${targetId}` : "/forms/preview", "_blank");
  };

  const handleExportFormRecord = async (record) => {
    try {
      const fullForm = await loadFormDataById(record.formId || record.id);
      const parsed = parseFormDataForBuilder(fullForm || record);
      const exportPayload = buildExportFormPayload({
        formTitle: parsed?.formTitle || record.title,
        formType: parsed?.formType || record.formType,
        isMultiStep: parsed?.isMultiStep,
        accessibilityOption: parsed?.accessibilityOption,
        allowMultipleSubmissions: parsed?.allowMultipleSubmissions,
        allowEditResponse: parsed?.allowEditResponse,
        evaluationConfig: parsed?.evaluationConfig,
        registrationConfig: parsed?.registrationConfig,
        fields: parsed?.fields || [],
        slug: parsed?.slug || record.slug,
      });
      const cleanName = (parsed?.formTitle || record.title || "form")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_");
      downloadJsonFile(`${cleanName}_schema.json`, exportPayload);
      messageApi.success("Form JSON exported successfully!");
    } catch (err) {
      messageApi.error("Failed to export form JSON: " + err.message);
    }
  };

  const handleCopyFormUrl = async (record) => {
    const access = record.accessibilityType || "public";
    const isPub = access === "public" || access === "invite_only_public";
    const url = urlsForms.getFormShareUrl(record.formId, access);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error("Clipboard API not available");
      }
    } catch {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = url;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      } catch (fallbackErr) {
        console.error("Copy fallback failed:", fallbackErr);
      }
    }
    messageApi.success(
      `Copied ${isPub ? "public" : "private"} form URL to clipboard!`
    );
  };



  const columns = [
    {
      title: "FORM NAME",
      dataIndex: "title",
      key: "title",
      width: activeTab === "standalone" ? "32%" : "22%",
      render: (text, record) => {
        const isPublished =
          String(record?.status || "").toLowerCase().trim() === "published";
        return isPublished ? (
          <span
            className="table-title table-title-link"
            onClick={() => {
              if (typeof onViewDetails === "function") {
                onViewDetails(record);
                return;
              }
              if (navigate) {
                navigate(`/forms/details/${record.formId}`, {
                  state: { formDetails: record },
                });
              }
            }}
          >
            {text}
          </span>
        ) : (
          <span className="table-title">{text}</span>
        );
      },
    },
    ...(activeTab !== "standalone"
      ? [
          {
            title: "EVENT NAME",
            dataIndex: "eventName",
            key: "eventName",
            width: "20%",
            render: (text, record) => {
              const hasEvent =
                record.formType !== "standalone" &&
                record.eventId &&
                record.eventId !== "-" &&
                record.eventName &&
                record.eventName !== "-";

              if (!hasEvent) {
                return (
                  <span style={{ fontStyle: "italic", color: "#696f78ff", fontSize: 12, fontWeight: 400 }}>
                    This form has no event attached (Independent form)
                  </span>
                );
              }

              return (
                <span className="table-subtitle">
                  {record.eventName}
                </span>
              );
            },
          },
        ]
      : []),
    {
      title: "REG. START",
      dataIndex: "formattedStartDate",
      key: "formattedStartDate",
      width: activeTab === "standalone" ? "22%" : "18%",
      render: (date, record) => {
        if (record.formattedStartDate && record.formattedStartDate !== "-") {
          return <span className="table-cell-text">{record.formattedStartDate}</span>;
        }
        return (
          <Tooltip title="Registration start date not set. Click to configure in form settings.">
            <span
              onClick={(e) => {
                e.stopPropagation();
                sessionStorage.setItem("edit_form_data", JSON.stringify(record));
                navigate(`/forms/settings/${record.formId}`, {
                  state: { formData: record },
                });
              }}
              style={{
                color: "#2563eb",
                fontSize: 12,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontWeight: 500,
              }}
            >
              <span style={{ color: "#94a3b8", fontStyle: "italic", fontWeight: 400 }}>Not set</span>
              <span>· Add date</span>
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: "REG. END",
      dataIndex: "formattedEndDate",
      key: "formattedEndDate",
      width: activeTab === "standalone" ? "22%" : "18%",
      render: (date, record) => {
        if (record.formattedEndDate && record.formattedEndDate !== "-") {
          return <span className="table-cell-text">{record.formattedEndDate}</span>;
        }
        return (
          <Tooltip title="Registration end date not set. Click to configure in form settings.">
            <span
              onClick={(e) => {
                e.stopPropagation();
                sessionStorage.setItem("edit_form_data", JSON.stringify(record));
                navigate(`/forms/settings/${record.formId}`, {
                  state: { formData: record },
                });
              }}
              style={{
                color: "#2563eb",
                fontSize: 12,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontWeight: 500,
              }}
            >
              <span style={{ color: "#94a3b8", fontStyle: "italic", fontWeight: 400 }}>Not set</span>
              <span>· Add date</span>
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: activeTab === "standalone" ? "14%" : "12%",
      render: (status) => {
        const isPublished = status === "published";
        return (
          <span className={`status-badge ${isPublished ? "published" : "draft"}`}>
            <span className={`status-dot ${isPublished ? "published" : "draft"}`} />
            {isPublished ? "Published" : "Draft"}
          </span>
        );
      },
    },
    ...((isSuperAdminUser || isChallengeManagerUser)
      ? [
          {
            title: "CREATED BY",
            dataIndex: "createdBy",
            key: "createdBy",
            width: activeTab === "standalone" ? "14%" : "12%",
            render: (text, record) => {
              const creatorId = String(record.createdBy || record.metadata?.createdBy || "").trim();
              const isYou = Boolean(creatorId && currentUserId && creatorId === String(currentUserId).trim());
              if (isYou) {
                const resolvedName = adminUsersMap[creatorId] || (decodedToken?.firstName ? `${decodedToken.firstName} ${decodedToken.lastName || ''}`.trim() : "") || decodedToken?.userName || "";
                const showName = resolvedName && resolvedName.toLowerCase() !== "you";
                return (
                  <Space size={6}>
                    {showName && (
                      <span className="table-subtitle" style={{ color: '#334155', fontWeight: 500 }}>
                        {resolvedName}
                      </span>
                    )}
                    <Tag color="purple" style={{ margin: 0, fontSize: 11, borderRadius: 4 }}>
                      You
                    </Tag>
                  </Space>
                );
              }
              const creatorName =
                adminUsersMap[creatorId] ||
                record.creatorName ||
                record.createdByName ||
                record.metadata?.createdByName ||
                (record.creatorDetails?.firstName ? `${record.creatorDetails.firstName} ${record.creatorDetails.lastName || ''}`.trim() : null) ||
                (creatorId ? (adminUsersMap[creatorId] || record.metadata?.createdByEmail || "Admin") : "-");
              return (
                <span className="table-subtitle" style={{ color: '#334155', fontWeight: 500 }}>
                  {creatorName}
                </span>
              );
            },
          },
        ]
      : []),
    {
      title: "ACTION",
      key: "actions",
      width: "10%",
      render: (_, record) => {
        const isPublished = record.status === "published";
        const isSuperAdmin = true;
        const currentUserId =
          decodedToken?.userId || decodedToken?._id || decodedToken?.id;
        const isCreator = Boolean(
          currentUserId &&
            (record.createdBy === currentUserId ||
              record.creatorId === currentUserId ||
              record.userId === currentUserId ||
              record.metadata?.createdBy === currentUserId)
        );
        const canEdit = isSuperAdmin || (!isPublished && (isChallengeManagerUser || isCreator));
        const canDelete =
          !isChallengeManagerUser && (isSuperAdmin || (!isPublished && isCreator));

        return (
          <Space size="middle">
            {isPublished ? (
              <Tooltip title="View Responses">
                <Button
                  type="link"
                  icon={<AuditOutlined />}
                  onClick={() => {
                    navigate(`/forms/details/${record.formId}`, {
                      state: { formDetails: record },
                    });
                  }}
                  className="action-btn-primary"
                />
              </Tooltip>
            ) : (
              <Tooltip title="The form must be published to view responses">
                <span className="action-disabled-wrapper">
                  <Button
                    type="link"
                    icon={<AuditOutlined />}
                    disabled={true}
                    className="action-btn-disabled"
                  />
                </span>
              </Tooltip>
            )}
            {isPublished ? (
              <Tooltip title="Copy Form URL">
                <Button
                  type="link"
                  icon={<LinkOutlined />}
                  onClick={() => handleCopyFormUrl(record)}
                  className="action-btn-primary"
                />
              </Tooltip>
            ) : (
              <Tooltip title="The form must be published to copy URL">
                <span className="action-disabled-wrapper">
                  <Button
                    type="link"
                    icon={<LinkOutlined />}
                    disabled={true}
                    className="action-btn-disabled"
                  />
                </span>
              </Tooltip>
            )}
            <Tooltip title="Preview Form">
              <Button
                type="link"
                icon={<EyeOutlined />}
                onClick={() => handlePreview(record)}
                className="action-btn-primary"
              />
            </Tooltip>
            <Tooltip title="Export Form JSON">
              <Button
                type="link"
                icon={<ExportOutlined />}
                onClick={() => handleExportFormRecord(record)}
                className="action-btn-primary"
              />
            </Tooltip>
            {canEdit ? (
              <Tooltip title="Edit Form">
                <Button
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() => {
                    sessionStorage.setItem("edit_form_data", JSON.stringify(record));
                    if (typeof onEditForm === "function") {
                      onEditForm(record);
                      return;
                    }
                    if (navigate) {
                      navigate(`/forms/edit/${record.formId}`, {
                        state: { formData: record },
                      });
                    }
                  }}
                  className="action-btn-primary"
                />
              </Tooltip>
            ) : (
              <Tooltip
                title={
                  isPublished
                    ? "The form is published cannot be edited."
                    : "The form cannot be edited."
                }
              >
                <span className="action-disabled-wrapper">
                  <Button
                    type="link"
                    icon={<EditOutlined />}
                    disabled={true}
                    className="action-btn-disabled"
                  />
                </span>
              </Tooltip>
            )}

            <Tooltip title="Form Settings">
              <Button
                type="link"
                icon={<SettingOutlined />}
                onClick={() => {
                  sessionStorage.setItem("edit_form_data", JSON.stringify(record));
                  if (typeof onOpenSettings === "function") {
                    onOpenSettings(record);
                    return;
                  }
                  if (navigate) {
                    navigate(`/forms/settings/${record.formId}`, {
                      state: { formData: record },
                    });
                  }
                }}
                className="action-btn-primary"
              />
            </Tooltip>

            <Tooltip title="Duplicate Form">
              <Button
                type="link"
                icon={<CopyOutlined />}
                onClick={() => handleDuplicate(record)}
                className="action-btn-primary"
              />
            </Tooltip>

            {canDelete && (
              <Tooltip title="Delete Form">
                <Popconfirm
                  title="Delete Form"
                  description="Are you sure you want to delete this form?"
                  onConfirm={() =>
                    handleDelete(record.formId || record._id || record.id)
                  }
                  okText="Yes, Delete"
                  cancelText="Cancel"
                  placement="topLeft"
                >
                  <Button
                    type="link"
                    danger
                    icon={<DeleteOutlined />}
                    className="action-btn-delete"
                  />
                </Popconfirm>
              </Tooltip>
            )}

            {true && (
              <Popconfirm
                title={isPublished ? "Unpublish Form" : "Publish Form"}
                description={
                  isPublished
                    ? "Are you sure you want to unpublish this form? It will no longer accept submissions."
                    : "Are you sure you want to publish this form? It will become active and available for submissions."
                }
                onConfirm={() =>
                  handleTogglePublishStatus(record, isPublished ? "draft" : "published")
                }
                okText={isPublished ? "Yes, Unpublish" : "Yes, Publish"}
                cancelText="Cancel"
                placement="topRight"
                icon={<ExclamationCircleOutlined className="warning-popconfirm-icon" />}
                okButtonProps={{
                  className: isPublished
                    ? "popconfirm-danger-ok-btn"
                    : "popconfirm-primary-ok-btn",
                }}
              >
                <Tooltip title={isPublished ? "Unpublish Form" : "Publish Form"}>
                  <Button
                    type="link"
                    icon={
                      isPublished ? (
                        <CloseCircleOutlined style={{ color: "#ef4444" }} />
                      ) : (
                        <CheckCircleOutlined style={{ color: "#10b981" }} />
                      )
                    }
                    className="action-btn-primary action-btn-superadmin-toggle"
                  />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="global-forms-page">
      {contextHolder}
      {messageContextHolder}

      {/* Header Row: Title & Create Form Button */}
      <div className="forms-header-title-row">
        <Title level={2} className="forms-page-title">
          Forms
        </Title>
        <Button
          type="primary"
          className="create-form-btn"
          onClick={() => {
            sessionStorage.removeItem("duplicate_form_data");
            sessionStorage.removeItem("create_form_draft");
            if (typeof onCreateForm === "function") {
              onCreateForm();
              return;
            }
            if (navigate) navigate("/forms/create");
          }}
        >
          Create Form
        </Button>
      </div>

      {/* Summary Stat Cards Row */}
      
      <ReusableStatsRow 
        cards={[
          {
            title: "TOTAL FORMS",
            value: pagination.total || forms.length,
            subText:
              activeTab === "all"
                ? "All Forms"
                : activeTab === "event"
                ? "Event Forms"
                : "Standalone Forms",
            icon: <FileTextOutlined className="stats-icon purple" />,
            iconBgColor: "var(--waves-secondary)",
          },
          {
            title: "ACTIVE FORMS",
            value: forms.filter((f) => f.status === "published").length,
            subText: "Published",
            subTextColor: "var(--waves-green, #10b981)",
            subTextWeight: 600,
            icon: <CheckCircleOutlined className="stats-icon green" />,
            iconBgColor: "#e6f4ea",
          },
          {
            title: "TOTAL SUBMISSIONS",
            value: forms.reduce((sum, f) => sum + (Number(f.submissionsCount) || 0), 0),
            subText: "Submissions",
            subTextColor: "var(--waves-green, #10b981)",
            subTextWeight: 600,
            icon: <UsergroupAddOutlined className="stats-icon blue" />,
            iconBgColor: "#e0f2fe",
          },
          {
            title: "DRAFT FORMS",
            value: forms.filter((f) => f.status === "draft").length,
            subText: "In progress",
            subTextColor: "var(--waves-amber, #d97706)",
            subTextWeight: 600,
            icon: <FormOutlined className="stats-icon amber" />,
            iconBgColor: "#fef3c7",
          }
        ]}
      />

      {/* Navigation Tabs */}
      <div className="forms-management-tabs-container">
        <Tabs
          activeKey={activeTab}
          onChange={handleTabChange}
          className="forms-management-tabs"
          items={[
            {
              key: "all",
              label: "All Forms",
            },
            {
              key: "event",
              label: "Event Forms",
            },
            {
              key: "standalone",
              label: "Standalone Forms",
            },
          ]}
        />
      </div>

      {/* Search Bar & Filter Controls Row */}
      <Row className="search-filter-row" justify="space-between" align="middle" gutter={16}>
        <Col flex="1">
          <Input
            placeholder="Search events.."
            prefix={<SearchOutlined className="search-prefix-icon" />}
            value={searchTerm}
            onChange={handleSearchChange}
            className="search-input"
            allowClear
          />
        </Col>
        <Col flex="0 0 auto">
          <Space size={12}>
            <Select
              defaultValue="all_time"
              className="filter-select"
              variant="outlined"
            >
              <Option value="all_time">All Time</Option>
              <Option value="7_days">Last 7 Days</Option>
              <Option value="1_month">Last 1 Month</Option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                fetchForms(1, pagination.pageSize, searchTerm, activeTab, val);
              }}
              className="filter-select"
              variant="outlined"
            >
              <Option value="all_status">Status (All)</Option>
              <Option value="published">Published</Option>
              <Option value="draft">Draft</Option>
              <Option value="archived">Archived</Option>
            </Select>
          </Space>
        </Col>
      </Row>

      {/* Forms Table */}
      <Card
        bordered={false}
        className="forms-table-container"
      >
        <Table
          columns={columns}
          dataSource={forms}
          loading={loading}
          rowKey={(record) => record.formId || record.key || record.id}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100", "200", "300", "500", "1000"],
            showTotal: (totalDocs, range) =>
              `${range[0]}-${range[1]} of ${totalDocs} items`,
          }}
          onChange={(newPagination) =>
            fetchForms(
              newPagination.current,
              newPagination.pageSize,
              searchTerm,
              activeTab,
              statusFilter
            )
          }
        />
      </Card>
    </div>
  );
};

export default GlobalFormManagement;