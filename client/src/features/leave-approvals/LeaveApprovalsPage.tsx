/* ============================================================
   Leave Approvals — the decision queue for managers, HR and Admins.

   Pending requests are filtered to those assigned to the current
   user's role/person (Admin/Super Admin may override any pending
   request). Decisions carry an optional note and the table updates
   immediately from the refreshed leave records.
   ============================================================ */
import { useEffect, useState } from 'react';
import { isApiSession } from '@/api/client';
import { refetchKeys } from '@/store/apiBridge';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { EmpCell, EmptyState, Pill, StatRow, Tabs } from '@/components/ui/primitives';
import { useApp } from '@/store/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { teamIds } from '@/lib/lookups';
import { LEAVE_TYPES, requestOn } from '@/lib/attendance';
import { authorityBadgeStyle, isAdminRole, sentToLabel } from '@/lib/leaveApproval';
import { dateRange, niceDate, stampText, todayISO } from '@/lib/date';
import type { LeaveRequest } from '@/types';

type ApprovalTab = 'Pending' | 'Approved' | 'Rejected';

export function LeaveApprovalsPage() {
  const { data, dispatch, audit, notify } = useApp();
  const { user } = useAuth();
  const { toast } = useToast();
  const myId = user?.employeeId ?? '';
  const role = user?.role;
  const [tab, setTab] = useState<ApprovalTab>('Pending');
  const [typeFilter, setTypeFilter] = useState('all');
  const [deciding, setDeciding] = useState<LeaveRequest | null>(null);
  const [approve, setApprove] = useState(true);
  const [note, setNote] = useState('');

  // Approval queues are shared across accounts. Refresh from the API while
  // this page is open so a request submitted by another employee appears
  // without requiring the approver to sign out or reload the page.
  useEffect(() => {
    if (!isApiSession()) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        void refetchKeys(['leaves']);
      }
    };
    void refetchKeys(['leaves']);
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const managerTeam = role === 'MANAGER' && myId ? teamIds(data.employees, myId) : null;
  const scopeIds = managerTeam;

  const employeeOf = (r: LeaveRequest) => data.employees.find((e) => e.id === r.employeeId);

  const isManagerAssigned = (r: LeaveRequest): boolean => {
    if (r.approvalAuthority !== 'Manager') return false;
    if (r.assignedApproverId) return r.assignedApproverId === user?.id;
    const emp = employeeOf(r);
    return Boolean(myId && emp?.manager === myId);
  };

  const isAssignedToMe = (r: LeaveRequest, forPending = false): boolean => {
    if (isAdminRole(role)) {
      if (forPending) return r.status === 'Pending' && r.employeeId !== myId;
      return (
        r.approvalAuthority === 'Admin' ||
        (Boolean(user?.id) && r.decidedById === user?.id) ||
        (Boolean(user?.name) && r.decidedByName === user?.name)
      );
    }
    if (r.approvalAuthority === 'Self') return false;
    if (role === 'HR') return r.approvalAuthority === 'HR';
    if (role === 'MANAGER') return isManagerAssigned(r);
    return false;
  };

  const canDecideRequest = (r: LeaveRequest): boolean => {
    if (r.status !== 'Pending') return false;
    if (r.approvalAuthority === 'Self') return false;
    if (r.employeeId === myId) return false;
    if (isAdminRole(role)) return true;
    if (r.approvalAuthority === 'HR') return role === 'HR';
    if (r.approvalAuthority === 'Manager') return isManagerAssigned(r);
    return false;
  };

  /* Per-employee leave allowances are not stored yet, so the decision
     modal shows what the records prove: approved (non-WFH) days in the
     current calendar year. */
  const approvedDaysThisYear = (employeeId: string) => {
    const year = todayISO().slice(0, 4);
    return data.leaveRequests
      .filter(
        (r) =>
          r.employeeId === employeeId &&
          r.status === 'Approved' &&
          r.type !== 'Work From Home' &&
          r.from.slice(0, 4) === year,
      )
      .reduce((sum, r) => sum + r.days, 0);
  };

  const allPending = data.leaveRequests
    .filter((r) => canDecideRequest(r))
    .sort((a, b) => (a.appliedOn < b.appliedOn ? 1 : -1));
  const allApproved = data.leaveRequests
    .filter((r) => r.status === 'Approved' && isAssignedToMe(r))
    .sort((a, b) => (a.appliedOn < b.appliedOn ? 1 : -1));
  const allRejected = data.leaveRequests
    .filter((r) => r.status === 'Rejected' && isAssignedToMe(r))
    .sort((a, b) => (a.appliedOn < b.appliedOn ? 1 : -1));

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

  const openDecision = (r: LeaveRequest, ok: boolean) => {
    setDeciding(r);
    setApprove(ok);
    setNote('');
  };

  const saveDecision = () => {
    if (!deciding) return;
    const status = approve ? 'Approved' : 'Rejected';
    const decisionNote = note.trim();
    dispatch({
      type: 'update',
      collection: 'leaveRequests',
      id: deciding.id,
      patch: {
        status,
        managerNote: decisionNote,
        decisionNote,
        decidedAt: new Date().toISOString(),
        decidedById: user?.id ?? null,
        decidedByName: user?.name ?? '',
      },
    });
    const emp = data.employees.find((e) => e.id === deciding.employeeId);
    audit(`Leave ${status.toLowerCase()}`, deciding.id, user?.name ?? 'Approver');
    notify(`${emp?.name ?? deciding.employeeId}'s ${deciding.type} (${deciding.id}) was ${status.toLowerCase()}`);
    toast(`${deciding.id} ${status.toLowerCase()} for ${emp?.name ?? 'employee'}.`, approve ? 'success' : 'info');
    setDeciding(null);
  };

  const rowsShown = tab === 'Pending' ? pending : tab === 'Approved' ? approved : rejected;
  const subtitle = isAdminRole(role)
    ? 'All pending requests — Admin / Super Admin can override any pending request'
    : role === 'MANAGER'
      ? 'Requests from your reporting line assigned to you'
      : 'Requests sent to the HR approval queue';

  return (
    <div className="grid">
      <section className="card span12">
        <div className="card-head">
          <div>
            <h2>Leave Approvals</h2>
            <div className="sub">{subtitle}</div>
          </div>
          <div className="tools">
            <span className="chip">{allPending.length} awaiting decision</span>
            <span className="chip">{employeesOnLeaveToday.length} on leave today</span>
          </div>
        </div>

        <StatRow
          items={[
            { k: 'Pending', v: allPending.length, s: 'assigned to you' },
            { k: 'Approved', v: allApproved.length, s: 'assigned history' },
            { k: 'Rejected', v: allRejected.length, s: 'assigned history' },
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

        {rowsShown.length === 0 ? (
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
        ) : (
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Applied</th>
                  <th>Sent to</th>
                  <th>Status</th>
                  <th>Decision note / decided by</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rowsShown.map((r) => {
                  const emp = employeeOf(r);
                  const canDecide = canDecideRequest(r);
                  const decisionNote = r.decisionNote || r.managerNote;
                  return (
                    <tr key={r.id}>
                      <td>
                        <EmpCell name={emp?.name ?? r.employeeId} sub={emp?.designation ?? ''} seed={r.employeeId} />
                      </td>
                      <td>
                        {r.type}
                        {r.halfDay ? <span className="chip" style={{ marginLeft: 8 }}>Half day</span> : null}
                      </td>
                      <td className="num">{dateRange(r.from, r.to)}</td>
                      <td className="num">{r.days}</td>
                      <td style={{ whiteSpace: 'normal', maxWidth: 240 }}>{r.reason || '—'}</td>
                      <td className="num">{niceDate(r.appliedOn)}</td>
                      <td style={{ whiteSpace: 'normal', minWidth: 140 }}>
                        <span className="chip" style={authorityBadgeStyle(r.approvalAuthority)}>
                          {sentToLabel(r)}
                        </span>
                        {r.selfApproved ? (
                          <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 2 }}>
                            Self-approved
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
                              {r.decidedByName ? `Decided by ${r.decidedByName}` : 'Decided'}
                              {r.decidedAt ? ` · ${stampText(r.decidedAt)}` : ''}
                            </div>
                          </>
                        )}
                      </td>
                      <td>
                        {canDecide ? (
                          <div className="act-btns">
                            <button className="btn btn-outline btn-sm" onClick={() => openDecision(r, true)} type="button">
                              Approve
                            </button>
                            <button className="btn btn-danger-outline btn-sm" onClick={() => openDecision(r, false)} type="button">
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
        )}

        <div className="card-foot">
          Working-day counting skips weekends and holidays; approved leave feeds the attendance register immediately.
        </div>
      </section>

      {deciding ? (
        <Modal
          title={approve ? `Approve ${deciding.id}` : `Reject ${deciding.id}`}
          onClose={() => setDeciding(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setDeciding(null)} type="button">
                Cancel
              </button>
              <button className={approve ? 'btn btn-primary' : 'btn btn-danger-outline'} onClick={saveDecision} type="button">
                {approve ? 'Approve request' : 'Reject request'}
              </button>
            </>
          }
        >
          <div className="detail-grid" style={{ marginBottom: 16 }}>
            <dt>Employee</dt>
            <dd>{data.employees.find((e) => e.id === deciding.employeeId)?.name ?? deciding.employeeId}</dd>
            <dt>Type</dt>
            <dd>{deciding.type}</dd>
            <dt>Dates</dt>
            <dd>
              {niceDate(deciding.from)}
              {deciding.to !== deciding.from ? ` – ${niceDate(deciding.to)}` : ''} · {deciding.days} day{deciding.days === 1 ? '' : 's'}
            </dd>
            <dt>Reason</dt>
            <dd>{deciding.reason || '—'}</dd>
            <dt>Applied on</dt>
            <dd>{niceDate(deciding.appliedOn)}</dd>
            <dt>Sent to</dt>
            <dd>
              <span className="chip" style={authorityBadgeStyle(deciding.approvalAuthority)}>
                {sentToLabel(deciding)}
              </span>
            </dd>
            <dt>On approved leave</dt>
            <dd>{approvedDaysThisYear(deciding.employeeId)} day(s) this year, from records</dd>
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
              placeholder={approve ? 'e.g. Approved — handover to Karan' : 'e.g. Release week — please reschedule'}
            />
          </div>
          {!approve ? (
            <div className="info-note">
              <Icon name="alertTriangle" size={14} /> A rejection lets the employee re-apply for different dates.
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}
