# Form Builder & Renderer (`form-builder-renderer`)

Production-ready, customizable **Form Builder** and **Form Renderer** React components with exact Waves Bazaar theme and UI styling.

---

## 📦 Features

- **Form Builder**: Drag-and-drop / click-to-add canvas supporting text, number, dropdown, multi-select, checkbox, radio, date, file upload, nested sections, and custom validation.
- **Form Renderer**: Dynamic form renderer that generates the exact form layout, validation, terms & conditions, pagination/multi-step navigation, and submission handling.
- **Self-Contained (Zero Routes Required)**: Form Settings drawer/screen and applicant Full-Screen Preview modal are embedded directly inside `<FormBuilder />`. Host projects do not need to configure any routes (`/forms/settings`, `/forms/preview`, etc.).
- **Form Settings & Details**: Includes full registration config, evaluation stages, pricing tiers, and applicant management.
- **Dynamic API Base Paths**: Easily configure backend API endpoints via environment variables with automatic truncation of trailing slashes.
- **Exact UI & Styling**: Built-in CSS variables and SCSS design tokens matching the purple theme (`#5f249e`).

---

## 🚀 Installation

```bash
npm install form-builder-renderer
```

### Peer Dependencies
Make sure your host project has the following peer dependencies installed:

```bash
npm install antd @ant-design/icons dayjs react react-dom react-router-dom
```

---

## 🎨 Importing Styles

Import the bundled stylesheet in your app's root entry file (e.g. `main.jsx`, `index.js`, or `App.jsx`):

```javascript
import "form-builder-renderer/dist/style.css";
```

---

## ⚙️ Environment Variables & Base Path Configuration

In your project's `.env` or `.env.local` file:

```env
# Truncation: trailing slashes are automatically trimmed!
VITE_API_COMMUNICATION_URL=https://communication-staging.wavesbazaar.com
VITE_API_USER_URL=https://wavesuser.gether.net.in
VITE_LANDING_URL=https://staging.wavesbazaar.com
VITE_USER_APP_URL=https://dash-staging.wavesbazaar.com
```

---

## 💻 Usage

### 1. Wrap your application with `FormConfigProvider`

```jsx
import React from "react";
import { FormConfigProvider } from "form-builder-renderer";
import "form-builder-renderer/dist/style.css";
import AppRoutes from "./AppRoutes";

export default function App() {
  const token = localStorage.getItem("x-auth-token") || "";

  return (
    <FormConfigProvider
      baseUrl={import.meta.env.VITE_API_COMMUNICATION_URL}
      communicationBaseUrl={import.meta.env.VITE_API_COMMUNICATION_URL}
      userBaseUrl={import.meta.env.VITE_API_USER_URL}
      landingAppUrl={import.meta.env.VITE_LANDING_URL}
      userAppUrl={import.meta.env.VITE_USER_APP_URL}
      token={token}
    >
      <AppRoutes />
    </FormConfigProvider>
  );
}
```

### 2. Using Form Builder

```jsx
import React from "react";
import { FormBuilder } from "form-builder-renderer";

export default function CreateFormPage() {
  return (
    <div style={{ height: "100vh" }}>
      <FormBuilder
        defaultMode="edit"
        onSaveSuccess={(createdForm) => {
          console.log("Form created:", createdForm);
        }}
      />
    </div>
  );
}
```

### 3. Using Form Renderer

```jsx
import React, { useState, useEffect } from "react";
import { FormRenderer } from "form-builder-renderer";

export default function PublicFormView({ formId }) {
  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <FormRenderer
        formId={formId}
        onSubmitSuccess={(response) => {
          alert("Submitted successfully!");
        }}
      />
    </div>
  );
}
```

---

## 🛠️ Testing Locally via `npm pack`

Before publishing to NPM, test the package in a consumer project:

1. Inside `wavesbazaar-form-lib`:
   ```bash
   npm run build
   npm pack --cache /tmp/.npm-cache
   ```
   This generates a tarball file: `form-builder-renderer-1.0.0.tgz`.

2. In your separate test app:
   ```bash
   npm install /path/to/wavesbazaar-form-lib/form-builder-renderer-1.0.0.tgz
   ```

---

## 🚢 Publishing to NPM

1. **Log in to NPM**:
   ```bash
   npm login
   ```

2. **Publish**:
   ```bash
   npm publish
   ```
   *(If publishing under an organization scope like `@your-org/form-builder-renderer`, use `npm publish --access public`)*
