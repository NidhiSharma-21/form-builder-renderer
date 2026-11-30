import { useEffect, useState } from "react";
import fetchData from "../../utilities/commonUtilities";
import { urlsForms } from "../../constants/urlsForms";
import {
  buildSaveFormPayload,
  extractRegConfigObject,
  extractEvalConfigObject,
  extractApiErrorMessage,
} from "../builder/formBuilderUtils";
import { buildRegistrationConfigPatch } from "./formSettingsPayloadUtils";
import { isLikelyId } from "./formSettingsUtils";

const ensureConfigSaveSucceeded = (response) => {
  if (
    response?.response?.success === 0 ||
    response?.status === false ||
    (response?.error && response.error.message)
  ) {
    throw response;
  }
};

export const useFormSettingsSave = ({
  formId,
  setFormId,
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
  forceCreate = false,
  createFromScratch = false,
  settingsBaselineRef,
  setSettingsBaselineVersion,
  getFormSettingsComparableSnapshot,
  onSaveSuccess,
  onBack,
  embedded = false,
}) => {
  const [saving, setSaving] = useState(false);
  const [forceCreatePending, setForceCreatePending] = useState(forceCreate);

  useEffect(() => {
    if (forceCreate) setForceCreatePending(true);
  }, [forceCreate]);

  const appendFlowParams = (path) => {
    if (!path || (!returnTo && !fromEvent)) return path;
    const hashIndex = path.indexOf("#");
    const base = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
    const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
    const [pathname, query = ""] = base.split("?");
    const params = new URLSearchParams(query);
    if (returnTo) params.set("returnTo", returnTo);
    if (fromEvent) params.set("fromEvent", "1");
    return `${pathname}?${params.toString()}${hash}`;
  };

  const {
    isRegistrationEnabled,
    registrationStartDate,
    registrationEndDate,
    existingRegistrationConfigId,
    savedRegistrationBaselineRef,
    validateRegistration,
    getRegistrationComparableSnapshot,
    isRegistrationDataFilled,
  } = regConfig;

  const {
    isEvaluationEnabled,
    existingEvaluationConfigId,
    savedEvaluationBaselineRef,
    populateEvaluationConfig,
    getEvaluationComparableSnapshot,
  } = evalConfig;

  // Save Settings Handler - always saves and redirects back to the builder
  const handleSaveSettings = async () => {
    if (isPublishedLocked) {
      messageApi.error("Form settings cannot be modified once published (Super Admin only).");
      return;
    }

    if (!formTitle || !formTitle.trim()) {
      messageApi.error("Form Title is required.");
      return;
    }

    if (!formType) {
      messageApi.error("Please select a Form Type (Event Form or Standalone Form).");
      return;
    }

    if (formType === "event" && !selectedEvent) {
      messageApi.error("Please select an Associated Event for Event Form.");
      return;
    }

    if (formType === "event" && eventStartDate && eventEndDate && eventEndDate.isBefore(eventStartDate)) {
      messageApi.error("Event End Date cannot be before Event Start Date.");
      return;
    }

    if (registrationStartDate && registrationEndDate && !registrationEndDate.isAfter(registrationStartDate)) {
      messageApi.error("Registration End Date & time must be after Start Date & time.");
      return;
    }

    if (formType === "event" && isEventPrivate && (accessibilityOption === "public" || accessibilityOption === "invite_only_public")) {
      messageApi.error("Private events require Logged In Only or Invite Only (Logged In).");
      return;
    }

    const isInviteOnly = Boolean(
      accessibilityOption === "invite_only" ||
      accessibilityOption === "invite_only_logged_in" ||
      accessibilityOption === "invite_only_public" ||
      (typeof accessibilityOption === "string" && accessibilityOption.startsWith("invite_"))
    );

    if (isInviteOnly && (!invitedEmails || invitedEmails.length === 0)) {
      messageApi.error("Please add at least one email address for Invite Only forms.");
      return;
    }

    // Validate registration required fields if registration is enabled or data is filled
    const regFilled = isRegistrationDataFilled();
    if (isRegistrationEnabled || regFilled) {
      const regValidationError = validateRegistration();
      if (regValidationError) {
        messageApi.error(regValidationError);
        return;
      }
    }

    // Validate evaluation required fields if evaluation is enabled
    if (isEvaluationEnabled && evalConfig.validateEvaluation) {
      const evalValidationError = evalConfig.validateEvaluation();
      if (evalValidationError) {
        messageApi.error(evalValidationError);
        return;
      }
    }

    setSaving(true);
    const snapshot = buildCurrentSnapshot();
    const isAlreadyPublished =
      String(builderStatus || "").toLowerCase() === "published";
    const effectiveStatus = isAlreadyPublished ? "published" : "draft";
    const effectiveFormType = (formType || "").toLowerCase() === "event" ? "event" : "standalone";
    const isEventForm = effectiveFormType === "event";

    try {
      let targetFormId = forceCreatePending ? "" : formId;
      const wasNewlyCreated = !targetFormId;

      const payload = buildSaveFormPayload({
        id: targetFormId || undefined,
        status: effectiveStatus,
        isSettingsSaved: true,
        formTitle,
        formType: effectiveFormType,
        fields: builderFields,
        isMultiStep,
        hasGroupSections,
        registrationStartDate,
        eventStartDate,
        registrationEndDate,
        formClosingDate: registrationEndDate,
        eventEndDate,
        accessibilityOption,
        invitedEmails,
        selectedEvent: isEventForm ? selectedEvent : undefined,
        eventId: isEventForm ? selectedEvent : undefined,
        selectedEventName:
          isEventForm && selectedEventName && !isLikelyId(selectedEventName)
            ? selectedEventName
            : "",
        allowMultipleSubmissions,
        allowEditResponse,
        isEvaluation: isEvaluationEnabled,
        evaluationConfig: snapshot.evaluationConfig,
        isRegistrationEnabled,
        registrationConfig: snapshot.registrationConfig,
      });

      if (targetFormId) {
        // Update existing form via /api/update/platform/forms
        const updateData = {
          ...payload,
          formId: targetFormId,
          flags: {
            isRegistrationEnabled: Boolean(isRegistrationEnabled),
            isEvaluationEnabled: Boolean(isEvaluationEnabled),
            isPaid: Boolean(regConfig.isPaid),
          },
          isRegistrationEnabled: Boolean(isRegistrationEnabled),
          isEvaluationEnabled: Boolean(isEvaluationEnabled),
          isEvaluation: Boolean(isEvaluationEnabled),
        };
        updateData.status = String(effectiveStatus).toUpperCase();
        updateData.lifecycle = {
          ...(updateData.lifecycle || {}),
          status: String(effectiveStatus).toLowerCase(),
        };
        if (!isEventForm) {
          delete updateData.eventId;
        }
        // Exclude registration and evaluation from form update as requested
        delete updateData.registrationConfig;
        delete updateData.evaluationConfig;
        delete updateData.registration;
        delete updateData.evaluation;

        const updateRes = await fetchData({
          method: "POST",
          endpoint: urlsForms.updateForm,
          data: updateData,
        });

        const isUpdateFailed =
          updateRes?.response?.success === 0 ||
          updateRes?.status === false ||
          (updateRes?.error && typeof updateRes.error === "object" && updateRes?.error?.message);

        if (isUpdateFailed) {
          throw updateRes;
        }
      } else {
        // Create new form via /api/dispense/platform/forms (with status "draft")
        const createRes = await fetchData({
          method: "POST",
          endpoint: urlsForms.createForm,
          data: payload,
        });

        const createdFormId =
          createRes?.response?.data?.result?.formId ||
          createRes?.response?.data?.formId ||
          createRes?.data?.result?.formId ||
          createRes?.data?.formId ||
          createRes?.formId;

        if (createdFormId) {
          targetFormId = createdFormId;
          if (setFormId) {
            setFormId(createdFormId);
          }
          setForceCreatePending(false);
        }
      }

      if (targetFormId) {
        snapshot.formId = targetFormId;
        snapshot.id = targetFormId;
      }

      // Upsert Registration Config
      const currentRegSnapshot = getRegistrationComparableSnapshot();
      const currentRegJson = currentRegSnapshot ? JSON.stringify(currentRegSnapshot) : null;
      const hasRegChanged =
        isRegistrationEnabled &&
        (currentRegJson !== savedRegistrationBaselineRef.current ||
          !existingRegistrationConfigId);

      if (targetFormId && hasRegChanged && snapshot.registrationConfig) {
        const regPayloadToSend = buildRegistrationConfigPatch({
          payload: snapshot.registrationConfig,
          currentSnapshot: currentRegSnapshot,
          baselineSnapshot: savedRegistrationBaselineRef.current,
          formId: targetFormId,
          registrationConfigId: existingRegistrationConfigId,
        });

        const res = await fetchData({
          method: "POST",
          endpoint: urlsForms.saveRegistrationConfig,
          data: regPayloadToSend,
        });
        ensureConfigSaveSucceeded(res);
        const savedReg = extractRegConfigObject(res);
        const newRegId =
          savedReg?.registrationConfigId ||
          savedReg?._id ||
          res?.registrationConfigId ||
          res?._id ||
          res?.data?.registrationConfigId ||
          res?.data?._id ||
          existingRegistrationConfigId;
        if (newRegId && regConfig.setExistingRegistrationConfigId) {
          regConfig.setExistingRegistrationConfigId(newRegId);
        }
        if (regConfig.setHasRegistrationConfig) {
          regConfig.setHasRegistrationConfig(true);
        }
        savedRegistrationBaselineRef.current = currentRegJson;
        if (regConfig.setSavedBaselineVersion) {
          regConfig.setSavedBaselineVersion((v) => v + 1);
        }
      }

      // Upsert Evaluation Config
      const currentEvalSnapshot = getEvaluationComparableSnapshot();
      const currentEvalJson = currentEvalSnapshot ? JSON.stringify(currentEvalSnapshot) : null;
      const hasEvalChanged =
        isEvaluationEnabled &&
        (currentEvalJson !== savedEvaluationBaselineRef.current ||
          Boolean(evalConfig.hasExplicitEvaluationChanges) ||
          !existingEvaluationConfigId);

      if (targetFormId && isEvaluationEnabled && hasEvalChanged && snapshot.evaluationConfig) {
        try {
          const evalEndpoint = existingEvaluationConfigId
            ? urlsForms.saveEvaluationConfig
            : urlsForms.dispenseEvaluationConfig;

          const evalPayload = {
            ...snapshot.evaluationConfig,
            formId: targetFormId,
            ownerType: isEventForm && selectedEvent ? "EVENT" : "FORM",
            ...(selectedEvent ? { eventId: selectedEvent } : {}),
            ...(existingEvaluationConfigId ? { evaluationConfigId: existingEvaluationConfigId } : {}),
          };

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
            existingEvaluationConfigId ||
            evalPayload.evaluationConfigId ||
            (targetFormId ? `eval_${targetFormId}` : "eval_saved");

          if (newEvalId && evalConfig.setExistingEvaluationConfigId) {
            evalConfig.setExistingEvaluationConfigId(newEvalId);
          }

          const savedWorkflow =
            extractedSaved?.approvalMechanism ||
            extractedSaved?.metadata?.approvalMechanism ||
            extractedSaved?.approvalWorkflow ||
            extractedSaved?.approval_workflow ||
            evalPayload.approvalMechanism ||
            evalConfig.approvalWorkflow ||
            "auto";
          const savedEval = {
            ...evalPayload,
            ...(extractedSaved && typeof extractedSaved === "object" ? extractedSaved : {}),
            evaluationConfigId: newEvalId,
            approvalMechanism: savedWorkflow,
            stages: (extractedSaved?.stages && extractedSaved.stages.length > 0)
              ? extractedSaved.stages
              : evalPayload.stages,
            enableJuryReviewer: evalPayload.enableJuryReviewer !== undefined
              ? Boolean(evalPayload.enableJuryReviewer)
              : Boolean(evalConfig.enableJuryReviewer),
          };
          populateEvaluationConfig(savedEval);
          snapshot.evaluationConfig = savedEval;
          savedEvaluationBaselineRef.current = currentEvalJson;
          if (evalConfig.setHasExplicitEvaluationChanges) {
            evalConfig.setHasExplicitEvaluationChanges(false);
          }
        } catch (evalErr) {
          console.error("Evaluation config upsert error:", evalErr);
          throw evalErr;
        }
      }

      // Sync session storage and localStorage
      const finalDraftKey = targetFormId
        ? `edit_form_draft_${targetFormId}`
        : "create_form_draft";
      sessionStorage.setItem(finalDraftKey, JSON.stringify(snapshot));
      localStorage.setItem(finalDraftKey, JSON.stringify(snapshot));
      const previewPayload = {
        ...snapshot,
        termsConfig: snapshot.registrationConfig?.termsConfig,
      };
      sessionStorage.setItem("form_preview_data", JSON.stringify(previewPayload));
      localStorage.setItem("form_preview_data", JSON.stringify(previewPayload));
      if (targetFormId) {
        sessionStorage.setItem(`form_preview_${targetFormId}`, JSON.stringify(previewPayload));
        localStorage.setItem(`form_preview_${targetFormId}`, JSON.stringify(previewPayload));
        const initialKey = `edit_form_initial_${targetFormId}`;
        sessionStorage.setItem(initialKey, JSON.stringify(snapshot));
        sessionStorage.setItem("edit_form_data", JSON.stringify(snapshot));
      }
      if (targetFormId && (!formId || forceCreatePending)) {
        sessionStorage.removeItem("create_form_draft");
        localStorage.removeItem("create_form_draft");
      }

      messageApi.success("Form Settings saved successfully");

      // Update Form Settings baseline so "Save Settings" button becomes disabled
      if (settingsBaselineRef && getFormSettingsComparableSnapshot) {
        settingsBaselineRef.current = JSON.stringify(getFormSettingsComparableSnapshot());
        if (setSettingsBaselineVersion) {
          setSettingsBaselineVersion((v) => v + 1);
        }
      }

      if (typeof onSaveSuccess === "function") {
        onSaveSuccess(snapshot, targetFormId);
        return;
      }

      if (embedded && typeof onBack === "function") {
        onBack(snapshot, targetFormId);
        return;
      }

      if (!navigate) {
        if (typeof onBack === "function") {
          onBack(snapshot, targetFormId);
        }
        return;
      }

      // Navigate back to the Form Builder create / edit page so the user can review and publish
      let destination;
      if (createFromScratch) {
        const scratchParams = new URLSearchParams({
          ...(targetFormId ? { createdFormId: targetFormId } : {}),
          createFromScratch: "1",
          ...(selectedEvent ? { eventId: selectedEvent } : {}),
          ...(selectedEventName && !isLikelyId(selectedEventName) ? { eventName: selectedEventName } : {}),
        });
        destination = appendFlowParams(`/forms/create?${scratchParams.toString()}`);
      } else if (targetFormId) {
        destination = appendFlowParams(`/forms/edit/${targetFormId}`);
      } else if (returnPath) {
        destination = appendFlowParams(returnPath);
      } else {
        destination = appendFlowParams("/forms/create");
      }

      navigate(destination, {
        state: {
          formId: targetFormId || undefined,
          formBuilderState: snapshot,
          formData: snapshot,
          returnTo,
          fromEvent,
          createFromScratch,
          successMessage: "Form Settings saved successfully. You can now publish the form.",
        },
      });
    } catch (err) {
      console.error("Save error:", err);
      messageApi.error(extractApiErrorMessage(err, "Failed to save settings."));
    } finally {
      setSaving(false);
    }
  };

  return {
    saving,
    handleSaveSettings,
  };
};

export default useFormSettingsSave;
