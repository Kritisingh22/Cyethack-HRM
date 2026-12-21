/* ============================================================
   Files — authenticated Cloudflare R2 file storage API.

   All endpoints require a real work-account session. The browser
   never receives R2 credentials or storage keys: listing returns
   metadata only, and open/download requests exchange the file id
   for a short-lived (5 minute) signed URL after the server re-checks
   the caller's role/team access.
   ============================================================ */
import { ApiError } from '@/api/mockServer';
import { apiRequest, apiUploadWithProgress } from '@/api/client';

export interface StoredFileUploader {
  id: string;
  name: string;
  email?: string;
  role?: string;
}

export interface StoredFile {
  id: string;
  originalName: string;
  type: string;
  size: number;
  uploadedBy: StoredFileUploader | null;
  createdAt: string;
  canDelete: boolean;
}

export interface StoredFileLink {
  url: string;
  expiresIn: number;
  disposition: 'inline' | 'attachment';
  filename: string;
  type: string;
  size: number;
}

export type FileFamily = 'pdf' | 'image' | 'word' | 'excel' | 'other';

export interface FileTypeInfo {
  label: string;
  family: FileFamily;
  mime: string;
  previewable: boolean;
}

export const FILE_MAX_BYTES = 10 * 1024 * 1024;
export const FILE_MAX_MB = 10;
export const FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.docx,.xlsx';

const EXTENSION_INFO: Record<string, FileTypeInfo> = {
  pdf: {
    label: 'PDF',
    family: 'pdf',
    mime: 'application/pdf',
    previewable: true,
  },
  jpg: {
    label: 'JPG',
    family: 'image',
    mime: 'image/jpeg',
    previewable: true,
  },
  jpeg: {
    label: 'JPG',
    family: 'image',
    mime: 'image/jpeg',
    previewable: true,
  },
  png: {
    label: 'PNG',
    family: 'image',
    mime: 'image/png',
    previewable: true,
  },
  docx: {
    label: 'Word',
    family: 'word',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    previewable: false,
  },
  xlsx: {
    label: 'Excel',
    family: 'excel',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    previewable: false,
  },
};

const MIME_INFO: Record<string, FileTypeInfo> = {
  'application/pdf': EXTENSION_INFO.pdf,
  'image/jpeg': EXTENSION_INFO.jpg,
  'image/jpg': EXTENSION_INFO.jpg,
  'image/png': EXTENSION_INFO.png,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': EXTENSION_INFO.docx,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': EXTENSION_INFO.xlsx,
};

function extensionOf(name: string): string {
  const base = String(name || '').split(/[\\/]/).pop() || '';
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}

/** UI metadata derived from the original filename, with MIME as a fallback. */
export function fileTypeInfo(file: Pick<StoredFile, 'originalName' | 'type'>): FileTypeInfo {
  const fromExtension = EXTENSION_INFO[extensionOf(file.originalName)];
  if (fromExtension) return fromExtension;
  const fromMime = MIME_INFO[String(file.type || '').toLowerCase()];
  if (fromMime) return fromMime;
  return {
    label: 'File',
    family: 'other',
    mime: file.type || 'application/octet-stream',
    previewable: false,
  };
}

/**
 * Client-side pre-check before queueing an upload. The server repeats all
 * checks (MIME + extension + magic bytes + 10 MB limit) and is authoritative.
 */
export function validateFileForUpload(file: File): string {
  if (!EXTENSION_INFO[extensionOf(file.name)]) {
    return 'Unsupported file type. Choose PDF, JPG, PNG, DOCX, or XLSX.';
  }
  if (file.size === 0) return 'This file is empty.';
  if (file.size > FILE_MAX_BYTES) return 'File is too large. Maximum size is 10 MB.';
  return '';
}

/** Send the canonical MIME for the extension so browsers with inconsistent
 *  Office MIME detection still submit a valid multipart part. The server
 *  verifies the actual bytes before storing anything. */
function withCanonicalMime(file: File): File {
  const info = EXTENSION_INFO[extensionOf(file.name)];
  if (!info) return file;
  const current = String(file.type || '').toLowerCase();
  if (current === info.mime || (info.mime === 'image/jpeg' && current === 'image/jpg')) {
    return file;
  }
  try {
    return new File([file], file.name, {
      type: info.mime,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}

export async function listFiles(signal?: AbortSignal): Promise<StoredFile[]> {
  const res = await apiRequest('/api/files', { cache: 'no-store', signal });
  const body = (await res.json()) as { files?: unknown };
  if (!Array.isArray(body.files)) {
    throw new Error('The server returned an invalid file list. Please try again.');
  }
  return body.files as StoredFile[];
}

export async function uploadStoredFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<StoredFile> {
  const form = new FormData();
  form.append('file', withCanonicalMime(file), file.name);
  const body = await apiUploadWithProgress<{ file?: StoredFile }>('/api/files', form, onProgress);
  if (!body || !body.file) {
    throw new Error('The server did not return the uploaded file.');
  }
  return body.file;
}

function parseLink(raw: unknown): StoredFileLink {
  const body = (raw || {}) as Partial<StoredFileLink>;
  const url = typeof body.url === 'string' ? body.url.trim() : '';
  let parsed: URL | null = null;
  try {
    parsed = url ? new URL(url) : null;
  } catch {
    parsed = null;
  }
  if (!parsed || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) {
    throw new Error('The server did not return a valid signed file URL.');
  }
  return {
    url,
    expiresIn: Number(body.expiresIn) || 300,
    disposition: body.disposition === 'attachment' ? 'attachment' : 'inline',
    filename: typeof body.filename === 'string' && body.filename ? body.filename : 'file',
    type: typeof body.type === 'string' ? body.type : 'application/octet-stream',
    size: Number(body.size) || 0,
  };
}

async function fetchSignedLink(
  id: string,
  kind: 'open-link' | 'download-link',
): Promise<StoredFileLink> {
  const res = await apiRequest(`/api/files/${encodeURIComponent(id)}/${kind}`, {
    cache: 'no-store',
  });
  return parseLink(await res.json());
}

/** Signed inline URL, valid for 5 minutes. */
export async function fetchFileOpenLink(id: string): Promise<StoredFileLink> {
  return fetchSignedLink(id, 'open-link');
}

/** Signed attachment URL, valid for 5 minutes. */
export async function fetchFileDownloadLink(id: string): Promise<StoredFileLink> {
  return fetchSignedLink(id, 'download-link');
}

export async function deleteStoredFile(id: string): Promise<void> {
  await apiRequest(`/api/files/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Human-readable error text shared by the Files page, modal and toasts. */
export function fileErrorMessage(err: unknown, fallback = 'The file request failed. Please try again.'): string {
  if (err instanceof ApiError) {
    if (err.status === 400) return err.message || 'The request could not be completed.';
    if (err.status === 401) return 'Your session expired. Sign in again to access files.';
    if (err.status === 403) return 'No access: you do not have permission to access this file.';
    if (err.status === 404) return 'File not found or no longer available.';
    if (err.status === 413) return 'File is too large. Maximum size is 10 MB.';
    if (err.status === 429) return 'Too many file actions. Wait a moment and try again.';
    if (err.status === 0) return err.message || 'The HR server is unreachable. Check your connection and try again.';
    if (/failed to fetch|networkerror|load failed/i.test(err.message || '')) {
      return 'The HR server is unreachable. Check your connection and try again.';
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message && !/failed to fetch|networkerror|load failed/i.test(err.message)) {
    return err.message;
  }
  return fallback;
}
