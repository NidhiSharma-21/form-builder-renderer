import React, { useEffect } from "react";
import { Form, Input, Switch, Select, Button, Collapse, AutoComplete, InputNumber } from "antd";
import { SettingOutlined, BulbOutlined, DeleteOutlined } from "@ant-design/icons";

const { Panel } = Collapse;
const { Option } = Select;

const GlobalFieldConfigPanel = ({ field = null, fields = [], onChange, disabled = false }) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (!field) return;
    form.setFieldsValue({
      label: field.label,
      placeholder: field.placeholder || "",
      required: field.required,
      group: field.group || "",
      fileTypes: field.fileTypes || [],
      maxFileSize: field.maxFileSize || undefined,
      options: field.options || [],
      maxLength: field.maxLength || undefined,
      maxWords: field.maxWords || undefined,
      reactionWhen: field.reactions?.when || undefined,
      reactionIs: field.reactions?.is || "",
      reactionAction: field.reactions?.action || "show",
      validator: field.validator || undefined,
    });
  }, [field, form]);

  const handleValuesChange = (changedValues, allValues) => {
    if (!field) return;
    const processedOptions = (allValues.options || []).map((opt) => ({
      ...opt,
      value: opt.label ? opt.label.trim().replace(/\s+/g, "_") : opt.value || `opt_${Date.now()}`,
    }));

    const updated = {
      ...field,
      label: allValues.label,
      placeholder: allValues.placeholder,
      required: allValues.required,
      group: allValues.group || "",
      fileTypes: allValues.fileTypes,
      maxFileSize: allValues.maxFileSize,
      options: processedOptions,
      maxLength: allValues.maxLength,
      maxWords: allValues.maxWords,
      validator: allValues.validator,
      reactions: allValues.reactionWhen
        ? {
            when: allValues.reactionWhen,
            is: allValues.reactionIs,
            action: allValues.reactionAction || "show",
          }
        : undefined,
    };
    onChange(updated);
  };

  if (!field) return null;

  const validFields = Array.isArray(fields) ? fields.filter(Boolean) : [];
  const otherFields = validFields.filter((f) => f.id !== field.id);
  const existingGroups = [...new Set(validFields.map((f) => f.group).filter((g) => g))];

  const renderHelp = (text) => (
    <div className="config-help-text">
      <BulbOutlined className="config-bulb-icon" />
      <span>{text}</span>
    </div>
  );

  return (
    <div className="config-panel-container">
      <Form
        form={form}
        disabled={disabled}
        layout="vertical"
        onValuesChange={handleValuesChange}
        initialValues={{
          label: field.label,
          placeholder: field.placeholder,
          required: field.required,
          group: field.group,
          fileTypes: field.fileTypes,
          maxFileSize: field.maxFileSize,
          options: field.options,
          maxLength: field.maxLength,
          maxWords: field.maxWords,
          reactionWhen: field.reactions?.when,
          reactionIs: field.reactions?.is,
        }}
        size="large"
      >
        <Collapse
          defaultActiveKey={["base", "options", "display", "reactions"]}
          ghost
          expandIconPosition="end"
          className="settings-collapse"
        >
          <Panel header="Field Properties" key="base">
            <Form.Item
              label="Field Title / Label"
              name="label"
              validateTrigger={["onChange", "onBlur"]}
              rules={[
                { required: true, message: "Field title/label is required" },
                {
                  validator: (_, value) => {
                    if (!value || !value.trim()) {
                      return Promise.resolve(); // Handled by required: true
                    }
                    const clean = value.trim().toLowerCase();
                    if (
                      clean === "untitled" ||
                      clean === "untitled field" ||
                      clean === `${field?.type} field`.toLowerCase()
                    ) {
                      return Promise.reject(
                        new Error(
                          "Please enter a specific question or label (e.g. Full Name, Email)"
                        )
                      );
                    }
                    return Promise.resolve();
                  },
                },
              ]}
            >
              <Input
                placeholder={`e.g. ${
                  field?.type === "file"
                    ? "Upload Resume"
                    : field?.type === "date"
                    ? "Date of Birth"
                    : field?.type === "number"
                    ? "Years of Experience"
                    : field?.type === "textarea"
                    ? "Bio / Summary"
                    : "Full Name"
                }`}
              />
            </Form.Item>

            {["text", "textarea", "url", "number", "email", "date", "select"].includes(field?.type) && (
              <Form.Item
                label="Placeholder Text"
                name="placeholder"
                help={renderHelp("Optional: This text appears inside the input before the user types")}
              >
                <Input placeholder="e.g. Enter your answer here..." />
              </Form.Item>
            )}

            <Form.Item label="Required" name="required" valuePropName="checked">
              <Switch />
            </Form.Item>

            {(field.type === "text" || field.type === "textarea") && (
              <Form.Item label="Word Limit (Max Words)" name="maxWords" help={renderHelp("Maximum allowed words for this field")}>
                <InputNumber min={1} placeholder="e.g. 50" className="w-100" />
              </Form.Item>
            )}

            {(field.type === "text" || field.type === "textarea" || field.type === "url") && (
              <Form.Item label="Character Limit (Max Length)" name="maxLength" help={renderHelp("Maximum allowed characters")}>
                <InputNumber min={1} placeholder="e.g. 250" className="w-100" />
              </Form.Item>
            )}

            <Form.Item label="Group / Section" name="group" help={renderHelp("Select an existing group or type a new one")}>
              <AutoComplete
                placeholder="Group Title"
                options={existingGroups.map((g) => ({ value: g }))}
                allowClear
                filterOption={(inputValue, option) =>
                  option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
                }
              />
            </Form.Item>

            {field.type === "file" && (
              <>
                <Form.Item label="Allowed File Types" name="fileTypes">
                  <Select mode="multiple" placeholder="Select file types">
                    <Option value="image">Images (jpg, png, etc.)</Option>
                    <Option value="video">Videos (mp4, etc.)</Option>
                    <Option value="pdf">PDF Documents</Option>
                    <Option value="doc">Word Documents</Option>
                  </Select>
                </Form.Item>
                <Form.Item label="Max File Size (MB)" name="maxFileSize" help={renderHelp("Maximum allowed file size in MB")}>
                  <InputNumber min={1} placeholder="e.g. 5" className="w-100" />
                </Form.Item>
              </>
            )}

            <Form.Item label="Validate" name="validator">
              <Select placeholder="Select a rule" allowClear>
                <Option value="email">Email</Option>
                <Option value="url">URL</Option>
                <Option value="date">Date</Option>
                <Option value="number">Number</Option>
                <Option value="phone">Phone Number</Option>
                <Option value="alphanumeric">Alphanumeric</Option>
                <Option value="text">Text Only</Option>
                <Option value="file">File</Option>
              </Select>
            </Form.Item>
          </Panel>

          {(field.type === "radio" || field.type === "select" || field.type === "checkbox-group" || field.type === "checkbox") && (
            <Panel header="Options" key="options">
              <Form.List name="options">
                {(fieldsList, { add, remove }) => (
                  <>
                    {fieldsList.map(({ key, name, ...restField }) => (
                      <div key={key} className="config-option-row">
                        <Form.Item
                          {...restField}
                          name={[name, "label"]}
                          rules={[{ required: true, message: "Missing label" }]}
                          className="config-option-input"
                        >
                          <Input placeholder="Option Label" />
                        </Form.Item>
                        <Form.Item
                          {...restField}
                          name={[name, "value"]}
                          hidden={true}
                          className="d-none"
                        >
                          <Input />
                        </Form.Item>
                        <DeleteOutlined onClick={() => remove(name)} className="config-delete-icon" />
                      </div>
                    ))}
                    <Form.Item>
                      <Button type="dashed" onClick={() => add({ label: "New Option", value: `option_${fieldsList.length + 1}` })} block icon={<SettingOutlined />}>
                        Add Option
                      </Button>
                    </Form.Item>
                  </>
                )}
              </Form.List>
            </Panel>
          )}

          <Panel header="Conditional Logic" key="reactions">
            <div className="config-visibility-help">
              Define when this field should be visible.
            </div>

            <Form.Item label="When Field" name="reactionWhen" help={renderHelp("Select the field that controls visibility")}>
              <Select placeholder="Select field..." allowClear>
                {otherFields.map((f) => (
                  <Option key={f.id} value={f.id}>
                    {f.label} ({f.type})
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item noStyle shouldUpdate={(prev, curr) => prev.reactionWhen !== curr.reactionWhen}>
              {({ getFieldValue }) => {
                const selectedId = getFieldValue("reactionWhen");
                const selectedField = fields.find((f) => f.id === selectedId);
                if (!selectedId || !selectedField) return null;

                return (
                  <>
                    <Form.Item label="Is Value" name="reactionIs" help={renderHelp(`Value of "${selectedField.label}" to match`)}>
                      {selectedField.type === "boolean" || selectedField.type === "switch" || selectedField.type === "checkbox" ? (
                        <Select placeholder="Select value">
                          <Option value="true">True (Checked)</Option>
                          <Option value="false">False (Unchecked)</Option>
                        </Select>
                      ) : selectedField.type === "radio" || selectedField.type === "select" ? (
                        <Select placeholder="Select value">
                          {selectedField.options?.map((opt) => (
                            <Option key={opt.value} value={opt.value}>
                              {opt.label}
                            </Option>
                          ))}
                        </Select>
                      ) : selectedField.type === "number" ? (
                        <Input type="number" placeholder="Enter number..." />
                      ) : (
                        <Input placeholder="Enter text..." />
                      )}
                    </Form.Item>

                    <Form.Item label="Action" name="reactionAction" initialValue="show" help={renderHelp("What to do when condition matches")}>
                      <Select>
                        <Option value="show">Show this field</Option>
                        <Option value="hide">Hide this field</Option>
                      </Select>
                    </Form.Item>
                  </>
                );
              }}
            </Form.Item>
          </Panel>
        </Collapse>
      </Form>
    </div>
  );
};

export default GlobalFieldConfigPanel;
