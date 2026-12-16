'use strict';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../auth/AuthContext';
import { api, fullPath, getAccessToken } from '../../../services/api';
import { Card, StatusPill, Spinner, ErrorNote, EmptyState, DataTable, Modal, Toast } from 'ui';
import { Field } from 'ui';
import { useList } from '../../../hooks/useList';
import { useToast } from 'ui';
import ConfirmDialog from '../../../portal/ConfirmDialog';

const COLUMNS = [
  { label: 'Document', get: (r) => <><strong>{r.title}</strong><div className="ws-muted" style={{fontSize:12}}>{r.originalName}</div></> },
  { label: 'Category', get: (r) => r.category, render: (v) => <span className="ws-badge">{v}</span> },
  { label: 'Employee', get: (r) => r.employee ? `${r.employee.employeeId} — ${r.employee.fullName}` : '—' },
  { label: 'Visibility', get: (r) => r.visibility, render: (v) => <span className="ws-badge">{v}</span> },
  { label: 'Verified', get: (r) => r.isVerified, render: (v) => <span className={v ? 'ws-pill ok' : 'ws-pill warn'}>{v ? 'Yes' : 'No'}</span> },
  { label: 'Size', get: (r) => (r.fileSize/1024/1024).toFixed(2) + ' MB' },
  { label: 'Date', get: (r) => new Date(r.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
];

export default function HREmployeeDocumentsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const { rows, loading, error, reload } = useList('/api/employee-documents');

  const canVerify = hasPermission('documents:verify');
  const [reviewing, setReviewing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  async function act(id, action, label) {
    setBusyId(id);
    try {
      if (action === 'verify') await api.post('/api/employee-documents/' + id + '/verify');
      else await api.delete('/api/employee-documents/' + id);
      toast.success(label);
      reload();
    } catch (e) { setBusyId(null); toast.error(e?.message || 'Failed.'); }
  }

  /** Fetch via the authenticated endpoint so the filename is known. */
  async function fetchFile(doc, inline) {
    const res = await fetch(
      fullPath(`/api/employee-documents/${doc._id}/download${inline ? '?inline=1' : ''}`),
      { headers: { Authorization: `Bearer ${getAccessToken()}` } },
    );
    if (!res.ok) throw new Error('Download failed');
    const disposition = res.headers.get('Content-Disposition') || '';
    const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    const plain = /filename="?([^";]+)"?/i.exec(disposition);
    let filename = doc.originalName || doc.title || 'document';
    if (star) { try { filename = decodeURIComponent(star[1]); } catch { /* keep fallback */ } }
    else if (plain) filename = plain[1];
    return { blob: await res.blob(), filename };
  }

  async function handleDownload(doc) {
    try {
      const { blob, filename } = await fetchFile(doc, false);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (e) {
      toast.error(e.message || 'Download failed.');
    }
  }

  async function handleView(doc) {
    try {
      // Prefer the short-lived presigned URL (R2); legacy providers redirect
      // to the authenticated stream, which is opened as a blob instead.
      const res = await fetch(fullPath(`/api/employee-documents/${doc._id}/view`), {
        headers: { Authorization: `Bearer ${getAccessToken()}` },
      });
      if (!res.ok) throw new Error('Could not open the document.');
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const { url } = await res.json();
        const win = window.open(url, '_blank', 'noopener');
        if (!win) throw new Error('Popup blocked');
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const win = window.open(url, '_blank', 'noopener');
      if (!win) throw new Error('Popup blocked');
      setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    } catch {
      try {
        const { blob } = await fetchFile(doc, true);
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
      } catch (e) {
        toast.error(e.message || 'Could not open the document.');
      }
    }
  }

  const actions = (r) => (
    <>
      <button className="ws-btn sm" onClick={() => handleView(r)}>View</button>
      <button className="ws-btn sm" onClick={() => handleDownload(r)}>Download</button>
      {canVerify && !r.isVerified && <button className="ws-btn sm ok" disabled={busyId === r._id} onClick={() => act(r._id, 'verify', 'Verified')}>Verify</button>}
      <button className="ws-btn sm bad" disabled={busyId === r._id} onClick={() => { if (confirm('Delete?')) act(r._id, 'delete', 'Deleted.') }}>Delete</button>
    </>
  );

  return (
    <div className="ws-page">
      <div className="ws-page-head"><h1>Employee Documents</h1><span className="ws-scope">Personal documents across all employees</span></div>

      <Card>
        <DataTable
          columns={[
            { label: 'Document', get: (r) => <><strong>{r.title}</strong><div className="ws-muted" style={{fontSize:12}}>{r.originalName}</div></> },
            { label: 'Category', get: (r) => r.category, render: (v) => <span className="ws-badge">{v}</span> },
            { label: 'Employee', get: (r) => r.employee ? `${r.employee.employeeId} — ${r.employee.fullName}` : '—' },
            { label: 'Visibility', get: (r) => r.visibility, render: (v) => <span className="ws-badge">{v}</span> },
            { label: 'Verified', get: (r) => r.isVerified, render: (v) => <span className={v ? 'ws-pill ok' : 'ws-pill warn'}>{v ? 'Yes' : 'No'}</span> },
            { label: 'Size', get: (r) => ((r.fileSize || r.size || 0)/1024/1024).toFixed(2) + ' MB' },
            { label: 'Date', get: (r) => new Date(r.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
            { label: 'Action', get: (r) => actions(r) }
          ]}
          rows={rows}
          loading={loading}
          error={error}
          emptyText="No documents found."
        />
      </Card>
    </div>
  );
}