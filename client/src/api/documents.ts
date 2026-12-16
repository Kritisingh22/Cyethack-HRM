/* ============================================================
   Official documents — real-backend file access.

   The register list rides the apiBridge (`GET /api/documents`); this
   module owns the authenticated operations for stored files: viewing
   inline (presigned R2 URL or authenticated blob fallback) and
   downloading as an attachment while preserving the original filename.
   Bytes/URLs are only handed out after the server re-checks access on
   every request — the browser never sees storage keys, Drive ids or
   provider links.
   ============================================================ */
import { ApiError } from '@/api/mockServer';
import { apiRequest } from '@/api/client';

export type DocumentEndpoint = 'documents' | 'employee-documents';

export interface DocumentBlob {
  blob: Blob;
  /** server-suggested filename (Content-Disposition), safe to show/save */
  filename: string;
  mimeType: string;
}

export interface DocumentActionOptions {
  /** Which API route owns the record (default: /api/documents). */
  endpoint?: DocumentEndpoint;
  /** Display name / original filename used when headers omit one. */
  fallbackName?: string;
  mimeType?: string;
  fileExtension?: string;
}

export type DocumentOpenResult =
  | { kind: 'opened'; filename: string }
  | { kind: 'downloaded'; filename: string; reason: 'office' };

const OFFICE_MIME_TYPES = new Set([
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const OFFICE_EXTENSIONS = new Set(['doc', 'docx', 'xls', 'xlsx']);

function endpointBase(endpoint: DocumentEndpoint = 'documents'): string {
  return `/api/${endpoint}`;
}

function extensionFrom(value?: string): string {
  if (!value) return '';
  const clean = String(value).trim().toLowerCase().replace(/^\./, '');
  if (!clean) return '';
  const dot = clean.lastIndexOf('.');
  const ext = dot >= 0 ? clean.slice(dot + 1) : clean;
  return ext.replace(/[^a-z0-9]/g, '');
}

/** True for Word/Excel files browsers cannot preview inline. */
export function isOfficeDocument(
  meta: Pick<DocumentActionOptions, 'mimeType' | 'fileExtension' | 'fallbackName'> & { filename?: string } = {},
): boolean {
  const mime = (meta.mimeType || '').split(';')[0].trim().toLowerCase();
  if (OFFICE_MIME_TYPES.has(mime)) return true;
  return [meta.fileExtension, meta.fallbackName, meta.filename]
    .map((value) => extensionFrom(value))
    .some((ext) => ext && OFFICE_EXTENSIONS.has(ext));
}

/** Read the server's filename suggestion, if any (RFC 5987 aware). */
function filenameFromHeader(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1]);
    } catch {
      /* fall through to the plain form */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : null;
}

/** Fetch one stored document (inline for viewing, attachment for saving). */
export async function fetchDocumentBlob(
  id: string,
  opts: { download?: boolean; fallbackName?: string; endpoint?: DocumentEndpoint } = {},
): Promise<DocumentBlob> {
  const base = endpointBase(opts.endpoint);
  const qs = opts.download ? '?download=1' : '?inline=1';
  const res = await apiRequest(`${base}/${encodeURIComponent(id)}/download${qs}`, {
    cache: 'no-store',
  });
  const blob = await res.blob();
  return {
    blob,
    filename:
      filenameFromHeader(res.headers.get('Content-Disposition')) ?? opts.fallbackName ?? `document-${id}`,
    mimeType: res.headers.get('Content-Type') ?? blob.type ?? 'application/octet-stream',
  };
}

/** Fetch one stored document by its public reference (DOC-YYYY-NNNNNN). */
export async function fetchDocumentByReference(
  referenceId: string,
  opts: { download?: boolean; fallbackName?: string } = {},
): Promise<DocumentBlob> {
  const qs = opts.download ? '?download=1' : '';
  const res = await apiRequest(`/api/documents/reference/${encodeURIComponent(referenceId)}/download${qs}`, {
    cache: 'no-store',
  });
  const blob = await res.blob();
  return {
    blob,
    filename:
      filenameFromHeader(res.headers.get('Content-Disposition')) ?? opts.fallbackName ?? `document-${referenceId}`,
    mimeType: res.headers.get('Content-Type') ?? blob.type ?? 'application/octet-stream',
  };
}

/** Open a URL in a new tab without exposing the opener; returns false when blocked. */
function openInNewTab(url: string): boolean {
  const win = window.open(url, '_blank');
  if (!win) return false;
  try {
    win.opener = null;
  } catch {
    /* cross-origin windows may disallow touching opener */
  }
  return true;
}

/** Open a stored document inline in a new tab (blob URL — never a Drive link). */
export async function openDocument(
  id: string,
  fallbackNameOrOpts?: string | DocumentActionOptions,
): Promise<void> {
  const opts: DocumentActionOptions =
    typeof fallbackNameOrOpts === 'string'
      ? { fallbackName: fallbackNameOrOpts }
      : fallbackNameOrOpts ?? {};
  const { blob } = await fetchDocumentBlob(id, {
    endpoint: opts.endpoint,
    fallbackName: opts.fallbackName,
  });
  const url = URL.createObjectURL(blob);
  if (!openInNewTab(url)) {
    URL.revokeObjectURL(url);
    throw new Error('The browser blocked the new tab — allow pop-ups to open documents.');
  }
  // give the new tab a moment to load before releasing the object URL
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface DocumentViewUrl {
  url: string;
  expiresIn: number;
  provider: string;
  mimeType?: string;
  filename?: string;
}

export interface DocumentEmployeeOption {
  id: string;
  employeeId: string;
  name: string;
}

export async function fetchDocumentEmployeeOptions(): Promise<DocumentEmployeeOption[]> {
  const res = await apiRequest('/api/documents/employee-options');
  const body = (await res.json()) as { employees: DocumentEmployeeOption[] };
  return body.employees;
}

/**
 * Ask the server for a short-lived presigned URL (R2). Authorisation
 * is re-checked server-side; the URL itself expires in ~5 minutes and never
 * exposes bucket credentials.
 */
export async function fetchDocumentViewUrl(
  id: string,
  opts: { endpoint?: DocumentEndpoint; download?: boolean } = {},
): Promise<DocumentViewUrl> {
  const base = endpointBase(opts.endpoint);
  const qs = opts.download ? '?download=1' : '';
  const res = await apiRequest(`${base}/${encodeURIComponent(id)}/view${qs}`, {
    cache: 'no-store',
  });
  return (await res.json()) as DocumentViewUrl;
}

/** Trigger a browser download for a blob. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Trigger a download from a presigned URL (server sets Content-Disposition). */
function triggerUrlDownload(url: string, filename?: string): void {
  const a = document.createElement('a');
  a.href = url;
  if (filename) a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Download a document: ask the server for a presigned attachment URL via
 * `/view?download=1`, falling back to the authenticated `/download` blob
 * stream (legacy providers / presigned failure). Filenames come from the
 * server's Content-Disposition or the stored original name.
 */
export async function downloadDocument(
  id: string,
  opts: Pick<DocumentActionOptions, 'endpoint' | 'fallbackName'> = {},
): Promise<void> {
  const endpoint = opts.endpoint ?? 'documents';
  try {
    const signed = await fetchDocumentViewUrl(id, { endpoint, download: true });
    if (signed?.url) {
      triggerUrlDownload(signed.url, signed.filename || opts.fallbackName);
      return;
    }
  } catch {
    /* legacy provider / presigned failure — fall through to the blob stream */
  }
  const { blob, filename } = await fetchDocumentBlob(id, {
    endpoint,
    download: true,
    fallbackName: opts.fallbackName,
  });
  downloadBlob(blob, filename);
}

/**
 * Open a document:
 *  - Word/Excel files cannot render in the browser, so download them instead
 *    and report that to the caller (which shows a short toast).
 *  - Other files use the short-lived presigned viewer (`/view`); if the popup
 *    is blocked or the presigned flow fails, stream the authenticated `/download`
 *    bytes and open them as a blob URL.
 */
export async function openDocumentView(
  id: string,
  fallbackNameOrOpts?: string | DocumentActionOptions,
): Promise<DocumentOpenResult> {
  const opts: DocumentActionOptions =
    typeof fallbackNameOrOpts === 'string'
      ? { fallbackName: fallbackNameOrOpts }
      : fallbackNameOrOpts ?? {};
  const endpoint = opts.endpoint ?? 'documents';
  const fallbackName = opts.fallbackName;

  if (isOfficeDocument(opts)) {
    await downloadDocument(id, { endpoint, fallbackName });
    return { kind: 'downloaded', filename: fallbackName || 'document', reason: 'office' };
  }

  try {
    const view = await fetchDocumentViewUrl(id, { endpoint });
    if (!view?.url) throw new Error('No document URL returned.');
    if (!openInNewTab(view.url)) {
      throw new Error('The browser blocked the new tab — allow pop-ups to open documents.');
    }
    return { kind: 'opened', filename: view.filename || fallbackName || 'document' };
  } catch {
    /* Popup blocked or presigned failure: fall back to the authenticated blob. */
  }

  const { blob, filename } = await fetchDocumentBlob(id, {
    endpoint,
    fallbackName,
  });
  const url = URL.createObjectURL(blob);
  if (!openInNewTab(url)) {
    URL.revokeObjectURL(url);
    throw new Error('The browser blocked the new tab — allow pop-ups to open documents.');
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { kind: 'opened', filename };
}

/** Archive/delete one register document (server enforces documents:delete). */
export async function deleteDocument(id: string): Promise<void> {
  await apiRequest(`/api/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Human error text for the document actions. */
export function documentErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'Your session expired — sign in again to open or download documents.';
    if (err.status === 403) return 'No access — you do not have permission to view or download this document.';
    if (err.status === 404) return 'File missing in storage — the uploaded file could not be found on the server.';
    if (err.status === 413) return 'This file is larger than the server upload limit.';
    return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return 'The document could not be prepared — please try again.';
}
