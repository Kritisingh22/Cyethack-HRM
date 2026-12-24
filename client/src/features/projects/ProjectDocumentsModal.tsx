/* ============================================================
   Project Documents modal — upload, list, preview, download and
   delete project files through the scope-authorised backend API.
   ============================================================ */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import { EmptyState, InfoNote, Progress } from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import { stampText } from '@/lib/date';
import {
  deleteProjectDocument,
  documentId,
  downloadContextDocumentFile,
  errorText,
  listProjectDocuments,
  openContextDocument,
  personName,
  uploadProjectDocument,
  type DocumentContextPath,
  type DocumentSummary,
  type ProjectRecord,
} from '@/api/projectsTasks';

interface Props {
  project: ProjectRecord;
  canUpload: boolean;
  onClose: () => void;
  onChanged?: () => void;
}

function formatSize(bytes?: number): string {
  if (!bytes || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatWhen(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return stampText(value) || d.toLocaleString();
}

export function ProjectDocumentsModal({ project, canUpload, onClose, onChanged }: Props) {
  const { toast } = useToast();
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Project Document');
  const [description, setDescription] = useState('');
  const [comment, setComment] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deletingId, setDeletingId] = useState('');

  const ctx: DocumentContextPath = useMemo(
    () => ({ kind: 'project', projectId: project._id }),
    [project._id],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listProjectDocuments(project._id);
      if (!aliveRef.current) return;
      setDocs(data.documents || []);
    } catch (err) {
      if (!aliveRef.current) return;
      setError(errorText(err));
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, [project._id]);

  useEffect(() => {
    setDocs([]);
    setError('');
    setFormError('');
    void load();
  }, [load]);

  const submitUpload = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!file) {
      setFormError('Choose a file to upload.');
      return;
    }
    setFormError('');
    setUploading(true);
    setUploadProgress(0);
    try {
      await uploadProjectDocument(
        project._id,
        file,
        {
          title: title.trim() || undefined,
          category,
          description: description.trim() || undefined,
          comment: comment.trim() || undefined,
        },
        (p) => {
          if (aliveRef.current) setUploadProgress(p);
        },
      );
      if (!aliveRef.current) return;
      toast('Project document uploaded', 'success');
      setFile(null);
      setTitle('');
      setDescription('');
      setComment('');
      setUploadProgress(100);
      await load();
      onChanged?.();
    } catch (err) {
      const msg = errorText(err);
      if (aliveRef.current) setFormError(msg);
      toast(msg, 'error');
    } finally {
      if (aliveRef.current) setUploading(false);
    }
  };

  const openDoc = async (doc: DocumentSummary) => {
    try {
      const res = await openContextDocument(ctx, doc);
      if (res.kind === 'downloaded' && res.reason === 'office') {
        toast('Word/Excel files cannot preview in the browser, so they were downloaded.', 'info');
      }
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  const downloadDoc = async (doc: DocumentSummary) => {
    try {
      await downloadContextDocumentFile(ctx, doc);
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  const removeDoc = async (doc: DocumentSummary) => {
    const id = documentId(doc);
    if (!id) return;
    if (!window.confirm(`Delete "${doc.title || doc.originalName || 'document'}"?`)) return;
    setDeletingId(id);
    setError('');
    try {
      await deleteProjectDocument(project._id, id);
      toast('Project document deleted', 'success');
      await load();
      onChanged?.();
    } catch (err) {
      const msg = errorText(err);
      if (aliveRef.current) setError(msg);
      toast(msg, 'error');
    } finally {
      if (aliveRef.current) setDeletingId('');
    }
  };

  return (
    <Modal
      title={`Project documents · ${project.name}`}
      onClose={onClose}
      large
      className="task-detail-modal"
    >
      <div className="pt-muted" style={{ marginBottom: 12 }}>
        {project.projectId} · Project-scoped files are only visible to people with access to this
        project.
      </div>

      {error ? (
        <div className="pt-banner pt-banner-error" role="alert">
          <Icon name="alertTriangle" size={16} />
          <span>
            {error}{' '}
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => void load()}>
              Retry
            </button>
          </span>
        </div>
      ) : null}
      {formError ? (
        <div className="pt-banner pt-banner-error" role="alert">
          <Icon name="alertTriangle" size={16} />
          <span>{formError}</span>
        </div>
      ) : null}

      {canUpload ? (
        <form className="pt-card" onSubmit={submitUpload} style={{ marginBottom: 14 }}>
          <div className="pt-card-title">
            <h4>Upload project document</h4>
          </div>
          <div className="pt-grid-2">
            <div className="field">
              <label htmlFor="pd-file">File</label>
              <input
                id="pd-file"
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.gif,.txt"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              <div className="field-hint" style={{ marginTop: 4 }}>
                Allowed: PDF, DOC/DOCX, XLS/XLSX, CSV, PNG, JPG/JPEG and approved formats.
              </div>
            </div>
            <div className="field">
              <label htmlFor="pd-category">Category</label>
              <select
                id="pd-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Project Document">Project Document</option>
                <option value="Task Deliverable">Task Deliverable</option>
              </select>
            </div>
          </div>
          <div className="pt-grid-2">
            <div className="field">
              <label htmlFor="pd-title">Title (optional)</label>
              <input
                id="pd-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Defaults to the filename"
              />
            </div>
            <div className="field">
              <label htmlFor="pd-desc">Description (optional)</label>
              <input
                id="pd-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="pd-comment">Note (optional)</label>
            <input
              id="pd-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Recorded in the audit trail"
            />
          </div>
          {uploading ? (
            <div style={{ marginBottom: 10 }}>
              <Progress value={uploadProgress} label="Uploading" />
            </div>
          ) : null}
          <button type="submit" className="btn btn-primary btn-sm" disabled={uploading}>
            {uploading ? 'Uploading…' : 'Upload document'}
          </button>
        </form>
      ) : (
        <div style={{ marginBottom: 14 }}>
          <InfoNote>
            You can view and download project documents, but only managers, HR and administrators
            can upload or manage them.
          </InfoNote>
        </div>
      )}

      {loading ? (
        <div className="pt-state">Loading project documents…</div>
      ) : docs.length === 0 ? (
        <EmptyState
          icon="folderKanban"
          title="No project documents yet"
          sub="Uploaded project specs, plans and deliverables will appear here."
        />
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {docs.map((doc) => {
            const id = documentId(doc);
            return (
              <div className="pt-doc-row" key={id}>
                <div style={{ minWidth: 0 }}>
                  <b>{doc.title || doc.originalName || 'Document'}</b>
                  <span className="pt-muted">
                    {doc.category || 'Project Document'}
                    {doc.referenceId ? ` · ${doc.referenceId}` : ''} · {formatSize(doc.size)} ·{' '}
                    {doc.originalName || 'file'}
                  </span>
                  <span className="pt-muted">
                    Uploaded by {personName(doc.uploadedBy)} · {formatWhen(doc.createdAt)}
                  </span>
                  {doc.description ? (
                    <div className="pt-small" style={{ marginTop: 4 }}>
                      {doc.description}
                    </div>
                  ) : null}
                </div>
                <div className="pt-row-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => void openDoc(doc)}
                  >
                    <Icon name="eye" size={13} /> View
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => void downloadDoc(doc)}
                  >
                    <Icon name="download" size={13} /> Download
                  </button>
                  {doc.canDelete ? (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger-outline"
                      disabled={deletingId === id}
                      onClick={() => void removeDoc(doc)}
                    >
                      <Icon name="trash" size={13} /> {deletingId === id ? 'Deleting…' : 'Delete'}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
