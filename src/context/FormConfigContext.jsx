import React, { createContext, useContext, useMemo, useEffect } from "react";
import {
  createFormEndpoints,
  configureEndpoints,
  cleanBaseUrl,
} from "../constants/urlsForms";
import {
  setFormLibToken,
  setCustomFetchData,
} from "../utilities/commonUtilities";

const FormConfigContext = createContext({
  endpoints: {},
  baseUrl: "",
  communicationBaseUrl: "",
  userBaseUrl: "",
  token: "",
  onFormSave: null,
  onFormSubmit: null,
  navigate: null,
});

/**
 * FormConfigProvider wraps FormBuilder / FormRenderer components to configure
 * API base paths (with automatic truncation of trailing slashes), auth tokens,
 * and lifecycle callbacks.
 */
export const FormConfigProvider = ({
  baseUrl = "",
  communicationBaseUrl = "",
  userBaseUrl = "",
  landingAppUrl = "",
  userAppUrl = "",
  token = "",
  endpoints: customEndpoints = null,
  fetchData = null,
  onFormSave = null,
  onFormSubmit = null,
  navigate = null,
  children,
}) => {
  // Truncate trailing slashes from base paths cleanly
  const cleanCommBase = cleanBaseUrl(communicationBaseUrl || baseUrl);
  const cleanUserBase = cleanBaseUrl(userBaseUrl || baseUrl);
  const cleanLanding = cleanBaseUrl(landingAppUrl);
  const cleanUserApp = cleanBaseUrl(userAppUrl);

  // Initialize library endpoints and state
  const endpoints = useMemo(() => {
    return configureEndpoints(cleanCommBase, cleanUserBase, {
      landingAppUrl: cleanLanding,
      userAppUrl: cleanUserApp,
      endpoints: customEndpoints,
    });
  }, [cleanCommBase, cleanUserBase, cleanLanding, cleanUserApp, customEndpoints]);

  useEffect(() => {
    if (token) {
      setFormLibToken(token);
    }
  }, [token]);

  useEffect(() => {
    if (fetchData) {
      setCustomFetchData(fetchData);
    }
  }, [fetchData]);

  const contextValue = useMemo(
    () => ({
      endpoints,
      baseUrl: cleanCommBase,
      communicationBaseUrl: cleanCommBase,
      userBaseUrl: cleanUserBase,
      landingAppUrl: cleanLanding,
      userAppUrl: cleanUserApp,
      token,
      onFormSave,
      onFormSubmit,
      navigate,
    }),
    [
      endpoints,
      cleanCommBase,
      cleanUserBase,
      cleanLanding,
      cleanUserApp,
      token,
      onFormSave,
      onFormSubmit,
      navigate,
    ]
  );

  return (
    <FormConfigContext.Provider value={contextValue}>
      {children}
    </FormConfigContext.Provider>
  );
};

export const useFormConfig = () => useContext(FormConfigContext);

export default FormConfigProvider;

