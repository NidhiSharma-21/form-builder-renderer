export const cleanBaseUrl = (url = "") => {
  if (!url) return "";
  return String(url).trim().replace(/\/+$/, "");
};

export const createFormEndpoints = (
  commBaseUrl = "",
  userBaseUrl = "",
  options = {}
) => {
  const commBase = cleanBaseUrl(commBaseUrl);
  const userBase = cleanBaseUrl(userBaseUrl || commBase);
  const landingAppUrl = cleanBaseUrl(options.landingAppUrl || "");
  const userAppUrl = cleanBaseUrl(options.userAppUrl || "");

  const getFormShareUrl = (formId, accessibility = "public") => {
    if (typeof options.getFormShareUrl === "function") {
      return options.getFormShareUrl(formId, accessibility);
    }
    const access =
      typeof accessibility === "object"
        ? accessibility?.type || "public"
        : accessibility;

    const isPublicLanding =
      access === "public" || access === "invite_only_public";

    const base = isPublicLanding ? landingAppUrl : userAppUrl;
    const route = isPublicLanding ? "forms" : "form";
    return base ? `${base}/${route}/${formId || ":id"}` : `/forms/${formId || ":id"}`;
  };

  const customEndpoints =
    options.endpoints && typeof options.endpoints === "object"
      ? options.endpoints
      : {};

  return {
    quickGetForm: () => "",
    formDetails: () => "",
    formApplicants: () => "",
    applicantResponse: () => "",
    ...customEndpoints,

    // URL helpers
    getFormShareUrl,
    landingAppUrl,
    userAppUrl,
  };
};

// Global default endpoints (reads from process.env or import.meta.env if present, otherwise set via FormConfigProvider)
const envCommUrl =
  (typeof process !== "undefined" && (process?.env?.REACT_APP_API_URI_COMMUNICATION || process?.env?.REACT_APP_API_COMMUNICATION_URL || process?.env?.API_BASE_URL)) ||
  (typeof import.meta !== "undefined" && (import.meta?.env?.VITE_API_URI_COMMUNICATION || import.meta?.env?.VITE_API_COMMUNICATION_URL || import.meta?.env?.VITE_API_BASE_URL)) ||
  "";

const envUserUrl =
  (typeof process !== "undefined" && (process?.env?.REACT_APP_API_URI_USER || process?.env?.REACT_APP_API_USER_URL)) ||
  (typeof import.meta !== "undefined" && (import.meta?.env?.VITE_API_URI_USER || import.meta?.env?.VITE_API_USER_URL)) ||
  "";

let currentEndpoints = createFormEndpoints(envCommUrl, envUserUrl);

export const configureEndpoints = (commBaseUrl, userBaseUrl, options) => {
  currentEndpoints = createFormEndpoints(commBaseUrl, userBaseUrl, options);
  return currentEndpoints;
};

export const getFormEndpoints = () => currentEndpoints;

export const urlsForms = new Proxy(
  {},
  {
    get: (target, prop) => currentEndpoints[prop],
  }
);

export const ACCESSIBILITY_MODES = {
  PUBLIC: "public",
  LOGGED_IN: "logged_in",
  INVITE_ONLY_PUBLIC: "invite_only_public",
  INVITE_ONLY_LOGGED_IN: "invite_only_logged_in",
};

export const ACCESSIBILITY_OPTIONS = [
  {
    id: "public",
    title: "Public Only",
    desc: "Anyone with the link can view and submit without logging in",
    badge: "Public Access",
  },
  {
    id: "logged_in",
    title: "Logged In Only",
    desc: "Requires user to log in to their platform account to view and submit",
    badge: "Platform Login",
  },
  {
    id: "invite_only_public",
    title: "Invite Only + Public Link",
    desc: "Invited users receive a direct public link. No login required to fill the form.",
    badge: "Invite + Public",
  },
  {
    id: "invite_only_logged_in",
    title: "Invite Only + Logged In",
    desc: "Invited users must log in to the platform with their email to access and submit.",
    badge: "Invite + Login",
  },
];

export const DEFAULT_FORM_STATUS_OPTIONS = [
  { label: "Published", value: "published" },
  { label: "Draft", value: "draft" },
  { label: "Archived", value: "archived" },
];

export default urlsForms;

