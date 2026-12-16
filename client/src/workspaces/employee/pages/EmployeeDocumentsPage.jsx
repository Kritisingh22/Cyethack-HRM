'use strict';
import React, { useState } from 'react';
import { Card, DataTable, useToast } from 'ui';
import { useList } from '../../../hooks/useList';
import {
  documentErrorMessage,
  downloadDocument,
  openDocumentView,
} from '../../../api/documents';

export default function EmployeeDocumentsPage() {
  const { rows, loading, error } = useList('/api/employee-documents/my');
  const toast = useToast();
  const [busyAction, setBusyAction] = useState(null);

  const fallbackName = (doc) => doc.originalName || doc.title || 'document';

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
      toast.error(documentErrorMessage(e));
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
      toast.error(documentErrorMessage(e));
    } finally {
      setBusyAction(null);
    }
  }

  const actionButtons = (doc) => {
    const busy = busyAction !== null;
    return (
      <>
        <button className="ws-btn sm" disabled={busy} onClick={() => handleOpen(doc)}>
          {busyAction === `${doc._id}:open` ? 'Opening…' : 'Open file'}
        </button>
        <button className="ws-btn sm" disabled={busy} onClick={() => handleDownload(doc)}>
          {busyAction === `${doc._id}:download` ? 'Downloading…' : 'Download'}
        </button>
      </>
    );
  };

  const COLUMNS = [
    { label: 'Document', get: (r) => <><strong>{r.title}</strong><div className="ws-muted" style={{fontSize:12}}>{r.originalName}</div></> },
    { label: 'Category', get: (r) => r.category, render: (v) => <span className="ws-badge">{v}</span> },
    { label: 'Visibility', get: (r) => r.visibility, render: (v) => <span className="ws-badge">{v}</span> },
    { label: 'Verified', get: (r) => r.isVerified, render: (v) => <span className={v ? 'ws-pill ok' : 'ws-pill warn'}>{v ? 'Yes' : 'No'}</span> },
    { label: 'Size', get: (r) => ((r.fileSize || r.size || 0)/1024/1024).toFixed(2) + ' MB' },
    { label: 'Date', get: (r) => new Date(r.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
    { label: 'Action', get: (r) => actionButtons(r) },
  ];

  return (
    <div className="ws-page">
      <div className="ws-page-head">
        <h1>My Documents</h1>
        <span className="ws-scope">Your personal documents</span>
        <span className="ws-page-actions ws-muted">Upload from My Profile &gt; Documents</span>
      </div>

      <Card>
        <DataTable
          columns={COLUMNS}
          rows={rows}
          loading={loading}
          error={error}
          emptyText="No personal documents yet. Upload from My Profile > Documents."
        />
      </Card>
    </div>
  );
}
