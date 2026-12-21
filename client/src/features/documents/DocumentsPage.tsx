/* ============================================================
   Documents — Company Resources & Employee Documents

   Company Resources: Company-wide documents (HR Manual, Policies, Circulars, Forms)
   Employee Documents: Employee-specific documents (offer letters, ID proofs, certificates)

   Server sessions: metadata comes from the authenticated register
   API; files are uploaded to Cloudflare R2 through the server and viewed/downloaded
   through authenticated endpoints — the browser never receives storage keys or
   provider links. Demo sessions keep the local register.
   ============================================================ */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ResourceView, type FieldDef, type FilterDef } from '@/components/ui/ResourceView';
import { Modal } from '@/components/ui/Modal';
import { Pill, Progress, Tabs } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useApp } from '@/store/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDrill } from '@/lib/useDrill';
import { isApiSession } from '@/api/client';
import {
  documentErrorMessage,
  downloadDocument,
  downloadErrorMessage,
  fetchDocumentEmployeeOptions,
  openDocumentView,
  type DocumentEmployeeOption,
} from '@/api/documents';
import {
  officialDeleteDocument,
  officialUploadDocument,
  officialVerifyDocument,
} from '@/store/apiBridge';
import { niceDate } from '@/lib/date';
import type { DocumentRecord } from '@/types';

const DOC_TYPES = [
  'Offer Letter',
  'Joining Document',
  'ID Document',
  'Qualification',
  'Experience Letter',
  'Resume/CV',
  'Policy Acknowledgement',
  'Payslip',
  'HR Manual',
  'Company Circular',
];

const DOC_STATUSES: Array<DocumentRecord['status']> = ['Pending', 'Verified', 'Signed'];

/** Categories the server register accepts (enum on POST /api/documents). */
const API_CATEGORIES = [
  'Company Document',
  'HR Manual',
  'Policy',
  'Circular Document',
  'Contract',
  'Payslip',
  'ID Proof',
  'Certificate',
  'Personal Document',
  'Other',
];

/** Select sentinel for documents that belong to the whole company. */
const OWNER_ALL = 'ALL';

interface UploadFileItem {
  file: File;
  preview: string;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface UploadModalProps {
  mode: 'company' | 'personal';
  onClose: () => void;
}

/** Server-session upload: file → Cloudflare R2 through the HR server API. */
function UploadDocumentModal({
  mode,
  onClose,
}: UploadModalProps) {
  const { toast } = useToast();
  const [files, setFiles] = useState<File[]>([]);
  const [uploadItems, setUploadItems] = useState<UploadFileItem[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(mode === 'company' ? 'HR Manual' : 'Personal Document');
  const [owner, setOwner] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [employees, setEmployees] = useState<DocumentEmployeeOption[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);

  const isDragging = useRef(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (mode !== 'personal') return;
    setEmployeesLoading(true);
    fetchDocumentEmployeeOptions()
      .then(setEmployees)
      .catch((err) => setError(documentErrorMessage(err)))
      .finally(() => setEmployeesLoading(false));
  }, [mode]);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    isDragging.current = true;
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    isDragging.current = false;
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    isDragging.current = false;
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (dropped.length) addFiles(dropped);
  };

  const addFiles = (newFiles: File[]) => {
    if (submittingRef.current) return;
    setError('');
    const valid = newFiles.filter((f) => {
      const allowed = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'image/jpeg',
        'image/png',
        'image/gif',
        'text/plain',
      ];
      return allowed.includes(f.type);
    });
    if (valid.length !== newFiles.length) {
      setError('Some files were skipped — unsupported type.');
    }
    if (valid.length === 0) return;
    setFiles((prev) => [...prev, ...valid]);
    // Keep progress/error state aligned with the selected files. The same
    // index is used for each file's upload status below.
    setUploadItems((prev) => [
      ...prev,
      ...valid.map((file) => ({
        file,
        preview: '',
        progress: 0,
        status: 'pending' as const,
      })),
    ]);
  };

  const removeFile = (index: number) => {
    if (submittingRef.current) return;
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setUploadItems((prev) => prev.filter((_, i) => i !== index));
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const browseFiles = () => fileInputRef.current?.click();

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(Array.from(e.target.files));
    // Allow selecting the same file again after removing or retrying it.
    e.target.value = '';
  };

  const submit = async () => {
    if (submittingRef.current) return;
    if (files.length === 0) {
      setError('Choose at least one file to upload.');
      return;
    }
    if (!category) {
      setError('Choose a document category.');
      return;
    }

    if (mode === 'personal' && !owner) {
      setError('Choose an employee to upload for.');
      return;
    }

    submittingRef.current = true;
    setBusy(true);
    setError('');

    const total = files.length;
    const outcomes: Array<'done' | 'error'> = [];
    let failed = 0;
    try {
      // Upload files sequentially to avoid overwhelming the server.
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadItems((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, status: 'uploading' as const, progress: 0, error: undefined } : item,
          ),
        );

        try {
          await officialUploadDocument({
            file,
            title: title || file.name,
            category,
            description: description || undefined,
            ownerId: mode === 'personal' ? owner : null,
            visibility: mode === 'company' ? 'all' : 'private',
            onProgress: (percent) => {
              setUploadItems((prev) =>
                prev.map((item, idx) =>
                  idx === i ? { ...item, progress: percent } : item,
                ),
              );
            },
          });

          outcomes.push('done');
          setUploadItems((prev) =>
            prev.map((item, idx) =>
              idx === i ? { ...item, status: 'done' as const, progress: 100 } : item,
            ),
          );
        } catch (err) {
          failed++;
          outcomes.push('error');
          setUploadItems((prev) =>
            prev.map((item, idx) =>
              idx === i
                ? {
                    ...item,
                    status: 'error' as const,
                    error: documentErrorMessage(err),
                  }
                : item,
            ),
          );
        }
      }

      if (failed === 0) {
        toast(`${total} file(s) uploaded successfully.`, 'success');
        setFiles([]);
        setUploadItems([]);
        setTitle('');
        setDescription('');
        setOwner('');
        onClose();
      } else {
        // Only keep the failed files so a retry can never re-upload a file
        // that already succeeded (the server would reject it as a duplicate).
        setFiles(files.filter((_, i) => outcomes[i] === 'error'));
        setUploadItems((prev) => prev.filter((_, i) => outcomes[i] === 'error'));
        toast(
          failed === total
            ? `${failed} of ${total} upload(s) failed. Check the error and try again.`
            : `${failed} of ${total} upload(s) failed. Successful files were saved; only failed files remain for retry.`,
          'error',
        );
      }
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  const uploadProgress = uploadItems.length
    ? Math.round(
        uploadItems.reduce((sum, item) => sum + item.progress, 0) / uploadItems.length,
      )
    : 0;

  return (
    <Modal
      title={mode === 'company' ? 'Upload company resource' : 'Upload employee document'}
      onClose={onClose}
      footer={
        <>
          <button
            className="btn btn-ghost"
            onClick={onClose}
            type="button"
            disabled={busy}
          >
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={() => void submit()}
            type="button"
            disabled={busy || files.length === 0}
          >
            {busy ? 'Uploading…' : 'Upload'}
          </button>
        </>
      }
      large
    >
      <div className="form-2col">
        {/* Drag-and-drop zone */}
        <div
          className={`drop-zone${isDragging.current ? ' active' : ''}`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileInput}
            style={{ display: 'none' }}
          />
          <button
            className="btn btn-outline"
            onClick={browseFiles}
            type="button"
            disabled={busy}
          >
            <Icon name="cloudUpload" size={14} /> Choose files
          </button>
          <span className="sub" style={{ marginLeft: 8 }}>
            Drag &amp; drop here, or browse. PDF, DOC/DOCX, XLS/XLSX, JPG, PNG, GIF, TXT.
          </span>
        </div>

        {/* File list with progress */}
        {files.length > 0 && (
          <div className="file-list">
            {files.map((file, i) => {
              const item = uploadItems[i];
              return (
                <div
                  key={`${file.name}-${i}`}
                  className={`file-row ${item?.status || 'pending'}`}
                >
                  <span className="file-name" title={file.name}>
                    <Icon name="fileText" size={12} /> {file.name}
                  </span>
                  <span className="file-size">
                    {(file.size / 1024).toFixed(1)} KB
                  </span>
                  {item && item.status === 'uploading' && (
                    <Progress value={item.progress} />
                  )}
                  {item && item.status === 'error' && (
                    <span className="sub" style={{ color: '#d92d20' }}>
                      {item.error}
                    </span>
                  )}
                  <button
                    className="icon-btn icon-btn-sm"
                    onClick={() => removeFile(i)}
                    type="button"
                    disabled={busy}
                    aria-label={`Remove ${file.name}`}
                  >
                    <Icon name="x" size={12} />
                  </button>
                </div>
              );
            })}
            {busy && uploadItems.length > 0 && (
              <div className="progress-bar">
                <Progress value={uploadProgress} label="Uploading…" />
              </div>
            )}
          </div>
        )}

        <div className="field">
          <label htmlFor="doc-title">Title (optional)</label>
          <input
            id="doc-title"
            className="input"
            value={title}
            placeholder={files.length === 1 ? files[0]?.name : 'Document name'}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="field-hint">Optional. Defaults to file name.</div>
        </div>

        <div className="field">
          <label htmlFor="doc-cat">Category</label>
          <select id="doc-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
            {API_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {mode === 'personal' ? (
          <div className="field">
            <label htmlFor="doc-owner">Employee</label>
            <select
              id="doc-owner"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              disabled={employeesLoading || busy}
            >
              <option value="">Choose an employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.employeeId})
                </option>
              ))}
            </select>
            {employeesLoading ? <div className="field-hint">Loading employees…</div> : null}
          </div>
        ) : (
          <div className="field-hint">Company resources are visible to everyone.</div>
        )}

        <div className="field">
          <label htmlFor="doc-desc">Description</label>
          <textarea
            id="doc-desc"
            className="input"
            value={description}
            placeholder="Optional description of this document"
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

      </div>

      {error ? (
        <p role="alert" style={{ marginTop: 10, color: '#d92d20' }}>
          {error}
        </p>
      ) : null}
      <p className="sub" style={{ marginTop: 10 }}>
        The file is stored by the server in the configured private document store;
        the register keeps its metadata and
        access rules, and every view or download is authorised by the server.
      </p>
    </Modal>
  );
}

export function DocumentsPage() {
  const { data, dispatch, audit, nextId, hydrated } = useApp();
  const { canManage, user } = useAuth();
  const { toast } = useToast();
  const { query: seedQuery, clear } = useDrill();
  const [drill, setDrill] = useState(seedQuery);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'company' | 'employee' | 'my'>('company');
  const [uploadMode, setUploadMode] = useState<'company' | 'personal'>('company');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const actionRef = useRef(false);
  const api = isApiSession();
  const role = user?.role;
  const isEmployee = role === 'EMPLOYEE';
  const isHrOrManager = role === 'HR' || role === 'MANAGER';
  const canManageDocuments =
    isHrOrManager || role === 'ADMIN' || role === 'SUPER_ADMIN';
  const canUploadDocuments = canManageDocuments;
  const myId = user?.employeeId ?? '';
  const docsLoading = api && !hydrated;

  /* lazy-sync the drill chip when a new global-search hit arrives */
  useEffect(() => {
    setDrill(seedQuery);
  }, [seedQuery]);

  const ownerName = (id: string | null, fullName?: string) => {
    if (fullName) return fullName;
    if (id === null) return 'Company-wide';
    if (id.startsWith('CAN-')) return data.candidates.find((c) => c.id === id)?.name ?? id;
    return data.employees.find((e) => e.id === id)?.name ?? id;
  };

  // API rows are already role-scoped by the server; scope also classifies legacy records.
  const companyResources = useMemo(() => {
    let docs = data.documents.filter((d) =>
      api ? d.scope === 'company' : d.owner === null,
    );
    if (activeTab === 'company' && drill) {
      const q = drill.toLowerCase();
      docs = docs.filter((d) =>
        `${d.name} ${d.type} ${d.referenceId || ''}`.toLowerCase().includes(q),
      );
    }
    return docs;
  }, [data.documents, drill, activeTab, api]);

  // Employee API rows are role-scoped; employees receive only their own personal rows.
  const employeeDocuments = useMemo(() => {
    let docs = data.documents.filter((d) =>
      api ? d.scope === 'personal' : d.owner !== null,
    );
    if (activeTab === 'employee' && drill) {
      const q = drill.toLowerCase();
      docs = docs.filter((d) =>
        `${d.name} ${d.type} ${ownerName(d.owner, d.ownerName)} ${d.referenceId || ''}`.toLowerCase().includes(q),
      );
    }
    return docs;
  }, [data.documents, data.employees, data.candidates, drill, activeTab, api]);

  // In API sessions the server has already applied the employee's personal scope.
  const myDocuments = useMemo(() => {
    return api
      ? employeeDocuments
      : data.documents.filter((d) => d.owner === myId);
  }, [api, data.documents, employeeDocuments, myId]);

  // Determine which documents to show based on role and active tab
  const rows = useMemo(() => {
    if (activeTab === 'company') {
      return companyResources;
    }
    return isEmployee || activeTab === 'my' ? myDocuments : employeeDocuments;
  }, [activeTab, companyResources, employeeDocuments, isEmployee, myDocuments]);

  const columns = [
    {
      header: 'Document',
      render: (d: DocumentRecord) => (
        <b>
          {d.name}
          {api && d.uploadStatus === 'missing' ? (
            <span className="sub" style={{ marginLeft: 6 }}>
              (file missing)
            </span>
          ) : null}
        </b>
      ),
    },
    { header: 'Category', render: (d: DocumentRecord) => d.type },
    {
      header: 'Owner',
      render: (d: DocumentRecord) =>
        d.scope === 'company' || (!api && d.owner === null)
          ? 'Company-wide'
          : d.owner
            ? `${ownerName(d.owner, d.ownerName)} (${d.owner})`
            : 'Personal',
    },
    { header: 'Uploaded by', render: (d: DocumentRecord) => d.uploadedBy || '—' },
    { header: 'Upload date', render: (d: DocumentRecord) => <span className="num">{niceDate(d.uploaded)}</span> },
    { header: 'Size', render: (d: DocumentRecord) => d.size ? <span className="num">{(d.size / 1024 / 1024).toFixed(2)} MB</span> : '—' },
    { header: 'Status', render: (d: DocumentRecord) => <Pill status={d.status} /> },
    { header: 'Reference ID', render: (d: DocumentRecord) => d.referenceId || '—' },
  ];

  const form: FieldDef[] = [
    { key: 'name', label: 'Document name', required: true },
    { key: 'type', label: 'Type', type: 'select', options: DOC_TYPES.map((t) => ({ value: t, label: t })) },
    {
      key: 'owner',
      label: 'Owner',
      type: 'select',
      required: true,
      options: [
        { value: OWNER_ALL, label: 'Company-wide (all employees)' },
        ...data.employees.map((e) => ({ value: e.id, label: `${e.name} (employee)` })),
        ...data.candidates.map((c) => ({ value: c.id, label: `${c.name} (candidate)` })),
      ],
    },
    { key: 'uploaded', label: 'Uploaded on', type: 'date', required: true },
    { key: 'status', label: 'Status', type: 'select', options: DOC_STATUSES.map((s) => ({ value: s, label: s })) },
  ];

  const create = (values: Record<string, string>) => {
    const id = nextId('DOC-', 2);
    const isCompanyWide = values.owner === OWNER_ALL;
    dispatch({
      type: 'add',
      collection: 'documents',
      item: {
        id,
        name: values.name,
        type: values.type,
        owner: isCompanyWide ? null : values.owner,
        uploaded: values.uploaded,
        status: (values.status as DocumentRecord['status']) || 'Pending',
      } satisfies DocumentRecord,
    });
    audit('Document added', `${values.name} (${id})`);
    toast('Document added to the register.', 'success');
  };

  const update = (row: DocumentRecord, values: Record<string, string>) => {
    const isCompanyWide = values.owner === OWNER_ALL;
    dispatch({
      type: 'update',
      collection: 'documents',
      id: row.id,
      patch: {
        name: values.name,
        type: values.type,
        owner: isCompanyWide ? null : values.owner,
        uploaded: values.uploaded,
        status: values.status,
      },
    });
    audit('Document updated', row.id);
    toast('Document updated.', 'success');
  };

  const verify = (row: DocumentRecord) => {
    dispatch({ type: 'update', collection: 'documents', id: row.id, patch: { status: 'Verified' } });
    audit('Document verified', row.id);
    toast(`"${row.name}" verified.`, 'success');
  };

  /** Row actions — server sessions stream files through the API. */
  const runAction = async (key: string, d: DocumentRecord) => {
    if (actionRef.current) return;
    if (!api) {
      if (key === 'verify') verify(d);
      return;
    }
    actionRef.current = true;
    setBusyAction(`${d.id}:${key}`);
    try {
      if (key === 'open') {
        const result = await openDocumentView(d.id, {
          fallbackName: d.name,
          mimeType: d.mimeType,
          fileExtension: d.fileExtension,
        });
        if (result.kind === 'downloaded') {
          toast('Word/Excel files download instead of opening in the browser.', 'info');
        }
      } else if (key === 'download') {
        await downloadDocument(d.id, { fallbackName: d.name });
      } else if (key === 'verify') {
        await officialVerifyDocument(d.id);
        audit('Document verified', d.id);
        toast(`"${d.name}" verified.`, 'success');
      } else if (key === 'delete') {
        if (!window.confirm(`Delete "${d.name}"? The document is archived and removed from the register.`)) {
          return;
        }
        await officialDeleteDocument(d.id);
        audit('Document deleted', d.id);
        toast(`"${d.name}" deleted.`, 'success');
      }
    } catch (err) {
      const message =
        key === 'open' || key === 'download'
          ? downloadErrorMessage(err)
          : documentErrorMessage(err);
      toast(message, 'error');
    } finally {
      actionRef.current = false;
      setBusyAction(null);
    }
  };

  const rowActions = (d: DocumentRecord) => {
    if (api) {
      const activeKey =
        busyAction && busyAction.startsWith(`${d.id}:`)
          ? busyAction.slice(d.id.length + 1)
          : null;
      const disabled = busyAction !== null;
      const base: Array<{ key: string; label: string; disabled?: boolean }> = [
        {
          key: 'open',
          label: activeKey === 'open' ? 'Opening…' : 'Open file',
          disabled,
        },
        {
          key: 'download',
          label: activeKey === 'download' ? 'Downloading…' : 'Download',
          disabled,
        },
      ];
      if (canManageDocuments && d.status === 'Pending') {
        base.push({
          key: 'verify',
          label: activeKey === 'verify' ? 'Verifying…' : 'Verify',
          disabled,
        });
      }
      if (canManageDocuments) {
        base.push({
          key: 'delete',
          label: activeKey === 'delete' ? 'Deleting…' : 'Delete',
          disabled,
        });
      }
      return base;
    }
    return canManageDocuments && d.status === 'Pending' ? [{ key: 'verify', label: 'Verify' }] : [];
  };

  const categoryOptions = Array.from(new Set(rows.map((document) => document.type)))
    .map((value) => ({ value, label: value }));
  const ownerOptions = Array.from(
    new Set(rows.flatMap((document) => document.owner ? [document.owner] : [])),
  ).map((id) => ({
    value: id,
    label: `${ownerName(id, rows.find((document) => document.owner === id)?.ownerName)} (${id})`,
  }));
  const tabs = isEmployee
    ? [
        { key: 'company', label: `Company Resources (${companyResources.length})` },
        { key: 'my', label: `My Documents (${myDocuments.length})` },
      ]
    : [
        { key: 'company', label: `Company Resources (${companyResources.length})` },
        { key: 'employee', label: `Employee Documents (${employeeDocuments.length})` },
      ];

  return (
    <div className="grid">
      <section className="card span12">
        <div className="card-head">
          <div>
            <h2>
              {activeTab === 'company'
                ? 'Company Resources'
                : isEmployee || activeTab === 'my'
                  ? 'My Documents'
                  : 'Employee Documents'}
            </h2>
            <div className="sub">
              {activeTab === 'company'
                ? 'Company-wide resources: HR Manual, Policies, Circulars, Forms, and other approved resources.'
                : isEmployee || activeTab === 'my'
                  ? 'Your personal documents. Upload documents from My Profile > Documents.'
                  : 'Personal documents across all employees.'}
            </div>
          </div>
          <Tabs
            tabs={tabs}
            active={activeTab}
            onChange={(key) => setActiveTab(key as 'company' | 'employee' | 'my')}
          />
          {api && canUploadDocuments ? (
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                setUploadMode(activeTab === 'company' ? 'company' : 'personal');
                setUploadOpen(true);
              }}
            >
              <Icon name="plus" size={14} />
              {activeTab === 'company' ? 'Upload company resource' : 'Upload employee document'}
            </button>
          ) : null}
        </div>

        {drill ? (
          <div style={{ marginBottom: 12 }}>
            <span className="ana-drill-note">
              Search: "{drill}"
              <button onClick={() => { setDrill(''); clear(); }} type="button" aria-label="Clear search">
                ✕
              </button>
            </span>
          </div>
        ) : null}

        {docsLoading ? (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Progress value={100} label="Loading documents…" />
          </div>
        ) : <ResourceView
          rows={rows}
          rowId={(d) => d.id}
          columns={columns}
          search={(d) => `${d.name} ${d.type} ${ownerName(d.owner, d.ownerName)} ${d.uploadedBy || ''} ${d.referenceId || ''}`}
          filters={[
            { key: 'category', label: 'All categories', options: categoryOptions, match: (d, v) => d.type === v },
            ...(isHrOrManager && activeTab === 'employee'
              ? [{ key: 'owner', label: 'All owners', options: ownerOptions, match: (d: DocumentRecord, v: string) => d.owner === v }]
              : []),
          ] as FilterDef<DocumentRecord>[]}
          summary={[
            { k: 'Documents', v: rows.length },
            { k: 'Verified', v: rows.filter((d) => d.status === 'Verified').length },
            { k: 'Pending', v: rows.filter((d) => d.status === 'Pending').length },
          ]}
          actions={rowActions}
          onAction={(key, d) => void runAction(key, d)}
          detail={(d) => [
            ['Name', d.name],
            ['Category', d.type],
            ['Owner', d.scope === 'company' || (!api && d.owner === null)
              ? 'Company-wide'
              : d.owner
                ? `${ownerName(d.owner, d.ownerName)} (${d.owner})`
                : 'Personal'],
            ['Uploaded by', d.uploadedBy || '—'],
            ['Upload date', niceDate(d.uploaded)],
            ['Size', d.size ? `${(d.size / 1024 / 1024).toFixed(2)} MB` : '—'],
            ['Status', <Pill status={d.status} key="st" />],
            ...(d.description ? ([['Description', d.description]] as Array<[string, string]>) : []),
            ...(d.referenceId ? ([['Reference', d.referenceId]] as Array<[string, string]>) : []),
            ['Record id', d.id],
          ]}
          form={canManage && !api ? form : undefined}
          onCreate={canManage && !api ? create : undefined}
          onUpdate={canManage && !api ? update : undefined}
          createLabel="Add document"
          searchPlaceholder="Search documents…"
          emptyIcon="fileText"
        />}

        <div className="card-foot">
          {api
            ? 'Files are stored in the configured private document store and accessed through the authorised HR server - this register shows their metadata, access rules and verification status.'
            : 'Demo mode keeps its documents only in this browser register; upload, view and download require a connected server session.'}
        </div>
      </section>

      {uploadOpen ? (
        <UploadDocumentModal
          mode={uploadMode}
          onClose={() => setUploadOpen(false)}
        />
      ) : null}
    </div>
  );
}
