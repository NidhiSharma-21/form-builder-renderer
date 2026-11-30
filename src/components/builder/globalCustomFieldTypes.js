// globalCustomFieldTypes.js
// Minimal field definitions for the global lightweight form builder

const globalCustomFieldTypes = [
  {
    type: "text",
    title: "Text",
    defaultLabel: "Text Field",
    jsonType: "string",
  },
  {
    type: "number",
    title: "Number",
    defaultLabel: "Number Field",
    jsonType: "number",
  },
  {
    type: "textarea",
    title: "Text Area",
    defaultLabel: "Long Text",
    jsonType: "string",
  },
  {
    type: "url",
    title: "URL",
    defaultLabel: "Website Link",
    jsonType: "string",
  },
  {
    type: "boolean",
    title: "Switch",
    defaultLabel: "Switch Field",
    jsonType: "boolean",
  },
  {
    type: "file",
    title: "File Upload",
    defaultLabel: "File Upload",
    jsonType: "string",
  },
  {
    type: "checkbox",
    title: "Checkbox",
    defaultLabel: "Checkbox",
    jsonType: "boolean",
  },
  {
    type: "radio",
    title: "Radio Group",
    defaultLabel: "Radio Options",
    jsonType: "string",
  },
  {
    type: "select",
    title: "Dropdown",
    defaultLabel: "Select Option",
    jsonType: "string",
  },
  {
    type: "date",
    title: "Date",
    defaultLabel: "Date Picker",
    jsonType: "string",
  },
];

export default globalCustomFieldTypes;
