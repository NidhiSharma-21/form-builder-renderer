import React, { useState, useEffect, useCallback } from "react";
import {
  Table,
  Button,
  Input,
  Typography,
  Space,
  Tooltip,
  Breadcrumb,
  Popconfirm,
  Select,
  Drawer,
  Form,
  message,
} from "antd";
import {
  SearchOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import fetchData from "../utilities/commonUtilities";
import { urlsForms } from "../constants/urlsForms";
import { extractFormRecord } from "./builder/formBuilderUtils";
import ApplicationStatusDropdown from "./common/ApplicationStatusDropdown";
import "../styles/GlobalForms.scss";
import "../styles/JuryManagement.scss";


const { Title } = Typography;
const { Option } = Select;

// SUBMISSION_STATUSES Enum definition matching eventConstants.js
export const SUBMISSION_STATUSES = Object.freeze({
  DRAFT: "Draft",
  APPLIED: "Applied",
  UNDER_REVIEW: "Under Review",
  SHORTLISTED: "Shortlisted",
  REJECTED: "Rejected",
  WINNER: "Winner",
  RUNNER_UP: "Runner Up",
});

// Normalizes any status representation (string, object, mixed casing) into a valid SUBMISSION_STATUSES key
const normalizeStatusKey = (raw) => {
  if (!raw) return "APPLIED";
  const str = getCleanStatusString(raw).trim();
  if (!str || str === "-") return "APPLIED";
  const upper = str.toUpperCase().replace(/\s+/g, "_");
  if (SUBMISSION_STATUSES[upper]) return upper;
  if (upper === "APPROVED" || upper === "SUBMITTED") return "APPLIED";
  if (upper === "IN_REVIEW" || upper === "REVIEWED" || upper === "PENDING") return "UNDER_REVIEW";
  if (upper === "SELECTED") return "SHORTLISTED";
  if (upper === "RUNNER-UP") return "RUNNER_UP";
  if (upper === "WAITLIST" || upper === "WAITLISTED" || upper === "WAITING_LIST" || upper === "WAITING") {
    return "WAITLIST";
  }
  const found = Object.entries(SUBMISSION_STATUSES).find(
    ([k, v]) => v.toLowerCase() === str.toLowerCase()
  );
  if (found) return found[0];
  return "APPLIED";
};

// Safely extracts a string from potential object representations of status/applicationStage
const getCleanStatusString = (raw, defaultVal = "Submitted") => {
  if (!raw) return defaultVal;
  if (typeof raw === "string") return raw;
  if (typeof raw === "object") {
    if (typeof raw.status === "string" && raw.status) return raw.status;
    if (typeof raw.name === "string" && raw.name) return raw.name;
    if (typeof raw.stage === "string" && raw.stage) return raw.stage;
    if (typeof raw.title === "string" && raw.title) return raw.title;
  }
  return defaultVal;
};

// Bridges the shared lifecycle dropdown into Ant Design Form's value/onChange contract.
const DrawerStatusField = ({ value, onChange, record }) => (
  <ApplicationStatusDropdown
    status={value ? String(value).toLowerCase() : undefined}
    record={record}
    onStatusChange={(newStatus) => onChange?.(String(newStatus).toUpperCase())}
  />
);

const GlobalFormDetailsPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [messageApi, contextHolder] = message.useMessage();

  const [formDetails, setFormDetails] = useState(null);
  const formId = id || formDetails?.formId;
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all_status");
  const [isBlindReview, setIsBlindReview] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const isSuperAdminUser = true;
  const isManagerOrCurator = true;
  const isJury = false;
  const isPrivileged = true;

  // Only jury users have details masked during blind review
  const shouldMask = Boolean(isBlindReview) && isJury && !isPrivileged;

  const [selectedApplicant, setSelectedApplicant] = useState(null);
  const [editDrawerVisible, setEditDrawerVisible] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [form] = Form.useForm();

  const handleUpdateSubmissionStatus = async (record, newStatusKey) => {
    const submissionId = record.submissionId || record.applicationId || record.id || record.key;
    if (!submissionId) {
      messageApi.error("Submission ID not found");
      return;
    }

    setUpdatingStatusId(submissionId);
    try {
      const res = await fetchData({
        method: "POST",
        endpoint: urlsForms.updateSubmission,
        data: {
          submissionId,
          status: newStatusKey,
          note: `Status updated to ${SUBMISSION_STATUSES[newStatusKey] || newStatusKey} by admin`,
        },
      });

      if (
        res?.response?.success === 1 ||
        res?.response?.success ||
        res?.success ||
        res?.response?.data?.result ||
        res?.data?.result ||
        res?.response?.data?.message === "Submission status updated"
      ) {
        messageApi.success(`Status updated to ${SUBMISSION_STATUSES[newStatusKey] || newStatusKey}`);
        setApplicants((prev) =>
          prev.map((item) => {
            const currentSubId = item.submissionId || item.applicationId || item.id || item.key;
            if (currentSubId === submissionId) {
              return {
                ...item,
                status: newStatusKey,
                applicationStage: {
                  ...(typeof item.applicationStage === "object" ? item.applicationStage : {}),
                  status: newStatusKey,
                },
              };
            }
            return item;
          })
        );
      } else {
        const errMsg = res?.error?.message || res?.message || "Failed to update submission status";
        messageApi.error(errMsg);
      }
    } catch (err) {
      console.error("Error updating submission status:", err);
      messageApi.error(err?.response?.data?.error?.message || err?.message || "Failed to update submission status");
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const fetchFormDetails = useCallback(async () => {
    if (!id) return;
    try {
      let fetchedForm = null;

      // Fetch Form via POST /api/serve/platform/forms (Primary by formId, fallback by list)
      try {
        const res = await fetchData({
          method: "POST",
          endpoint: urlsForms.serveForm,
          data: {
            formId: id,
          },
        });
        fetchedForm = extractFormRecord(res, id);
      } catch (err) {
        console.warn("POST /api/serve/platform/forms by formId fetch failed:", err);
      }

      if (!fetchedForm) {
        try {
          const listRes = await fetchData({
            method: "POST",
            endpoint: urlsForms.serveForm,
            data: {
              limit: 100,
              offset: 0,
            },
          });
          fetchedForm = extractFormRecord(listRes, id);
        } catch (listErr) {
          console.warn("POST /api/serve/platform/forms list fallback failed:", listErr);
        }
      }

      if (fetchedForm) {
        // Fallback: If registrationConfig is missing, fetch it directly
        if (!fetchedForm.registrationConfig) {
          try {
            const regRes = await fetchData({
              method: "POST",
              endpoint: urlsForms.serveRegistrationConfig,
              data: { formId: id },
            });
            const regConfig =
              regRes?.response?.data?.result ||
              regRes?.data?.result ||
              regRes?.response?.data ||
              regRes?.data;
            if (regConfig && typeof regConfig === "object" && (regConfig.registrationConfigId || regConfig.configuration)) {
              fetchedForm.registrationConfig = regConfig;
            }
          } catch (regErr) {
            console.warn("Registration config lookup fallback failed:", regErr);
          }
        }

        const rawEventId =
          (typeof fetchedForm.relationships?.eventId === "object" && fetchedForm.relationships?.eventId !== null
            ? fetchedForm.relationships.eventId.eventId || fetchedForm.relationships.eventId._id || fetchedForm.relationships.eventId.id
            : fetchedForm.relationships?.eventId) ||
          fetchedForm.eventId ||
          "";

        const embeddedEventTitle =
          (typeof fetchedForm.relationships?.eventId === "object" && fetchedForm.relationships?.eventId !== null
            ? fetchedForm.relationships.eventId.eventInfo?.title || fetchedForm.relationships.eventId.title || fetchedForm.relationships.eventId.name
            : "") ||
          fetchedForm.event?.title ||
          fetchedForm.event?.name ||
          fetchedForm.eventName ||
          fetchedForm.relationships?.eventName ||
          fetchedForm.eventInfo?.title ||
          fetchedForm.eventTitle ||
          "";

        const formType =
          fetchedForm.formInfo?.formType ||
          fetchedForm.formType ||
          (rawEventId ? "event" : "standalone");

        const isStandalone = formType === "standalone" || !rawEventId || rawEventId === "-";

        let resolvedEventName = null;
        if (!isStandalone) {
          resolvedEventName = (embeddedEventTitle && embeddedEventTitle !== "-") ? embeddedEventTitle : rawEventId;
          if ((!resolvedEventName || resolvedEventName === rawEventId) && rawEventId) {
            try {
              const evRes = await fetchData({
                method: "POST",
                endpoint: urlsForms.serveEvents,
                data: { eventId: rawEventId },
              });
              const evItem =
                evRes?.response?.data?.result ||
                evRes?.data?.result ||
                evRes?.response?.data?.listData?.[0] ||
                evRes?.data?.listData?.[0] ||
                evRes?.response?.data ||
                evRes?.data;
              if (evItem && typeof evItem === "object") {
                resolvedEventName =
                  evItem.eventInfo?.title ||
                  evItem.title ||
                  evItem.name ||
                  rawEventId;
              }
            } catch (evErr) {
              console.warn("Event lookup in details failed:", evErr);
            }
          }
        }

        const rawStartDate =
          fetchedForm.registrationConfig?.configuration?.opensAt ||
          fetchedForm.registrationConfig?.configuration?.schedule?.opensAt ||
          fetchedForm.registrationConfig?.schedule?.opensAt ||
          fetchedForm.registrationConfig?.opensAt ||
          fetchedForm.configuration?.opensAt ||
          fetchedForm.configuration?.schedule?.opensAt ||
          fetchedForm.event?.schedule?.startsAt ||
          fetchedForm.event?.startsAt ||
          fetchedForm.event?.schedule?.startDate ||
          fetchedForm.event?.startDate ||
          fetchedForm.schedule?.opensAt ||
          fetchedForm.metadata?.schedule?.opensAt ||
          fetchedForm.schedule?.startDate ||
          fetchedForm.metadata?.schedule?.startDate ||
          fetchedForm.startDate ||
          fetchedForm.eventStartDate;

        const rawEndDate =
          fetchedForm.registrationConfig?.configuration?.closesAt ||
          fetchedForm.registrationConfig?.configuration?.schedule?.closesAt ||
          fetchedForm.registrationConfig?.configuration?.deadline ||
          fetchedForm.registrationConfig?.schedule?.closesAt ||
          fetchedForm.registrationConfig?.schedule?.deadline ||
          fetchedForm.registrationConfig?.closesAt ||
          fetchedForm.registrationConfig?.deadline ||
          fetchedForm.configuration?.closesAt ||
          fetchedForm.configuration?.schedule?.closesAt ||
          fetchedForm.configuration?.deadline ||
          fetchedForm.event?.schedule?.endsAt ||
          fetchedForm.event?.endsAt ||
          fetchedForm.event?.schedule?.deadline ||
          fetchedForm.event?.schedule?.endDate ||
          fetchedForm.event?.endDate ||
          fetchedForm.schedule?.deadline ||
          fetchedForm.metadata?.schedule?.deadline ||
          fetchedForm.schedule?.closesAt ||
          fetchedForm.metadata?.schedule?.closesAt ||
          fetchedForm.schedule?.endDate ||
          fetchedForm.metadata?.schedule?.endDate ||
          fetchedForm.endDate ||
          fetchedForm.eventEndDate;

        const rawStatus = getCleanStatusString(
          fetchedForm.lifecycle?.status || fetchedForm.lifecycle || fetchedForm.status,
          "draft"
        );

        const normalizedForm = {
          ...fetchedForm,
          title: fetchedForm.title || fetchedForm.formName || "-",
          formName: fetchedForm.title || fetchedForm.formName || "-",
          eventId: rawEventId,
          eventName: resolvedEventName,
          isStandalone,
          formattedStartDate: rawStartDate && dayjs(rawStartDate).isValid()
            ? dayjs(rawStartDate).format("ddd, MMM DD, YYYY")
            : "-",
          formattedEndDate: rawEndDate && dayjs(rawEndDate).isValid()
            ? dayjs(rawEndDate).format("ddd, MMM DD, YYYY")
            : "-",
          rawStartDate,
          rawEndDate,
          status: rawStatus ? rawStatus.toLowerCase().trim() : "draft",
          formType,
        };

        setFormDetails(normalizedForm);

        // Determine if blind review is enabled for this form
        const formEvalStages = fetchedForm.evaluationConfig?.stages || fetchedForm.settings?.evaluationConfig?.stages || [];
        const formHasStageBlind = Array.isArray(formEvalStages) && formEvalStages.some((s) => Boolean(s.isBlindReview));

        let blindActive = Boolean(
          fetchedForm.evaluationConfig?.isBlindReview ||
          fetchedForm.settings?.evaluationConfig?.isBlindReview ||
          formHasStageBlind ||
          fetchedForm.isBlindReview ||
          fetchedForm.settings?.isBlindReview
        );

        if (!blindActive) {
          try {
            const evalRes = await fetchData({
              method: "POST",
              endpoint: urlsForms.getEvaluationConfig,
              data: { formId: id },
            });
            const evalData = evalRes?.response?.data || evalRes?.data;
            if (evalData) {
              const cfg = Array.isArray(evalData) ? evalData[0] : (evalData?.config || evalData?.data || evalData);
              const cfgStageBlind = Array.isArray(cfg?.stages) && cfg.stages.some((s) => Boolean(s.isBlindReview));
              if (cfg?.isBlindReview !== undefined || cfgStageBlind) {
                blindActive = Boolean(cfg?.isBlindReview || cfgStageBlind);
              }
            }
          } catch (evalErr) {
            // Evaluation config may not be dispensed yet
          }
        }
        setIsBlindReview(blindActive);
      }
    } catch (err) {
      console.error("Error loading form details:", err);
    }
  }, [id]);

  const fetchSubmissions = useCallback(async (
    page = pagination.current,
    pageSize = pagination.pageSize,
    search = searchTerm,
    status = statusFilter
  ) => {
    if (!id) return;
    setLoading(true);
    try {
      const offset = (page - 1) * pageSize;
      // filtered by formId only: the backend limits CIC form managers to their own forms, and a
      // cicEventId filter would hide submissions made before the form was linked to another challenge
      const payload = {
        formId: id,
        search: search || undefined,
        status: status && status !== "all_status" ? String(status).toUpperCase() : undefined,
        offset: offset,
        limit: pageSize,
      };

      let fetchedSubs = [];
      let totalDocs = 0;

      try {
        const res = await fetchData({
          method: "POST",
          endpoint: urlsForms.serveSubmissions,
          data: payload,
        });

        const listData = res?.response?.data?.listData || res?.data?.listData || (Array.isArray(res?.data) ? res.data : null);

        if (listData && listData.length > 0) {
          fetchedSubs = listData.map((item, idx) => {
            const submissionId = item.submissionId || item.applicationId || item._id || item.id;
            let resolvedName =
              item.applicantName ||
              item.userDetails?.userName ||
              [item.userDetails?.firstName, item.userDetails?.lastName].filter(Boolean).join(" ").trim();
            let resolvedEmail = item.applicantEmail || item.email || item.userDetails?.email;

            if (Array.isArray(item.formResponses)) {
              let fName = "";
              let lName = "";
              item.formResponses.forEach((r) => {
                const subFields = Array.isArray(r?.formResponses) ? r.formResponses : [r];
                subFields.forEach((f) => {
                  if (f?.id === "applicantName" || f?.id === "fullName") resolvedName = resolvedName || f.value;
                  if (f?.id === "firstName") fName = fName || f.value || "";
                  if (f?.id === "lastName") lName = lName || f.value || "";
                  if (f?.id === "applicantEmail" || f?.type === "email") resolvedEmail = resolvedEmail || f.value;
                });
              });
              if (!resolvedName && (fName || lName)) {
                resolvedName = `${fName} ${lName}`.trim();
              }
            }

            if (!resolvedName || resolvedName === "-") {
              const fallbackName =
                (item.applicantName && !item.applicantName.includes("@") && item.applicantName !== "-")
                  ? item.applicantName
                  : (item.formResponses?.fullName || item.formResponses?.name);
              resolvedName = (fallbackName && !fallbackName.includes("@")) ? fallbackName : "-";
            }

            const rawStatus =
              item.applicationStage?.status ||
              item.status ||
              (typeof item.applicationStage === "string" ? item.applicationStage : "") ||
              "APPLIED";

            return {
              ...item,
              submissionId,
              key: submissionId || `sub_${idx}`,
              id: submissionId,
              applicantName: resolvedName || "-",
              email: resolvedEmail || "-",
              eventName: item.eventName || item.eventTitle || formDetails?.eventName || "-",
              submittedAt: item.createdAt
                ? dayjs(item.createdAt).format("ddd, MMM DD, YYYY HH:mm")
                : "-",
              status: rawStatus,
              applicationStage: {
                ...(typeof item.applicationStage === "object" ? item.applicationStage : {}),
                status: rawStatus,
              },
              formResponses: item.formResponses || {},
            };
          });
          totalDocs = res?.response?.data?.total?.[0]?.totalDocs || res?.data?.total?.[0]?.totalDocs || res?.totalDocs || fetchedSubs.length;
        }
      } catch (subErr) {
        console.warn("Submissions API error:", subErr);
      }

      setApplicants(fetchedSubs);
      setPagination((prev) => ({
        ...prev,
        current: page,
        pageSize: pageSize,
        total: totalDocs,
      }));
    } catch (err) {
      console.error("Error fetching submissions:", err);
      messageApi.error("Error loading submissions");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, formDetails, searchTerm, statusFilter]);

  useEffect(() => {
    fetchFormDetails();
  }, [fetchFormDetails]);

  useEffect(() => {
    fetchSubmissions(1, pagination.pageSize, searchTerm, statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchSubmissions, statusFilter]);

  const filteredApplicants = applicants.filter((item) => {
    const matchesSearch = shouldMask
      ? (item.eventName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.id || item.submissionId || item.key || "").toLowerCase().includes(searchTerm.toLowerCase())
      : (item.applicantName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.email || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.eventName || "").toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "all_status" || !statusFilter
        ? true
        : normalizeStatusKey(item.status || item.applicationStage?.status) === statusFilter.toUpperCase() ||
          (item.status || "").toLowerCase().includes(statusFilter.toLowerCase());

    return matchesSearch && matchesStatus;
  });

  const handleEdit = (record) => {
    setSelectedApplicant(record);
    setEditDrawerVisible(true);
    const rawStatus =
      record.status && record.status !== "-"
        ? record.status
        : (record.applicationStage?.status || record.status);
    const currentKey = normalizeStatusKey(rawStatus);
    setTimeout(() => {
      form.setFieldsValue({
        applicantName: record.applicantName || record.name || "",
        email: record.email || "",
        eventName: record.eventName || formDetails?.eventName || "",
        status: currentKey,
      });
    }, 50);
  };

  const handleUpdateSubmission = async (values) => {
    try {
      const submissionId =
        selectedApplicant?.submissionId ||
        selectedApplicant?.id ||
        selectedApplicant?.key;

      let updatedViaCuration = false;

      // Use Case 12: Curation Decision on Submission (POST /api/update/platform/forms/submission)
      if (submissionId) {
        try {
          await fetchData({
            method: "POST",
            endpoint: urlsForms.curationDecision || urlsForms.updateSubmission,
            data: {
              submissionId,
              status: values.status,
              note: values.note || `Status updated to ${values.status}`,
            },
          });
          updatedViaCuration = true;
        } catch (curationErr) {
          console.warn("Curation decision update failed, trying fallback:", curationErr);
        }
      }

      if (!updatedViaCuration) {
        const payload = {
          formId: id,
          applicantEmail: values.email || selectedApplicant?.email,
          formResponses: {
            ...(selectedApplicant?.formResponses || {}),
            fullName: values.applicantName,
          },
          status: values.status,
        };

        await fetchData({
          method: "POST",
          endpoint: urlsForms.submitResponse,
          data: payload,
        });
      }

      messageApi.success("Submission updated successfully");
      setEditDrawerVisible(false);
      fetchSubmissions(pagination.current, pagination.pageSize, searchTerm, statusFilter);
    } catch (err) {
      console.warn("API update failed, updating locally:", err);
      setApplicants((prev) =>
        prev.map((item) =>
          (item.key === selectedApplicant?.key || item.id === selectedApplicant?.id)
            ? { ...item, ...values }
            : item
        )
      );
      messageApi.success("Submission updated successfully");
      setEditDrawerVisible(false);
    }
  };

  const handleExportResponses = () => {
    const listToExport =
      selectedRowKeys.length > 0
        ? filteredApplicants.filter((item) =>
            selectedRowKeys.includes(item.key || item.applicantId || item.id)
          )
        : filteredApplicants;

    if (!listToExport || listToExport.length === 0) {
      messageApi.warning("No responses available to export.");
      return;
    }

    const exportData = listToExport.map((item, index) => {
      const appId = item.applicantId || item.submissionId || item.id || item._id || (index + 1);
      return {
        "S.No": index + 1,
        [shouldMask ? "Applicant ID" : "Applicant Name"]: shouldMask
          ? appId
          : (item.applicantName || "--"),
        "Email": shouldMask
          ? "Hidden (Blind Review)"
          : (item.email || "--"),
        "Event Name": item.eventName || formDetails?.eventName || "--",
        "Submitted At": item.submittedAt || "--",
        "Status": SUBMISSION_STATUSES[normalizeStatusKey(item.status || item.applicationStage?.status)] || item.status || "--",
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const colWidths = [
      { wch: 8 },
      { wch: 25 },
      { wch: 30 },
      { wch: 25 },
      { wch: 22 },
      { wch: 15 },
    ];
    worksheet["!cols"] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Form Responses");

    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });

    const blob = new Blob([excelBuffer], {
      type: "application/octet-stream",
    });

    const formNameClean = (
      formDetails?.formName ||
      formDetails?.title ||
      "Form"
    ).replace(/[^a-zA-Z0-9_-]/g, "_");

    saveAs(blob, `${formNameClean}_Responses.xlsx`);
    messageApi.success(
      `Exported ${exportData.length} response${
        exportData.length > 1 ? "s" : ""
      } successfully`
    );
  };

  const columns = [
    {
      title: shouldMask ? "APPLICANT ID" : "APPLICANT NAME",
      dataIndex: "applicantName",
      key: "applicantName",
      width: "22%",
      render: (text, record) => {
        const applicantIdVal = record?.applicantId || record?.submissionId || record?.id || record?._id;
        return (
          <span className="table-applicant-name">
            {shouldMask ? (
              <span style={{ fontWeight: 500, color: "#1e293b" }}>
                {applicantIdVal || "-"}
              </span>
            ) : (
              text || applicantIdVal || "-"
            )}
          </span>
        );
      },
    },
    {
      title: "EMAIL",
      dataIndex: "email",
      key: "email",
      width: "22%",
      render: (text) => (
        <span className="table-cell-text">
          {shouldMask ? (
            <span style={{ color: "#64748b", fontStyle: "italic" }}>
              Hidden (Blind Review)
            </span>
          ) : (
            text
          )}
        </span>
      ),
    },
    {
      title: "EVENT NAME",
      dataIndex: "eventName",
      key: "eventName",
      width: "18%",
      render: (text, record) => {
        const actualEventName =
          (text && text !== "-" && text !== "--" ? text : null) ||
          record?.eventTitle ||
          record?.eventName ||
          record?.event?.title ||
          record?.event?.name ||
          (!formDetails?.isStandalone && formDetails?.eventName && formDetails?.eventName !== "-" ? formDetails.eventName : null);

        if (actualEventName) {
          return <span className="table-cell-text">{actualEventName}</span>;
        }

        return (
          <span style={{ fontStyle: "italic", color: "#64748b", fontSize: 13, fontWeight: 400 }}>
            This form has no event attached (Independent form)
          </span>
        );
      },
    },
    {
      title: "SUBMITTED AT",
      dataIndex: "submittedAt",
      key: "submittedAt",
      width: "16%",
      render: (text) => <span className="table-cell-text">{text}</span>,
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: "16%",
      render: (status, record) => {
        const rawStatus =
          record.status && record.status !== "-"
            ? record.status
            : (record.applicationStage?.status || status);
        const currentKey = normalizeStatusKey(rawStatus);
        const submissionId = record.submissionId || record.applicationId || record.id || record.key;
        const isUpdating = updatingStatusId === submissionId;

        return (
          <div onClick={(e) => e.stopPropagation()} style={{ minWidth: 150 }}>
            <ApplicationStatusDropdown
              status={currentKey.toLowerCase()}
              record={record}
              disabled={isUpdating}
              onStatusChange={(newStatus) =>
                handleUpdateSubmissionStatus(record, String(newStatus).toUpperCase())
              }
            />
          </div>
        );
      },
    },
    {
      title: "ACTION",
      key: "action",
      width: "10%",
      render: (_, record) => (
        <Space size="middle">
          <Tooltip title="View Response">
            <Button
              type="link"
              icon={<EyeOutlined />}
              onClick={() => {
                navigate(`/forms/response/${id || record.formId}/${record.id || record.key}`, {
                  state: {
                    eventName: record.eventName && record.eventName !== "-" ? record.eventName : (formDetails?.eventName || ""),
                    formName: formDetails?.formName || record.formName || "",
                    formDetails,
                  },
                });
              }}
              className="action-icon-btn"
            />
          </Tooltip>
          <Tooltip title="Edit Response">
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
              className="action-icon-btn"
            />
          </Tooltip>
          <Tooltip title="Delete Response">
            <Popconfirm
              title="Delete Response"
              description="Are you sure you want to delete this response?"
              onConfirm={() => {
                setApplicants((prev) => prev.filter((a) => a.key !== record.key));
              }}
              okText="Yes, Delete"
              cancelText="Cancel"
              placement="topLeft"
            >
              <Button
                type="link"
                danger
                icon={<DeleteOutlined />}
                className="action-icon-btn"
              />
            </Popconfirm>
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div className="global-forms-page-container global-form-details">
      {contextHolder}
      {/* Top Breadcrumb */}
      <div className="breadcrumb-nav">
        <Breadcrumb
          items={[
            {
              title: (
                <span
                  onClick={() => navigate("/forms")}
                  className="breadcrumb-link"
                >
                  Forms
                </span>
              ),
            },
            {
              title: (
                <span className="breadcrumb-current">
                  {formDetails?.formName || formDetails?.title || "Form Details"}
                </span>
              ),
            },
          ]}
        />
      </div>

      {/* Form Details Card */}
      <div className="form-details-card">
        <Title level={4} className="card-title">
          Form Details
        </Title>

        <div className="form-details-grid">
          <div>
            <div className="detail-label">FORM NAME</div>
            <div className="detail-value">
              {formDetails?.formName || formDetails?.title || "--"}
            </div>
          </div>

          <div>
            <div className="detail-label">EVENT NAME</div>
            <div className="detail-value">
              {formDetails?.isStandalone || !formDetails?.eventName || formDetails?.eventName === "-" ? (
                <span style={{ fontStyle: "italic", color: "#64748b", fontWeight: 400 }}>
                  This form has no event attached (Independent form)
                </span>
              ) : (
                formDetails.eventName
              )}
            </div>
          </div>

          <div>
            <div className="detail-label">REG. START</div>
            <div className="detail-value">
              {(() => {
                if (
                  formDetails?.formattedStartDate &&
                  formDetails?.formattedStartDate !== "-"
                ) {
                  return formDetails.formattedStartDate;
                }
                const raw =
                  formDetails?.rawStartDate ||
                  formDetails?.registrationConfig?.configuration?.opensAt ||
                  formDetails?.registrationConfig?.opensAt ||
                  formDetails?.schedule?.opensAt ||
                  formDetails?.schedule?.startDate ||
                  formDetails?.startDate;
                if (raw && dayjs(raw).isValid()) {
                  return dayjs(raw).format("ddd, MMM DD, YYYY");
                }
                return (
                  <span
                    onClick={() => {
                      if (formDetails) {
                        sessionStorage.setItem("edit_form_data", JSON.stringify(formDetails));
                      }
                      navigate(`/forms/settings/${formId || formDetails?.formId}`, {
                        state: { formData: formDetails },
                      });
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      color: "#2563eb",
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ color: "#94a3b8", fontStyle: "italic", fontWeight: 400 }}>Not set</span>
                    <span>· Set start date</span>
                  </span>
                );
              })()}
            </div>
          </div>

          <div>
            <div className="detail-label">REG. END</div>
            <div className="detail-value">
              {(() => {
                if (
                  formDetails?.formattedEndDate &&
                  formDetails?.formattedEndDate !== "-"
                ) {
                  return formDetails.formattedEndDate;
                }
                const raw =
                  formDetails?.rawEndDate ||
                  formDetails?.registrationConfig?.configuration?.closesAt ||
                  formDetails?.registrationConfig?.configuration?.deadline ||
                  formDetails?.registrationConfig?.closesAt ||
                  formDetails?.schedule?.deadline ||
                  formDetails?.schedule?.endDate ||
                  formDetails?.endDate;
                if (raw && dayjs(raw).isValid()) {
                  return dayjs(raw).format("ddd, MMM DD, YYYY");
                }
                return (
                  <span
                    onClick={() => {
                      if (formDetails) {
                        sessionStorage.setItem("edit_form_data", JSON.stringify(formDetails));
                      }
                      navigate(`/forms/settings/${formId || formDetails?.formId}`, {
                        state: { formData: formDetails },
                      });
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      color: "#2563eb",
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ color: "#94a3b8", fontStyle: "italic", fontWeight: 400 }}>Not set</span>
                    <span>· Set end date</span>
                  </span>
                );
              })()}
            </div>
          </div>

          <div>
            <div className="detail-label">STATUS</div>
            <div className="detail-value">
              {(() => {
                const s = getCleanStatusString(
                  formDetails?.status || formDetails?.lifecycle?.status,
                  "Published"
                );
                const clean = s.toLowerCase().trim();
                return clean === "published"
                  ? "Published"
                  : clean === "draft"
                  ? "Draft"
                  : clean
                  ? clean.charAt(0).toUpperCase() + clean.slice(1)
                  : "--";
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Form Responses Section Header */}
      <div className="responses-header">
        <div className="responses-title-wrapper">
          <span className="responses-title">
            Form Responses
          </span>
          <span className="responses-total-tag">
            {pagination.total} TOTAL
          </span>
        </div>

        <div className="responses-filters">
          <Input
            placeholder="Search applicants.."
            prefix={<SearchOutlined className="search-icon" />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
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
              fetchSubmissions(1, pagination.pageSize, searchTerm, val);
            }}
            className="filter-select"
            variant="outlined"
          >
            <Option value="all_status">Status (All)</Option>
            {Object.entries(SUBMISSION_STATUSES).map(([key, label]) => (
              <Option key={key} value={key.toLowerCase()}>{label}</Option>
            ))}
          </Select>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={handleExportResponses}
            className="export-responses-btn"
          >
            Export Responses
          </Button>
        </div>
      </div>

      {/* Form Responses Table Container */}
      <div className="forms-table-container">
        <Table
          loading={loading}
          columns={columns}
          dataSource={filteredApplicants}
          rowKey={(record) => record.key || record.applicantId || record.id}
          rowSelection={{
            type: "checkbox",
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100", "200", "300", "500", "1000"],
            showTotal: (totalDocs, range) =>
              `${range[0]}-${range[1]} of ${totalDocs} items`,
          }}
          onChange={(newPag) => {
            fetchSubmissions(newPag.current, newPag.pageSize, searchTerm, statusFilter);
          }}
          className="forms-table"
        />
      </div>

      {/* Edit Submission Drawer Sheet */}
      <Drawer
        title={
          <div className="drawer-title-wrapper">
            <div className="drawer-title">Edit Submission</div>
            <div className="drawer-subtitle">
              Update applicant response details and review status
            </div>
          </div>
        }
        placement="right"
        width={500}
        onClose={() => setEditDrawerVisible(false)}
        open={editDrawerVisible}
        className="jury-drawer"
        forceRender
        footer={
          <div className="drawer-footer">
            <Button onClick={() => setEditDrawerVisible(false)}>Cancel</Button>
            <Button
              type="primary"
              className="submit-btn"
              onClick={() => form.submit()}
            >
              Save Changes
            </Button>
          </div>
        }
      >
        <Form form={form} layout="vertical" onFinish={handleUpdateSubmission}>
          {!shouldMask && (
            <>
              <Form.Item
                label="Applicant Name"
                name="applicantName"
                rules={[{ required: true, message: "Please enter applicant name" }]}
              >
                <Input className="input-large" />
              </Form.Item>
              <Form.Item
                label="Email Address"
                name="email"
                rules={[
                  { required: true, message: "Please enter email" },
                  { type: "email", message: "Please enter a valid email" },
                ]}
              >
                <Input className="input-large" />
              </Form.Item>
            </>
          )}
          <Form.Item label="Event Name" name="eventName">
            <Input className="input-large" disabled />
          </Form.Item>
          <Form.Item label="Status" name="status">
            <DrawerStatusField record={selectedApplicant} />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
};

export default GlobalFormDetailsPage;
