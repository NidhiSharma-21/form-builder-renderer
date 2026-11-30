import React, { useState } from 'react';
import { Dropdown, Tag, Popover, Button, Space } from 'antd';
import { DownOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
const normalizeStatusKey = (raw) => {
  if (!raw) return "applied";
  const str = (
    typeof raw === "object"
      ? raw.status || raw.name || raw.stage || raw.title || ""
      : String(raw)
  )
    .trim()
    .toLowerCase();

  const s = str.replace(/\s+/g, "_");
  if (s === "in_review" || s === "review" || s === "under_review" || s === "underreview") {
    return "under_review";
  }
  if (s === "shortlist" || s === "shortlisted") return "shortlisted";
  if (s === "waitlist" || s === "waitlisted" || s === "waiting_list" || s === "waitinglist" || s === "waiting") {
    return "waitlist";
  }
  if (s === "runnerup" || s === "runner_up") return "runner_up";
  if (s === "win" || s === "winner") return "winner";
  if (s === "reject" || s === "rejected") return "rejected";
  if (s === "draft") return "draft";
  if (s === "applied" || s === "submitted" || s === "pending") return "applied";
  return s || "applied";
};

const ALL_STATUS_OPTIONS = [
    { key: 'draft', label: 'Draft' },
    { key: 'waitlist', label: 'Waitlist' },
    { key: 'applied', label: 'Applied' },
    { key: 'under_review', label: 'Under Review' },
    { key: 'shortlisted', label: 'Shortlisted' },
    { key: 'winner', label: 'Winner' },
    { key: 'runner_up', label: 'Runner-up' },
    { key: 'rejected', label: 'Rejected' },
];

// An application can only move forward along its lifecycle. Terminal statuses
// (Winner, Runner-up, Rejected) cannot be changed once selected.
const STATUS_TRANSITIONS = {
    waitlist: ['applied'],
    applied: ['under_review', 'rejected'],
    under_review: ['shortlisted', 'rejected'],
    shortlisted: ['winner', 'runner_up', 'rejected'],
    winner: [],
    runner_up: [],
    rejected: [],
    draft: ['applied'],
};

const STATUS_CHANGE_WARNINGS = {
    draft: {
        message:
            'This will move the draft submission to Applied so it can enter the review flow.',
        confirmLabel: 'Move to Applied',
    },
    applied: {
        message:
            'This will move the submission into the active applicant pool as Applied. From here it can progress through Under Review and Shortlisting.',
        confirmLabel: 'Move to Applied',
    },
    under_review: {
        message:
            'The application will move to Under Review. From here, the applicant can only be Shortlisted or Rejected.',
        confirmLabel: 'Move to Under Review',
    },
    shortlisted: {
        message:
            'The applicant will be Shortlisted for the next round. From here, they can be marked as Winner, Runner-up, or Rejected.',
        confirmLabel: 'Shortlist Applicant',
    },
    winner: {
        message:
            'The applicant will be declared the Winner. This is a final status and cannot be changed afterwards.',
        confirmLabel: 'Confirm Winner',
    },
    runner_up: {
        message:
            'The applicant will be declared the Runner-up. This is a final status and cannot be changed afterwards.',
        confirmLabel: 'Confirm Runner-up',
    },
    rejected: {
        message:
            'The application will be Rejected. This is a final status and cannot be changed afterwards.',
        confirmLabel: 'Confirm Rejection',
    },
};

const isStatusDisabled = (targetKey, currentStatus) => {
    const current = normalizeStatusKey(currentStatus);
    const target = normalizeStatusKey(targetKey);

    // Cannot change to the same status
    if (target === current) return true;

    const allowedTransitions = STATUS_TRANSITIONS[current] || [];
    return !allowedTransitions.includes(target);
};

const ApplicationStatusDropdown = ({ status, record, onStatusChange, disabled = false }) => {
    const [statusChangeConfirm, setStatusChangeConfirm] = useState({ visible: false, newStatus: null });

    const cleanStatus = normalizeStatusKey(
        status || record?.status || record?.applicationStage?.status || 'applied'
    );

    // Draft and Waitlist are only shown while they are the current status; they
    // are not forward-moving statuses for regular applicants.
    const sequenceOptions = ALL_STATUS_OPTIONS.filter(
        (option) =>
            (option.key !== 'waitlist' || cleanStatus === 'waitlist') &&
            (option.key !== 'draft' || cleanStatus === 'draft')
    );

    const items = sequenceOptions.map((option) => {
        const disabled = isStatusDisabled(option.key, cleanStatus);
        return {
            key: option.key,
            label: (
                <span style={{ color: disabled ? '#bfbfbf' : undefined }}>
                    {option.label}
                </span>
            ),
            disabled,
        };
    });

    const handleStatusChange = (value) => {
        const target = normalizeStatusKey(value);
        if (target && target !== cleanStatus && !isStatusDisabled(target, cleanStatus)) {
            setStatusChangeConfirm({
                visible: true,
                newStatus: target
            });
        }
    };

    const handleMenuClick = ({ key }) => {
        if (isStatusDisabled(key, cleanStatus)) return;
        handleStatusChange(key);
    };

    const confirmStatusChange = () => {
        onStatusChange(statusChangeConfirm.newStatus, record);
        setStatusChangeConfirm({ visible: false, newStatus: null });
    };

    const cancelStatusChange = () => {
        setStatusChangeConfirm({ visible: false, newStatus: null });
    };

    const getStatusColor = (s) => {
        const key = normalizeStatusKey(s);
        switch (key) {
            case 'draft': return 'default';
            case 'waitlist': return 'default';
            case 'applied': return 'blue';
            case 'under_review': return 'geekblue';
            case 'shortlisted': return 'purple';
            case 'rejected': return 'error';
            case 'winner': return 'gold';
            case 'runner_up': return 'cyan';
            default: return 'default';
        }
    };

    const getStatusLabel = (s) => {
        const key = normalizeStatusKey(s);
        const item = ALL_STATUS_OPTIONS.find(i => i.key === key);
        return item ? item.label : (s ? String(s).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Unknown');
    };

    const pendingStatus = statusChangeConfirm.newStatus;
    const pendingWarning = STATUS_CHANGE_WARNINGS[pendingStatus] || {};

    return (
        <Popover
            title={
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <ExclamationCircleOutlined style={{ color: '#faad14' }} />
                    <span>Confirm Status Change</span>
                </span>
            }
            trigger="click"
            open={statusChangeConfirm.visible}
            onOpenChange={(visible) => {
                if (!visible) {
                    cancelStatusChange();
                }
            }}
            content={
                <div style={{ maxWidth: 320 }}>
                    <p style={{ margin: '0 0 10px' }}>
                        Change status from <strong>{getStatusLabel(cleanStatus)}</strong> to{' '}
                        <strong>{getStatusLabel(pendingStatus)}</strong>?
                    </p>
                    {pendingWarning.message && (
                        <div
                            style={{
                                display: 'flex',
                                gap: 8,
                                padding: '8px 10px',
                                borderRadius: 6,
                                backgroundColor: '#fffbeb',
                                border: '1px solid #fde68a',
                                color: '#92400e',
                                fontSize: 12,
                                lineHeight: 1.5,
                            }}
                        >
                            <ExclamationCircleOutlined style={{ marginTop: 2, flexShrink: 0 }} />
                            <span>{pendingWarning.message}</span>
                        </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                        <Button size="small" onClick={cancelStatusChange}>
                            Cancel
                        </Button>
                        <Button
                            type="primary"
                            size="small"
                            onClick={confirmStatusChange}
                            style={{ backgroundColor: "#7000c0", borderColor: "#7000c0" }}
                        >
                            {pendingWarning.confirmLabel || 'Yes, Change Status'}
                        </Button>
                    </div>
                </div>
            }
        >
            <Dropdown menu={{ items, onClick: handleMenuClick }} trigger={['click']} disabled={disabled}>
                <Tag
                    color={getStatusColor(cleanStatus)}
                    className={`cic-status-dropdown-tag ${disabled ? 'disabled' : ''}`}
                >
                    <Space size={6}>
                        <span>{getStatusLabel(cleanStatus)}</span>
                        {!disabled && <DownOutlined className="cic-status-chevron" />}
                    </Space>
                </Tag>
            </Dropdown>
        </Popover>
    );
};

export default ApplicationStatusDropdown;
