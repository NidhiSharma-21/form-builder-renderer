import React from "react";
import { Card, Form, Input, Radio, Select } from "antd";

const BasicInfoCard = ({
  formTitle,
  setFormTitle,
  formType,
  setFormType,
  setSelectedEvent,
  setSelectedEventName,
  setEventStartDate,
  setEventEndDate,
  selectedEvent,
  combinedEventOptions = [],
  handleEventSelect,
  loadingEvents,
  // Launched from the event creation stepper: the stepper already fixed the
  // form type (event) and the associated event.
  hideFormIdentity = false,
}) => {
  const clearAssociatedEvent = () => {
    setSelectedEvent("");
    setSelectedEventName("");
    setEventStartDate(null);
    setEventEndDate(null);
  };


  const handleFormTypeChange = (val) => {
    setFormType(val);
    if (val === "standalone") {
      clearAssociatedEvent();
    }
  };

  return (
    <Card
      title={<span className="cic-section-title">Basic Information</span>}
      className="cic-section-card"
    >
      <Form.Item label="Form Title" required>
        <Input
          size="large"
          placeholder="Enter form title"
          value={formTitle}
          onChange={(e) => setFormTitle(e.target.value)}
          className="cic-form-input-lg"
        />
      </Form.Item>

      {!hideFormIdentity && (
        <>
          <Form.Item label="Form Type" required>
            <Radio.Group
              value={formType || "standalone"}
              onChange={(e) => handleFormTypeChange(e.target.value)}
            >
              <Radio value="standalone">Standalone Form</Radio>
              <Radio value="event">Event Form</Radio>
            </Radio.Group>
          </Form.Item>

          {formType === "event" && (
            <Form.Item label="Associated Event" required>
              <Select
                showSearch
                allowClear
                placeholder="Select event to associate"
                size="large"
                value={selectedEvent ? String(selectedEvent) : undefined}
                onChange={(val) => handleEventSelect(val || "")}
                loading={loadingEvents}
                optionFilterProp="label"
                filterOption={(input, option) => {
                  if (!input) return true;
                  const q = String(input).toLowerCase().trim();
                  const labelStr = String(option?.label || option?.children || "").toLowerCase();
                  const valStr = String(option?.value || "").toLowerCase();
                  const typeStr = String(option?.raw?.eventType || "").toLowerCase();
                  return labelStr.includes(q) || valStr.includes(q) || typeStr.includes(q);
                }}
                options={combinedEventOptions}
                className="cic-form-input-lg"
              />
            </Form.Item>
          )}
        </>
      )}
    </Card>
  );
};

export default BasicInfoCard;
