# Form Builder & Renderer (`@nidhisharma_21/form-builder-renderer`)

Production-ready, customizable **Form Builder** and **Form Renderer** React UI components.

---

## 📦 Features

- **Form Builder**: Drag-and-drop / click-to-add canvas supporting text, number, dropdown, multi-select, checkbox, radio, date, file upload, nested sections, and custom validation.
- **Form Renderer**: Dynamic form renderer that generates the form layout, validation, terms & conditions, pagination/multi-step navigation, and submission handling.
- **Self-Contained (Zero Routes Required)**: Form Settings drawer/screen and applicant Full-Screen Preview modal are embedded directly inside `<FormBuilder />`. Host projects do not need to configure any routes (`/forms/settings`, `/forms/preview`, etc.).
- **Form Settings & Details**: Includes registration config, evaluation stages, pricing tiers, and submission management UI.
- **UI-Only by Default**: Ships with no hardcoded API URLs or backend endpoints. Wire up your own backend or callbacks via `FormConfigProvider` or component props.
- **Exact UI & Styling**: Built-in CSS variables and SCSS design tokens (`#5f249e` primary theme).

---

## 🚀 Installation

```bash
npm install @nidhisharma_21/form-builder-renderer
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
import "@nidhisharma_21/form-builder-renderer/style.css";
```

---

## 💻 Usage

### 1. Wrap your application with `FormConfigProvider`

```jsx
import React from "react";
import { FormConfigProvider } from "@nidhisharma_21/form-builder-renderer";
import "@nidhisharma_21/form-builder-renderer/style.css";
import AppRoutes from "./AppRoutes";

export default function App() {
  return (
    <FormConfigProvider
      onFormSave={(formData) => {
        console.log("Form saved:", formData);
      }}
      onFormSubmit={(values) => {
        console.log("Form submitted:", values);
      }}
    >
      <AppRoutes />
    </FormConfigProvider>
  );
}
```

### 2. Using Form Builder

```jsx
import React from "react";
import { FormBuilder } from "@nidhisharma_21/form-builder-renderer";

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
import React from "react";
import { FormRenderer } from "@nidhisharma_21/form-builder-renderer";

export default function PublicFormView({ formId, fields }) {
  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <FormRenderer
        formId={formId}
        title="Registration Form"
        fields={fields}
        isMultiStep={true}
        nextButtonColor="#2563eb"
        nextButtonTextColor="#ffffff"
        prevButtonColor="#475569"
        submitButtonColor="#16a34a"
        submitButtonTextColor="#ffffff"
        stepperColor="#2563eb"
        stepperActiveTextColor="#ffffff"
        stepperCompletedBgColor="#dbeafe"
        stepperPendingBgColor="#f1f5f9"
        stepperPendingBorderColor="#cbd5e1"
        stepperPendingTextColor="#64748b"
        onSubmit={(values) => {
          console.log("Submitted:", values);
        }}
      />
    </div>
  );
}
```

#### `FormRenderer` Theme & Color Props (Optional)
If not passed, the default `GlobalForms.scss` theme colors are used automatically.

| Prop | Description | Default |
| --- | --- | --- |
| `nextButtonColor` | Background & border color for the Next button | `#DE0F8F` |
| `nextButtonTextColor` | Text color for the Next button | `#ffffff` |
| `prevButtonColor` | Text color for the Previous / Back button | `#71717a` |
| `submitButtonColor` | Background & border color for the Submit button | `#DE0F8F` |
| `submitButtonTextColor` | Text color for the Submit button | `#ffffff` |
| `stepperColor` | Active step circle fill & completed step border/text/line color | `#DE0F8F` / `#A100FF` |
| `stepperActiveTextColor` | Text/icon color inside the active step circle | `#ffffff` |
| `stepperCompletedBgColor` | Background color of completed step circles | `#faf5ff` |
| `stepperPendingBgColor` | Background color of upcoming (next/pending) step circles | `#ffffff` |
| `stepperPendingBorderColor` | Border color of upcoming step circles | `#cbd5e1` |
| `stepperPendingTextColor` | Text color of upcoming step circles & labels | `#64748b` |
