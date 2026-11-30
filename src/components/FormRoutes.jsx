import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import GlobalFormManagement from "./GlobalFormManagement";
import GlobalFormBuilder from "./GlobalFormBuilder";
import GlobalFormSettingsPage from "./GlobalFormSettingsPage";
import GlobalFormPreviewPage from "./GlobalFormPreviewPage";
import GlobalFormDetailsPage from "./GlobalFormDetailsPage";

/**
 * FormRoutes renders the complete Waves Bazaar Forms suite with exact
 * route matching (/forms, /forms/create, /forms/edit/:id, /forms/settings,
 * /forms/preview, /forms/details/:id).
 */
export const FormRoutes = () => {
  return (
    <Routes>
      {/* Root-level paths */}
      <Route path="/" element={<GlobalFormManagement />} />
      <Route path="/create" element={<GlobalFormBuilder useRouter />} />
      <Route path="/edit/:id" element={<GlobalFormBuilder useRouter />} />
      <Route path="/settings" element={<GlobalFormSettingsPage />} />
      <Route path="/settings/:id" element={<GlobalFormSettingsPage />} />
      <Route path="/preview" element={<GlobalFormPreviewPage />} />
      <Route path="/preview/:id" element={<GlobalFormPreviewPage />} />
      <Route path="/details/:id" element={<GlobalFormDetailsPage />} />

      {/* /forms prefixed paths */}
      <Route path="/forms" element={<GlobalFormManagement />} />
      <Route path="/forms/create" element={<GlobalFormBuilder useRouter />} />
      <Route path="/forms/edit/:id" element={<GlobalFormBuilder useRouter />} />
      <Route path="/forms/settings" element={<GlobalFormSettingsPage />} />
      <Route path="/forms/settings/:id" element={<GlobalFormSettingsPage />} />
      <Route path="/forms/preview" element={<GlobalFormPreviewPage />} />
      <Route path="/forms/preview/:id" element={<GlobalFormPreviewPage />} />
      <Route path="/forms/details/:id" element={<GlobalFormDetailsPage />} />

      {/* Fallback to root management */}
      <Route path="*" element={<Navigate to="/forms" replace />} />
    </Routes>
  );
};

export default FormRoutes;

