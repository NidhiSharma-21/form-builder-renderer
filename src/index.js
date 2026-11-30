// Styles
import "./styles/index.scss";

// Main Components
export { default as GlobalFormBuilder, default as FormBuilder } from "./components/GlobalFormBuilder";
export { default as GlobalFormRenderer, default as FormRenderer } from "./components/GlobalFormRenderer";
export { default as GlobalFormSettingsPage, default as FormSettings } from "./components/GlobalFormSettingsPage";
export { default as GlobalFormPreviewPage, default as FormPreview } from "./components/GlobalFormPreviewPage";
export { default as GlobalFormDetailsPage, default as FormDetails } from "./components/GlobalFormDetailsPage";
export { default as GlobalFormManagement, default as FormManagement } from "./components/GlobalFormManagement";
export { default as FormRoutes } from "./components/FormRoutes";

// Configuration Context & Hook
export {
  default as FormConfigProvider,
  FormConfigProvider as FormProvider,
  useFormConfig,
} from "./context/FormConfigContext";

// Endpoints & URL Utilities
export {
  default as urlsForms,
  urlsForms as formEndpoints,
  createFormEndpoints,
  configureEndpoints,
  getFormEndpoints,
  cleanBaseUrl,
  ACCESSIBILITY_MODES,
  ACCESSIBILITY_OPTIONS,
  DEFAULT_FORM_STATUS_OPTIONS,
} from "./constants/urlsForms";

// Utilities & Fetcher
export {
  default as fetchData,
  decodeUserToken,
  copyToClipboard,
  formatKeyToLabel,
  formatNumberWithCommas,
  setFormLibToken,
  setCustomFetchData,
  getAuthToken,
  timezones,
} from "./utilities/commonUtilities";
