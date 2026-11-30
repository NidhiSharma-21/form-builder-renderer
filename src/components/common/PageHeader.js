import React from "react";
import { Typography, Button, Breadcrumb } from "antd";
import { RightOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

const { Title } = Typography;

const PageHeader = ({ title, breadcrumbItems, actionButton }) => {
  const navigate = useNavigate();

  return (
    <div className="page-header-wrapper" style={{ marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        {breadcrumbItems && breadcrumbItems.length > 0 && (
          <Breadcrumb separator={<RightOutlined style={{ fontSize: 10 }} />} className="breadcrumbs-wrapper" style={{ marginBottom: 8 }}>
            {breadcrumbItems.map((item, index) => {
              const isLast = index === breadcrumbItems.length - 1;
              const isClickable = Boolean(item.path && !item.disabled && !isLast);

              return (
                <Breadcrumb.Item
                  key={index}
                  href={isClickable ? "#" : undefined}
                  onClick={(e) => {
                    if (isClickable) {
                      e.preventDefault();
                      navigate(item.path, { state: item.state });
                    }
                  }}
                  className={
                    isLast
                      ? "breadcrumb-active"
                      : item.disabled
                      ? "breadcrumb-disabled"
                      : isClickable
                      ? "breadcrumb-link"
                      : "breadcrumb-text"
                  }
                >
                  {item.title}
                </Breadcrumb.Item>
              );
            })}
          </Breadcrumb>
        )}
        <Title level={2} style={{ margin: 0, fontWeight: 700, fontFamily: "'Roboto', sans-serif !important" }}>
          {title}
        </Title>
      </div>
      {actionButton && (
        <div className="page-header-action">
          {actionButton}
        </div>
      )}
    </div>
  );
};

export default PageHeader;
