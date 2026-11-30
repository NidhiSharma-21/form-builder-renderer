import React from "react";
import { Modal, Form, Input, Row, Col, InputNumber } from "antd";
import { getCurrencySymbol } from "../currencyData";

const SlotPricingModal = ({
  open,
  editingIndex,
  form,
  currency,
  onOk,
  onCancel,
}) => {
  return (
    <Modal
      title={editingIndex !== null ? "Edit Slot" : "Add Slot"}
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      okText={editingIndex !== null ? "Update Slot" : "Save Slot"}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          name="name"
          label="Slot Name"
          rules={[
            {
              required: true,
              message: "Please enter slot name (e.g. Main users slot)",
            },
          ]}
        >
          <Input placeholder="e.g. Main users slot" className="cic-form-input-lg" />
        </Form.Item>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="duration"
              label="Duration (in minutes)"
              rules={[{ required: true, message: "Enter duration in minutes" }]}
            >
              <InputNumber
                controls={false}
                min={1}
                placeholder="60"
                addonAfter="mins"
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
          <Col span={12}>
            <Form.Item
              name="price"
              label={`Price (${getCurrencySymbol(currency)})`}
              rules={[{ required: true, message: "Enter slot price" }]}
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
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="minQuantity"
              label="Min Quantity"
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    const maxVal = getFieldValue("maxQuantity");
                    if (
                      value !== null &&
                      value !== undefined &&
                      value !== "" &&
                      maxVal !== null &&
                      maxVal !== undefined &&
                      maxVal !== ""
                    ) {
                      if (Number(value) > Number(maxVal)) {
                        return Promise.reject(
                          new Error("Min Quantity cannot be greater than Max Quantity")
                        );
                      }
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <InputNumber
                controls={false}
                min={1}
                placeholder="e.g. 1"
                className="cic-form-input-lg w-100"
                style={{ width: "100%" }}
                onChange={() => {
                  form.validateFields(["maxQuantity"]);
                }}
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
          <Col span={12}>
            <Form.Item
              name="maxQuantity"
              label="Max Quantity"
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    const minVal = getFieldValue("minQuantity");
                    if (
                      value !== null &&
                      value !== undefined &&
                      value !== "" &&
                      minVal !== null &&
                      minVal !== undefined &&
                      minVal !== ""
                    ) {
                      if (Number(value) < Number(minVal)) {
                        return Promise.reject(
                          new Error("Max Quantity cannot be less than Min Quantity")
                        );
                      }
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <InputNumber
                controls={false}
                min={1}
                placeholder="e.g. 100"
                className="cic-form-input-lg w-100"
                style={{ width: "100%" }}
                onChange={() => {
                  form.validateFields(["minQuantity"]);
                }}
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

export default SlotPricingModal;
