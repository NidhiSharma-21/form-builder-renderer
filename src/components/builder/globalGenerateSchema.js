export default function globalGenerateSchema(fields) {
  const schema = {
    type: "object",
    properties: {},
    required: [],
    conditions: [],
  };

  fields.forEach((field) => {
    const { id, type, label, required, reactions, validator, group, fileTypes, options, maxFileSize } = field;
    let jsonType = "string";
    let format = undefined;
    let widget = type;

    if (type === "number") jsonType = "number";
    else if (type === "boolean") jsonType = "boolean";
    else if (type === "checkbox") {
      jsonType = options && options.length > 0 ? "array" : "boolean";
    } else if (type === "date") {
      jsonType = "string";
      format = "date";
    } else if (type === "file") jsonType = "string";
    else if (type === "radio" || type === "select") {
      jsonType = "string";
    }

    const propertyDef = {
      type: jsonType,
      title: label ? label.trim() : "",
      widget: widget,
      ...(group && { group }),
      ...(format && { format }),
      ...(validator && { format: validator }),
    };

    if ((type === "radio" || type === "select") && options && options.length > 0) {
      propertyDef.enum = options.map((o) => o.value);
      propertyDef.enumNames = options.map((o) => o.label);
    }

    if (type === "checkbox" && options && options.length > 0) {
      propertyDef.items = {
        type: "string",
        enum: options.map((o) => o.value),
        enumNames: options.map((o) => o.label),
      };
      propertyDef.uniqueItems = true;
    }

    if (type === "file") {
      if (fileTypes && fileTypes.length > 0) {
        propertyDef.accept = fileTypes;
      }
      if (maxFileSize) {
        propertyDef.maxFileSize = maxFileSize;
      }
    }

    schema.properties[id] = propertyDef;

    if (required) schema.required.push(id);
    if (reactions && reactions.when) {
      schema.conditions.push({
        field: id,
        when: reactions.when,
        is: reactions.is,
        action: reactions.action || "show",
        required: required,
      });
    }
  });

  schema.required = Array.from(new Set(schema.required));
  return schema;
}
