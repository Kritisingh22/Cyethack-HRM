/* ============================================================
   Leave request details — the dialog behind every calendar event,
   team panel row and agenda entry.

   Renders the stored record only (no invented fields) and offers
   the actions the viewer is allowed to take: owners can cancel a
   pending request and jump to its row in the history table; the
   selected approver gets a shortcut to the approval queue.
   ============================================================ */
import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Pill } from '@/components/ui/primitives';
import { useApp } from '@/store/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { isApiSession } from '@/api/client';
import { apiErrorMessage } from '@/api/services/http';
import { officialDownloadLeaveAttachment } from '@/store/apiBridge';
import { LEAVE_STATUS_COLORS } from '@/lib/attendance';
import {
  authorityBadgeStyle,
  authorityForRole,
  canDecideLeave,
  sentToLabel,
  titleRole,
} from '@/lib/leaveApproval';
import { dateRange, niceDate, stampText } from '@/lib/date';
import type { LeaveRequest } from '@/types';

interface LeaveRequestModalProps {
  request: LeaveRequest;
  onClose: () => void;
  /** scroll the owner's history table to this request */
  onShowInList?: (id: string) => void;
  /** jump to the approval queue (selected approver, pending only) */
  onOpenApprovals?: () => void;
  /** owner's cancel action for a pending request */
  onCancel?: (request: LeaveRequest) => void;
}

export function LeaveRequestModal({
  request,
  onClose,
  onShowInList,
  onOpenApprovals,
  onCancel,
}: LeaveRequestModalProps) {
  const { data } = useApp();
  const { user } = useAuth();
  const { toast } = useToast();
  const myId = user?.employeeId ?? '';
  const isOwner = Boolean(myId) && request.employeeId === myId;
  const employee = data.employees.find((e) => e.id === request.employeeId);
  const [downloading, setDownloading] = useState(false);

  const canDecide = canDecideLeave(
    request,
    { id: user?.id ?? '', employeeId: myId, role: user?.role },
    data.employees,
  );

  const downloadAttachment = async () => {
    if (!request.attachment || downloading) return;
    if (!isApiSession()) {
      toast('Attachments are stored on the server and available in API sessions.', 'info');
      return;
    }
    setDownloading(true);
    try {
      await officialDownloadLeaveAttachment(request.id, request.attachment.name);
    } catch (err) {
      toast(apiErrorMessage(err), 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      title={`Leave Request — ${request.id}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} type="button">
            Close
          </button>
          {isOwner && onShowInList ? (
            <button className="btn btn-outline" onClick={() => onShowInList(request.id)} type="button">
              Show in my requests
            </button>
          ) : null}
          {canDecide && onOpenApprovals ? (
            <button
              className="btn btn-outline"
              onClick={() => {
                onClose();
                onOpenApprovals();
              }}
              type="button"
            >
              Open Leave Approvals
            </button>
          ) : null}
          {isOwner && request.status === 'Pending' && onCancel ? (
            <button className="btn btn-danger-outline" onClick={() => onCancel(request)} type="button">
              Cancel request
            </button>
          ) : null}
        </>
      }
    >
      <div className="detail-grid" style={{ marginBottom: 14 }}>
        <dt>Employee</dt>
        <dd>
          {employee?.name || request.employeeName || request.employeeId}
          {isOwner ? ' (you)' : ''} · <span className="num">{request.employeeId}</span>
          {employee?.designation || request.employeeDesignation ? (
            <> · {employee?.designation || request.employeeDesignation}</>
          ) : null}
        </dd>
        <dt>Type</dt>
        <dd>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <span className="cal-dot" style={{ background: LEAVE_STATUS_COLORS[request.status] }} />
            {request.type}
            {request.halfDay ? ' · Half day' : ''}
          </span>
        </dd>
        <dt>Dates</dt>
        <dd>
          {dateRange(request.from, request.to)} · {request.days} day{request.days === 1 ? '' : 's'}
        </dd>
        <dt>Applied on</dt>
        <dd>{niceDate(request.appliedOn)}</dd>
        <dt>Reason</dt>
        <dd style={{ whiteSpace: 'normal' }}>{request.reason || '—'}</dd>
        {request.emergencyContact ? (
          <>
            <dt>Emergency contact</dt>
            <dd>{request.emergencyContact}</dd>
          </>
        ) : null}
        <dt>Attachment</dt>
        <dd>
          {request.attachment ? (
            <button
              className="btn btn-outline btn-sm"
              onClick={() => void downloadAttachment()}
              disabled={downloading}
              type="button"
            >
              {downloading ? 'Downloading…' : `Download ${request.attachment.name}`}
            </button>
          ) : (
            'None'
          )}
        </dd>
        <dt>Sent to</dt>
        <dd>
          <span
            className="chip"
            style={authorityBadgeStyle(
              request.assignedApproverRole
                ? authorityForRole(request.assignedApproverRole) || request.approvalAuthority
                : request.approvalAuthority,
            )}
          >
            {sentToLabel(request)}
          </span>
          {request.assignedApproverRole ? (
            <span style={{ color: 'var(--muted)', fontSize: 12, marginLeft: 8 }}>
              Selected individual approver · {titleRole(request.assignedApproverRole)}
            </span>
          ) : null}
        </dd>
        <dt>Status</dt>
        <dd>
          <Pill status={request.status} />
          {request.selfApproved ? (
            <span style={{ color: 'var(--muted)', fontSize: 12, marginLeft: 8 }}>
              Self-approved (legacy)
            </span>
          ) : null}
        </dd>
        <dt>Decided by</dt>
        <dd>
          {request.status === 'Pending'
            ? 'Awaiting decision'
            : request.decidedByName || (request.selfApproved ? 'Self' : 'Approver')}
          {request.decidedByRole ? ` (${titleRole(request.decidedByRole)})` : ''}
          {request.decidedAt ? (
            <span style={{ color: 'var(--muted)', fontSize: 12, marginLeft: 8 }}>
              {request.status === 'Cancelled' ? 'Cancelled' : 'Decided'} {stampText(request.decidedAt)}
            </span>
          ) : null}
        </dd>
        <dt>Decision note</dt>
        <dd>{request.decisionNote || request.managerNote || '—'}</dd>
      </div>
      {canDecide ? (
        <div className="info-note">
          You are the selected approver for this pending request. Approve or reject it from Leave Approvals.
        </div>
      ) : null}
    </Modal>
  );
}
