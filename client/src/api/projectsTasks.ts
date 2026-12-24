/* ============================================================
   Project & Task Management — real backend API client.

   Every call rides the authenticated apiRequest/upload bridge
   (`/api/projects`, `/api/tasks`). No mock users, tasks, projects
   or documents live in this module; the server owns identity,
   scoping, validation and storage access. Mutations invalidate the
   shared GET cache and callers re-fetch from the backend.
   ============================================================ */
import {
  apiRequest,
  apiUploadWithProgress,
  invalidateGetCache,
} from '@/api/client';
import { downloadBlob, isOfficeDocument } from '@/api/documents';

/* ------------------------------ types ------------------------------ */

export type TaskType = 'self_declared' | 'assigned';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type TaskStatus = 'To Do' | 'In Progress' | 'On Hold' | 'Review' | 'Completed' | 'Cancelled';
export type ProjectStatus =
  | 'Planning'
  | 'Not Started'
  | 'Active'
  | 'On Hold'
  | 'Completed'
  | 'Cancelled'
  | 'Archived';
export type ProjectPriority = TaskPriority;

export interface EmployeeRef {
  _id?: string;
  id?: string;
  employeeId?: string;
  fullName?: string;
  name?: string;
  email?: string;
  designation?: string;
  department?: string;
  user?: string | { _id?: string; id?: string };
  manager?: string | EmployeeRef | null;
  assignedHrId?: string | EmployeeRef | null;
}

export interface UserRef {
  _id?: string;
  id?: string;
  fullName?: string;
  name?: string;
  email?: string;
  role?: string;
  employeeId?: string;
}

export interface ProjectSummaryRef {
  _id?: string;
  id?: string;
  projectId?: string;
  name?: string;
  description?: string;
  status?: string;
  priority?: string;
  manager?: string | EmployeeRef | null;
  members?: Array<string | EmployeeRef>;
  startDate?: string;
  endDate?: string;
  progress?: number;
}

export interface RecruitmentCandidateSnapshot {
  candidateId?: string;
  name?: string;
  email?: string;
  stage?: string;
}

export interface RecruitmentJobRef {
  _id?: string;
  id?: string;
  jobId?: string;
  title?: string;
  department?: string;
  status?: string;
}

export interface ProjectTaskStats {
  total?: number;
  completed?: number;
  cancelled?: number;
  pending?: number;
  overdue?: number;
  avgProgress?: number;
  [key: string]: unknown;
}

export interface ProjectRecord {
  _id: string;
  projectId: string;
  name: string;
  description?: string;
  client?: string;
  department?: string;
  category?: string;
  priority: ProjectPriority | string;
  status: ProjectStatus | string;
  manager?: EmployeeRef | string | null;
  members?: Array<EmployeeRef | string>;
  startDate?: string;
  endDate?: string;
  progress?: number;
  tags?: string[];
  createdBy?: UserRef | string | null;
  createdByRole?: string;
  version?: number;
  __v?: number;
  taskStats?: ProjectTaskStats;
  createdAt?: string;
  updatedAt?: string;
}

export interface TaskRecord {
  _id: string;
  referenceId?: string;
  title: string;
  description?: string;
  project?: ProjectSummaryRef | string | null;
  category?: string;
  taskType?: TaskType;
  createdBy?: UserRef | string | null;
  creatorRole?: string;
  creatorEmployee?: EmployeeRef | string | null;
  assignedTo?: Array<EmployeeRef | string>;
  assignedManager?: EmployeeRef | string | null;
  assignedHr?: EmployeeRef | string | null;
  assignedBy?: UserRef | string | null;
  assignedByRole?: string;
  priority: TaskPriority | string;
  status: TaskStatus | string;
  startDate?: string;
  dueDate?: string;
  completedAt?: string;
  progress: number;
  estimatedHours?: number | null;
  actualHours?: number | null;
  tags?: string[];
  recruitment?: RecruitmentJobRef | string | null;
  recruitmentCandidate?: RecruitmentCandidateSnapshot | null;
  proposedDueDate?: string | null;
  proposedDueDateNote?: string | null;
  proposedBy?: UserRef | string | null;
  proposedAt?: string | null;
  deadlineProposalStatus?: 'pending' | 'accepted' | 'rejected' | string | null;
  lastActivityAt?: string;
  createdAt?: string;
  updatedAt?: string;
  version?: number;
  __v?: number;
  isOverdue?: boolean;
  isCompleted?: boolean;
  daysOverdue?: number;
}

export interface TaskPermissions {
  canView: boolean;
  canEditMetadata: boolean;
  canUpdateProgress: boolean;
  canChangeStatus: boolean;
  canComment: boolean;
  canProposeDeadline: boolean;
  canManageAssignments: boolean;
  canDelete: boolean;
  canUploadDocuments: boolean;
  canDecideDeadline: boolean;
}

export interface TaskFieldChange {
  field?: string;
  from?: unknown;
  to?: unknown;
  previous?: unknown;
  next?: unknown;
  new?: unknown;
}

export interface TaskActivityRecord {
  _id: string;
  id?: string;
  task?: string;
  type?: string;
  updatedBy?: UserRef | string | null;
  updatedByRole?: string;
  actorName?: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  previousProgress?: number | null;
  progress?: number | null;
  updateDescription?: string;
  comments?: string;
  attachedDocuments?: Array<DocumentSummary | string>;
  changes?: TaskFieldChange[];
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface TaskCommentRecord {
  _id: string;
  id?: string;
  task?: string;
  author?: UserRef | string | null;
  authorRole?: string;
  comment: string;
  attachedDocuments?: Array<DocumentSummary | string>;
  createdAt: string;
}

export interface DocumentUploader {
  id?: string;
  _id?: string;
  name?: string;
  fullName?: string;
  email?: string;
  role?: string;
  employeeId?: string;
}

export interface DocumentSummary {
  _id?: string;
  id?: string;
  referenceId?: string;
  title: string;
  category?: string;
  description?: string;
  originalName?: string;
  mimeType?: string;
  fileExtension?: string;
  extension?: string;
  size?: number;
  uploadedBy?: DocumentUploader | string | null;
  uploaderRole?: string;
  createdAt?: string;
  scope?: string;
  task?: string | TaskRecord | null;
  project?: string | ProjectRecord | null;
  recruitment?: string | RecruitmentJobRef | null;
  recruitmentCandidateId?: string | null;
  recruitmentCandidateName?: string | null;
  taskUpdate?: string | null;
  accessPermissions?: Record<string, unknown>;
  canDelete?: boolean;
  [key: string]: unknown;
}

export type DocumentContextPath =
  | { kind: 'task'; taskId: string }
  | { kind: 'project'; projectId: string };

export interface RecruitmentJobOption {
  id: string;
  jobId?: string;
  title: string;
  department?: string;
  status?: string;
  candidates: Array<{
    id: string;
    candidateId?: string;
    name: string;
    email?: string;
    stage?: string;
  }>;
}

export interface TaskOptions {
  statuses: string[];
  priorities: string[];
  categories: string[];
  recruitmentCategories: string[];
  taskTypes: string[];
  projects: ProjectSummaryRef[];
  employees: EmployeeRef[];
  recruitmentJobs: RecruitmentJobOption[];
  me: EmployeeRef | null;
  capabilities: {
    canCreateAssigned: boolean;
    canCreateSelf: boolean;
    canAssign: boolean;
    canViewRecruitment: boolean;
    canViewReports: boolean;
    canManageAll: boolean;
  };
}

export interface TaskListParams {
  page?: number;
  limit?: number;
  q?: string;
  status?: string;
  priority?: string;
  category?: string;
  project?: string;
  assignee?: string;
  recruitment?: string;
  dueFrom?: string;
  dueTo?: string;
  sort?: string;
  overdue?: string;
}

export type TaskView = 'my' | 'created' | 'assigned' | 'project' | 'recruitment' | 'all' | 'overdue';

export interface TaskListResponse {
  count: number;
  total: number;
  page: number;
  pages: number;
  limit: number;
  tasks: TaskRecord[];
}

export interface ProjectListResponse {
  count: number;
  total: number;
  page: number;
  pages: number;
  limit: number;
  projects: ProjectRecord[];
}

export interface ProjectDetailResponse {
  project: ProjectRecord;
  permissions?: {
    canManage?: boolean;
    canCreateTask?: boolean;
    canUploadDocuments?: boolean;
  };
}

export interface TaskDetailResponse {
  task: TaskRecord;
  permissions: TaskPermissions;
}

export interface TaskDocumentsResponse {
  count: number;
  documents: DocumentSummary[];
  canUpload: boolean;
}

export interface ProjectDocumentsResponse {
  count: number;
  documents: DocumentSummary[];
  canUpload?: boolean;
}

export interface TaskReportSummary {
  total: number;
  pending: number;
  overdue: number;
  completed: number;
  cancelled: number;
  dueSoon: number;
  avgProgress: number;
  totalEstimatedHours: number;
  totalActualHours: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  byCategory: Array<{ category: string; count: number }>;
  generatedAt?: string;
}

export interface ProjectReportRow {
  project?: ProjectSummaryRef | null;
  projectId?: string;
  name?: string;
  total: number;
  completed: number;
  cancelled: number;
  pending: number;
  overdue: number;
  avgProgress: number;
}

export interface EmployeeReportRow {
  employee?: EmployeeRef | null;
  employeeId?: string;
  name?: string;
  department?: string;
  total: number;
  completed: number;
  cancelled: number;
  pending: number;
  overdue: number;
  avgProgress: number;
}

export interface ReportTaskListResponse extends TaskListResponse {
  count: number;
}

export interface CreateTaskPayload {
  title: string;
  description?: string;
  taskType?: TaskType;
  project?: string;
  category?: string;
  assignedTo?: string[];
  assignedManager?: string;
  assignedHr?: string;
  teamLead?: string;
  assignmentMode?: 'shared' | 'split';
  priority?: TaskPriority;
  startDate?: string;
  dueDate?: string;
  estimatedHours?: number;
  tags?: string[];
  recruitment?: string;
  candidateId?: string;
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string;
  project?: string | null;
  category?: string;
  priority?: TaskPriority;
  startDate?: string | null;
  dueDate?: string | null;
  estimatedHours?: number | null;
  actualHours?: number | null;
  tags?: string[];
  status?: TaskStatus;
  progress?: number;
  updateDescription?: string;
  comment?: string;
  version?: number;
  proposedDueDate?: string;
  proposedDueDateNote?: string;
  deadlineProposalDecision?: 'accept' | 'reject' | 'accepted' | 'rejected';
}

export interface CreateProjectPayload {
  projectId?: string;
  name: string;
  description?: string;
  client?: string;
  department?: string;
  category?: string;
  priority?: ProjectPriority;
  status?: ProjectStatus;
  manager?: string;
  members?: string[];
  startDate?: string;
  endDate?: string;
  progress?: number;
  tags?: string[];
}

/* --------------------------- small helpers --------------------------- */

function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function idOf(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    const obj = value as { _id?: unknown; id?: unknown };
    if (obj._id != null) return String(obj._id);
    if (obj.id != null) return String(obj.id);
  }
  return '';
}

export function personName(value: unknown, fallback = '—'): string {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  const obj = value as {
    fullName?: string;
    name?: string;
    actorName?: string;
    email?: string;
    employeeId?: string;
  };
  return obj.fullName || obj.name || obj.actorName || obj.email || obj.employeeId || fallback;
}

export function employeeLabel(emp: EmployeeRef): string {
  const name = personName(emp);
  const code = emp.employeeId ? ` (${emp.employeeId})` : '';
  return `${name}${code}`;
}

export function dateInputValue(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export function documentId(doc: DocumentSummary): string {
  return String(doc._id || doc.id || '');
}

export function documentName(doc: DocumentSummary): string {
  return doc.originalName || doc.title || 'document';
}

export function errorText(err: unknown): string {
  if (!err) return 'Something went wrong. Please try again.';
  if (typeof err === 'string') return err;
  const e = err as { message?: string; status?: number; data?: { message?: string } };
  return e.data?.message || e.message || 'Something went wrong. Please try again.';
}

async function getJson<T>(path: string): Promise<T> {
  const res = await apiRequest(path, { cache: 'no-store' });
  return (await res.json()) as T;
}

async function sendJson<T>(path: string, method: string, body?: unknown): Promise<T> {
  const res = await apiRequest(path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  invalidateGetCache();
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

function buildForm(fields: Record<string, unknown>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === '') continue;
    form.append(key, String(value));
  }
  return form;
}

/* --------------------------- projects API --------------------------- */

export async function listProjects(params: {
  page?: number;
  limit?: number;
  q?: string;
  status?: string;
  priority?: string;
  category?: string;
} = {}): Promise<ProjectListResponse> {
  return getJson<ProjectListResponse>(`/api/projects${buildQuery(params)}`);
}

export async function getProject(id: string): Promise<ProjectDetailResponse> {
  return getJson<ProjectDetailResponse>(`/api/projects/${encodeURIComponent(id)}`);
}

export async function createProject(payload: CreateProjectPayload): Promise<ProjectDetailResponse> {
  return sendJson<ProjectDetailResponse>('/api/projects', 'POST', payload);
}

export async function updateProject(
  id: string,
  payload: Partial<CreateProjectPayload>,
): Promise<ProjectDetailResponse> {
  return sendJson<ProjectDetailResponse>(`/api/projects/${encodeURIComponent(id)}`, 'PATCH', payload);
}

export async function deleteProject(id: string): Promise<{ ok: boolean }> {
  return sendJson<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}`, 'DELETE');
}

export async function listProjectDocuments(projectId: string): Promise<ProjectDocumentsResponse> {
  return getJson<ProjectDocumentsResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/documents`,
  );
}

export async function uploadProjectDocument(
  projectId: string,
  file: File,
  fields: {
    title?: string;
    category?: string;
    description?: string;
    comment?: string;
  },
  onProgress?: (percent: number) => void,
): Promise<{ document: DocumentSummary }> {
  const form = buildForm(fields);
  form.append('file', file);
  const result = await apiUploadWithProgress<{ document: DocumentSummary }>(
    `/api/projects/${encodeURIComponent(projectId)}/documents`,
    form,
    onProgress,
  );
  invalidateGetCache();
  return result;
}

export async function deleteProjectDocument(
  projectId: string,
  docId: string,
): Promise<{ ok: boolean; archived?: boolean; storageAction?: string }> {
  return sendJson(
    `/api/projects/${encodeURIComponent(projectId)}/documents/${encodeURIComponent(docId)}`,
    'DELETE',
  );
}

/* ---------------------------- tasks API ---------------------------- */

export async function listTasks(
  view: TaskView,
  params: TaskListParams & { projectId?: string } = {},
): Promise<TaskListResponse> {
  const { projectId, ...rest } = params;
  if (view === 'project') {
    if (!projectId) {
      return { count: 0, total: 0, page: 1, pages: 1, limit: rest.limit || 10, tasks: [] };
    }
    return getJson<TaskListResponse>(
      `/api/tasks/project/${encodeURIComponent(projectId)}${buildQuery(rest as Record<string, unknown>)}`,
    );
  }
  const endpoint =
    view === 'my'
      ? '/api/tasks/my'
      : view === 'created'
        ? '/api/tasks/created'
        : view === 'assigned'
          ? '/api/tasks/assigned'
          : view === 'recruitment'
            ? '/api/tasks/recruitment'
            : view === 'overdue'
              ? '/api/tasks/overdue'
              : '/api/tasks';
  return getJson<TaskListResponse>(`${endpoint}${buildQuery(rest as Record<string, unknown>)}`);
}

export async function getTaskOptions(): Promise<TaskOptions> {
  const raw = await getJson<TaskOptions>('/api/tasks/options');
  return {
    statuses: raw.statuses || [],
    priorities: raw.priorities || [],
    categories: raw.categories || [],
    recruitmentCategories: raw.recruitmentCategories || [],
    taskTypes: raw.taskTypes || [],
    projects: raw.projects || [],
    employees: raw.employees || [],
    recruitmentJobs: raw.recruitmentJobs || [],
    me: raw.me || null,
    capabilities: raw.capabilities || {
      canCreateAssigned: false,
      canCreateSelf: false,
      canAssign: false,
      canViewRecruitment: false,
      canViewReports: false,
      canManageAll: false,
    },
  };
}

export async function getTask(id: string): Promise<TaskDetailResponse> {
  return getJson<TaskDetailResponse>(`/api/tasks/${encodeURIComponent(id)}`);
}

export async function createTask(
  payload: CreateTaskPayload,
): Promise<TaskDetailResponse & { activity?: TaskActivityRecord }> {
  return sendJson(`/api/tasks`, 'POST', payload);
}

export async function updateTask(
  id: string,
  payload: UpdateTaskPayload,
): Promise<TaskDetailResponse & { activity?: TaskActivityRecord }> {
  return sendJson(`/api/tasks/${encodeURIComponent(id)}`, 'PATCH', payload);
}

export async function updateTaskProgress(
  id: string,
  payload: { progress: number; updateDescription?: string; comment?: string; actualHours?: number; version?: number },
): Promise<TaskDetailResponse & { activity?: TaskActivityRecord }> {
  return sendJson(`/api/tasks/${encodeURIComponent(id)}/progress`, 'POST', payload);
}

export async function updateTaskStatus(
  id: string,
  payload: { status: TaskStatus; updateDescription?: string; comment?: string; version?: number },
): Promise<TaskDetailResponse & { activity?: TaskActivityRecord }> {
  return sendJson(`/api/tasks/${encodeURIComponent(id)}/status`, 'POST', payload);
}

export async function assignTask(
  id: string,
  payload: {
    assignedTo: string[];
    assignedManager?: string | null;
    assignedHr?: string | null;
    updateDescription?: string;
    comment?: string;
    version?: number;
  },
): Promise<TaskDetailResponse & { activity?: TaskActivityRecord }> {
  return sendJson(`/api/tasks/${encodeURIComponent(id)}/assign`, 'POST', payload);
}

export async function decideTaskDeadline(
  id: string,
  decision: 'accept' | 'reject',
  version?: number,
): Promise<TaskDetailResponse & { activity?: TaskActivityRecord }> {
  const normalized = decision === 'accept' ? 'accepted' : 'rejected';
  return sendJson(`/api/tasks/${encodeURIComponent(id)}/deadline-decision`, 'POST', {
    decision: normalized,
    deadlineProposalDecision: normalized,
    version,
  });
}

export async function deleteTask(
  id: string,
  reason?: string,
  version?: number,
): Promise<{ ok: boolean; deleted?: boolean }> {
  return sendJson(`/api/tasks/${encodeURIComponent(id)}`, 'DELETE', { reason, version });
}

export async function listTaskActivity(id: string): Promise<TaskActivityRecord[]> {
  const data = await getJson<{ activities?: TaskActivityRecord[]; activity?: TaskActivityRecord[] }>(
    `/api/tasks/${encodeURIComponent(id)}/activity`,
  );
  return data.activities || data.activity || [];
}

export async function addTaskComment(
  id: string,
  payload: { comment: string; updateDescription?: string },
): Promise<{ comment: TaskCommentRecord; activity?: TaskActivityRecord }> {
  return sendJson(`/api/tasks/${encodeURIComponent(id)}/comments`, 'POST', payload);
}

export async function listTaskComments(id: string): Promise<TaskCommentRecord[]> {
  const data = await getJson<{ comments?: TaskCommentRecord[] }>(
    `/api/tasks/${encodeURIComponent(id)}/comments`,
  );
  return data.comments || [];
}

/* ------------------------- task documents API ------------------------- */

export async function listTaskDocuments(taskId: string): Promise<TaskDocumentsResponse> {
  return getJson<TaskDocumentsResponse>(`/api/tasks/${encodeURIComponent(taskId)}/documents`);
}

export async function uploadTaskDocument(
  taskId: string,
  file: File,
  fields: {
    title?: string;
    category?: string;
    description?: string;
    comment?: string;
    recruitmentCandidateId?: string;
    recruitmentCandidateName?: string;
  },
  onProgress?: (percent: number) => void,
): Promise<{ document: DocumentSummary }> {
  const form = buildForm(fields);
  form.append('file', file);
  const result = await apiUploadWithProgress<{ document: DocumentSummary }>(
    `/api/tasks/${encodeURIComponent(taskId)}/documents`,
    form,
    onProgress,
  );
  invalidateGetCache();
  return result;
}

export async function deleteTaskDocument(
  taskId: string,
  docId: string,
): Promise<{ ok: boolean; archived?: boolean; storageAction?: string }> {
  return sendJson(
    `/api/tasks/${encodeURIComponent(taskId)}/documents/${encodeURIComponent(docId)}`,
    'DELETE',
  );
}

/* -------------------- contextual document streaming -------------------- */

function filenameFromHeader(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1]);
    } catch {
      /* fall through to plain filename */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : null;
}

async function validatedBlob(res: Response, fallbackName: string): Promise<{ blob: Blob; filename: string }> {
  const contentType = (res.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (contentType === 'application/json') {
    let message = 'The server returned an error instead of the document file.';
    try {
      const body = (await res.json()) as { message?: string; error?: string };
      if (body?.message) message = body.message;
      else if (body?.error) message = body.error;
    } catch {
      /* keep default */
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  if (!blob || blob.size === 0) {
    throw new Error('The downloaded document is empty. Please try again.');
  }
  return {
    blob,
    filename: filenameFromHeader(res.headers.get('Content-Disposition')) || fallbackName,
  };
}

function contextDocBase(ctx: DocumentContextPath, docId: string): string {
  if (ctx.kind === 'task') {
    return `/api/tasks/${encodeURIComponent(ctx.taskId)}/documents/${encodeURIComponent(docId)}`;
  }
  return `/api/projects/${encodeURIComponent(ctx.projectId)}/documents/${encodeURIComponent(docId)}`;
}

function openBlankTab(): Window | null {
  let win: Window | null = null;
  try {
    win = window.open('', '_blank');
  } catch {
    win = null;
  }
  if (!win) return null;
  try {
    win.opener = null;
  } catch {
    /* ignore */
  }
  return win;
}

function closeTab(win: Window | null): void {
  if (!win) return;
  try {
    if (!win.closed) win.close();
  } catch {
    /* ignore */
  }
}

async function downloadContextDocument(ctx: DocumentContextPath, doc: DocumentSummary): Promise<void> {
  const docId = documentId(doc);
  if (!docId) throw new Error('Document id is missing.');
  const base = contextDocBase(ctx, docId);
  const fallbackName = documentName(doc);
  try {
    const res = await apiRequest(`${base}/view?download=1`, { cache: 'no-store' });
    const contentType = (res.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
    if (contentType === 'application/json') {
      const signed = (await res.json()) as { url?: string; provider?: string; filename?: string };
      if (signed?.provider === 'cloudflare-r2' && signed.url) {
        const a = document.createElement('a');
        a.href = signed.url;
        a.download = signed.filename || fallbackName;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
    }
  } catch {
    /* fall through to the authenticated stream */
  }
  const res = await apiRequest(`${base}/download?download=1`, { cache: 'no-store' });
  const { blob, filename } = await validatedBlob(res, fallbackName);
  downloadBlob(blob, filename);
}

export interface ContextDocumentOpenResult {
  kind: 'opened' | 'downloaded';
  filename?: string;
  reason?: string;
}

export async function openContextDocument(
  ctx: DocumentContextPath,
  doc: DocumentSummary,
): Promise<ContextDocumentOpenResult> {
  const docId = documentId(doc);
  if (!docId) throw new Error('Document id is missing.');
  const fallbackName = doc.originalName || doc.title || 'document';
  if (
    isOfficeDocument({
      mimeType: doc.mimeType,
      fileExtension: doc.fileExtension || doc.extension,
      fallbackName,
    })
  ) {
    await downloadContextDocument(ctx, doc);
    return { kind: 'downloaded', filename: fallbackName, reason: 'office' };
  }
  const base = contextDocBase(ctx, docId);
  const blank = openBlankTab();
  try {
    const res = await apiRequest(`${base}/view`, { cache: 'no-store' });
    const contentType = (res.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
    if (contentType === 'application/json') {
      const body = (await res.json()) as { url?: string; provider?: string };
      if (!body?.url) throw new Error('No document URL returned.');
      if (blank && !blank.closed) blank.location.href = body.url;
      else window.open(body.url, '_blank', 'noopener,noreferrer');
      return { kind: 'opened', filename: fallbackName };
    }
    const blob = await res.blob();
    if (!blob || blob.size === 0) throw new Error('The document stream is empty.');
    const url = URL.createObjectURL(blob);
    if (blank && !blank.closed) blank.location.href = url;
    else window.open(url, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return { kind: 'opened', filename: fallbackName };
  } catch (err) {
    closeTab(blank);
    if (!isOfficeDocument({ mimeType: doc.mimeType, fileExtension: doc.fileExtension || doc.extension, fallbackName })) {
      // Try the attachment stream as a safe fallback; surface the error if it fails too.
      await downloadContextDocument(ctx, doc);
      return { kind: 'downloaded', filename: fallbackName, reason: 'stream' };
    }
    throw err;
  }
}

export async function downloadContextDocumentFile(
  ctx: DocumentContextPath,
  doc: DocumentSummary,
): Promise<void> {
  await downloadContextDocument(ctx, doc);
}

/* ---------------------------- reports API ---------------------------- */

export interface ReportFilters {
  project?: string;
  priority?: string;
  assignee?: string;
  dueFrom?: string;
  dueTo?: string;
  page?: number;
  limit?: number;
}

export async function reportSummary(filters: ReportFilters = {}): Promise<TaskReportSummary> {
  const data = await getJson<TaskReportSummary & { summary?: TaskReportSummary }>(
    `/api/tasks/reports/summary${buildQuery(filters as Record<string, unknown>)}`,
  );
  return data.summary || data;
}

export async function reportByProject(filters: ReportFilters = {}): Promise<ProjectReportRow[]> {
  const data = await getJson<{ projects?: ProjectReportRow[] }>(
    `/api/tasks/reports/projects${buildQuery(filters as Record<string, unknown>)}`,
  );
  return data.projects || [];
}

export async function reportByEmployee(filters: ReportFilters = {}): Promise<EmployeeReportRow[]> {
  const data = await getJson<{ employees?: EmployeeReportRow[] }>(
    `/api/tasks/reports/employees${buildQuery(filters as Record<string, unknown>)}`,
  );
  return data.employees || [];
}

export async function reportOverdue(filters: ReportFilters = {}): Promise<TaskListResponse> {
  return getJson<TaskListResponse>(
    `/api/tasks/reports/overdue${buildQuery(filters as Record<string, unknown>)}`,
  );
}

export async function reportPending(filters: ReportFilters = {}): Promise<TaskListResponse> {
  return getJson<TaskListResponse>(
    `/api/tasks/reports/pending${buildQuery(filters as Record<string, unknown>)}`,
  );
}
