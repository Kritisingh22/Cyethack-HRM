/* ============================================================
   Task Details modal — real-backend detail view with progress,
   status, deadline proposals, assignments, comments, documents
   and the immutable activity timeline. Every mutation refreshes
   from the API before the UI shows the new state.
   ============================================================ */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import {
  Avatar,
  DetailList,
  EmptyState,
  InfoNote,
  Pill,
  Progress,
  Tabs,
} from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import { niceDate, stampText } from '@/lib/date';
import {
  addTaskComment,
  assignTask,
  dateInputValue,
  decideTaskDeadline,
  deleteTask,
  deleteTaskDocument,
  documentId,
  downloadContextDocumentFile,
  employeeLabel,
  errorText,
  getTask,
  idOf,
  listTaskActivity,
  listTaskComments,
  listTaskDocuments,
  openContextDocument,
  personName,
  updateTask,
  updateTaskProgress,
  updateTaskStatus,
  uploadTaskDocument,
  type DocumentContextPath,
  type DocumentSummary,
  type EmployeeRef,
  type TaskActivityRecord,
  type TaskCommentRecord,
  type TaskOptions,
  type TaskPermissions,
  type TaskRecord,
  type TaskStatus,
} from '@/api/projectsTasks';

interface Props {
  taskId: string;
  options: TaskOptions | null;
  onClose: () => void;
  onChanged: () => void;
}

type DetailTab = 'overview' | 'updates' | 'comments' | 'documents' | 'timeline';

const FALLBACK_STATUSES: TaskStatus[] = [
  'To Do',
  'In Progress',
  'On Hold',
  'Review',
  'Completed',
  'Cancelled',
];
const FALLBACK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const FALLBACK_CATEGORIES = [
  'General',
  'Project Delivery',
  'Development',
  'Design',
  'QA & Testing',
  'Documentation',
  'Operations',
  'HR',
];

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const iso = dateInputValue(value);
  return iso ? niceDate(iso) : '—';
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return stampText(value) || d.toLocaleString();
}

function formatSize(bytes?: number): string {
  if (!bytes || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function toDoc(value: DocumentSummary | string): DocumentSummary {
  if (typeof value === 'string') return { _id: value, title: 'Attached document' };
  return value;
}

function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.length ? value.map(displayValue).join(', ') : '—';
  if (typeof value === 'object') {
    const name = personName(value, '');
    if (name) return name;
    const id = idOf(value);
    return id || '—';
  }
  return String(value);
}

const ACTIVITY_LABELS: Record<string, string> = {
  created: 'Created',
  updated: 'Updated',
  progress_updated: 'Progress',
  status_changed: 'Status',
  assigned: 'Assignment',
  comment_added: 'Comment',
  document_added: 'Document added',
  document_removed: 'Document removed',
  deadline_proposed: 'Deadline proposed',
  deadline_approved: 'Deadline approved',
  deadline_rejected: 'Deadline rejected',
  deleted: 'Deleted',
};

function ActivityCard({
  activity,
  onOpenDoc,
  onDownloadDoc,
  compact,
}: {
  activity: TaskActivityRecord;
  onOpenDoc: (doc: DocumentSummary) => void;
  onDownloadDoc: (doc: DocumentSummary) => void;
  compact?: boolean;
}) {
  const actor = activity.updatedBy;
  const actorRole =
    activity.updatedByRole ||
    (actor && typeof actor === 'object' ? (actor as { role?: string }).role : undefined);
  const changes = activity.changes || [];
  const docs = (activity.attachedDocuments || []).map(toDoc);
  const statusChanged =
    activity.newStatus && activity.previousStatus !== activity.newStatus;
  const progressChanged =
    activity.progress !== undefined &&
    activity.progress !== null &&
    activity.previousProgress !== activity.progress;
  return (
    <li className="pt-timeline-item">
      <span className="pt-timeline-dot" />
      <div className="pt-timeline-head">
        <div>
          <b>{personName(actor, activity.actorName || 'System')}</b>{' '}
          {actorRole ? <span className="chip">{actorRole}</span> : null}{' '}
          <span className="pt-muted">· {formatDateTime(activity.createdAt)}</span>
        </div>
        <span className="pill-status st-info">
          {ACTIVITY_LABELS[activity.type || 'updated'] || activity.type || 'Update'}
        </span>
      </div>
      {activity.updateDescription ? (
        <div className="pt-activity-desc">{activity.updateDescription}</div>
      ) : null}
      {statusChanged || progressChanged ? (
        <div className="pt-activity-diffs">
          {statusChanged ? (
            <span>
              Status: <b>{activity.previousStatus || '—'}</b> → <b>{activity.newStatus}</b>
            </span>
          ) : null}
          {progressChanged ? (
            <span>
              Progress: <b>{activity.previousProgress ?? 0}%</b> → <b>{activity.progress}%</b>
            </span>
          ) : null}
        </div>
      ) : null}
      {!compact && changes.length ? (
        <ul className="pt-change-list">
          {changes.slice(0, 12).map((c, idx) => {
            const from = c.from !== undefined ? c.from : c.previous;
            const to = c.to !== undefined ? c.to : c.next !== undefined ? c.next : c.new;
            return (
              <li key={`${c.field || 'field'}-${idx}`}>
                <b>{c.field || 'field'}</b>: {displayValue(from)} → {displayValue(to)}
              </li>
            );
          })}
        </ul>
      ) : null}
      {activity.comments ? <div className="pt-comment-quote">{activity.comments}</div> : null}
      {docs.length ? (
        <div className="pt-doc-links">
          {docs.map((doc, idx) => (
            <span key={`${documentId(doc) || idx}`} className="pt-row-actions">
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => onOpenDoc(doc)}
              >
                <Icon name="eye" size={13} /> {doc.title || doc.originalName || 'Document'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onDownloadDoc(doc)}
                aria-label={`Download ${doc.originalName || doc.title || 'document'}`}
              >
                <Icon name="download" size={13} />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </li>
  );
}

export function TaskDetailModal({ taskId, options, onClose, onChanged }: Props) {
  const { toast } = useToast();
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const [task, setTask] = useState<TaskRecord | null>(null);
  const [permissions, setPermissions] = useState<TaskPermissions | null>(null);
  const [coreLoading, setCoreLoading] = useState(true);
  const [coreError, setCoreError] = useState('');

  const [tab, setTab] = useState<DetailTab>('overview');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState('');

  const [activity, setActivity] = useState<TaskActivityRecord[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');

  const [comments, setComments] = useState<TaskCommentRecord[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');

  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [canUploadDocs, setCanUploadDocs] = useState(false);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsError, setDocsError] = useState('');

  /* progress / status forms */
  const [progressInput, setProgressInput] = useState('0');
  const [progressNote, setProgressNote] = useState('');
  const [progressComment, setProgressComment] = useState('');
  const [actualHoursInput, setActualHoursInput] = useState('');
  const [statusInput, setStatusInput] = useState<string>('To Do');
  const [statusNote, setStatusNote] = useState('');

  /* deadline proposal */
  const [proposedDate, setProposedDate] = useState('');
  const [proposeNote, setProposeNote] = useState('');

  /* metadata edit */
  const [editOpen, setEditOpen] = useState(false);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaProject, setMetaProject] = useState('');
  const [metaCategory, setMetaCategory] = useState('');
  const [metaPriority, setMetaPriority] = useState('');
  const [metaStartDate, setMetaStartDate] = useState('');
  const [metaDueDate, setMetaDueDate] = useState('');
  const [metaEstimatedHours, setMetaEstimatedHours] = useState('');
  const [metaTags, setMetaTags] = useState('');
  const [metaUpdateDescription, setMetaUpdateDescription] = useState('');

  /* assignments */
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignTo, setAssignTo] = useState<string[]>([]);
  const [assignManager, setAssignManager] = useState('');
  const [assignHr, setAssignHr] = useState('');
  const [assignNote, setAssignNote] = useState('');

  /* comments */
  const [commentText, setCommentText] = useState('');

  /* document upload */
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('Task Document');
  const [docDescription, setDocDescription] = useState('');
  const [docComment, setDocComment] = useState('');
  const [docUploading, setDocUploading] = useState(false);
  const [docProgress, setDocProgress] = useState(0);
  const [docFormError, setDocFormError] = useState('');
  const [docActionId, setDocActionId] = useState('');

  /* delete */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');

  const loadCore = useCallback(async () => {
    setCoreLoading(true);
    setCoreError('');
    try {
      const data = await getTask(taskId);
      if (!aliveRef.current) return;
      setTask(data.task);
      setPermissions(data.permissions);
      setProgressInput(String(data.task.progress ?? 0));
      setActualHoursInput(
        data.task.actualHours === undefined || data.task.actualHours === null
          ? ''
          : String(data.task.actualHours),
      );
      setStatusInput(String(data.task.status || 'To Do'));
    } catch (err) {
      if (!aliveRef.current) return;
      setCoreError(errorText(err));
    } finally {
      if (aliveRef.current) setCoreLoading(false);
    }
  }, [taskId]);

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    setActivityError('');
    try {
      const rows = await listTaskActivity(taskId);
      if (!aliveRef.current) return;
      setActivity(rows);
    } catch (err) {
      if (!aliveRef.current) return;
      setActivityError(errorText(err));
    } finally {
      if (aliveRef.current) setActivityLoading(false);
    }
  }, [taskId]);

  const loadComments = useCallback(async () => {
    setCommentsLoading(true);
    setCommentsError('');
    try {
      const rows = await listTaskComments(taskId);
      if (!aliveRef.current) return;
      setComments(rows);
    } catch (err) {
      if (!aliveRef.current) return;
      setCommentsError(errorText(err));
    } finally {
      if (aliveRef.current) setCommentsLoading(false);
    }
  }, [taskId]);

  const loadDocs = useCallback(async () => {
    setDocsLoading(true);
    setDocsError('');
    try {
      const data = await listTaskDocuments(taskId);
      if (!aliveRef.current) return;
      setDocuments(data.documents || []);
      setCanUploadDocs(Boolean(data.canUpload));
    } catch (err) {
      if (!aliveRef.current) return;
      setDocsError(errorText(err));
    } finally {
      if (aliveRef.current) setDocsLoading(false);
    }
  }, [taskId]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadCore(), loadActivity(), loadComments(), loadDocs()]);
  }, [loadCore, loadActivity, loadComments, loadDocs]);

  useEffect(() => {
    setTask(null);
    setPermissions(null);
    setTab('overview');
    setActionError('');
    setEditOpen(false);
    setAssignOpen(false);
    setDeleteOpen(false);
    setProposedDate('');
    setProposeNote('');
    setProgressNote('');
    setProgressComment('');
    setStatusNote('');
    setCommentText('');
    setDocFile(null);
    setDocTitle('');
    setDocDescription('');
    setDocComment('');
    setDocFormError('');
    void refreshAll();
  }, [taskId, refreshAll]);

  const recruitmentJobId = idOf(task?.recruitment);
  useEffect(() => {
    setDocCategory(recruitmentJobId ? 'Recruitment Document' : 'Task Document');
  }, [taskId, recruitmentJobId]);

  const ctx: DocumentContextPath = useMemo(
    () => ({ kind: 'task', taskId }),
    [taskId],
  );

  const handleOpenDoc = useCallback(
    async (doc: DocumentSummary) => {
      try {
        const res = await openContextDocument(ctx, doc);
        if (res.kind === 'downloaded' && res.reason === 'office') {
          toast('Word/Excel files cannot preview in the browser, so they were downloaded.', 'info');
        }
      } catch (err) {
        toast(errorText(err), 'error');
      }
    },
    [ctx, toast],
  );

  const handleDownloadDoc = useCallback(
    async (doc: DocumentSummary) => {
      try {
        await downloadContextDocumentFile(ctx, doc);
      } catch (err) {
        toast(errorText(err), 'error');
      }
    },
    [ctx, toast],
  );

  const refreshAndNotify = useCallback(async () => {
    await refreshAll();
    onChanged();
  }, [refreshAll, onChanged]);

  const runAction = useCallback(
    async (key: string, fn: () => Promise<unknown>, successMessage: string): Promise<boolean> => {
      setBusy(key);
      setActionError('');
      try {
        await fn();
        toast(successMessage, 'success');
        await refreshAndNotify();
        return true;
      } catch (err) {
        const msg = errorText(err);
        setActionError(msg);
        toast(msg, 'error');
        return false;
      } finally {
        if (aliveRef.current) setBusy('');
      }
    },
    [refreshAndNotify, toast],
  );

  /* ------------------------------ mutations ------------------------------ */

  const submitProgress = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!task) return;
    const value = Number(progressInput);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      setActionError('Progress must be a number between 0 and 100.');
      return;
    }
    let actualHours: number | undefined;
    if (actualHoursInput.trim() !== '') {
      const n = Number(actualHoursInput);
      if (!Number.isFinite(n) || n < 0) {
        setActionError('Actual hours must be a non-negative number.');
        return;
      }
      actualHours = n;
    }
    const ok = await runAction(
      'progress',
      () =>
        updateTaskProgress(task._id, {
          progress: value,
          updateDescription: progressNote.trim() || undefined,
          comment: progressComment.trim() || undefined,
          actualHours,
          version: task.version,
        }),
      'Progress updated',
    );
    if (ok) {
      setProgressNote('');
      setProgressComment('');
      setActualHoursInput('');
    }
  };

  const submitStatus = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!task) return;
    const ok = await runAction(
      'status',
      () =>
        updateTaskStatus(task._id, {
          status: statusInput as TaskStatus,
          updateDescription: statusNote.trim() || undefined,
          version: task.version,
        }),
      'Status updated',
    );
    if (ok) setStatusNote('');
  };

  const submitProposal = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!task) return;
    if (!proposedDate) {
      setActionError('Choose a proposed due date.');
      return;
    }
    const ok = await runAction(
      'proposal',
      () =>
        updateTask(task._id, {
          proposedDueDate: proposedDate,
          proposedDueDateNote: proposeNote.trim() || undefined,
          version: task.version,
        }),
      'Deadline proposal submitted',
    );
    if (ok) {
      setProposedDate('');
      setProposeNote('');
    }
  };

  const decideDeadline = async (decision: 'accept' | 'reject') => {
    if (!task) return;
    await runAction(
      `deadline-${decision}`,
      () => decideTaskDeadline(task._id, decision, task.version),
      decision === 'accept' ? 'Deadline proposal accepted' : 'Deadline proposal rejected',
    );
  };

  const openEditForm = () => {
    if (!task) return;
    setMetaTitle(task.title || '');
    setMetaDescription(task.description || '');
    setMetaProject(idOf(task.project));
    setMetaCategory(task.category || 'General');
    setMetaPriority(task.priority || 'Medium');
    setMetaStartDate(dateInputValue(task.startDate));
    setMetaDueDate(dateInputValue(task.dueDate));
    setMetaEstimatedHours(
      task.estimatedHours === undefined || task.estimatedHours === null
        ? ''
        : String(task.estimatedHours),
    );
    setMetaTags((task.tags || []).join(', '));
    setMetaUpdateDescription('');
    setEditOpen(true);
  };

  const submitEdit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!task) return;
    if (!metaTitle.trim()) {
      setActionError('Task title is required.');
      return;
    }
    let estimatedHours: number | null = null;
    if (metaEstimatedHours.trim() !== '') {
      const n = Number(metaEstimatedHours);
      if (!Number.isFinite(n) || n < 0) {
        setActionError('Estimated hours must be a non-negative number.');
        return;
      }
      estimatedHours = n;
    }
    const ok = await runAction(
      'edit',
      () =>
        updateTask(task._id, {
          title: metaTitle.trim(),
          description: metaDescription.trim(),
          project: metaProject || null,
          category: metaCategory,
          priority: metaPriority as TaskRecord['priority'],
          startDate: metaStartDate || null,
          dueDate: metaDueDate || null,
          estimatedHours,
          tags: metaTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          updateDescription: metaUpdateDescription.trim() || undefined,
          version: task.version,
        }),
      'Task details updated',
    );
    if (ok) setEditOpen(false);
  };

  const openAssignForm = () => {
    if (!task) return;
    const current = (task.assignedTo || []).map(idOf).filter(Boolean);
    setAssignTo(current);
    setAssignManager(idOf(task.assignedManager));
    setAssignHr(idOf(task.assignedHr));
    setAssignNote('');
    setAssignOpen(true);
  };

  const toggleAssignee = (id: string) => {
    setAssignTo((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };

  const submitAssignments = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!task) return;
    if (!assignTo.length) {
      setActionError('At least one employee must be assigned.');
      return;
    }
    const ok = await runAction(
      'assign',
      () =>
        assignTask(task._id, {
          assignedTo: assignTo,
          assignedManager: assignManager || null,
          assignedHr: assignHr || null,
          updateDescription: assignNote.trim() || undefined,
          version: task.version,
        }),
      'Assignments updated',
    );
    if (ok) setAssignOpen(false);
  };

  const submitComment = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!task) return;
    const text = commentText.trim();
    if (!text) {
      setActionError('Comment text is required.');
      return;
    }
    const ok = await runAction(
      'comment',
      () => addTaskComment(task._id, { comment: text }),
      'Comment added',
    );
    if (ok) setCommentText('');
  };

  const submitDocument = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!task) return;
    if (!docFile) {
      setDocFormError('Choose a file to upload.');
      return;
    }
    setDocFormError('');
    setDocUploading(true);
    setDocProgress(0);
    try {
      await uploadTaskDocument(
        task._id,
        docFile,
        {
          title: docTitle.trim() || undefined,
          category: docCategory,
          description: docDescription.trim() || undefined,
          comment: docComment.trim() || undefined,
          recruitmentCandidateId: task.recruitmentCandidate?.candidateId
            ? String(task.recruitmentCandidate.candidateId)
            : undefined,
          recruitmentCandidateName: task.recruitmentCandidate?.name,
        },
        (p) => {
          if (aliveRef.current) setDocProgress(p);
        },
      );
      if (!aliveRef.current) return;
      toast('Document uploaded', 'success');
      setDocFile(null);
      setDocTitle('');
      setDocDescription('');
      setDocComment('');
      setDocProgress(100);
      await refreshAndNotify();
    } catch (err) {
      const msg = errorText(err);
      if (aliveRef.current) setDocFormError(msg);
      toast(msg, 'error');
    } finally {
      if (aliveRef.current) setDocUploading(false);
    }
  };

  const removeDocument = async (doc: DocumentSummary) => {
    if (!task) return;
    const id = documentId(doc);
    if (!id) return;
    if (!window.confirm(`Delete "${doc.title || doc.originalName || 'document'}"?`)) return;
    setDocActionId(id);
    setDocsError('');
    try {
      await deleteTaskDocument(task._id, id);
      toast('Document deleted', 'success');
      await refreshAndNotify();
    } catch (err) {
      const msg = errorText(err);
      if (aliveRef.current) setDocsError(msg);
      toast(msg, 'error');
    } finally {
      if (aliveRef.current) setDocActionId('');
    }
  };

  const confirmDeleteTask = async () => {
    if (!task) return;
    const ok = await runAction(
      'delete',
      () => deleteTask(task._id, deleteReason.trim() || undefined, task.version),
      'Task deleted',
    );
    if (ok) {
      onChanged();
      onClose();
    }
  };

  /* ------------------------------- derived ------------------------------- */

  const statusOptions = options?.statuses?.length ? options.statuses : FALLBACK_STATUSES;
  const priorityOptions = options?.priorities?.length ? options.priorities : FALLBACK_PRIORITIES;
  const categoryOptions = options?.categories?.length ? options.categories : FALLBACK_CATEGORIES;
  const employees: EmployeeRef[] = options?.employees || [];

  const assignableEmployees = useMemo(() => {
    const list = [...employees];
    if (task) {
      for (const ref of task.assignedTo || []) {
        if (ref && typeof ref === 'object') {
          const id = idOf(ref);
          if (id && !list.some((e) => idOf(e) === id)) list.push(ref);
        }
      }
    }
    return list;
  }, [employees, task]);

  const isRecruitmentTask = Boolean(task?.recruitment);
  const allowedDocCategories = isRecruitmentTask
    ? [
        'Recruitment Document',
        'Candidate Document',
        'Task Document',
        'Task Deliverable',
        'Task Progress Update',
      ]
    : ['Task Document', 'Task Deliverable', 'Task Progress Update'];

  const progressActivities = useMemo(
    () =>
      activity.filter(
        (a) =>
          a.type === 'progress_updated' ||
          (a.progress !== undefined &&
            a.progress !== null &&
            a.previousProgress !== a.progress),
      ),
    [activity],
  );

  const projectLabel = (() => {
    if (!task?.project) return 'No project';
    if (typeof task.project === 'string') return task.project;
    const p = task.project;
    return `${p.projectId ? `[${p.projectId}] ` : ''}${p.name || idOf(p) || 'Project'}`;
  })();

  const recruitmentLabel = (() => {
    if (!task?.recruitment) return '—';
    if (typeof task.recruitment === 'string') return task.recruitment;
    const j = task.recruitment;
    return `${j.jobId ? `[${j.jobId}] ` : ''}${j.title || idOf(j) || 'Recruitment job'}`;
  })();

  const pendingProposal =
    task?.deadlineProposalStatus === 'pending' && Boolean(task?.proposedDueDate);

  return (
    <Modal
      title={task ? `${task.referenceId || 'Task'} · ${task.title}` : 'Task details'}
      onClose={onClose}
      large
      className="task-detail-modal"
    >
      {coreLoading && !task ? (
        <div className="pt-state">Loading task details…</div>
      ) : coreError && !task ? (
        <div>
          <div className="pt-banner pt-banner-error">
            <Icon name="alertTriangle" size={16} />
            <span>{coreError}</span>
          </div>
          <button type="button" className="btn btn-outline" onClick={() => void refreshAll()}>
            <Icon name="refresh" size={15} /> Retry
          </button>
        </div>
      ) : task ? (
        <>
          <div className="pt-modal-summary">
            <div>
              <h3>{task.title}</h3>
              <div className="pt-muted">
                {task.referenceId || 'Task'} · {projectLabel}
                {task.category ? ` · ${task.category}` : ''}
              </div>
            </div>
            <div className="pt-row-actions">
              <Pill status={String(task.status)} />
              <Pill status={String(task.priority)} />
              {task.isOverdue ? (
                <span className="pill-status st-rejected">
                  Overdue{task.daysOverdue ? ` · ${task.daysOverdue}d` : ''}
                </span>
              ) : null}
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => void refreshAll()}
                disabled={coreLoading}
                title="Reload task from the server"
              >
                <Icon name="refresh" size={14} /> Refresh
              </button>
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <Progress value={task.progress} label="Progress" />
          </div>

          {coreError ? (
            <div className="pt-banner pt-banner-error">
              <Icon name="alertTriangle" size={16} />
              <span>
                {coreError}{' '}
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => void refreshAll()}>
                  Retry
                </button>
              </span>
            </div>
          ) : null}
          {actionError ? (
            <div className="pt-banner pt-banner-error" role="alert">
              <Icon name="alertTriangle" size={16} />
              <span>
                {actionError}{' '}
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => void refreshAll()}>
                  Reload latest
                </button>
              </span>
            </div>
          ) : null}

          {task.isOverdue ? (
            <div className="pt-banner pt-banner-error">
              <Icon name="clock" size={16} />
              <span>
                This task is past its due date ({formatDate(task.dueDate)}).
              </span>
            </div>
          ) : null}

          <div className="pt-tabs-scroll">
            <Tabs
              tabs={[
                { key: 'overview', label: 'Overview' },
                { key: 'updates', label: `Progress Updates (${progressActivities.length})` },
                { key: 'comments', label: `Comments (${comments.length})` },
                { key: 'documents', label: `Documents (${documents.length})` },
                { key: 'timeline', label: `Activity Timeline (${activity.length})` },
              ]}
              active={tab}
              onChange={(key) => setTab(key as DetailTab)}
            />
          </div>

          {/* ------------------------------ overview ------------------------------ */}
          {tab === 'overview' ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <DetailList
                rows={[
                  'Task information',
                  ['Reference ID', task.referenceId || '—'],
                  ['Type', task.taskType === 'self_declared' ? 'Self-declared' : 'Assigned'],
                  ['Project', projectLabel],
                  ['Category', task.category || '—'],
                  ['Priority', <Pill status={String(task.priority)} />],
                  ['Status', <Pill status={String(task.status)} />],
                  ['Progress', `${task.progress ?? 0}%`],
                  ['Start date', formatDate(task.startDate)],
                  ['Due date', formatDate(task.dueDate)],
                  ['Completed at', formatDate(task.completedAt)],
                  [
                    'Estimated / actual hours',
                    `${task.estimatedHours ?? '—'} / ${task.actualHours ?? '—'}`,
                  ],
                  'People',
                  [
                    'Assigned to',
                    (task.assignedTo || []).length
                      ? (task.assignedTo || []).map((e) => personName(e)).join(', ')
                      : '—',
                  ],
                  ['Assigned manager', personName(task.assignedManager)],
                  ['Assigned HR', personName(task.assignedHr)],
                  ['Created by', personName(task.createdBy)],
                  [
                    'Created',
                    `${personName(task.createdBy)} · ${formatDateTime(task.createdAt)}`,
                  ],
                  ['Last updated', formatDateTime(task.updatedAt)],
                  ...(isRecruitmentTask
                    ? ([
                        'Recruitment',
                        ['Recruitment job', recruitmentLabel],
                        ...(task.recruitmentCandidate
                          ? ([
                              [
                                'Candidate',
                                `${task.recruitmentCandidate.name || '—'}${
                                  task.recruitmentCandidate.stage
                                    ? ` · ${task.recruitmentCandidate.stage}`
                                    : ''
                                }`,
                              ],
                            ] as Array<[string, string]>)
                          : []),
                      ] as Array<string | [string, string]>)
                    : []),
                ]}
              />

              {task.description ? (
                <div className="pt-card">
                  <div className="pt-card-title">
                    <h4>Description</h4>
                  </div>
                  <div style={{ fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                    {task.description}
                  </div>
                </div>
              ) : null}

              {task.tags?.length ? (
                <div className="pt-row-actions">
                  {task.tags.map((t) => (
                    <span className="chip" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
              ) : null}

              {pendingProposal ? (
                <div className="pt-banner pt-banner-info">
                  <Icon name="clock" size={16} />
                  <div style={{ flex: 1 }}>
                    <div>
                      <b>Deadline change requested:</b> {formatDate(task.proposedDueDate)}
                      {task.proposedBy ? ` by ${personName(task.proposedBy)}` : ''}
                    </div>
                    {task.proposedDueDateNote ? (
                      <div className="pt-muted" style={{ marginTop: 4 }}>
                        “{task.proposedDueDateNote}”
                      </div>
                    ) : null}
                    {permissions?.canDecideDeadline ? (
                      <div className="pt-row-actions" style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={Boolean(busy)}
                          onClick={() => void decideDeadline('accept')}
                        >
                          <Icon name="check" size={14} />{' '}
                          {busy === 'deadline-accept' ? 'Accepting…' : 'Accept deadline'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger-outline"
                          disabled={Boolean(busy)}
                          onClick={() => void decideDeadline('reject')}
                        >
                          <Icon name="x" size={14} />{' '}
                          {busy === 'deadline-reject' ? 'Rejecting…' : 'Reject'}
                        </button>
                      </div>
                    ) : (
                      <div className="pt-small" style={{ marginTop: 4 }}>
                        Awaiting manager/HR review.
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              <div className="pt-grid-2">
                {permissions?.canUpdateProgress &&
                task.status !== 'Completed' &&
                task.status !== 'Cancelled' ? (
                  <form className="pt-card" onSubmit={submitProgress}>
                    <div className="pt-card-title">
                      <h4>Update progress</h4>
                      <span className="chip">{task.progress ?? 0}% now</span>
                    </div>
                    <div className="field">
                      <label htmlFor="td-progress">Progress %</label>
                      <input
                        id="td-progress"
                        type="number"
                        min={0}
                        max={100}
                        value={progressInput}
                        onChange={(e) => setProgressInput(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="td-actual">Actual hours (optional)</label>
                      <input
                        id="td-actual"
                        type="number"
                        min={0}
                        step="0.25"
                        value={actualHoursInput}
                        onChange={(e) => setActualHoursInput(e.target.value)}
                        placeholder="Hours logged"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="td-progress-note">Update description</label>
                      <textarea
                        id="td-progress-note"
                        value={progressNote}
                        onChange={(e) => setProgressNote(e.target.value)}
                        placeholder="What changed? (recorded in immutable history)"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="td-progress-comment">Comment (optional)</label>
                      <input
                        id="td-progress-comment"
                        value={progressComment}
                        onChange={(e) => setProgressComment(e.target.value)}
                        placeholder="Short note for the team"
                      />
                    </div>
                    {actionError ? (
                      <div className="pt-banner pt-banner-error" role="alert">
                        <span>{actionError}</span>
                      </div>
                    ) : null}
                    <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busy)}>
                      {busy === 'progress' ? 'Saving…' : 'Save progress'}
                    </button>
                  </form>
                ) : null}

                {permissions?.canChangeStatus ? (
                  <form className="pt-card" onSubmit={submitStatus}>
                    <div className="pt-card-title">
                      <h4>Change status</h4>
                    </div>
                    <div className="field">
                      <label htmlFor="td-status">Status</label>
                      <select
                        id="td-status"
                        value={statusInput}
                        onChange={(e) => setStatusInput(e.target.value)}
                      >
                        {statusOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="td-status-note">Update description (optional)</label>
                      <textarea
                        id="td-status-note"
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                        placeholder="Reason or hand-off note"
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busy)}>
                      {busy === 'status' ? 'Saving…' : 'Save status'}
                    </button>
                  </form>
                ) : null}

                {permissions?.canProposeDeadline && !pendingProposal ? (
                  <form className="pt-card" onSubmit={submitProposal}>
                    <div className="pt-card-title">
                      <h4>Propose a new deadline</h4>
                    </div>
                    <div className="field">
                      <label htmlFor="td-proposed-date">Proposed due date</label>
                      <input
                        id="td-proposed-date"
                        type="date"
                        value={proposedDate}
                        onChange={(e) => setProposedDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="td-propose-note">Reason</label>
                      <textarea
                        id="td-propose-note"
                        value={proposeNote}
                        onChange={(e) => setProposeNote(e.target.value)}
                        placeholder="Explain why the deadline should move"
                      />
                    </div>
                    <button type="submit" className="btn btn-outline btn-sm" disabled={Boolean(busy)}>
                      {busy === 'proposal' ? 'Submitting…' : 'Submit proposal'}
                    </button>
                  </form>
                ) : null}

                {permissions?.canManageAssignments ? (
                  <div className="pt-card">
                    <div className="pt-card-title">
                      <h4>Assignments</h4>
                      {!assignOpen ? (
                        <button type="button" className="btn btn-sm btn-outline" onClick={openAssignForm}>
                          <Icon name="users" size={14} /> Manage
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => setAssignOpen(false)}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    {!assignOpen ? (
                      <div className="pt-small">
                        {(task.assignedTo || []).length
                          ? (task.assignedTo || []).map((e) => personName(e)).join(', ')
                          : 'No employees assigned'}
                        <br />
                        Manager: {personName(task.assignedManager)} · HR: {personName(task.assignedHr)}
                      </div>
                    ) : (
                      <form onSubmit={submitAssignments}>
                        <div className="field">
                          <label>Assigned employees</label>
                          <div className="pt-check-grid">
                            {assignableEmployees.map((emp) => {
                              const id = idOf(emp);
                              if (!id) return null;
                              return (
                                <label key={id} className="pt-check-item">
                                  <input
                                    type="checkbox"
                                    checked={assignTo.includes(id)}
                                    onChange={() => toggleAssignee(id)}
                                  />
                                  <span>{employeeLabel(emp)}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                        <div className="field">
                          <label htmlFor="td-assign-manager">Assigned manager</label>
                          <select
                            id="td-assign-manager"
                            value={assignManager}
                            onChange={(e) => setAssignManager(e.target.value)}
                          >
                            <option value="">No manager</option>
                            {employees.map((e) => (
                              <option key={idOf(e)} value={idOf(e)}>
                                {employeeLabel(e)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor="td-assign-hr">Assigned HR</label>
                          <select
                            id="td-assign-hr"
                            value={assignHr}
                            onChange={(e) => setAssignHr(e.target.value)}
                          >
                            <option value="">No HR owner</option>
                            {employees.map((e) => (
                              <option key={idOf(e)} value={idOf(e)}>
                                {employeeLabel(e)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor="td-assign-note">Update description (optional)</label>
                          <input
                            id="td-assign-note"
                            value={assignNote}
                            onChange={(e) => setAssignNote(e.target.value)}
                            placeholder="Why are assignments changing?"
                          />
                        </div>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busy)}>
                          {busy === 'assign' ? 'Saving…' : 'Save assignments'}
                        </button>
                      </form>
                    )}
                  </div>
                ) : null}

                {permissions?.canEditMetadata ? (
                  <div className="pt-card">
                    <div className="pt-card-title">
                      <h4>Task details</h4>
                      {!editOpen ? (
                        <button type="button" className="btn btn-sm btn-outline" onClick={openEditForm}>
                          <Icon name="edit" size={14} /> Edit
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => setEditOpen(false)}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    {!editOpen ? (
                      <div className="pt-small">
                        Edit the title, description, project, category, priority, dates, hours or tags.
                      </div>
                    ) : (
                      <form onSubmit={submitEdit}>
                        <div className="field">
                          <label htmlFor="td-edit-title">Title</label>
                          <input
                            id="td-edit-title"
                            value={metaTitle}
                            onChange={(e) => setMetaTitle(e.target.value)}
                            required
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="td-edit-desc">Description</label>
                          <textarea
                            id="td-edit-desc"
                            value={metaDescription}
                            onChange={(e) => setMetaDescription(e.target.value)}
                          />
                        </div>
                        <div className="pt-grid-2">
                          <div className="field">
                            <label htmlFor="td-edit-project">Project</label>
                            <select
                              id="td-edit-project"
                              value={metaProject}
                              onChange={(e) => setMetaProject(e.target.value)}
                            >
                              <option value="">No project</option>
                              {(options?.projects || []).map((p) => (
                                <option key={idOf(p)} value={idOf(p)}>
                                  {p.projectId ? `[${p.projectId}] ` : ''}
                                  {p.name || idOf(p)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="td-edit-category">Category</label>
                            <select
                              id="td-edit-category"
                              value={metaCategory}
                              onChange={(e) => setMetaCategory(e.target.value)}
                            >
                              {!categoryOptions.includes(metaCategory) && metaCategory ? (
                                <option value={metaCategory}>{metaCategory}</option>
                              ) : null}
                              {categoryOptions.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="td-edit-priority">Priority</label>
                            <select
                              id="td-edit-priority"
                              value={metaPriority}
                              onChange={(e) => setMetaPriority(e.target.value)}
                            >
                              {priorityOptions.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="td-edit-est">Estimated hours</label>
                            <input
                              id="td-edit-est"
                              type="number"
                              min={0}
                              step="0.25"
                              value={metaEstimatedHours}
                              onChange={(e) => setMetaEstimatedHours(e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label htmlFor="td-edit-start">Start date</label>
                            <input
                              id="td-edit-start"
                              type="date"
                              value={metaStartDate}
                              onChange={(e) => setMetaStartDate(e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label htmlFor="td-edit-due">Due date</label>
                            <input
                              id="td-edit-due"
                              type="date"
                              value={metaDueDate}
                              onChange={(e) => setMetaDueDate(e.target.value)}
                            />
                          </div>
                        </div>
                        {pendingProposal ? (
                          <div className="pt-small" style={{ marginBottom: 10 }}>
                            A pending deadline proposal will be auto-accepted if you change the due date.
                          </div>
                        ) : null}
                        <div className="field">
                          <label htmlFor="td-edit-tags">Tags (comma separated)</label>
                          <input
                            id="td-edit-tags"
                            value={metaTags}
                            onChange={(e) => setMetaTags(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="td-edit-update">Update description (optional)</label>
                          <input
                            id="td-edit-update"
                            value={metaUpdateDescription}
                            onChange={(e) => setMetaUpdateDescription(e.target.value)}
                            placeholder="Why are these details changing?"
                          />
                        </div>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busy)}>
                          {busy === 'edit' ? 'Saving…' : 'Save details'}
                        </button>
                      </form>
                    )}
                  </div>
                ) : null}

                {permissions?.canDelete ? (
                  <div className="pt-card">
                    <div className="pt-card-title">
                      <h4>Delete task</h4>
                    </div>
                    {!deleteOpen ? (
                      <>
                        <div className="pt-small" style={{ marginBottom: 10 }}>
                          Deleting hides the task from lists and records an immutable activity entry.
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger-outline"
                          onClick={() => setDeleteOpen(true)}
                        >
                          <Icon name="trash" size={14} /> Delete task
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="field">
                          <label htmlFor="td-delete-reason">Reason (optional)</label>
                          <input
                            id="td-delete-reason"
                            value={deleteReason}
                            onChange={(e) => setDeleteReason(e.target.value)}
                          />
                        </div>
                        <div className="pt-row-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-danger-outline"
                            disabled={Boolean(busy)}
                            onClick={() => void confirmDeleteTask()}
                          >
                            {busy === 'delete' ? 'Deleting…' : 'Confirm delete'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => setDeleteOpen(false)}
                          >
                            Cancel
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}
              </div>

              {permissions &&
              !permissions.canUpdateProgress &&
              !permissions.canChangeStatus &&
              !permissions.canEditMetadata &&
              !permissions.canManageAssignments &&
              !permissions.canProposeDeadline ? (
                <InfoNote>You have read-only access to this task.</InfoNote>
              ) : null}
            </div>
          ) : null}

          {/* --------------------------- progress updates --------------------------- */}
          {tab === 'updates' ? (
            <div>
              {activityLoading ? (
                <div className="pt-state">Loading progress updates…</div>
              ) : activityError ? (
                <div className="pt-banner pt-banner-error">
                  <Icon name="alertTriangle" size={16} />
                  <span>
                    {activityError}{' '}
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => void loadActivity()}>
                      Retry
                    </button>
                  </span>
                </div>
              ) : progressActivities.length === 0 ? (
                <EmptyState
                  icon="trendingUp"
                  title="No progress updates yet"
                  sub="Progress and status changes appear here as immutable records."
                />
              ) : (
                <ul className="pt-timeline">
                  {progressActivities.map((a) => (
                    <ActivityCard
                      key={a._id || a.id}
                      activity={a}
                      onOpenDoc={(d) => void handleOpenDoc(d)}
                      onDownloadDoc={(d) => void handleDownloadDoc(d)}
                    />
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {/* ------------------------------- comments ------------------------------- */}
          {tab === 'comments' ? (
            <div style={{ display: 'grid', gap: 14 }}>
              {permissions?.canComment ? (
                <form className="pt-card" onSubmit={submitComment}>
                  <div className="pt-card-title">
                    <h4>Add a comment</h4>
                  </div>
                  <div className="field">
                    <label htmlFor="td-comment">Comment</label>
                    <textarea
                      id="td-comment"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Share an update or ask a question"
                      maxLength={5000}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busy)}>
                    {busy === 'comment' ? 'Posting…' : 'Post comment'}
                  </button>
                </form>
              ) : null}

              {commentsLoading ? (
                <div className="pt-state">Loading comments…</div>
              ) : commentsError ? (
                <div className="pt-banner pt-banner-error">
                  <Icon name="alertTriangle" size={16} />
                  <span>
                    {commentsError}{' '}
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => void loadComments()}>
                      Retry
                    </button>
                  </span>
                </div>
              ) : comments.length === 0 ? (
                <EmptyState
                  icon="mail"
                  title="No comments yet"
                  sub="Start the conversation with your team."
                />
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {comments.map((c) => {
                    const authorName = personName(c.author);
                    const role =
                      c.authorRole ||
                      (c.author && typeof c.author === 'object'
                        ? (c.author as { role?: string }).role
                        : undefined);
                    return (
                      <div className="pt-subcard" key={c._id || c.id}>
                        <div className="pt-timeline-head">
                          <span className="emp-cell">
                            <Avatar name={authorName} seed={authorName} size={32} />
                            <span className="who">
                              <b>{authorName}</b>
                              <span>
                                {role ? `${role} · ` : ''}
                                {formatDateTime(c.createdAt)}
                              </span>
                            </span>
                          </span>
                        </div>
                        <div style={{ marginTop: 8, fontSize: 13, whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                          {c.comment}
                        </div>
                        {(c.attachedDocuments || []).length ? (
                          <div className="pt-doc-links">
                            {(c.attachedDocuments || []).map((raw, idx) => {
                              const d = toDoc(raw);
                              return (
                                <span key={`${documentId(d) || idx}`} className="pt-row-actions">
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline"
                                    onClick={() => void handleOpenDoc(d)}
                                  >
                                    <Icon name="eye" size={13} /> {d.title || d.originalName || 'Document'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-ghost"
                                    onClick={() => void handleDownloadDoc(d)}
                                  >
                                    <Icon name="download" size={13} />
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* ------------------------------- documents ------------------------------- */}
          {tab === 'documents' ? (
            <div style={{ display: 'grid', gap: 14 }}>
              {docFormError ? (
                <div className="pt-banner pt-banner-error" role="alert">
                  <Icon name="alertTriangle" size={16} />
                  <span>{docFormError}</span>
                </div>
              ) : null}
              {docsError ? (
                <div className="pt-banner pt-banner-error" role="alert">
                  <Icon name="alertTriangle" size={16} />
                  <span>
                    {docsError}{' '}
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => void loadDocs()}>
                      Retry
                    </button>
                  </span>
                </div>
              ) : null}

              {canUploadDocs ? (
                <form className="pt-card" onSubmit={submitDocument}>
                  <div className="pt-card-title">
                    <h4>Upload task document</h4>
                  </div>
                  <div className="pt-grid-2">
                    <div className="field">
                      <label htmlFor="td-doc-file">File</label>
                      <input
                        id="td-doc-file"
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.gif,.txt"
                        onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                      />
                      <div className="field-hint" style={{ marginTop: 4 }}>
                        Allowed: PDF, DOC/DOCX, XLS/XLSX, CSV, PNG, JPG/JPEG and approved formats.
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="td-doc-category">Category</label>
                      <select
                        id="td-doc-category"
                        value={docCategory}
                        onChange={(e) => setDocCategory(e.target.value)}
                      >
                        {allowedDocCategories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="pt-grid-2">
                    <div className="field">
                      <label htmlFor="td-doc-title">Title (optional)</label>
                      <input
                        id="td-doc-title"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        placeholder="Defaults to the filename"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="td-doc-desc">Description (optional)</label>
                      <input
                        id="td-doc-desc"
                        value={docDescription}
                        onChange={(e) => setDocDescription(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="td-doc-comment">Activity note (optional)</label>
                    <input
                      id="td-doc-comment"
                      value={docComment}
                      onChange={(e) => setDocComment(e.target.value)}
                      placeholder="Recorded with the upload in task history"
                    />
                  </div>
                  {docUploading ? (
                    <div style={{ marginBottom: 10 }}>
                      <Progress value={docProgress} label="Uploading" />
                    </div>
                  ) : null}
                  <button type="submit" className="btn btn-primary btn-sm" disabled={docUploading}>
                    {docUploading ? 'Uploading…' : 'Upload document'}
                  </button>
                </form>
              ) : (
                <InfoNote>
                  You do not have permission to upload documents to this task. Existing documents you
                  are allowed to see are listed below.
                </InfoNote>
              )}

              {docsLoading ? (
                <div className="pt-state">Loading task documents…</div>
              ) : documents.length === 0 ? (
                <EmptyState
                  icon="fileText"
                  title="No documents attached"
                  sub="Supporting files, deliverables and progress attachments will appear here."
                />
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {documents.map((doc) => {
                    const id = documentId(doc);
                    return (
                      <div className="pt-doc-row" key={id}>
                        <div style={{ minWidth: 0 }}>
                          <b>{doc.title || doc.originalName || 'Document'}</b>
                          <span className="pt-muted">
                            {doc.category || 'Document'}
                            {doc.referenceId ? ` · ${doc.referenceId}` : ''} ·{' '}
                            {formatSize(doc.size)} · {doc.originalName || 'file'}
                          </span>
                          <span className="pt-muted">
                            Uploaded by {personName(doc.uploadedBy)} · {formatDateTime(doc.createdAt)}
                          </span>
                          {doc.description ? (
                            <div className="pt-small" style={{ marginTop: 4 }}>
                              {doc.description}
                            </div>
                          ) : null}
                          {doc.recruitmentCandidateName ? (
                            <div className="pt-small" style={{ marginTop: 4 }}>
                              Candidate: {doc.recruitmentCandidateName}
                            </div>
                          ) : null}
                        </div>
                        <div className="pt-row-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => void handleOpenDoc(doc)}
                          >
                            <Icon name="eye" size={13} /> View
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => void handleDownloadDoc(doc)}
                          >
                            <Icon name="download" size={13} /> Download
                          </button>
                          {doc.canDelete ? (
                            <button
                              type="button"
                              className="btn btn-sm btn-danger-outline"
                              disabled={docActionId === id}
                              onClick={() => void removeDocument(doc)}
                            >
                              <Icon name="trash" size={13} />{' '}
                              {docActionId === id ? 'Deleting…' : 'Delete'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* ------------------------------- timeline ------------------------------- */}
          {tab === 'timeline' ? (
            <div>
              {activityLoading ? (
                <div className="pt-state">Loading activity history…</div>
              ) : activityError ? (
                <div className="pt-banner pt-banner-error">
                  <Icon name="alertTriangle" size={16} />
                  <span>
                    {activityError}{' '}
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => void loadActivity()}>
                      Retry
                    </button>
                  </span>
                </div>
              ) : activity.length === 0 ? (
                <EmptyState
                  icon="clock"
                  title="No activity recorded"
                  sub="Task updates, assignments, comments and document changes will appear here."
                />
              ) : (
                <ul className="pt-timeline">
                  {activity.map((a) => (
                    <ActivityCard
                      key={a._id || a.id}
                      activity={a}
                      onOpenDoc={(d) => void handleOpenDoc(d)}
                      onDownloadDoc={(d) => void handleDownloadDoc(d)}
                    />
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </>
      ) : null}
    </Modal>
  );
}
