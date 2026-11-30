import axios from "axios";
import { message } from "antd";
import { jwtDecode } from "jwt-decode";
import { getFormEndpoints } from "../constants/urlsForms";

let customTokenGetter = null;
let customFetchData = null;

export const setFormLibToken = (tokenOrGetter) => {
  customTokenGetter = typeof tokenOrGetter === "function" ? tokenOrGetter : () => tokenOrGetter;
};

export const setCustomFetchData = (fn) => {
  customFetchData = fn;
};

export const getAuthToken = () => {
  if (customTokenGetter) {
    const res = customTokenGetter();
    if (res) return res;
  }
  if (typeof window !== "undefined" && window.localStorage) {
    return (
      localStorage.getItem("x-auth-token") ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token") ||
      ""
    );
  }
  return "";
};

const fetchData = async ({ method = "GET", endpoint = "", data = {}, headers = {} }) => {
  if (customFetchData) {
    return customFetchData({ method, endpoint, data, headers });
  }

  // UI-only mode: do not fire network requests when no endpoint is configured
  if (!endpoint || endpoint === "/") {
    return { status: false, data: null, skipped: true };
  }

  const appToken = getAuthToken();
  const reqHeaders = {
    "Content-Type": "application/json",
    ...(appToken ? { "x-auth-token": appToken } : {}),
    ...headers,
  };

  try {
    const response = await axios({
      method,
      url: endpoint,
      headers: reqHeaders,
      data,
    });

    return response.data;
  } catch (error) {
    console.error("fetchData Error:", error);
    throw error?.response?.data || error;
  }
};

export default fetchData;

export const decodeUserToken = (tokenInput) => {
  const token = tokenInput || getAuthToken();
  if (token) {
    try {
      return jwtDecode(token);
    } catch (error) {
      console.warn("Failed to decode JWT token:", error);
      return null;
    }
  }
  return null;
};

export const copyToClipboard = (text, successMessage) => {
  if (navigator?.clipboard?.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        if (successMessage) {
          message.success(successMessage);
        }
      })
      .catch(() => {
        message.error("Failed to copy.");
      });
  } else {
    message.error("Clipboard not supported");
  }
};

export const formatKeyToLabel = (key) => {
  if (!key) return "";
  return key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
};

export const formatNumberWithCommas = (number) => {
  if (number == null) return "";
  return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

export const timezones = [
  "Asia/Kolkata",
  "America/New_York",
  "Europe/London",
  "Europe/Paris",
  "Asia/Tokyo",
  "Australia/Sydney",
  "America/Los_Angeles",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/Berlin",
  "Europe/Moscow",
  "America/Chicago",
  "America/Denver",
  "America/Sao_Paulo",
  "Asia/Hong_Kong",
];

