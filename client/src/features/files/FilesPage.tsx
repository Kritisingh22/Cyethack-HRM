/* ============================================================
   Files — private Cloudflare R2 file storage.

   Real work-account sessions can upload (with byte progress), list,
   open/download through 5-minute signed URLs and delete files. The
   server scopes every operation by role/team (HR/Admin: all, Manager:
   own + team, Employee: own). Demo sessions show a sign-in notice.
   ============================================================ */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { EmptyState, Progress, StatRow } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/context/ToastContext';
import { isApiSession } from '@/api/client';
import {
  deleteStoredFile,
  fetchFileDownloadLink,
  fetchFileOpenLink,
  fileErrorMessage,
  fileTypeInfo,
  FILE_ACCEPT,
  FILE_MAX_MB,
  listFiles,
  uploadStoredFile,
  validateFileForUpload,
  type FileFamily,
  type StoredFile,
} from '@/api/files';

type TypeFilter = 'all' | 'pdf' | 'image' | 'word' | 'excel';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  HR: 'HR',
  MANAGER: 'Manager',
  EMPLOYEE: 'Employee',
};

function formatBytes(bytes: number): string {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function startBrowserDownload(url: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function openBlankTab(): Window | null {
  const popup = window.open('about:blank', '_blank');
  if (popup) {
    try {
      popup.opener = null;
    } catch {
      /* cross-origin about:blank variants may reject this */
    }
  }
  return popup;
}

/* ---------------- Upload modal ---------------- */

interface UploadQueueItem {
  id: string;
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

function uploadFileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function UploadFilesModal({
  onClose,
  onUploaded,
}: {
  onClose: () => void;
  onUploaded: () => void;
}) {
  const { toast } = useToast();
  const [items, setItems] = useState<UploadQueueItem[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const busyRef = useRef(false);
  const seqRef = useRef(0);

  const requestClose = useCallback(() => {
    if (!busyRef.current) onClose();
  }, [onClose]);

  const addFiles = (incoming: File[]) => {
    if (busyRef.current || incoming.length === 0) return;
    setError('');
    const existing = new Set(items.map((item) => uploadFileKey(item.file)));
    const accepted: UploadQueueItem[] = [];
    const rejected: string[] = [];

    for (const file of incoming) {
      const key = uploadFileKey(file);
      if (existing.has(key)) continue;
      const problem = validateFileForUpload(file);
      if (problem) {
        rejected.push(`${file.name}: ${problem}`);
        continue;
      }
      existing.add(key);
      accepted.push({
        id: `upload-${++seqRef.current}`,
        file,
        progress: 0,
        status: 'pending',
      });
    }

    if (accepted.length) setItems((prev) => [...prev, ...accepted]);
    if (rejected.length) {
      const shown = rejected.slice(0, 3).join(' ');
      const extra = rejected.length > 3 ? ` (+${rejected.length - 3} more rejected)` : '';
      setError(`${shown}${extra}`);
    }
  };

  const onFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    addFiles(selected);
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!busyRef.current) setDragging(true);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busyRef.current) return;
    addFiles(Array.from(event.dataTransfer.files || []));
  };

  const browse = () => {
    if (!busyRef.current) inputRef.current?.click();
  };

  const onDropZoneKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    browse();
  };

  const removeItem = (id: string) => {
    if (busyRef.current) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
    setError('');
  };

  const submit = async () => {
    if (busyRef.current || items.length === 0) return;
    const queue = items.filter((item) => item.status !== 'done');
    if (queue.length === 0) return;

    busyRef.current = true;
    setBusy(true);
    setError('');
    const queueIds = new Set(queue.map((item) => item.id));
    setItems((prev) =>
      prev.map((item) =>
        queueIds.has(item.id)
          ? { ...item, status: 'pending', progress: 0, error: undefined }
          : item,
      ),
    );

    let failed = 0;
    const failedIds = new Set<string>();

    for (const current of queue) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === current.id
            ? { ...item, status: 'uploading', progress: 0, error: undefined }
            : item,
        ),
      );
      try {
        await uploadStoredFile(current.file, (percent) => {
          setItems((prev) =>
            prev.map((item) =>
              item.id === current.id ? { ...item, progress: percent } : item,
            ),
          );
        });
        setItems((prev) =>
          prev.map((item) =>
            item.id === current.id
              ? { ...item, status: 'done', progress: 100, error: undefined }
              : item,
          ),
        );
      } catch (err) {
        failed += 1;
        failedIds.add(current.id);
        const message = fileErrorMessage(err, 'Upload failed. Please try again.');
        setItems((prev) =>
          prev.map((item) =>
            item.id === current.id
              ? { ...item, status: 'error', error: message }
              : item,
          ),
        );
      }
    }

    const total = queue.length;
    const succeeded = total - failed;
    busyRef.current = false;
    setBusy(false);

    if (failed === 0) {
      toast(
        succeeded === 1
          ? 'File uploaded to Cloudflare R2.'
          : `${succeeded} files uploaded to Cloudflare R2.`,
        'success',
      );
      onUploaded();
      onClose();
      return;
    }

    if (succeeded > 0) {
      onUploaded();
      setItems((prev) => prev.filter((item) => failedIds.has(item.id)));
      setError(
        `${failed} of ${total} upload${total === 1 ? '' : 's'} failed. Successful uploads were saved; retry the failed file(s) below.`,
      );
      toast(`${failed} upload${failed === 1 ? '' : 's'} failed.`, 'error');
      return;
    }

    setError(
      `${failed} of ${total} upload${total === 1 ? '' : 's'} failed. Check the message below and try again.`,
    );
    toast('Upload failed. Check the error and try again.', 'error');
  };

  const overallProgress = items.length
    ? Math.round(
        items.reduce(
          (sum, item) => sum + (item.status === 'pending' ? 0 : item.progress),
          0,
        ) / items.length,
      )
    : 0;

  return (
    <Modal
      title="Upload files"
      onClose={requestClose}
      large
      footer={
        <>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={requestClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => void submit()}
            disabled={busy || items.length === 0}
          >
            {busy ? 'Uploading…' : `Upload${items.length > 1 ? ` ${items.length}` : ''}`}
          </button>
        </>
      }
    >
      <div
        className={`drop-zone${dragging ? ' active' : ''}`}
        role="button"
        tabIndex={0}
        aria-label="Choose files to upload"
        aria-disabled={busy}
        onClick={browse}
        onKeyDown={onDropZoneKey}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={FILE_ACCEPT}
          onChange={onFileInput}
          style={{ display: 'none' }}
          tabIndex={-1}
        />
        <button
          className="btn btn-outline btn-sm"
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            browse();
          }}
          disabled={busy}
        >
          <Icon name="plus" size={14} /> Choose files
        </button>
        <span className="files-muted">
          Drag &amp; drop files here, or browse. PDF, JPG, PNG, DOCX, XLSX · max {FILE_MAX_MB} MB each.
        </span>
      </div>

      {error ? (
        <div className="files-alert" role="alert">
          <Icon name="alertTriangle" size={15} />
          <span>{error}</span>
        </div>
      ) : null}

      {items.length > 0 ? (
        <ul className="file-list files-upload-list" aria-label="Upload queue">
          {items.map((item) => (
            <li key={item.id} className={`file-row ${item.status}`}>
              <span className="file-name" title={item.file.name}>
                <Icon name="fileText" size={13} />
                <span className="files-file-name-text">{item.file.name}</span>
              </span>
              <div className="file-size">{formatBytes(item.file.size)}</div>
              <div className="files-upload-state">
                {item.status === 'pending' ? (
                  <span className="files-status-pill">Ready</span>
                ) : null}
                {item.status === 'uploading' ? (
                  <div className="files-progress-wrap">
                    <Progress value={item.progress} />
                    <span className="files-progress-pct">{item.progress}%</span>
                  </div>
                ) : null}
                {item.status === 'done' ? (
                  <span className="files-ok">
                    <Icon name="checkCircle" size={13} /> Stored
                  </span>
                ) : null}
                {item.status === 'error' ? (
                  <span className="files-error-text" role="alert">
                    {item.error || 'Upload failed.'}
                  </span>
                ) : null}
              </div>
              <button
                className="icon-btn icon-btn-sm"
                type="button"
                onClick={() => removeItem(item.id)}
                disabled={busy}
                aria-label={`Remove ${item.file.name}`}
              >
                <Icon name="x" size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {busy ? (
        <div className="files-overall">
          <Progress value={overallProgress} label="Uploading to Cloudflare R2" />
        </div>
      ) : null}

      <p className="files-muted files-modal-note">
        Files are stored privately in Cloudflare R2. The register keeps only metadata;
        every open/download link is signed by the server and expires in 5 minutes.
      </p>
    </Modal>
  );
}

/* ---------------- Main page ---------------- */

export function FilesPage() {
  const api = isApiSession();
  const { toast } = useToast();
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [loading, setLoading] = useState(api);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StoredFile | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const actionRef = useRef(false);
  const deleteBusyRef = useRef(false);

  const loadFiles = useCallback(async () => {
    if (!isApiSession()) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError('');
    try {
      const rows = await listFiles(controller.signal);
      if (!controller.signal.aborted) setFiles(rows);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(fileErrorMessage(err, 'Could not load files. Please try again.'));
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!api) return undefined;
    void loadFiles();
    return () => {
      abortRef.current?.abort();
    };
  }, [api, loadFiles]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return files.filter((file) => {
      const info = fileTypeInfo(file);
      if (typeFilter !== 'all' && info.family !== typeFilter) return false;
      if (!needle) return true;
      return [
        file.originalName,
        info.label,
        file.type,
        file.uploadedBy?.name || '',
        file.uploadedBy?.email || '',
      ].some((value) => value.toLowerCase().includes(needle));
    });
  }, [files, query, typeFilter]);

  const totals = useMemo(() => {
    let bytes = 0;
    let previewable = 0;
    let office = 0;
    for (const file of files) {
      bytes += Math.max(0, Number(file.size) || 0);
      if (fileTypeInfo(file).previewable) previewable += 1;
      else office += 1;
    }
    return { bytes, previewable, office };
  }, [files]);

  const downloadFile = async (file: StoredFile, fromOpen = false) => {
    if (actionRef.current) return;
    actionRef.current = true;
    setBusyKey(`download:${file.id}`);
    try {
      const link = await fetchFileDownloadLink(file.id);
      startBrowserDownload(link.url);
      if (fromOpen) {
        toast(
          `${fileTypeInfo(file).label} files can't be previewed in the browser, so the file was downloaded instead.`,
          'info',
        );
      }
    } catch (err) {
      toast(
        fileErrorMessage(err, 'Could not download this file. Please try again.'),
        'error',
      );
    } finally {
      actionRef.current = false;
      setBusyKey(null);
    }
  };

  const openFile = async (file: StoredFile) => {
    if (actionRef.current) return;
    const info = fileTypeInfo(file);
    if (!info.previewable) {
      await downloadFile(file, true);
      return;
    }

    actionRef.current = true;
    // Open the tab synchronously in the click handler so pop-up blockers allow it.
    const popup = openBlankTab();
    setBusyKey(`open:${file.id}`);
    try {
      const link = await fetchFileOpenLink(file.id);
      if (!popup) {
        toast(
          'Your browser blocked the new tab. Allow pop-ups for this site, then try Open again.',
          'error',
        );
        return;
      }
      popup.location.href = link.url;
    } catch (err) {
      try {
        popup?.close();
      } catch {
        /* ignore */
      }
      toast(fileErrorMessage(err, 'Could not open this file. Please try again.'), 'error');
    } finally {
      actionRef.current = false;
      setBusyKey(null);
    }
  };

  const closeDelete = useCallback(() => {
    if (deleteBusyRef.current) return;
    setDeleteTarget(null);
    setDeleteError('');
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget || deleteBusyRef.current) return;
    const target = deleteTarget;
    deleteBusyRef.current = true;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteStoredFile(target.id);
      setFiles((prev) => prev.filter((file) => file.id !== target.id));
      toast(`Deleted "${target.originalName}".`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      const message = fileErrorMessage(err, 'Could not delete this file. Please try again.');
      setDeleteError(message);
      toast(message, 'error');
    } finally {
      deleteBusyRef.current = false;
      setDeleting(false);
    }
  };

  if (!api) {
    return (
      <div className="grid">
        <section className="card span12">
          <div className="card-head">
            <div>
              <h2>Files</h2>
              <div className="sub">Private Cloudflare R2 file storage</div>
            </div>
          </div>
          <EmptyState
            icon="fileText"
            title="Sign in with your work account"
            sub="File storage is connected to the HR server. Demo sessions can explore the portal, but uploading and viewing stored files requires a real work-account login."
          />
        </section>
      </div>
    );
  }

  const hasFilters = query.trim() !== '' || typeFilter !== 'all';
  const anyBusy = busyKey !== null;

  return (
    <div className="grid">
      <section className="card span12">
        <div className="card-head">
          <div>
            <h2>Files</h2>
            <div className="sub">
              Private Cloudflare R2 storage · PDF, JPG, PNG, DOCX, XLSX · max {FILE_MAX_MB} MB each
            </div>
          </div>
          <div className="files-tools">
            <button
              className="btn btn-outline btn-sm"
              type="button"
              onClick={() => void loadFiles()}
              disabled={loading}
            >
              <Icon name="refresh" size={14} /> {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <button
              className="btn btn-primary btn-sm"
              type="button"
              onClick={() => setUploadOpen(true)}
            >
              <Icon name="plus" size={14} /> Upload files
            </button>
          </div>
        </div>

        {files.length > 0 ? (
          <StatRow
            items={[
              { k: 'Files', v: files.length },
              { k: 'Total size', v: formatBytes(totals.bytes) },
              { k: 'PDF & images', v: totals.previewable },
              { k: 'Word & Excel', v: totals.office },
            ]}
          />
        ) : null}

        {error ? (
          <div className="files-alert" role="alert">
            <Icon name="alertTriangle" size={15} />
            <span>{error}</span>
            <button
              className="btn btn-outline btn-sm"
              type="button"
              onClick={() => void loadFiles()}
              disabled={loading}
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading && files.length === 0 ? (
          <div className="files-state" role="status">
            <Icon name="refresh" size={16} />
            <span>Loading files…</span>
          </div>
        ) : files.length === 0 ? (
          error ? null : (
            <EmptyState
              icon="folderKanban"
              title="No files yet"
              sub="Upload a PDF, image, Word or Excel file to store it privately in Cloudflare R2."
              action={
                <button
                  className="btn btn-primary btn-sm"
                  type="button"
                  onClick={() => setUploadOpen(true)}
                >
                  <Icon name="plus" size={14} /> Upload your first file
                </button>
              }
            />
          )
        ) : (
          <>
            <div className="files-toolbar">
              <div className="files-search">
                <span className="files-search-icon">
                  <Icon name="search" size={15} />
                </span>
                <input
                  className="input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search files or uploaders…"
                  aria-label="Search files"
                />
              </div>
              <select
                className="select files-filter"
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
                aria-label="Filter by file type"
              >
                <option value="all">All types</option>
                <option value="pdf">PDF</option>
                <option value="image">Images (JPG, PNG)</option>
                <option value="word">Word (DOCX)</option>
                <option value="excel">Excel (XLSX)</option>
              </select>
              <span className="files-count">
                {hasFilters
                  ? `${filtered.length} of ${files.length} files`
                  : `${files.length} ${files.length === 1 ? 'file' : 'files'}`}
              </span>
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                icon="search"
                title="No matching files"
                sub="Try a different file name, uploader or file type filter."
                action={
                  <button
                    className="btn btn-outline btn-sm"
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setTypeFilter('all');
                    }}
                  >
                    Clear filters
                  </button>
                }
              />
            ) : (
              <div className="table-scroll" aria-busy={loading}>
                <table className="data files-table">
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Size</th>
                      <th>Uploaded by</th>
                      <th>Uploaded on</th>
                      <th className="files-actions-head">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((file) => {
                      const info = fileTypeInfo(file);
                      const openBusy = busyKey === `open:${file.id}`;
                      const downloadBusy = busyKey === `download:${file.id}`;
                      const familyClass: FileFamily = info.family;
                      return (
                        <tr key={file.id}>
                          <td>
                            <div className="files-name">
                              <span className={`files-ic files-ic-${familyClass}`}>
                                <Icon name="fileText" size={15} />
                              </span>
                              <div className="files-name-text">
                                <b title={file.originalName}>{file.originalName}</b>
                                <span>
                                  {info.label} · {info.previewable ? 'Preview in browser' : 'Download to view'}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="num">{formatBytes(file.size)}</td>
                          <td>
                            <div className="files-uploader" title={file.uploadedBy?.email || undefined}>
                              <b>{file.uploadedBy?.name || 'Unknown user'}</b>
                              {file.uploadedBy?.role ? (
                                <span>{ROLE_LABELS[file.uploadedBy.role] || file.uploadedBy.role}</span>
                              ) : null}
                            </div>
                          </td>
                          <td className="files-date">{formatDateTime(file.createdAt)}</td>
                          <td className="files-actions-cell">
                            <div className="act-btns files-actions">
                              <button
                                className="btn btn-outline btn-sm"
                                type="button"
                                onClick={() => void openFile(file)}
                                disabled={anyBusy}
                                title={
                                  info.previewable
                                    ? 'Open in a new tab'
                                    : 'Word/Excel files are downloaded instead of previewed'
                                }
                                aria-label={`Open ${file.originalName}`}
                              >
                                <Icon name="eye" size={12} /> {openBusy ? 'Opening…' : 'Open'}
                              </button>
                              <button
                                className="btn btn-outline btn-sm"
                                type="button"
                                onClick={() => void downloadFile(file)}
                                disabled={anyBusy}
                                aria-label={`Download ${file.originalName}`}
                              >
                                <Icon name="download" size={12} /> {downloadBusy ? 'Preparing…' : 'Download'}
                              </button>
                              {file.canDelete ? (
                                <button
                                  className="btn btn-danger-outline btn-sm"
                                  type="button"
                                  onClick={() => {
                                    if (actionRef.current) return;
                                    setDeleteError('');
                                    setDeleteTarget(file);
                                  }}
                                  disabled={anyBusy}
                                  aria-label={`Delete ${file.originalName}`}
                                >
                                  <Icon name="trash" size={12} /> Delete
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        <p className="files-muted files-page-note">
          Open and download links are signed by the server and expire after 5 minutes.
          Access follows your role: HR/Admin see all files, managers see their own and
          their team's uploads, and employees see their own uploads.
        </p>
      </section>

      {uploadOpen ? (
        <UploadFilesModal
          onClose={() => setUploadOpen(false)}
          onUploaded={() => void loadFiles()}
        />
      ) : null}

      {deleteTarget ? (
        <Modal
          title="Delete file?"
          onClose={closeDelete}
          footer={
            <>
              <button
                className="btn btn-ghost"
                type="button"
                onClick={closeDelete}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                className="btn btn-danger-outline"
                type="button"
                onClick={() => void confirmDelete()}
                disabled={deleting}
              >
                <Icon name="trash" size={14} /> {deleting ? 'Deleting…' : 'Delete file'}
              </button>
            </>
          }
        >
          <p className="files-confirm-text">
            This permanently removes <b>{deleteTarget.originalName}</b> from Cloudflare R2
            and the file register. This action cannot be undone.
          </p>
          {deleteError ? (
            <div className="files-alert" role="alert">
              <Icon name="alertTriangle" size={15} />
              <span>{deleteError}</span>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}
