import React, { useState } from "react";
import { Form, Checkbox, Modal, Button } from "antd";

const decodeHtml = (html) => {
  if (!html || typeof html !== "string") return "";
  let decoded = html.trim();
  if (/&lt;[a-z/]/i.test(decoded)) {
    decoded = decoded
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, String.fromCharCode(34))
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
  }
  return decoded;
};

const GlobalFormPreviewTermsAndConditions = ({
  termsConfig,
  fieldName = "tncAccepted",
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const tncList = termsConfig?.tncList || [];
  const hasTerms = Boolean(termsConfig?.hasTnc || termsConfig?.requiresTnc || tncList.length > 0);

  if (!hasTerms) {
    return null;
  }

  const isRequired = Boolean(termsConfig?.requiresTnc);

  return (
    <div className="global-form-tnc-box">
      <div className="tnc-box-header">
        <span className="tnc-box-title">
          Terms and conditions {isRequired && <span className="tnc-required-star">*</span>}
        </span>
      </div>

      <div className="tnc-box-link-row">
        <button
          type="button"
          className="tnc-modal-trigger"
          onClick={() => setIsModalOpen(true)}
        >
          Click here
        </button>{" "}
        to read the privacy policy and the T&C's
      </div>

      <Form.Item
        name={fieldName}
        valuePropName="checked"
        className="tnc-checkbox-item"
        rules={[
          {
            validator: (_, value) => {
              if (isRequired && !value) {
                return Promise.reject(
                  new Error("Please accept the terms and conditions to proceed")
                );
              }
              return Promise.resolve();
            },
          },
        ]}
      >
        <Checkbox>I have read and agree to these terms</Checkbox>
      </Form.Item>

      <Modal
        title="Terms and Conditions"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={[
          <Button
            key="close"
            type="primary"
            onClick={() => setIsModalOpen(false)}
            className="tnc-modal-close-btn"
          >
            I Understand
          </Button>,
        ]}
        width={650}
        centered
        className="global-form-tnc-modal"
      >
        <div className="tnc-modal-content-list" style={{ maxHeight: "60vh", overflowY: "auto", padding: "8px 0" }}>
          {tncList.length > 0 ? (
            tncList.map((item, idx) => {
              const rawHtml = decodeHtml(item.content || item.tncText || item.title || "");
              return (
                <div key={idx} className="tnc-modal-item" style={{ marginBottom: 16 }}>
                  <div
                    className="tnc-modal-item-content"
                    style={{
                      fontSize: "14px",
                      lineHeight: 1.6,
                      color: "#475569",
                    }}
                    dangerouslySetInnerHTML={{
                      __html: rawHtml,
                    }}
                  />
                </div>
              );
            })
          ) : (
            <div style={{ color: "#64748b", fontSize: "14px" }}>
              Please review the standard terms and conditions before submitting your response.
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default GlobalFormPreviewTermsAndConditions;
