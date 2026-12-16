'use strict';
import React, { useState } from 'react';
import { useAuth } from '../../../auth/AuthContext';
import { api } from '../../../services/api';
import { Card, DataTable, useToast } from 'ui';
import { useList } from '../../../hooks/useList';
import {
  documentErrorMessage,
  downloadDocument,
  downloadErrorMessage,
  openDocumentView,
} from '../../../api/documents';

export default function ManagerDocumentsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const { rows, loading, error, reload } = useList('/api/employee-documents');

  const canVerify = hasPermission('documents:verify');
  const [busyAction, setBusyAction] = useState(null);

  const fallbackName = (doc) => doc.originalName || doc.title || 'document';

  async function act(id, action, label) {
    if (busyAction) return;
    setBusyAction(`${id}:${action}`);
    try {
      if (action === 'verify') await api.post('/api/employee-documents/' + id + '/verify');
      else await api.delete('/api/employee-documents/' + id);
      toast.success(label);
      reload();
    } catch (e) {
      toast.error(documentErrorMessage(e));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleOpen(doc) {
    if (busyAction) return;
    setBusyAction(`${doc._id}:open`);
    try {
      const result = await openDocumentView(doc._id, {
        endpoint: 'employee-documents',
        fallbackName: fallbackName(doc),
        mimeType: doc.mimeType,
        fileExtension: doc.fileExtension,
      });
      if (result.kind === 'downloaded') {
        toast.success('Word/Excel files download instead of opening in the browser.');
      }
    } catch (e) {
      toast.error(downloadErrorMessage(e));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDownload(doc) {
    if (busyAction) return;
    setBusyAction(`${doc._id}:download`);
    try {
      await downloadDocument(doc._id, {
        endpoint: 'employee-documents',
        fallbackName: fallbackName(doc),
      });
    } catch (e) {
      toast.error(downloadErrorMessage(e));
    } finally {
      setBusyAction(null);
    }
  }

  const actions = (r) => {
    const busy = busyAction !== null;
    return (
      <>
        <button className="ws-btn sm" disabled={busy} onClick={() => handleOpen(r)}>
          {busyAction === `${r._id}:open` ? 'Opening…' : 'Open file'}
        </button>
        <button className="ws-btn sm" disabled={busy} onClick={() => handleDownload(r)}>
          {busyAction === `${r._id}:download` ? 'Downloading…' : 'Download'}
        </button>
        {canVerify && !r.isVerified && (
          <button className="ws-btn sm ok" disabled={busy} onClick={() => act(r._id, 'verify', 'Verified')}>
            {busyAction === `${r._id}:verify` ? 'Verifying…' : 'Verify'}
          </button>
        )}
        <button
          className="ws-btn sm bad"
          disabled={busy}
          onClick={() => { if (confirm('Delete?')) act(r._id, 'delete', 'Deleted.'); }}
        >
          {busyAction === `${r._id}:delete` ? 'Deleting…' : 'Delete'}
        </button>
      </>
    );
  };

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
          emptyText="No team documents found."
        />
      </Card>
    </div>
  );
}
