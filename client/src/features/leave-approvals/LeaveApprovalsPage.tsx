/* ============================================================
   Leave Approvals — the decision queue for the selected approver.

   Only requests where the logged-in user is the chosen approver are
   listed. Admin / Super Admin have no override for requests assigned
   to somebody else. Decisions are persisted through the API and each
   tab is refreshed from the database afterwards.
   ============================================================ */
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { EmpCell, EmptyState, Pill, StatRow, Tabs } from '@/components/ui/primitives';
import { useApp } from '@/store/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { isApiSession } from '@/api/client';
import { apiErrorMessage } from '@/api/services/http';
import {
  officialDownloadLeaveAttachment,
  officialFetchLeaveApprovals,
  officialUpdateLeave,
} from '@/store/apiBridge';
import { teamIds } from '@/lib/lookups';
import { LEAVE_TYPES, requestOn } from '@/lib/attendance';
import {
  authorityBadgeStyle,
  canDecideLeave,
  isAdminRole,
  isAssignedApprover,
  sentToLabel,
  titleRole,
} from '@/lib/leaveApproval';
import { dateRange, niceDate, stampText, todayISO } from '@/lib/date';
import type { LeaveRequest } from '@/types';

type ApprovalTab = 'Pending' | 'Approved' | 'Rejected';
type ApprovalQueues = Record<ApprovalTab, LeaveRequest[]>;

const EMPTY_QUEUES: ApprovalQueues = { Pending: [], Approved: [], Rejected: [] };

export function LeaveApprovalsPage() {
  const { data, dispatch, audit, notify } = useApp();
  const { user } = useAuth();
  const { toast } = useToast();
  const apiSession = isApiSession();
  const myId = user?.employeeId ?? '';
  const role = user?.role;
  const currentUser = { id: user?.id ?? '', employeeId: myId, role };
  const [tab, setTab] = useState<ApprovalTab>('Pending');
  const [typeFilter, setTypeFilter] = useState('all');
  const [deciding, setDeciding] = useState<LeaveRequest | null>(null);
  const [approve, setApprove] = useState(true);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [apiQueues, setApiQueues] = useState<ApprovalQueues>(EMPTY_QUEUES);
  const [loading, setLoading] = useState(apiSession);
  const [loadError, setLoadError] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadQueues = useCallback(async () => {
    if (!apiSession) return;
    setLoading(true);
    setLoadError('');
    try {
      const [pendingRows, approvedRows, rejectedRows] = await Promise.all([
        officialFetchLeaveApprovals('Pending'),
        officialFetchLeaveApprovals('Approved'),
        officialFetchLeaveApprovals('Rejected'),
      ]);
      setApiQueues({
        Pending: pendingRows,
        Approved: approvedRows,
        Rejected: rejectedRows,
      });
    } catch (err) {
      setLoadError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [apiSession]);

  useEffect(() => {
    void loadQueues();
  }, [loadQueues]);

  const managerTeam = role === 'MANAGER' && myId ? teamIds(data.employees, myId) : null;
  const scopeIds = managerTeam;

  const employeeOf = (r: LeaveRequest) => data.employees.find((e) => e.id === r.employeeId);
  const employeeName = (r: LeaveRequest) => employeeOf(r)?.name || r.employeeName || r.employeeId;
  const employeeDesignation = (r: LeaveRequest) => employeeOf(r)?.designation || r.employeeDesignation || '';

  const demoQueues: ApprovalQueues = {
    Pending: data.leaveRequests
      .filter((r) => r.status === 'Pending' && canDecideLeave(r, currentUser, data.employees))
      .sort((a, b) => (a.appliedOn < b.appliedOn ? 1 : -1)),
    Approved: data.leaveRequests
      .filter(
        (r) =>
          r.status === 'Approved' &&
          (isAssignedApprover(r, currentUser, data.employees) ||
            (Boolean(user?.id) && r.decidedById === user?.id)),
      )
      .sort((a, b) => (a.appliedOn < b.appliedOn ? 1 : -1)),
    Rejected: data.leaveRequests
      .filter(
        (r) =>
          r.status === 'Rejected' &&
          (isAssignedApprover(r, currentUser, data.employees) ||
            (Boolean(user?.id) && r.decidedById === user?.id)),
      )
      .sort((a, b) => (a.appliedOn < b.appliedOn ? 1 : -1)),
  };

  const queues = apiSession ? apiQueues : demoQueues;
  const allPending = queues.Pending;
  const allApproved = queues.Approved;
  const allRejected = queues.Rejected;

  const matchesType = (r: LeaveRequest) => typeFilter === 'all' || r.type === typeFilter;
  const pending = allPending.filter(matchesType);
  const approved = allApproved.filter(matchesType);
  const rejected = allRejected.filter(matchesType);

  const employeesOnLeaveToday = data.employees.filter((e) => {
    if (scopeIds && !scopeIds.has(e.id)) return false;
    return data.leaveRequests.some(
      (r) =>
        r.employeeId === e.id &&
        r.status === 'Approved' &&
        r.type !== 'Work From Home' &&
        todayISO() >= r.from &&
        todayISO() <= r.to,
    );
  });

  /* Approved (non-WFH) days in the current calendar year, derived from
     leave records the approver can see. */
  const approvedDaysThisYear = (r: LeaveRequest) => {
    const year = todayISO().slice(0, 4);
    return data.leaveRequests
      .filter(
        (item) =>
          item.employeeId === r.employeeId &&
          item.status === 'Approved' &&
          item.type !== 'Work From Home' &&
          item.from.slice(0, 4) === year,
      )
      .reduce((sum, item) => sum + item.days, 0);
  };

  const openDecision = (r: LeaveRequest, ok: boolean) => {
    if (saving) return;
    setDeciding(r);
    setApprove(ok);
    setNote('');
    setDecisionError('');
  };

  const saveDecision = async () => {
    if (!deciding || saving) return;
    const target = deciding;
    const status = approve ? 'Approved' : 'Rejected';
    const decisionNote = note.trim();
    setSaving(true);
    setDecisionError('');
    try {
      if (apiSession) {
        await officialUpdateLeave(target.id, { status, decisionNote });
        await loadQueues();
        toast(`${target.id} ${status.toLowerCase()} for ${employeeName(target)}.`, approve ? 'success' : 'info');
      } else {
        dispatch({
          type: 'update',
          collection: 'leaveRequests',
          id: target.id,
          patch: {
            status,
            managerNote: decisionNote,
            decisionNote,
            decidedAt: new Date().toISOString(),
            decidedById: user?.id ?? null,
            decidedByName: user?.name ?? '',
            decidedByRole: role ?? '',
          },
        });
        audit(`Leave ${status.toLowerCase()}`, target.id, user?.name ?? 'Approver');
        notify(`${employeeName(target)}'s ${target.type} (${target.id}) was ${status.toLowerCase()}`);
        toast(`${target.id} ${status.toLowerCase()} for ${employeeName(target)}.`, approve ? 'success' : 'info');
      }
      setDeciding(null);
    } catch (err) {
      const message = apiErrorMessage(err);
      setDecisionError(message);
      toast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const downloadAttachment = async (r: LeaveRequest) => {
    if (!r.attachment || downloadingId) return;
    if (!apiSession) {
      toast('Attachments are stored on the server and available in API sessions.', 'info');
      return;
    }
    setDownloadingId(r.id);
    try {
      await officialDownloadLeaveAttachment(r.id, r.attachment.name);
    } catch (err) {
      toast(apiErrorMessage(err), 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const rowsShown = tab === 'Pending' ? pending : tab === 'Approved' ? approved : rejected;
  const subtitle = isAdminRole(role)
    ? 'Requests specifically assigned to you — Admin / Super Admin cannot override other approvers'
    : 'Requests where you were selected as the individual approver';

  const renderBody = () => {
    if (loading && rowsShown.length === 0) {
      return (
        <EmptyState
          icon="clipboardCheck"
          title="Loading assigned requests…"
          sub="Fetching your approval queue from the database."
        />
      );
    }
    if (loadError && rowsShown.length === 0) {
      return (
        <div className="form-error show" role="alert" style={{ marginTop: 16 }}>
          <div>{loadError}</div>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => void loadQueues()}
            type="button"
            style={{ marginTop: 8 }}
          >
            Retry
          </button>
        </div>
      );
    }
    if (rowsShown.length === 0) {
      return (
        <EmptyState
          icon="clipboardCheck"
          title={
            tab === 'Pending'
              ? 'No pending requests'
              : tab === 'Approved'
                ? 'No approved requests yet'
                : 'No rejected requests yet'
          }
          sub={
            tab === 'Pending'
              ? 'No pending leave requests are assigned to you right now.'
              : 'Decisions assigned to you will appear in this tab.'
          }
        />
      );
    }
    return (
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Type</th>
              <th>Dates</th>
              <th>Days</th>
              <th>Reason / attachment</th>
              <th>Applied</th>
              <th>Sent to</th>
              <th>Status</th>
              <th>Decision note / decided by</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {rowsShown.map((r) => {
              const canDecide = canDecideLeave(r, currentUser, data.employees);
              const decisionNote = r.decisionNote || r.managerNote;
              return (
                <tr key={r.id}>
                  <td>
                    <EmpCell name={employeeName(r)} sub={employeeDesignation(r)} seed={r.employeeId} />
                  </td>
                  <td>
                    {r.type}
                    {r.halfDay ? <span className="chip" style={{ marginLeft: 8 }}>Half day</span> : null}
                  </td>
                  <td className="num">{dateRange(r.from, r.to)}</td>
                  <td className="num">{r.days}</td>
                  <td style={{ whiteSpace: 'normal', maxWidth: 240 }}>
                    <div>{r.reason || '—'}</div>
                    {r.attachment ? (
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => void downloadAttachment(r)}
                        disabled={downloadingId === r.id}
                        type="button"
                        style={{ paddingLeft: 0 }}
                      >
                        {downloadingId === r.id ? 'Downloading…' : `Attachment: ${r.attachment.name}`}
                      </button>
                    ) : null}
                  </td>
                  <td className="num">{niceDate(r.appliedOn)}</td>
                  <td style={{ whiteSpace: 'normal', minWidth: 140 }}>
                    <span className="chip" style={authorityBadgeStyle(r.approvalAuthority)}>
                      {sentToLabel(r)}
                    </span>
                    {r.selfApproved ? (
                      <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 2 }}>
                        Self-approved (legacy)
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <Pill status={r.status} />
                  </td>
                  <td style={{ whiteSpace: 'normal', maxWidth: 260 }}>
                    {r.status === 'Pending' ? (
                      <span style={{ color: 'var(--text-2)', fontSize: 12 }}>Awaiting decision</span>
                    ) : (
                      <>
                        <div>{decisionNote || 'No note provided'}</div>
                        <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 2 }}>
                          {r.decidedByName
                            ? `Decided by ${r.decidedByName}${r.decidedByRole ? ` (${titleRole(r.decidedByRole)})` : ''}`
                            : 'Decided'}
                          {r.decidedAt ? ` · ${stampText(r.decidedAt)}` : ''}
                        </div>
                      </>
                    )}
                  </td>
                  <td>
                    {canDecide ? (
                      <div className="act-btns">
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => openDecision(r, true)}
                          type="button"
                          disabled={saving}
                        >
                          Approve
                        </button>
                        <button
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => openDecision(r, false)}
                          type="button"
                          disabled={saving}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-2)', fontSize: 12 }}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="grid">
      <section className="card span12">
        <div className="card-head">
          <div>
            <h2>Leave Approvals</h2>
            <div className="sub">{subtitle}</div>
          </div>
          <div className="tools">
            {loading && apiSession ? <span className="chip">Refreshing…</span> : null}
            <span className="chip">{allPending.length} awaiting decision</span>
            <span className="chip">{employeesOnLeaveToday.length} on leave today</span>
          </div>
        </div>

        {loadError && rowsShown.length > 0 ? (
          <div className="form-error show" role="alert" style={{ marginBottom: 12 }}>
            {loadError}
          </div>
        ) : null}

        <StatRow
          items={[
            { k: 'Pending', v: allPending.length, s: 'assigned to you' },
            { k: 'Approved', v: allApproved.length, s: 'your decisions' },
            { k: 'Rejected', v: allRejected.length, s: 'your decisions' },
            { k: 'On leave today', v: employeesOnLeaveToday.length },
            {
              k: 'Avg request',
              v: `${allPending.length ? Math.round((allPending.reduce((s, r) => s + r.days, 0) / allPending.length) * 10) / 10 : 0} d`,
              s: 'pending days',
            },
          ]}
        />

        <Tabs
          tabs={[
            { key: 'Pending', label: `Pending (${pending.length})` },
            { key: 'Approved', label: `Approved (${approved.length})` },
            { key: 'Rejected', label: `Rejected (${rejected.length})` },
          ]}
          active={tab}
          onChange={(k) => setTab(k as ApprovalTab)}
        />

        <div className="toolbar" style={{ marginTop: 14 }}>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Leave type filter">
            <option value="all">All leave types</option>
            {LEAVE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <span className="spacer" />
          <span className="chip">
            {tab === 'Pending' ? 'Only requests assigned to you' : `Showing ${tab.toLowerCase()} requests`}
          </span>
        </div>

        {renderBody()}

        <div className="card-foot">
          Only the individually selected approver can decide a request. Working-day counting skips weekends
          and holidays; approved leave feeds the attendance register immediately.
        </div>
      </section>

      {deciding ? (
        <Modal
          title={approve ? `Approve ${deciding.id}` : `Reject ${deciding.id}`}
          onClose={() => {
            if (!saving) setDeciding(null);
          }}
          footer={
            <>
              <button
                className="btn btn-ghost"
                onClick={() => setDeciding(null)}
                type="button"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                className={approve ? 'btn btn-primary' : 'btn btn-danger-outline'}
                onClick={() => void saveDecision()}
                type="button"
                disabled={saving}
              >
                {saving ? 'Saving…' : approve ? 'Approve request' : 'Reject request'}
              </button>
            </>
          }
        >
          <div className="detail-grid" style={{ marginBottom: 16 }}>
            <dt>Employee</dt>
            <dd>
              {employeeName(deciding)}
              {deciding.employeeId ? ` · ${deciding.employeeId}` : ''}
              {employeeDesignation(deciding) ? ` · ${employeeDesignation(deciding)}` : ''}
            </dd>
            {deciding.employeeEmail ? (
              <>
                <dt>Email</dt>
                <dd>{deciding.employeeEmail}</dd>
              </>
            ) : null}
            <dt>Type</dt>
            <dd>
              {deciding.type}
              {deciding.halfDay ? ' (Half day)' : ''}
            </dd>
            <dt>Dates</dt>
            <dd>
              {niceDate(deciding.from)}
              {deciding.to !== deciding.from ? ` – ${niceDate(deciding.to)}` : ''} · {deciding.days} day
              {deciding.days === 1 ? '' : 's'}
            </dd>
            <dt>Reason</dt>
            <dd style={{ whiteSpace: 'normal' }}>{deciding.reason || '—'}</dd>
            {deciding.emergencyContact ? (
              <>
                <dt>Emergency contact</dt>
                <dd>{deciding.emergencyContact}</dd>
              </>
            ) : null}
            <dt>Attachment</dt>
            <dd>
              {deciding.attachment ? (
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => void downloadAttachment(deciding)}
                  disabled={downloadingId === deciding.id}
                  type="button"
                >
                  {downloadingId === deciding.id
                    ? 'Downloading…'
                    : `Download ${deciding.attachment.name}`}
                </button>
              ) : (
                'None'
              )}
            </dd>
            <dt>Applied on</dt>
            <dd>{niceDate(deciding.appliedOn)}</dd>
            <dt>Sent to</dt>
            <dd>
              <span className="chip" style={authorityBadgeStyle(deciding.approvalAuthority)}>
                {sentToLabel(deciding)}
              </span>
            </dd>
            <dt>On approved leave</dt>
            <dd>{approvedDaysThisYear(deciding)} day(s) this year, from records</dd>
          </div>
          <div className="info-note" style={{ marginBottom: 14 }}>
            {deciding.type === 'Work From Home'
              ? 'WFH approvals do not count against the leave balance.'
              : requestOn(data.leaveRequests, deciding.employeeId, deciding.from)?.id === deciding.id
                ? 'This request covers the selected dates on the employee’s calendar.'
                : 'Check overlap with existing approved leave before deciding.'}
          </div>
          <div className="field">
            <label htmlFor="lv-note">Note (optional)</label>
            <textarea
              id="lv-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={saving}
              placeholder={approve ? 'e.g. Approved — handover to Karan' : 'e.g. Release week — please reschedule'}
            />
          </div>
          {!approve ? (
            <div className="info-note">
              <Icon name="alertTriangle" size={14} /> A rejection lets the employee re-apply for different dates.
            </div>
          ) : null}
          {decisionError ? (
            <div className="form-error show" role="alert" style={{ marginTop: 10 }}>
              {decisionError}
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}
