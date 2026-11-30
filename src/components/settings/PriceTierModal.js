import React from "react";
import { Modal, Form, Input, Row, Col, DatePicker, InputNumber, message } from "antd";
import dayjs from "dayjs";
import { getCurrencySymbol } from "../currencyData";

const PriceTierModal = ({
  open,
  editingIndex,
  form,
  currency,
  onOk,
  onCancel,
}) => {
  return (
    <Modal
      centered
      title={
        <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
          {editingIndex !== null ? "Edit Price Tier" : "Add Price Tier"}
        </div>
      }
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      okText={editingIndex !== null ? "Update Tier" : "Save Tier"}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          name="name"
          label={<span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>Tier Name</span>}
          rules={[
            {
              required: true,
              message: "Please enter tier name (e.g. Early bird, Standard, Delegate)",
            },
          ]}
        >
          <Input placeholder="e.g. Early bird" className="cic-form-input-lg" />
        </Form.Item>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="windowOpens"
              label={<span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>Window Opens</span>}
              rules={[
                { required: true, message: "Select opening date & time" },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    const closes = getFieldValue("windowCloses");
                    if (!value || !closes) return Promise.resolve();
                    if (dayjs(value).isAfter(dayjs(closes))) {
                      return Promise.reject(new Error("Window open date cannot be after window close date"));
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <DatePicker
                showTime
                format="DD/MM/YYYY HH:mm"
                placeholder="Select opening date & time"
                className="cic-form-input-lg w-100"
                style={{ width: "100%" }}
                disabledDate={(current) => {
                  if (!current) return false;
                  if (current.isBefore(dayjs().startOf("day"))) return true;
                  const closes = form.getFieldValue("windowCloses");
                  if (closes) return current.isAfter(dayjs(closes).endOf("day"));
                  return false;
                }}
                onChange={(d) => {
                  const closes = form.getFieldValue("windowCloses");
                  if (d && closes && d.isAfter(dayjs(closes))) {
                    message.error("Window open date cannot be after window close date.");
                  }
                  form.validateFields(["windowCloses"]);
                }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="windowCloses"
              label={<span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>Window Closes</span>}
              rules={[
                { required: true, message: "Select closing date & time" },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    const opens = getFieldValue("windowOpens");
                    if (!value || !opens) return Promise.resolve();
                    if (dayjs(value).isBefore(dayjs(opens))) {
                      return Promise.reject(new Error("Window close date cannot be before window open date"));
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <DatePicker
                showTime
                format="DD/MM/YYYY HH:mm"
                placeholder="Select closing date & time"
                className="cic-form-input-lg w-100"
                style={{ width: "100%" }}
                disabledDate={(current) => {
                  if (!current) return false;
                  if (current.isBefore(dayjs().startOf("day"))) return true;
                  const opens = form.getFieldValue("windowOpens");
                  if (opens) return current.isBefore(dayjs(opens).startOf("day"));
                  return false;
                }}
                onChange={(d) => {
                  const opens = form.getFieldValue("windowOpens");
                  if (d && opens && d.isBefore(dayjs(opens))) {
                    message.error("Window close date cannot be before window open date.");
                  }
                  form.validateFields(["windowOpens"]);
                }}
              />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="price"
              label={<span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>{`Price (${getCurrencySymbol(currency)})`}</span>}
              rules={[{ required: true, message: "Enter tier price" }]}
            >
              <InputNumber
                controls={false}
                min={0}
                placeholder="2000"
                className="cic-form-input-lg w-100"
                style={{ width: "100%" }}
                prefix={getCurrencySymbol(currency)}
                onKeyDown={(e) => {
                  if (["-", "+", "e", "E"].includes(e.key)) {
                    e.preventDefault();
                    return;
                  }
                  const allowedNavKeys = [
                    "Backspace",
                    "Delete",
                    "Tab",
                    "Escape",
                    "Enter",
                    "ArrowLeft",
                    "ArrowRight",
                    "ArrowUp",
                    "ArrowDown",
                    "Home",
                    "End",
                  ];
                  if (allowedNavKeys.includes(e.key) || e.ctrlKey || e.metaKey) {
                    return;
                  }
                  if (!/^[0-9.]$/.test(e.key)) {
                    e.preventDefault();
                  }
                  if (e.key === "." && e.target.value?.includes(".")) {
                    e.preventDefault();
                  }
                }}
                onKeyPress={(e) => {
                  if (!/[0-9.]/.test(e.key)) {
                    e.preventDefault();
                  }
                }}
                parser={(v) => (v ? String(v).replace(/[^0-9.]/g, "") : "")}
                onPaste={(e) => {
                  const pasteData = e.clipboardData?.getData("text") || "";
                  if (!/^[0-9.]*$/.test(pasteData)) {
                    e.preventDefault();
                  }
                }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="minQuantity"
              label={<span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>Minimum Quantity</span>}
            >
              <InputNumber
                controls={false}
                min={1}
                placeholder="1"
                className="cic-form-input-lg w-100"
                style={{ width: "100%" }}
                onKeyDown={(e) => {
                  if (["-", "+", "e", "E", "."].includes(e.key)) {
                    e.preventDefault();
                    return;
                  }
                  const allowedNavKeys = [
                    "Backspace",
                    "Delete",
                    "Tab",
                    "Escape",
                    "Enter",
                    "ArrowLeft",
                    "ArrowRight",
                    "ArrowUp",
                    "ArrowDown",
                    "Home",
                    "End",
                  ];
                  if (allowedNavKeys.includes(e.key) || e.ctrlKey || e.metaKey) {
                    return;
                  }
                  if (!/^[0-9]$/.test(e.key)) {
                    e.preventDefault();
                  }
                }}
                onKeyPress={(e) => {
                  if (!/[0-9]/.test(e.key)) {
                    e.preventDefault();
                  }
                }}
                parser={(v) => (v ? String(v).replace(/\D/g, "") : "")}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
};

export default PriceTierModal;
