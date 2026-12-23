/* ============================================================
   Apply for Leave — validated form backed by the real API.

   Rules:
   • leave can be applied for today or future dates only
   • start ≤ end, and half day applies to a single date
   • the range must contain at least one working day
   • the range may not overlap a Pending / Approved request
   • one individual authorized approver must be selected
   • optional supporting attachment (uploaded after the request is saved)
   ============================================================ */
import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useApp } from '@/store/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { isApiSession } from '@/api/client';
import { apiErrorMessage } from '@/api/services/http';
import { API_LEAVE_TYPES } from '@/api/realMap';
import { officialCreateLeave, officialFetchLeaveApprovers } from '@/store/apiBridge';
import { LEAVE_TYPES, countWorkingDays, requestOn } from '@/lib/attendance';
import { todayISO } from '@/lib/date';
import {
  approverHintForRole,
  authorityForRole,
  titleRole,
} from '@/lib/leaveApproval';
import type { LeaveApproverCandidate, Role } from '@/types';

interface ApplyLeaveModalProps {
  presetDate?: string;
  onClose: () => void;
}

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_ATTACHMENT_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.doc', '.docx'];
const ALLOWED_ATTACHMENT_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function allowedRolesFor(role: Role | undefined | null): string[] {
  switch (role) {
    case 'HR':
      return ['MANAGER', 'ADMIN', 'SUPER_ADMIN'];
    case 'MANAGER':
      return ['HR', 'ADMIN', 'SUPER_ADMIN'];
    case 'ADMIN':
      return ['SUPER_ADMIN'];
    case 'SUPER_ADMIN':
      return ['ADMIN', 'SUPER_ADMIN'];
    default:
      return ['MANAGER', 'HR'];
  }
}

export function ApplyLeaveModal({ presetDate, onClose }: ApplyLeaveModalProps) {
  const { data, dispatch, nextId, audit, notify } = useApp();
  const { user } = useAuth();
  const { toast } = useToast();

  const apiSession = isApiSession();
  const myId = user?.employeeId ?? '';
  const me = data.employees.find((e) => e.id === myId);
  const today = todayISO();
  const initial = presetDate && presetDate >= today ? presetDate : today;
  const role = user?.role;

  const [type, setType] = useState('');
  const [from, setFrom] = useState(initial);
  const [to, setTo] = useState(initial);
  const [halfDay, setHalfDay] = useState(false);
  const [reason, setReason] = useState('');
  const [contact, setContact] = useState('');
  const [approvers, setApprovers] = useState<LeaveApproverCandidate[]>([]);
  const [approversLoading, setApproversLoading] = useState(apiSession);
  const [approversError, setApproversError] = useState('');
  const [approverId, setApproverId] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    if (!apiSession) {
      const allowed = allowedRolesFor(role);
      const inferred: LeaveApproverCandidate[] = [];
      for (const e of data.employees) {
        if (e.id === myId) continue;
        const deptName =
          data.departments.find((d) => d.id === e.dept)?.name?.toLowerCase() ?? '';
        const designation = (e.designation || '').toLowerCase();
        const rawRole = (e.role || '').toUpperCase();
        let inferredRole = rawRole;
        if (!inferredRole) {
          if (deptName.includes('human') || designation.includes('hr')) inferredRole = 'HR';
          else if (designation.includes('manager') || designation.includes('lead')) inferredRole = 'MANAGER';
          else if (designation.includes('admin')) inferredRole = 'ADMIN';
          else if (designation.includes('super admin')) inferredRole = 'SUPER_ADMIN';
          else inferredRole = 'EMPLOYEE';
        }
        if (!allowed.includes(inferredRole)) continue;
        const authority = authorityForRole(inferredRole);
        if (!authority) continue;
        inferred.push({
          id: e.id,
          name: e.name,
          fullName: e.name,
          email: e.email || '',
          role: inferredRole,
          roleLabel: titleRole(inferredRole),
          authority,
          employeeId: e.id,
          department: deptName,
          designation: e.designation || '',
          isReportingManager: me?.manager === e.id,
        });
      }
      inferred.sort((a, b) => {
        if (a.isReportingManager !== b.isReportingManager) return a.isReportingManager ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      setApprovers(inferred);
      setApproversLoading(false);
      setApproversError('');
      return () => {
        cancelled = true;
      };
    }

    setApproversLoading(true);
    setApproversError('');
    officialFetchLeaveApprovers()
      .then((list) => {
        if (cancelled) return;
        setApprovers(list);
        setApproverId((current) => (list.some((a) => a.id === current) ? current : ''));
      })
      .catch((err) => {
        if (cancelled) return;
        setApprovers([]);
        setApproverId('');
        setApproversError(apiErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setApproversLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiSession, role, data.employees, data.departments, myId, me?.manager]);

  const selectedApprover = approvers.find((a) => a.id === approverId);

  const workDays = useMemo(
    () => (from && to && from <= to ? countWorkingDays(from, to, data.holidays) : 0),
    [from, to, data.holidays],
  );

  const onPickFile = (next: File | null) => {
    if (!next) {
      setAttachment(null);
      return;
    }
    const lower = next.name.toLowerCase();
    const extensionOk = ALLOWED_ATTACHMENT_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!extensionOk || (next.type && !ALLOWED_ATTACHMENT_MIME.has(next.type))) {
      setErrors(['Attachment must be a PDF, image (JPG/PNG) or Word document.']);
      setAttachment(null);
      return;
    }
    if (next.size > MAX_ATTACHMENT_BYTES) {
      setErrors(['Attachment must be 10 MB or smaller.']);
      setAttachment(null);
      return;
    }
    setErrors([]);
    setAttachment(next);
  };

  const submit = async () => {
    if (submitting) return;
    const problems: string[] = [];
    const bad: Record<string, boolean> = {};

    if (!type) {
      problems.push('Select a leave type.');
      bad.type = true;
    }
    if (!from) {
      problems.push('Pick a start date.');
      bad.from = true;
    }
    if (!to) {
      problems.push('Pick an end date.');
      bad.to = true;
    }
    if (from && to && from > to) {
      problems.push('Start date cannot be after the end date.');
      bad.from = true;
      bad.to = true;
    }
    if (from && from < today) {
      problems.push('Leave can only be applied for today or future dates.');
      bad.from = true;
    }
    if (halfDay && from !== to) {
      problems.push('Half day applies to a single date — set the same start and end date.');
      bad.to = true;
    }
    if (!reason.trim()) {
      problems.push('Reason cannot be empty.');
      bad.reason = true;
    }
    if (!selectedApprover) {
      problems.push(
        approversError
          ? 'Could not load authorized approvers. Please retry.'
          : approvers.length
            ? 'Select who should approve this leave request.'
            : 'No authorized approver is currently available for your role. Ask HR/Admin to activate an eligible approver.',
      );
      bad.approverId = true;
    }
    if (from && to && from <= to) {
      if (workDays === 0) problems.push('The selected dates fall only on weekends or holidays.');
      const overlap = data.leaveRequests.find(
        (r) =>
          r.employeeId === myId &&
          (r.status === 'Pending' || r.status === 'Approved') &&
          from <= r.to &&
          to >= r.from,
      );
      if (overlap) problems.push(`These dates overlap with request ${overlap.id} (${overlap.status}).`);
      const existing = requestOn(data.leaveRequests, myId, from);
      if (existing && existing.status === 'Approved' && type === 'Work From Home') {
        problems.push(`You already have an approved ${existing.type} on ${from}.`);
      }
    }

    setInvalid(bad);
    setErrors(problems);
    if (problems.length || !selectedApprover) return;

    setSubmitting(true);
    try {
      if (apiSession) {
        const result = await officialCreateLeave(
          {
            type,
            from,
            to,
            halfDay,
            reason: reason.trim(),
            emergencyContact: contact.trim() || undefined,
            approverId: selectedApprover.id,
            approverRole: selectedApprover.role,
            approvalAuthority: selectedApprover.authority,
          },
          attachment,
        );
        const realId = result.leave?._id ? String(result.leave._id) : '';
        if (result.attachmentError) {
          toast(
            `Leave request${realId ? ` ${realId}` : ''} submitted, but the attachment could not be uploaded: ${result.attachmentError}`,
            'error',
          );
        } else {
          toast(
            `Leave request${realId ? ` ${realId}` : ''} submitted — pending approval by ${selectedApprover.name}.`,
            'success',
          );
        }
        onClose();
        return;
      }

      // Demo session fallback (the real session path above always calls the API).
      const id = nextId('LR', 4);
      dispatch({
        type: 'add',
        collection: 'leaveRequests',
        prepend: true,
        item: {
          id,
          employeeId: myId,
          type,
          from,
          to,
          days: halfDay ? 0.5 : workDays,
          halfDay,
          reason: reason.trim(),
          emergencyContact: contact.trim(),
          appliedOn: today,
          status: 'Pending',
          managerNote: '',
          decisionNote: '',
          approvalAuthority: selectedApprover.authority,
          assignedApproverId: selectedApprover.id,
          assignedApproverName: selectedApprover.name,
          assignedApproverRole: selectedApprover.role,
          applicantRole: role,
          selfApproved: false,
          ...(attachment
            ? {
                attachment: {
                  name: attachment.name,
                  mimeType: attachment.type,
                  size: attachment.size,
                },
              }
            : {}),
        },
      });
      audit('Leave requested', id, me?.name ?? 'Employee');
      notify(
        `${me?.name ?? 'An employee'} applied for ${type} (${from}${to !== from ? ` – ${to}` : ''}) — sent to ${selectedApprover.name}`,
      );
      toast(`Leave request ${id} submitted — pending approval by ${selectedApprover.name}.`, 'success');
      onClose();
    } catch (err) {
      const message = apiErrorMessage(err);
      setErrors([message]);
      toast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Apply for Leave"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} type="button" disabled={submitting}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={() => void submit()}
            type="button"
            disabled={
              submitting ||
              approversLoading ||
              Boolean(approversError) ||
              approvers.length === 0
            }
          >
            {submitting ? 'Submitting…' : 'Submit Leave Request'}
          </button>
        </>
      }
    >
      <div className="form-2col">
        <div className="field">
          <label htmlFor="alName">Employee name</label>
          <input id="alName" value={me?.name ?? ''} disabled />
        </div>
        <div className="field">
          <label htmlFor="alId">Employee ID</label>
          <input id="alId" value={myId} disabled />
        </div>
      </div>

      <div className={`field${invalid.type ? ' invalid' : ''}`}>
        <label htmlFor="alType">Leave type</label>
        <select
          id="alType"
          value={type}
          onChange={(e) => setType(e.target.value)}
          disabled={submitting}
        >
          <option value="">Select leave type…</option>
          {(isApiSession() ? API_LEAVE_TYPES : LEAVE_TYPES).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <div className="err">Please select a leave type.</div>
      </div>

      <div className="form-2col">
        <div className={`field${invalid.from ? ' invalid' : ''}`}>
          <label htmlFor="alFrom">Start date</label>
          <input
            id="alFrom"
            type="date"
            min={today}
            value={from}
            disabled={submitting}
            onChange={(e) => {
              setFrom(e.target.value);
              if (!to || to < e.target.value) setTo(e.target.value);
            }}
          />
          <div className="err">Pick a valid start date.</div>
        </div>
        <div className={`field${invalid.to ? ' invalid' : ''}`}>
          <label htmlFor="alTo">End date</label>
          <input
            id="alTo"
            type="date"
            min={from || today}
            value={to}
            disabled={submitting}
            onChange={(e) => setTo(e.target.value)}
          />
          <div className="err">Pick a valid end date.</div>
        </div>
      </div>

      <label className="check-row">
        <input
          type="checkbox"
          checked={halfDay}
          disabled={submitting}
          onChange={(e) => setHalfDay(e.target.checked)}
        />
        Half day (single-day leave only)
      </label>

      <div className={`field${invalid.reason ? ' invalid' : ''}`}>
        <label htmlFor="alReason">Reason for leave</label>
        <textarea
          id="alReason"
          placeholder="Briefly describe the reason…"
          value={reason}
          disabled={submitting}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="err">Reason cannot be empty.</div>
      </div>

      <div className="field">
        <label htmlFor="alContact">Emergency contact (optional)</label>
        <input
          id="alContact"
          type="tel"
          placeholder="Phone number while on leave"
          value={contact}
          disabled={submitting}
          onChange={(e) => setContact(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="alAttachment">Supporting document (optional)</label>
        <input
          id="alAttachment"
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
          disabled={submitting}
          onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
        />
        <div className="field-hint">
          {attachment
            ? `${attachment.name} · ${Math.max(1, Math.round(attachment.size / 1024))} KB`
            : 'PDF, image or Word document, up to 10 MB.'}
        </div>
      </div>

      <div className="field-hint">
        {from && to && from <= to
          ? `${workDays} working day${workDays === 1 ? '' : 's'} selected (weekends and holidays excluded).`
          : 'Pick a date range to see the working-day count.'}
      </div>

      <div className={`field${invalid.approverId ? ' invalid' : ''}`}>
        <label htmlFor="alApprover">Send for approval to</label>
        {approversLoading ? (
          <div className="info-note">Loading authorized approvers…</div>
        ) : approversError ? (
          <div className="form-error show" role="alert">
            Could not load approvers: {approversError}
          </div>
        ) : approvers.length === 0 ? (
          <div className="info-note">
            No authorized approver is available for your role right now. Please contact HR/Admin.
          </div>
        ) : (
          <select
            id="alApprover"
            value={approverId}
            disabled={submitting}
            onChange={(e) => setApproverId(e.target.value)}
          >
            <option value="">Select an approver…</option>
            {approvers.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} — {candidate.roleLabel}
                {candidate.email ? ` · ${candidate.email}` : ''}
                {candidate.isReportingManager ? ' (Reporting Manager)' : ''}
                {candidate.department ? ` · ${candidate.department}` : ''}
              </option>
            ))}
          </select>
        )}
        <div className="field-hint">{approverHintForRole(role)}</div>
        <div className="err">Select who should approve this request.</div>
      </div>

      {selectedApprover ? (
        <div className="info-note">
          Selected approver: <b>{selectedApprover.name}</b> ({selectedApprover.roleLabel})
          {selectedApprover.email ? ` · ${selectedApprover.email}` : ''}. Only this person will see and
          decide this request.
        </div>
      ) : null}

      {errors.length ? (
        <div className="form-error show" role="alert" style={{ marginTop: 10 }}>
          {errors.map((e) => (
            <div key={e}>{e}</div>
          ))}
        </div>
      ) : null}
    </Modal>
  );
}
