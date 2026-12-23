/* Team Leave Approvals — Manager decides requests where they were individually
 * selected as approver. The server endpoint /api/leaves/approvals returns only
 * those assigned to the caller, scoped by tab (Pending / Approved / Rejected). */
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../services/api';
import { useToast, Modal, Field } from 'ui';
import { Card, StatusPill, Spinner, ErrorNote, EmptyState, personName } from 'ui';

const TABS = ['Pending', 'Approved', 'Rejected'];
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const errText = (e) => (e?.status === 403 ? 'That action was not permitted.' : e?.data?.details?.[0] || e?.message || 'Something went wrong.');
const roleLabel = (role) => {
  if (role === 'SUPER_ADMIN') return 'Super Admin';
  if (role === 'ADMIN') return 'Admin';
  if (role === 'HR') return 'HR';
  if (role === 'MANAGER') return 'Manager';
  return role || 'Approver';
};
const sentTo = (l) => {
  if (l.assignedApprover?.fullName) {
    return `${l.assignedApprover.fullName} (${roleLabel(l.assignedApproverRole || l.assignedApprover.role || l.approvalAuthority)})`;
  }
  if (l.approvalAuthority === 'Manager') return 'Reporting manager';
  if (l.approvalAuthority === 'HR') return 'HR team';
  if (l.approvalAuthority === 'Admin') return 'Admin team';
  if (l.approvalAuthority === 'Self') return 'Self-approved (legacy)';
  return l.approvalAuthority || '—';
};

export default function TeamLeaveApprovalsPage() {
  const toast = useToast();

  const [tab, setTab] = useState('Pending');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [deciding, setDeciding] = useState(null);
  const [note, setNote] = useState('');

  const load = useCallback(() => {
    setRows(null);
    setError(null);
    api.get(`/api/leaves/approvals?status=${encodeURIComponent(tab)}`)
      .then((d) => setRows(d.leaves || []))
      .catch(setError);
  }, [tab]);
  useEffect(load, [load]);

  function openDecision(row, approve) {
    if (busyId) return;
    setDeciding({ row, approve });
    setNote('');
  }

  async function submitDecision() {
    if (!deciding) return;
    const { row, approve } = deciding;
    const status = approve ? 'Approved' : 'Rejected';
    setBusyId(row._id);
    try {
      await api.put('/api/leaves/' + row._id, { status, decisionNote: note.trim() });
      toast.success(approve ? 'Leave approved.' : 'Leave rejected.');
      setDeciding(null);
      await load();
    } catch (e) {
      toast.error(errText(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="ws-page">
      <div className="ws-page-head">
        <h1>Team Leave Approvals</h1>
        <span className="ws-scope">Only requests where you are the individually selected approver</span>
      </div>

      <Card title="Leave Requests" sub="Pending, approved and rejected decisions assigned directly to you">
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              className={`ws-btn sm${tab === t ? ' primary' : ''}`}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>

        {error ? <ErrorNote error={error} /> : rows === null ? <Spinner /> : rows.length === 0 ? (
          <EmptyState>No {tab.toLowerCase()} leave requests assigned to you.</EmptyState>
        ) : (
          <div className="ws-tablewrap">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Employee</th><th>Type</th><th>From</th><th>To</th>
                  <th className="r">Days</th><th>Sent to</th><th>Status</th>
                  <th>Decision note / decided by</th><th className="r">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => {
                  const busy = busyId === l._id;
                  const decisionNote = l.decisionNote || l.managerNote || '';
                  return (
                    <tr key={l._id}>
                      <td>{personName(l.employee)}</td>
                      <td>{l.type}</td><td>{fmt(l.from)}</td><td>{fmt(l.to)}</td><td className="r">{l.days}</td>
                      <td><span className="ws-badge">{sentTo(l)}</span></td>
                      <td><StatusPill value={l.status} /></td>
                      <td>
                        {l.status === 'Pending' ? '—' : (
                          <>
                            <div>{decisionNote || 'No note provided'}</div>
                            <div className="ws-muted">
                              {l.decidedBy?.fullName ? `Decided by ${l.decidedBy.fullName}` : 'Decided'}
                              {l.decidedAt ? ` · ${fmt(l.decidedAt)}` : ''}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="r">
                        {l.status === 'Pending' ? (
                          <span className="ws-actions">
                            <button className="ws-btn sm ok" disabled={busy} onClick={() => openDecision(l, true)}>Approve</button>
                            <button className="ws-btn sm bad" disabled={busy} onClick={() => openDecision(l, false)}>Reject</button>
                          </span>
                        ) : (
                          <span className="ws-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {deciding ? (
        <Modal
          open
          size="lg"
          title={`${deciding.approve ? 'Approve' : 'Reject'} Leave Request — ${personName(deciding.row.employee)}`}
          onClose={() => (busyId ? null : setDeciding(null))}
        >
          <div style={{ marginBottom: 14 }}>
            <p><strong>Employee:</strong> {personName(deciding.row.employee)}</p>
            <p><strong>Type:</strong> {deciding.row.type}</p>
            <p><strong>Dates:</strong> {fmt(deciding.row.from)} – {fmt(deciding.row.to)} ({deciding.row.days} day(s))</p>
            <p><strong>Reason:</strong> {deciding.row.reason || '—'}</p>
            <p><strong>Sent to:</strong> {sentTo(deciding.row)}</p>
          </div>
          <Field label="Decision note (optional)" full>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={deciding.approve ? 'e.g. Approved — handover complete' : 'e.g. Please reschedule'}
            />
          </Field>
          <div className="ws-modal-actions">
            <button className="ws-btn" type="button" disabled={Boolean(busyId)} onClick={() => setDeciding(null)}>Cancel</button>
            <button
              className={`ws-btn ${deciding.approve ? 'ok' : 'bad'}`}
              type="button"
              disabled={Boolean(busyId)}
              onClick={submitDecision}
            >
              {deciding.approve ? 'Approve request' : 'Reject request'}
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
