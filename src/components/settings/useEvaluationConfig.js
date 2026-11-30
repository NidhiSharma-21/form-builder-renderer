import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { message } from "antd";
import fetchData from "../../utilities/commonUtilities";
import { urlsForms } from "../../constants/urlsForms";
import { extractEvalConfigObject } from "../builder/formBuilderUtils";
import { validateEvaluationFields } from "./formSettingsPayloadUtils";
import { normalizeApprovalMechanism } from "./formSettingsUtils";

export const useEvaluationConfig = ({ formId }) => {
  const [isEvaluationEnabled, setIsEvaluationEnabled] = useState(false);
  const [isBlindReview, setIsBlindReview] = useState(false);
  const [minScoresRequired, setMinScoresRequired] = useState(null);
  const [passingScore, setPassingScore] = useState(null);
  const [criteriaList, setCriteriaList] = useState([]);
  const [approvalWorkflow, setApprovalWorkflow] = useState(() => {
    try {
      const draftKey = formId ? `edit_form_draft_${formId}` : "create_form_draft";
      const raw = sessionStorage.getItem(draftKey) || localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const wf =
          parsed?.evaluationConfig?.approvalMechanism ||
          parsed?.evaluationConfig?.metadata?.approvalMechanism ||
          parsed?.approvalMechanism ||
          parsed?.evaluationConfig?.metadata?.approvalWorkflow ||
          parsed?.evaluationConfig?.metadata?.approval_workflow ||
          parsed?.metadata?.approvalWorkflow ||
          parsed?.metadata?.approval_workflow ||
          parsed?.evaluationConfig?.approvalWorkflow ||
          parsed?.evaluationConfig?.approval_workflow ||
          parsed?.approvalWorkflow;
        if (wf) return normalizeApprovalMechanism(wf) || "manual";
      }
    } catch (e) {}
    return "manual";
  });
  const [enableJuryReviewer, setEnableJuryReviewer] = useState(false);
  const [stagesList, setStagesList] = useState([]);
  const [hasExplicitEvaluationChanges, setHasExplicitEvaluationChanges] = useState(false);

  // Stage Drawer state
  const [stageDrawerVisible, setStageDrawerVisible] = useState(false);
  const [editingStageIndex, setEditingStageIndex] = useState(null);
  const [stageFormName, setStageFormName] = useState("");
  const [stageFormObjective, setStageFormObjective] = useState("");
  const [stageFormBlindReview, setStageFormBlindReview] = useState(false);
  const [stageFormCriteria, setStageFormCriteria] = useState([]);

  // Criteria Modal state
  const [criteriaModalVisible, setCriteriaModalVisible] = useState(false);
  const [activeCriteriaStageIndex, setActiveCriteriaStageIndex] = useState(null);

  const [existingEvaluationConfigId, setExistingEvaluationConfigId] = useState(() => {
    try {
      const draftKey = formId ? `edit_form_draft_${formId}` : "create_form_draft";
      const raw = sessionStorage.getItem(draftKey) || localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const evalId =
          parsed?.evaluationConfig?.evaluationConfigId ||
          parsed?.evaluationConfig?._id ||
          parsed?.evaluationConfig?.id ||
          parsed?.evaluationConfigId;
        if (evalId) return evalId;
      }
    } catch (e) {}
    return "";
  });
  const [updatingEvaluation, setUpdatingEvaluation] = useState(false);
  const [deletingEvaluation, setDeletingEvaluation] = useState(false);
  const savedEvaluationBaselineRef = useRef(null);
  const [savedBaselineVersion, setSavedBaselineVersion] = useState(0);

  const hasEvaluationConfig = Boolean(existingEvaluationConfigId);

  const stageDrawerStorageKey = useMemo(() => {
    return formId ? `stage_drawer_draft_${formId}` : "stage_drawer_draft_new";
  }, [formId]);

  // Restore stage drawer on refresh if it was open
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(stageDrawerStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.isOpen) {
          setStageDrawerVisible(true);
          setEditingStageIndex(parsed.editingStageIndex ?? null);
          setStageFormName(parsed.stageFormName || "");
          setStageFormObjective(parsed.stageFormObjective || "");
          setStageFormBlindReview(Boolean(parsed.stageFormBlindReview));
          setStageFormCriteria(Array.isArray(parsed.stageFormCriteria) ? parsed.stageFormCriteria : []);
        }
      }
    } catch (err) {
      console.warn("Failed to restore stage drawer draft:", err);
    }
  }, [stageDrawerStorageKey]);

  // Persist stage drawer state into sessionStorage when open
  useEffect(() => {
    if (stageDrawerVisible) {
      try {
        const payload = {
          isOpen: true,
          editingStageIndex,
          stageFormName,
          stageFormObjective,
          stageFormBlindReview,
          stageFormCriteria,
        };
        sessionStorage.setItem(stageDrawerStorageKey, JSON.stringify(payload));
      } catch (err) {
        console.warn("Failed to save stage drawer draft:", err);
      }
    }
  }, [
    stageDrawerVisible,
    editingStageIndex,
    stageFormName,
    stageFormObjective,
    stageFormBlindReview,
    stageFormCriteria,
    stageDrawerStorageKey,
  ]);

  // Populate evaluation config into state
  const populateEvaluationConfig = useCallback((evalResData) => {
    if (!evalResData || typeof evalResData !== "object") return;
    const actualEval = extractEvalConfigObject(evalResData) || evalResData;

    const evalId =
      actualEval.evaluationConfigId ||
      actualEval._id ||
      actualEval.id ||
      actualEval.evaluationConfig?.evaluationConfigId ||
      actualEval.evaluationConfig?._id ||
      actualEval.evaluationConfig?.id ||
      evalResData?.evaluationConfigId ||
      evalResData?._id ||
      evalResData?.id ||
      evalResData?.evaluationConfig?.evaluationConfigId ||
      evalResData?.evaluationConfig?._id ||
      evalResData?.result?.evaluationConfigId ||
      evalResData?.result?._id ||
      evalResData?.result?.evaluationConfig?.evaluationConfigId ||
      evalResData?.result?.evaluationConfig?._id ||
      evalResData?.data?.evaluationConfigId ||
      evalResData?.data?._id ||
      evalResData?.data?.evaluationConfig?.evaluationConfigId ||
      evalResData?.data?.evaluationConfig?._id ||
      evalResData?.response?.data?.evaluationConfigId ||
      evalResData?.response?.data?._id ||
      evalResData?.response?.data?.evaluationConfig?.evaluationConfigId ||
      "";
    if (evalId) {
      setExistingEvaluationConfigId(evalId);
    }

    setIsEvaluationEnabled(true);

    if (actualEval.isBlindReview !== undefined) {
      setIsBlindReview(Boolean(actualEval.isBlindReview));
    }
    if (actualEval.minScoresRequired !== undefined) {
      setMinScoresRequired(actualEval.minScoresRequired);
    }
    if (actualEval.passingScore !== undefined) {
      setPassingScore(actualEval.passingScore);
    }
    if (Array.isArray(actualEval.criteria) && actualEval.criteria.length > 0) {
      setCriteriaList(
        actualEval.criteria.map((c, idx) => {
          const critLabel = (c.label || c.name || c.title || `Criterion ${idx + 1}`).trim();
          const critKey =
            c.key ||
            critLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") ||
            `crit_${idx + 1}`;
          return {
            criteriaId: c.criteriaId || c._id || c.id || `crit_${idx + 1}`,
            key: critKey,
            label: critLabel,
            name: critLabel,
            weight: c.weight !== undefined ? Number(c.weight) : null,
            maxScore: c.maxScore !== undefined ? Math.max(0, parseInt(c.maxScore, 10) || 100) : 100,
          };
        })
      );
    }
    let rawStages = actualEval.stages;
    if (typeof rawStages === "string") {
      try {
        rawStages = JSON.parse(rawStages);
      } catch (e) {
        rawStages = [];
      }
    }
    const resolvedStages = Array.isArray(rawStages)
      ? rawStages
      : Array.isArray(actualEval.stagesList)
      ? actualEval.stagesList
      : Array.isArray(actualEval.juryReviewStages)
      ? actualEval.juryReviewStages
      : Array.isArray(actualEval.evaluationConfig?.stages)
      ? actualEval.evaluationConfig.stages
      : Array.isArray(evalResData?.stages)
      ? evalResData.stages
      : Array.isArray(evalResData?.data?.stages)
      ? evalResData.data.stages
      : [];
    const hasStages = resolvedStages.length > 0;
    const configuredWorkflow =
      actualEval.approvalMechanism ||
      actualEval.metadata?.approvalMechanism ||
      actualEval.evaluationConfig?.approvalMechanism ||
      actualEval.evaluationConfig?.metadata?.approvalMechanism ||
      evalResData?.approvalMechanism ||
      evalResData?.metadata?.approvalMechanism ||
      actualEval.metadata?.approvalWorkflow ||
      actualEval.metadata?.approval_workflow ||
      actualEval.evaluationConfig?.metadata?.approvalWorkflow ||
      actualEval.evaluationConfig?.metadata?.approval_workflow ||
      evalResData?.metadata?.approvalWorkflow ||
      evalResData?.metadata?.approval_workflow ||
      evalResData?.data?.evaluationConfig?.metadata?.approvalWorkflow ||
      evalResData?.evaluationConfig?.metadata?.approvalWorkflow ||
      actualEval.approvalWorkflow ||
      actualEval.approval_workflow ||
      actualEval.workflow ||
      actualEval.evaluationConfig?.approvalWorkflow ||
      actualEval.evaluationConfig?.approval_workflow ||
      evalResData?.approvalWorkflow ||
      evalResData?.approval_workflow ||
      evalResData?.evaluationConfig?.approvalWorkflow ||
      evalResData?.evaluationConfig?.approval_workflow;
    const normalizedWorkflow = normalizeApprovalMechanism(configuredWorkflow);
    const resolvedWorkflow = normalizedWorkflow || (
      hasStages
        ? "manual"
        : normalizeApprovalMechanism(approvalWorkflow) || "manual"
    );
    setApprovalWorkflow(resolvedWorkflow);

    if (actualEval.enableJuryReviewer !== undefined) {
      setEnableJuryReviewer(Boolean(actualEval.enableJuryReviewer));
    } else if (hasStages) {
      setEnableJuryReviewer(true);
    } else {
      setEnableJuryReviewer(false);
    }

    let finalStages = [];
    if (hasStages) {
      finalStages = resolvedStages.map((stg, idx) => {
        const stageLabel = (stg.label || stg.name || `Stage ${idx + 1}`).trim();
        const stageCode =
          stg.stage ||
          (stg.label || stg.name || "").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "") ||
          `ROUND_${idx + 1}`;
        let rawCriteria = stg.criteria;
        if (typeof rawCriteria === "string") {
          try {
            rawCriteria = JSON.parse(rawCriteria);
          } catch (e) {
            rawCriteria = [];
          }
        }
        const criteriaListMapped = Array.isArray(rawCriteria)
          ? rawCriteria.map((c, cIdx) => {
              const cLabel = (c.label || c.name || `Criterion ${cIdx + 1}`).trim();
              const cKey =
                c.key ||
                cLabel.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") ||
                `crit_${cIdx + 1}`;
              return {
                criteriaId: c.criteriaId || c._id || c.id || `crit_${Date.now()}_${cIdx}`,
                key: cKey,
                label: cLabel,
                name: cLabel,
                weight: c.weight !== undefined && c.weight !== null ? Number(c.weight) : 1,
                maxScore: c.maxScore !== undefined && c.maxScore !== null ? Math.max(0, parseInt(c.maxScore, 10)) : 100,
                description: c.description || "",
              };
            })
          : [];
        return {
          ...stg,
          stageId: stg.stageId || stg._id || stg.id || `stage_${idx + 1}`,
          stageIndex: stg.stageIndex || idx + 1,
          stage: stageCode,
          label: stageLabel,
          name: stageLabel,
          objective: stg.objective || stg.description || "",
          description: stg.description || stg.objective || "",
          isEnabled: stg.isEnabled !== undefined ? Boolean(stg.isEnabled) : true,
          isBlindReview: Boolean(stg.isBlindReview),
          criteria: criteriaListMapped,
        };
      });
    }
    setStagesList(finalStages);
    try {
      const baselineSnapshot = {
        isEvaluationEnabled: true,
        approvalWorkflow: normalizeApprovalMechanism(resolvedWorkflow) || "manual",
        enableJuryReviewer: actualEval.enableJuryReviewer !== undefined
          ? Boolean(actualEval.enableJuryReviewer)
          : hasStages,
        stages: (hasStages ? finalStages : []).map((s, idx) => {
          const stageCode =
            s.stage ||
            (s.label || s.name || "").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "") ||
            `ROUND_${idx + 1}`;
          const stageLabel = (s.label || s.name || `Stage ${idx + 1}`).trim();
          const stageDesc = s.description || s.objective || "";
          return {
            ...(s.stageId ? { stageId: s.stageId } : {}),
            stage: stageCode,
            label: stageLabel,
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
                key: critKey,
                label: critLabel,
                weight: c.weight !== undefined && c.weight !== null ? Number(c.weight) : 1,
                maxScore: c.maxScore !== undefined && c.maxScore !== null ? Math.max(0, parseInt(c.maxScore, 10)) : 100,
                description: c.description || "",
              };
            }),
          };
        }),
      };

      savedEvaluationBaselineRef.current = JSON.stringify(baselineSnapshot);
      setSavedBaselineVersion((v) => v + 1);
      setHasExplicitEvaluationChanges(false);
    } catch (e) {
      console.warn("Failed to set savedEvaluationBaselineRef:", e);
    }
  }, []);

  // Generates normalized comparable object for evaluation configuration state
  const getEvaluationComparableSnapshot = useCallback(() => {
    if (!isEvaluationEnabled) return null;
    return {
      isEvaluationEnabled: Boolean(isEvaluationEnabled),
      approvalWorkflow: approvalWorkflow || "",
      enableJuryReviewer: Boolean(enableJuryReviewer),
      stages: (stagesList || []).map((s, idx) => {
        const stageCode =
          s.stage ||
          (s.label || s.name || "").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "") ||
          `ROUND_${idx + 1}`;
        const stageLabel = (s.label || s.name || `Stage ${idx + 1}`).trim();
        const stageDesc = s.description || s.objective || "";
        return {
          ...(s.stageId ? { stageId: s.stageId } : {}),
          stage: stageCode,
          label: stageLabel,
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
              key: critKey,
              label: critLabel,
              weight: c.weight !== undefined && c.weight !== null ? Number(c.weight) : 1,
              maxScore: c.maxScore !== undefined && c.maxScore !== null ? Math.max(0, parseInt(c.maxScore, 10)) : 100,
              description: c.description || "",
            };
          }),
        };
      }),
    };
  }, [
    isEvaluationEnabled,
    approvalWorkflow,
    enableJuryReviewer,
    stagesList,
  ]);

  const initEvaluationBaseline = useCallback(() => {
    savedEvaluationBaselineRef.current = JSON.stringify(getEvaluationComparableSnapshot());
    setSavedBaselineVersion((v) => v + 1);
  }, [getEvaluationComparableSnapshot]);

  // Track if Evaluation settings have changed compared to saved baseline
  const hasEvaluationChanged = useMemo(() => {
    if (!formId || !isEvaluationEnabled) return false;
    // If no evaluation configuration has been saved yet in the backend, any active config is ready to save
    if (!hasEvaluationConfig) {
      return Boolean(approvalWorkflow || (stagesList && stagesList.length > 0) || enableJuryReviewer);
    }
    if (hasExplicitEvaluationChanges) return true;
    if (!savedEvaluationBaselineRef.current || savedBaselineVersion < 0) return false;
    const current = getEvaluationComparableSnapshot();
    const currentJson = current ? JSON.stringify(current) : null;
    return currentJson !== savedEvaluationBaselineRef.current;
  }, [
    formId,
    isEvaluationEnabled,
    hasEvaluationConfig,
    hasExplicitEvaluationChanges,
    approvalWorkflow,
    stagesList,
    enableJuryReviewer,
    getEvaluationComparableSnapshot,
    savedBaselineVersion,
  ]);

  // Validate Evaluation: If Jury Reviewer is enabled, at least one stage is mandatory
  const isStageRequiredValid = useMemo(() => {
    if (!enableJuryReviewer) return true;
    return Boolean(stagesList && stagesList.length > 0);
  }, [enableJuryReviewer, stagesList]);

  const validateEvaluation = useCallback(() => {
    return validateEvaluationFields({
      isEvaluationEnabled,
      enableJuryReviewer,
      stagesList,
    });
  }, [isEvaluationEnabled, enableJuryReviewer, stagesList]);

  // Stage Handlers
  const handleOpenAddStage = () => {
    setEnableJuryReviewer(true);
    setEditingStageIndex(null);
    setStageFormName("");
    setStageFormObjective("");
    setStageFormBlindReview(false);
    setStageFormCriteria([]);
    setStageDrawerVisible(true);
  };

  const handleEditStage = (idx) => {
    setEditingStageIndex(idx);
    const stg = stagesList[idx];
    if (stg) {
      setStageFormName(stg.label || stg.name || "");
      setStageFormObjective(stg.objective || "");
      setStageFormBlindReview(Boolean(stg.isBlindReview));
      setStageFormCriteria(
        (stg.criteria || []).map((c, cIdx) => ({
          criteriaId: c.criteriaId || `crit_${Date.now()}_${cIdx}`,
          name: c.name || c.label || "",
          weight: c.weight !== undefined && c.weight !== null ? Number(c.weight) : null,
          maxScore: c.maxScore !== undefined && c.maxScore !== null ? Number(c.maxScore) : 100,
          description: c.description || "",
        }))
      );
    }
    setStageDrawerVisible(true);
  };

  const handleAddCriterionToStageDrawer = () => {
    setStageFormCriteria((prev) => [
      ...prev,
      {
        criteriaId: `crit_${Date.now()}`,
        name: "",
        weight: null,
        maxScore: 100,
        description: "",
      },
    ]);
  };

  const handleUpdateStageDrawerCriterion = (cIdx, field, value) => {
    setStageFormCriteria((prev) => {
      const updated = [...prev];
      updated[cIdx] = { ...updated[cIdx], [field]: value };
      return updated;
    });
  };

  const handleDeleteStageDrawerCriterion = (cIdx) => {
    setStageFormCriteria((prev) => prev.filter((_, i) => i !== cIdx));
  };

  const handleCloseStageDrawer = () => {
    setStageDrawerVisible(false);
    setEditingStageIndex(null);
    try {
      sessionStorage.removeItem(stageDrawerStorageKey);
    } catch {
      // ignore
    }
  };

  const handleSaveStageFromDrawer = () => {
    if (!stageFormName.trim()) {
      message.error("Please enter a stage name");
      return false;
    }

    if (!stageFormCriteria || stageFormCriteria.length === 0) {
      message.error("Please add at least one scoring criterion for this stage.");
      return false;
    }

    let totalWeight = 0;
    for (let i = 0; i < stageFormCriteria.length; i++) {
      const c = stageFormCriteria[i];
      const critName = (c.name || c.label || "").trim();
      if (!critName) {
        message.error(`Criterion #${i + 1} must have a name.`);
        return false;
      }
      if (c.weight === null || c.weight === undefined || c.weight === "" || isNaN(Number(c.weight))) {
        message.error(`Weight (%) is required for "${critName}".`);
        return false;
      }
      const numWeight = Number(c.weight);
      if (numWeight > 100) {
        message.error(`Weight for "${critName}" cannot exceed 100% (currently ${numWeight}%).`);
        return false;
      }
      if (numWeight < 0) {
        message.error(`Weight for "${critName}" cannot be less than 0%.`);
        return false;
      }
      totalWeight += numWeight;

      if (c.maxScore === null || c.maxScore === undefined || c.maxScore === "" || isNaN(Number(c.maxScore)) || Number(c.maxScore) <= 0) {
        message.error(`Max Score for "${critName}" is required and must be greater than 0.`);
        return false;
      }
    }

    // a stage's criteria weights must add up to exactly 100%
    if (Math.abs(totalWeight - 100) > 0.01) {
      message.error(`Total criteria weight must be exactly 100% (currently ${totalWeight}%).`);
      return false;
    }

    const toUpperSnake = (str) =>
      (str || "")
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

    const cleanedCriteria = (stageFormCriteria || []).map((c, cIdx) => {
      const critName = (c.name || c.label || `Criterion ${cIdx + 1}`).trim();
      return {
        criteriaId: c.criteriaId || `crit_${Date.now()}_${cIdx}`,
        name: critName,
        label: critName,
        weight: Number(c.weight) || 0,
        maxScore: Math.max(0, parseInt(c.maxScore, 10) || 100),
        description: c.description || "",
      };
    });

    setEnableJuryReviewer(true);
    setHasExplicitEvaluationChanges(true);
    if (editingStageIndex !== null && editingStageIndex >= 0) {
      setStagesList((prev) =>
        prev.map((s, i) =>
          i === editingStageIndex
            ? {
                ...s,
                stage: s.stage || toUpperSnake(stageFormName) || `STAGE_${i + 1}`,
                label: stageFormName,
                name: stageFormName,
                isEnabled: s.isEnabled !== undefined ? Boolean(s.isEnabled) : true,
                objective: stageFormObjective,
                description: stageFormObjective,
                isBlindReview: stageFormBlindReview,
                criteria: cleanedCriteria,
              }
            : s
        )
      );
      message.success("Stage updated successfully");
    } else {
      const stageIdx = stagesList.length + 1;
      const stageCode = toUpperSnake(stageFormName) || `STAGE_${stageIdx}`;
      const newStage = {
        stageId: `stage_${Date.now()}`,
        stage: stageCode,
        label: stageFormName,
        name: stageFormName,
        isEnabled: true,
        stageIndex: stageIdx,
        objective: stageFormObjective,
        description: stageFormObjective,
        isBlindReview: stageFormBlindReview,
        criteria: cleanedCriteria,
      };
      setStagesList((prev) => [...prev, newStage]);
      message.success("Stage added successfully");
    }
    try {
      sessionStorage.removeItem(stageDrawerStorageKey);
    } catch {
      // ignore
    }
    handleCloseStageDrawer();
  };

  const handleDeleteStage = (idx) => {
    setHasExplicitEvaluationChanges(true);
    setStagesList((prev) => prev.filter((_, i) => i !== idx));
    message.info("Stage removed");
  };

  const handleOpenCriteriaModal = (idx) => {
    setActiveCriteriaStageIndex(idx);
    setCriteriaModalVisible(true);
  };

  const handleCloseCriteriaModal = () => {
    setCriteriaModalVisible(false);
    setActiveCriteriaStageIndex(null);
  };

  const activeStage = activeCriteriaStageIndex !== null ? stagesList[activeCriteriaStageIndex] : null;

  const handleAddCriterionToActiveStage = () => {
    if (activeCriteriaStageIndex === null) return;
    setHasExplicitEvaluationChanges(true);
    setStagesList((prev) =>
      prev.map((s, idx) => {
        if (idx !== activeCriteriaStageIndex) return s;
        const currentCriteria = s.criteria || [];
        return {
          ...s,
          criteria: [
            ...currentCriteria,
            {
              criteriaId: `crit_${Date.now()}`,
              name: "",
              weight: null,
              maxScore: null,
              description: "",
            },
          ],
        };
      })
    );
  };

  const handleUpdateStageCriterion = (critIdx, field, val) => {
    if (activeCriteriaStageIndex === null) return;
    setHasExplicitEvaluationChanges(true);
    setStagesList((prev) =>
      prev.map((s, idx) => {
        if (idx !== activeCriteriaStageIndex) return s;
        const updated = (s.criteria || []).map((c, ci) => (ci === critIdx ? { ...c, [field]: val } : c));
        return { ...s, criteria: updated };
      })
    );
  };

  const handleDeleteStageCriterion = (critIdx) => {
    if (activeCriteriaStageIndex === null) return;
    setHasExplicitEvaluationChanges(true);
    setStagesList((prev) =>
      prev.map((s, idx) => {
        if (idx !== activeCriteriaStageIndex) return s;
        return {
          ...s,
          criteria: (s.criteria || []).filter((_, ci) => ci !== critIdx),
        };
      })
    );
  };

  const handleDeleteEvaluationConfig = useCallback(async () => {
    if (!existingEvaluationConfigId) {
      setIsEvaluationEnabled(false);
      setApprovalWorkflow("");
      setEnableJuryReviewer(false);
      setStagesList([]);
      savedEvaluationBaselineRef.current = null;
      setSavedBaselineVersion((v) => v + 1);
      message.info("Evaluation configuration reset to default.");
      return;
    }
    setDeletingEvaluation(true);
    try {
      await fetchData({
        method: "POST",
        endpoint: urlsForms.deleteEvaluationConfig,
        data: { evaluationConfigId: existingEvaluationConfigId },
      });
      setExistingEvaluationConfigId("");
      setIsEvaluationEnabled(false);
      setApprovalWorkflow("");
      setEnableJuryReviewer(false);
      setStagesList([]);
      savedEvaluationBaselineRef.current = null;
      setSavedBaselineVersion((v) => v + 1);
      if (formId) {
        try {
          const draftKey = `edit_form_draft_${formId}`;
          const existing = JSON.parse(sessionStorage.getItem(draftKey) || "{}");
          delete existing.evaluationConfig;
          sessionStorage.setItem(draftKey, JSON.stringify(existing));
        } catch (e) {
          // ignore
        }
      }
      message.success("Evaluation configuration reset successfully.");
    } catch (err) {
      console.error("Reset evaluation config error:", err);
      message.error(err?.message || "Failed to reset evaluation configuration.");
    } finally {
      setDeletingEvaluation(false);
    }
  }, [existingEvaluationConfigId, formId]);

  return {
    isEvaluationEnabled,
    setIsEvaluationEnabled,
    approvalWorkflow,
    setApprovalWorkflow,
    enableJuryReviewer,
    setEnableJuryReviewer,
    stagesList,
    setStagesList,
    existingEvaluationConfigId,
    setExistingEvaluationConfigId,
    updatingEvaluation,
    setUpdatingEvaluation,
    deletingEvaluation,
    handleDeleteEvaluationConfig,
    isBlindReview,
    setIsBlindReview,
    minScoresRequired,
    setMinScoresRequired,
    passingScore,
    setPassingScore,
    criteriaList,
    setCriteriaList,
    stageDrawerVisible,
    setStageDrawerVisible,
    editingStageIndex,
    setEditingStageIndex,
    stageFormName,
    setStageFormName,
    stageFormObjective,
    setStageFormObjective,
    stageFormBlindReview,
    setStageFormBlindReview,
    stageFormCriteria,
    setStageFormCriteria,
    criteriaModalVisible,
    setCriteriaModalVisible,
    activeCriteriaStageIndex,
    setActiveCriteriaStageIndex,
    savedEvaluationBaselineRef,
    setSavedBaselineVersion,
    hasEvaluationConfig,
    populateEvaluationConfig,
    getEvaluationComparableSnapshot,
    initEvaluationBaseline,
    hasEvaluationChanged,
    hasExplicitEvaluationChanges,
    setHasExplicitEvaluationChanges,
    isStageRequiredValid,
    validateEvaluation,
    handleOpenAddStage,
    handleEditStage,
    handleDeleteStage,
    handleAddCriterionToStageDrawer,
    handleUpdateStageDrawerCriterion,
    handleDeleteStageDrawerCriterion,
    handleCloseStageDrawer,
    handleSaveStageFromDrawer,
    handleOpenCriteriaModal,
    handleCloseCriteriaModal,
    activeStage,
    handleAddCriterionToActiveStage,
    handleUpdateStageCriterion,
    handleDeleteStageCriterion,
  };
};

export default useEvaluationConfig;
