/* ============================================================
   Projects & Tasks hub — unified page with all management
   capabilities backed by real API. Demo sessions show a sign-in
   notice rather than mock data.

   Tabs (top):
   • My Tasks          → tasks created or assigned to the signed‑in employee
   • Created by Me     → tasks the user created themselves
   • Assigned Tasks    → tasks assigned to the user (manager/HR scope)
   • Project Tasks     → tasks linked to a specific project
   • Recruitment Tasks → recruitment‑linked tasks (HR/Manager/Admin only)
   • Reports           → summary / by‑project / by‑employee / overdue / pending
   • Projects          → project list with embedded task stats, upload docs, edit/delete
   ============================================================ */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '@/store/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useNavigate } from 'react-router-dom';
import {
  Icon,
  Modal,
  EmptyState,
  InfoNote,
  Pill,
  Progress,
  StatRow,
  StatChip,
  Tabs,
  DetailList,
} from '@/components/ui/primitives';
import {
  buildQuery,
  decideTaskDeadline,
  deleteTask,
  getTaskOptions,
  listTasks,
  listTaskActivity,
  listTaskComments,
  listTaskDocuments,
  openContextDocument,
  personName,
  reportByEmployee,
  reportByProject,
  reportPending,
  reportOverdue,
  reportSummary,
  uploadTaskDocument,
} from '@/api/projectsTasks';
import { dateInputValue, formatDate, formatSize, formatWhen, idOf } from '@/api/projectsTasks';
import { isApiSession } from '@/api/client';
import { openDocumentView } from '@/api/documents';
import { useCallback } from 'react';

/* ── Types ────────────────────────────────────────────────────────────── */
type TaskView = 'my' | 'created' | 'assigned' | 'project' | 'recruitment' | 'all' | 'overdue';

type ReportView = 'summary' | 'by-project' | 'by-employee' | 'overdue' | 'pending';

interface TaskTabProps {
  view: TaskView;
  onViewChange: (v: TaskView) => void;
  options: TaskOptions | null;
  employeeId: string | null;
}

interface ReportTabProps {
  view: ReportView;
  onViewChange: (v: ReportView) => void;
}

/* ── Colours & helpers ───────────────────────────────────────────────── */
const STATUS_COLORS: Record<string, string> = {
  To Do: 'st-muted',
  'In Progress': 'st-pending',
  'On Hold': 'st-orange',
  Review: 'st-info',
  Completed: 'st-pending',
  Cancelled: 'st-cancelled',
};
const PRIORITY_COLORS: Record<string, string> = {
  Low: 'st-muted',
  Medium: 'st-pending',
  High: 'st-rejected',
  Critical: 'st-rejected',
};

function statusPill(s: string) {
  return <Pill status={s} />;
}
function priorityPill(p: string) {
  return <Pill status={p} />;
}

function dateFmt(v?: string | null) {
  return v ? formatDate(v) : '—';
}

function renderDaysOverdue(dueDate?: string | null) {
  if (!dueDate) return null;
  const d = new Date(dueDate);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  const msDay = 24 * 60 * 60 * 1000;
  const overdue = Math.max(0, Math.floor((today - d) / msDay));
  return overdue ? <span className="pt-small">overdue {overdue}d</span> : null;
}

/* ── Unified Projects & Tasks page ──────────────────────────────────── */
export function ProjectsPage() {
  const { data, dispatch, audit, notify } = useApp();
  const { user, canManage, canSeeSalary } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  /* Demo / real-session guard */
  const isApi = isApiSession();
  if (!isApi) {
    return (
      <div className="pt-state" style={{ padding: 40, textAlign: 'center' }}>
        <Icon name="alertTriangle" size={48} style={{ marginBottom: 12, color: '#f59e0b' }} />
        <h3>Real workspace required</h3>
        <p className="pt-muted">
          Projects & Task Management uses your live HRM workspace data. Demo sessions
          cannot load or change official tasks or documents. Please sign in with your
          work account to access the full system.
        </p>
        <button
          className="btn btn-primary"
          onClick={() => navigate('/auth/login', { replace: true })}
        >
          Sign in
        </button>
      </div>
    );
  }

  /* ── Session & employee identity ──────────────────────────────────── */
  const employeeId = user?.employeeId ?? '';
  const me = user;

  /* ── Options (statuses / priorities / categories / employees / projects) ─── */
  const [options, setOptions] = useState<TaskOptions | null>(null);
  const optionsRef = useRef<TaskOptions | null>(null);
  useEffect(() => {
    (async () => {
      try {
        const raw = await getTaskOptions();
        const mapped = {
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
        setOptions(mapped);
        optionsRef.current = mapped;
      } catch (err) {
        toast(errorText(err), 'error');
      }
    })();
  }, []);

  /* ── Active tab state ─────────────────────────────────────────────── */
  const [activeTab, setActiveTab] = useState<'tasks' | 'reports' | 'projects'>('tasks');
  const [taskView, setTaskView] = useState<TaskView>('my');
  const [reportView, setReportView] = useState<ReportView>('summary');
  const [projectId, setProjectId] = useState<string | null>(null);

  /* ── Shared loading / error ───────────────────────────────────────── */
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  /* ── Refresh all data ─────────────────────────────────────────────── */
  const refreshAll = useCallback(async () => {
    if (!options || !isApi) return;
    setLoading(true);
    setError('');
    try {
      await Promise.all([
        listTasks(taskView, { page: 1, limit: (options.limit || 10) }),
        listTaskActivity(optionsRef.current ? optionsRef.current.me?._id ?? '' : ''),
        listTaskComments(''), // we'll pass taskId per-tab
      ]);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [taskView, options]);

  /* ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ──
   │  Task lists per view
   └── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── */

  /* ── task list for 'my' / 'created' / 'assigned' ───────────────────── */
  const [taskList, setTaskList] = useState({
    count: 0,
    total: 0,
    page: 1,
    pages: 1,
    limit: (options?.limit || 10),
    tasks: [],
  });

  const loadTaskList = useCallback(async (view: TaskView, maybeProjectId?: string) => {
    if (!options) return;
    setLoading(true);
    setError('');
    try {
      const params: any = {};
      if (view === 'my') {
        // Employee self‑view; backend filters by scope
      } else if (view === 'created') {
        // Created by me – backend handles
      } else if (view === 'assigned') {
        // Assigned to me / my team
      } else if (view === 'project') {
        if (!maybeProjectId) {
          setError('Select a project first.');
          return;
        }
        params.project = maybeProjectId;
      } else if (view === 'recruitment') {
        // HR/manager recruitment view
      } else if (view === 'overdue') {
        params.overdue = 'true';
      }
      const data = await listTasks(view, params);
      setTaskList(data);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [options]);

  /* ── project‑tasks sub‑selector ───────────────────────────────────── */
  const [projectSelectorOpen, setProjectSelectorOpen] = useState(false);
  const [selectedProjectForTasks, setSelectedProjectForTasks] = useState<string | null>(null);

  /* ── reports ──────────────────────────────────────────────────────── */
  const [reportData, setReportData] = useState<any>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');

  const loadReport = useCallback(async (view: ReportView, filters?: any) => {
    if (!options?.capabilities?.canViewReports) {
      setReportData(null);
      return;
    }
    setReportLoading(true);
    setReportError('');
    try {
      let endpoint = '';
      switch (view) {
        case 'summary':
          endpoint = '/api/tasks/reports/summary';
          break;
        case 'by-project':
          endpoint = '/api/tasks/reports/projects';
          break;
        case 'by-employee':
          endpoint = '/api/tasks/reports/employees';
          break;
        case 'overdue':
          endpoint = '/api/tasks/reports/overdue';
          break;
        case 'pending':
          endpoint = '/api/tasks/reports/pending';
          break;
      }
      const res = await fetch(`${window.location.origin}${endpoint}${buildQuery(filters || {})}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setReportData(json);
    } catch (err) {
      setReportError(errorText(err));
    } finally {
      setReportLoading(false);
    }
  }, [options?.capabilities?.canViewReports]);

  /* ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ──
   │  Render: task row / card
   └── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── */

  function TaskRow({ task }: { task: any }) {
    const isOverdue = task.daysOverdue > 0;
    const statusColor = STATUS_COLORS[task.status] || 'st-muted';
    const priorityColor = PRIORITY_COLORS[task.priority] || 'st-muted';
    return (
      <div className="pt-card" style={{ padding: 12, borderColor: isOverdue ? '#f87171' : undefined }}>
        <div className="pt-modal-summary">
          <div>
            <b>{task.referenceId || task.title}</b>
            {task.project ? ` · ${task.project.projectId ? `[${task.project.projectId}] ` : ''}${task.project.name}` : ''}
            {task.category ? ` · ${task.category}` : ''}
          </div>
          <div className="pt-row-actions">
            <statusPill status={task.status} />
            <priorityPill status={task.priority} />
            {isOverdue && <renderDaysOverdue(task.dueDate)} />
          </div>
        </div>
        <div className="pt-small">
          <span>Assigned: {(task.assignedTo || []).length}</span>
          <span>Progress: {task.progress ?? 0}%</span>
          <span>Due: {dateFmt(task.dueDate)}</span>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={() => navigate(`/tasks/${task._id}`, { state: { task } })} // detail link
        >
          View
        </button>
      </div>
    );
  }

  /* ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ──
   │  My Tasks tab
   └── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── */
  const loadMyTasks = useCallback(async () => {
    await loadTaskList('my');
  }, [loadTaskList]);

  /* ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ──
   │  Render
   └── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── ── */
  return (
    <div className="pt-page">
      {/* ── Header / account banner ───────────────────────────────────── */}
      <header className="pt-header">
        <div className="pt-header-left">
          <h2>
            {activeTab === 'projects' ? 'Projects' : 'Projects & Tasks'}
            {activeTab === 'reports' && <span>Reports</span>}
          </h2>
        </div>
        <div className="pt-header-right">
          {isApi ? (
            <>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => setProjectSelectorOpen(true)}
                title="Select project for task view"
              >
                <Icon name="folder" size={14} /> Project
              </button>
              {canManage && (
                <button
                  className="btn btn-sm btn-outline"
                  onClick={() => setActiveTab('projects')}
                >
                  Manage Projects
                </button>
              )}
              {options?.capabilities?.canViewReports && (
                <button
                  className="btn btn-sm btn-outline"
                  onClick={() => setActiveTab('reports')}
                >
                  <Icon name="barChart" size={14} /> Reports
                </button>
              )}
            </>
          ) : null}
        </div>
      </header>

      {/* ── Subtle account banner ─────────────────────────────────────── */}
      <div className="pt-banner pt-banner-info" style={{ marginBottom: 12, fontSize: 13 }}>
        Signed in as <b>{personName(user)}</b> · {user?.role} · API session active
      </div>

      {/* ── Tabs ──────────────────────────────────────────────────────── */}
      <Tabs
        tabs={[
          { key: 'my-tasks', label: 'My Tasks' },
          { key: 'created', label: 'Created by Me' },
          { key: 'assigned', label: 'Assigned Tasks' },
          { key: 'project-tasks', label: 'Project Tasks' },
          { key: 'recruitment', label: 'Recruitment Tasks' },
          { key: 'reports', label: 'Reports' },
          { key: 'projects', label: 'Projects' },
        ]}
        active={activeTab}
        onChange={(key) => setActiveTab(key as 'tasks' | 'reports' | 'projects')}
      />

      {/* ── Filter bar (task‑tab only) ────────────────────────────────── */}
      {activeTab !== 'projects' && activeTab !== 'reports' && activeTab !== 'my-tasks' ? null : (
        <div className="pt-filter-bar" style={{ marginBottom: 12, display: 'grid', gridTemplateColumns: 'minmax(160px,1fr) repeat(4,minmax(100px,1fr))', gap: 8, alignItems: 'end' }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label style={{ fontSize: 11, color: 'var(--text-2)' }}>Status</label>
            <select
              style={{ height: 32, fontSize: 12 }}
              onChange={(e) => {/* filter */}}
            >
              <option value="">All</option>
              {(options?.statuses || []).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label style={{ fontSize: 11, color: 'var(--text-2)' }}>Priority</label>
            <select
              style={{ height: 32, fontSize: 12 }}
              onChange={(e) => {/* filter */}}
            >
              <option value="">All</option>
              {(options?.priorities || []).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label style={{ fontSize: 11, color: 'var(--text-2)' }}>Category</label>
            <select
              style={{ height: 32, fontSize: 12 }}
              onChange={(e) => {/* filter */}}
            >
              <option value="">All</option>
              {(options?.categories || []).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label style={{ fontSize: 11, color: 'var(--text-2)' }}>Due from</label>
            <input
              style={{ height: 32, fontSize: 12, width: 120 }}
              type="date"
              onChange={(e) => {/* filter */}}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label style={{ fontSize: 11, color: 'var(--text-2)' }}>Due to</label>
            <input
              style={{ height: 32, fontSize: 12, width: 120 }}
              type="date"
              onChange={(e) => {/* filter */}}
            />
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            style={{ marginTop: 4, justifySelf: 'end' }}
            onClick={() => {/* reset filters */}}
          >
            Clear
          </button>
        </div>
      )}

      {/* ── Tab content ───────────────────────────────────────────────── */}
      <main className="pt-main" style={{ padding: 16 }}>
        {activeTab === 'tasks' ? (
          <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
            {/* My Tasks */}
            {activeTab === 'my-tasks' && (
              <section>
                <h3>My Tasks</h3>
                {loading ? (
                  <div className="pt-state">Loading tasks…</div>
                ) : error ? (
                  <div className="pt-banner pt-banner-error">
                    <Icon name="alertTriangle" size={16} /> {error}
                  </div>
                ) : taskList.total === 0 ? (
                  <EmptyState
                    icon="clipboardCheck"
                    title="No tasks"
                    sub="Your task list will appear here once you have tasks assigned or created."
                  />
                ) : (
                  <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                    {taskList.tasks.map((t: any) => (
                      <TaskRow key={t._id || t.referenceId || t.id} task={t} />
                    ))}
                  </div>
                )}
                <button
                  className="btn btn-sm btn-primary"
                  onClick={loadMyTasks}
                  style={{ marginTop: 8 }}
                  disabled={loading}
                >
                  {loading ? 'Refreshing…' : 'Load My Tasks'}
                </button>
              </section>

              {/* Created by Me */}
              {activeTab === 'created' && (
                <section>
                  <h3>Created by Me</h3>
                  {loading ? (
                    <div className="pt-state">Loading…</div>
                  ) : taskList.total === 0 ? (
                    <EmptyState
                      icon="userPlus"
                      title="No tasks created yet"
                      sub="Create your first self‑declared task using the New task button."
                    />
                  ) : (
                    <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                      {taskList.tasks.map((t: any) => (
                        <TaskRow key={t._id || t.referenceId || t.id} task={t} />
                      ))}
                    </div>
                  )}
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={loadMyTasks}
                    style={{ marginTop: 8, marginLeft: 8 }}
                    disabled={loading}
                  >
                    Refresh
                  </button>
                </section>
              )}

              {/* Assigned Tasks */}
              {activeTab === 'assigned' && (
                <section>
                  <h3>Assigned Tasks</h3>
                  {loading ? (
                    <div className="pt-state">Loading…</div>
                  ) : taskList.total === 0 ? (
                    <EmptyState
                      icon="userCheck"
                      title="No assigned tasks"
                      sub="Tasks assigned to you (or your team) will appear here."
                    />
                  ) : (
                    <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                      {taskList.tasks.map((t: any) => (
                        <TaskRow key={t._id || t.referenceId || t.id} task={t} />
                      ))}
                    </div>
                  )}
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => loadTaskList('assigned')}
                    style={{ marginTop: 8, marginLeft: 8 }}
                    disabled={loading}
                  >
                    Refresh
                  </button>
                </section>
              )}

              {/* Project Tasks */}
              {activeTab === 'project-tasks' && (
                <section>
                  <h3>Project Tasks</h3>
                  {!selectedProjectForTasks ? (
                    <div style={{ marginBottom: 12 }}>
                      {options?.projects?.length
                        ? (
                          <p>
                            Select a project to view its tasks:
                            <select
                              onChange={(e) => {
                                setSelectedProjectForTasks(e.target.value);
                                loadTaskList('project', e.target.value);
                              }}
                            >
                              <option value="">— Select project —</option>
                              {(options.projects || []).map((p: any) => (
                                <option key={idOf(p)} value={idOf(p)}>
                                  {p.projectId ? `[${p.projectId}] ` : ''}
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </p>
                        ) : (
                          <p>No projects are visible in your scope.</p>
                        )}
                      </div>
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => setProjectSelectorOpen(true)}
                        style={{ marginTop: 8 }}
                      >
                        <Icon name="folder" size={14} /> Add project
                      </button>
                    </div>
                  ) : (
                    <div>
                      <h4>Tasks for project — {selectedProjectForTasks}</h4>
                      {loading ? (
                        <div className="pt-state">Loading…</div>
                      ) : taskList.total === 0 ? (
                        <EmptyState
                          icon="folderOpen"
                          title="No tasks for this project yet"
                        />
                      ) : (
                        <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                          {taskList.tasks.map((t: any) => (
                            <TaskRow key={t._id || t.referenceId || t.id} task={t} />
                          ))}
                        </div>
                      )}
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => loadTaskList('project', selectedProjectForTasks)}
                        style={{ marginTop: 8 }}
                        disabled={loading}
                      >
                        Refresh
                      </button>
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => {
                          setSelectedProjectForTasks(null);
                          loadTaskList('my');
                        }}
                        style={{ marginTop: 8 }}
                      >
                        Back to My Tasks
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* Recruitment Tasks */}
              {activeTab === 'recruitment' && (
                <section>
                  <h3>Recruitment Tasks</h3>
                  {!(options?.capabilities?.canViewRecruitment
                    ? true
                    : (() => {
                        const has = !!options?.capabilities?.canViewRecruitment;
                        return !has;
                      })()) ? (
                    <InfoNote>
                      Recruitment tasks are only visible to HR, Managers and Administrators.
                    </InfoNote>
                  ) : (
                    <div>
                      {loading ? (
                        <div className="pt-state">Loading…</div>
                      ) : taskList.total === 0 ? (
                        <EmptyState
                          icon="briefcase"
                          title="No recruitment tasks yet"
                        />
                      ) : (
                        <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                          {taskList.tasks.map((t: any) => (
                            <TaskRow key={t._id || t.referenceId || t.id} task={t} />
                          ))}
                        </div>
                      )}
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => loadTaskList('recruitment')}
                        style={{ marginTop: 8, marginLeft: 8 }}
                        disabled={loading}
                      >
                        Refresh
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* Reports */}
              {activeTab === 'reports' && (
                <section>
                  <h3>Task Reports</h3>
                  {/* Report sub-tabs */}
                  <div className="pt-filter-bar" style={{ marginBottom: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(140px,1fr))', gap: 6, alignItems: 'end' }}>
                    <button
                      type="button"
                      className={`btn btn${reportView === 'summary' ? '-primary' : ''} btn-sm`}
                      onClick={() => setReportView('summary')}
                    >
                      <Icon name="table" size={12} /> Summary
                    </button>
                    <button
                      type="button"
                      className={`btn btn${reportView === 'by-project' ? '-primary' : ''} btn-sm`}
                      onClick={() => setReportView('by-project')}
                    >
                      <Icon name="folder" size={12} /> By Project
                    </button>
                    <button
                      type="button"
                      className={`btn btn${reportView === 'by-employee' ? '-primary' : ''} btn-sm`}
                      onClick={() => setReportView('by-employee')}
                    >
                      <Icon name="users" size={12} /> By Employee
                    </button>
                    <button
                      type="button"
                      className={`btn btn${reportView === 'overdue' ? '-primary' : ''} btn-sm`}
                      onClick={() => setReportView('overdue')}
                    >
                      <Icon name="clock" size={12} /> Overdue
                    </button>
                    <button
                      type="button"
                      className={`btn btn${reportView === 'pending' ? '-primary' : ''} btn-sm`}
                      onClick={() => setReportView('pending')}
                    >
                      <Icon name="hourglass" size={12} /> Pending
                    </button>
                  </div>

                  {reportLoading ? (
                    <div className="pt-state">Loading report…</div>
                  ) : reportError ? (
                    <div className="pt-banner pt-banner-error">
                      <Icon name="alertTriangle" size={16} /> {reportError}
                    </div>
                  ) : reportView === 'summary' ? (
                    <div>
                      {reportData && (
                        <StatRow items={[
                          { k: 'Total tasks', v: reportData.total },
                          { k: 'Pending', v: reportData.pending },
                          { k: 'Overdue', v: reportData.overdue },
                          { k: 'Completed', v: reportData.completed },
                          { k: 'Cancelled', v: reportData.cancelled },
                          { k: 'Avg progress', v: `${reportData.avgProgress}%` },
                          { k: 'Est. hours', v: reportData.totalEstimatedHours },
                          { k: 'Act. hours', v: reportData.totalActualHours },
                        ]} />
                      )}
                      {reportData && reportData.byStatus && (
                        <div style={{ marginTop: 12, display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(100px,1fr))' }}>
                          {Object.entries(reportData.byStatus).map(([s, c]) => (
                            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Pill status={s} width={60} />
                              <span>{c}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {reportData && reportData.byPriority && (
                        <div style={{ marginTop: 12, display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(100px,1fr))' }}>
                          {Object.entries(reportData.byPriority).map(([p, c]) => (
                            <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Pill status={p} width={60} />
                              <span>{c}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : reportView === 'by-project' ? (
                    <div>
                      {reportData && reportData.projects && (
                        <div style={{ marginTop: 12, overflowX: 'auto' }}>
                          <table className="table data" style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                              <tr>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Project</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Total</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Completed</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Overdue</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Avg Progress</th>
                              </tr>
                            </thead>
                            <tbody>
                              {reportData.projects.map((rp: any) => (
                                <tr key={rp.projectId || rp._id}>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{rp.name || '—'}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{rp.total || 0}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{rp.completed || 0}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{rp.overdue || 0}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>
                                    {rp.avgProgress !== undefined ? `${rp.avgProgress}%` : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {reportData && reportData.employees && (
                        <div style={{ marginTop: 12, overflowX: 'auto' }}>
                          <table className="table data" style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                              <tr>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Employee</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Total</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Completed</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Overdue</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Avg Progress</th>
                              </tr>
                            </thead>
                            <tbody>
                              {reportData.employees.map((re: any) => (
                                <tr key={re.employeeId || re._id}>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{re.name || '—'}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{re.total || 0}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{re.completed || 0}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{re.overdue || 0}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>
                                    {re.avgProgress !== undefined ? `${re.avgProgress}%` : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ) : reportView === 'by-employee' ? (
                    <div>
                      {reportData && reportData.employees && (
                        <table className="table data" style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr>
                              <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Employee</th>
                              <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Total</th>
                              <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Completed</th>
                              <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Overdue</th>
                              <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Avg Progress</th>
                            </tr>
                          </thead>
                          <tbody>
                            {reportData.employees.map((re: any) => (
                              <tr key={re.employeeId || re._id}>
                                <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{re.name || '—'}</td>
                                <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{re.total || 0}</td>
                                <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{re.completed || 0}</td>
                                <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{re.overdue || 0}</td>
                                <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>
                                  {re.avgProgress !== undefined ? `${re.avgProgress}%` : '—'}
                                </td>
                              </tr>
                            ))
                          </tbody>
                        </table>
                      )}
                    </div>
                  ) : reportView === 'overdue' ? (
                    <div>
                      {reportData && reportData.tasks && (
                        <div style={{ marginTop: 12, overflowX: 'auto' }}>
                          <table className="table data" style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                              <tr>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Task</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Assignee</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Due</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Days Overdue</th>
                              </tr>
                            </thead>
                            <tbody>
                              {reportData.tasks.map((rt: any) => (
                                <tr key={rt._id || rt.referenceId || rt.id}>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{rt.referenceId || rt.title || '—'}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{personName(rt.assignedTo?.[0]) || '—'}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{dateFmt(rt.dueDate)}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{rt.daysOverdue || 0}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : <EmptyState icon="clock" title="No overdue tasks" sub="Tasks past their due date will appear here." />}
                    </div>
                  ) : reportView === 'pending' ? (
                    <div>
                      {reportData && reportData.tasks && (
                        <div style={{ marginTop: 12, overflowX: 'auto' }}>
                          <table className="table data" style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                              <tr>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Task</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Assignee</th>
                                <th style={{ padding: 6, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {reportData.tasks.map((rt: any) => (
                                <tr key={rt._id || rt.referenceId || rt.id}>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{rt.referenceId || rt.title || '—'}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{personName(rt.assignedTo?.[0]) || '—'}</td>
                                  <td style={{ padding: 6, borderBottom: '1px solid var(--border)' }}>{rt.status}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : <EmptyState icon="hourglass" title="No pending tasks" sub="Open tasks will appear here." />
                    </div>
                  )}
                </section>
              )}

              {/* Projects */}
              {activeTab === 'projects' && (
                <section>
                  <h3>Projects</h3>
                  {loading ? (
                    <div className="pt-state">Loading projects…</div>
                  ) : error ? (
                    <div className="pt-banner pt-banner-error">
                      <Icon name="alertTriangle" size={16} /> {error}
                    </div>
                  ) : taskList.total === 0 ? (
                    <EmptyState
                      icon="folderKanban"
                      title="No projects"
                      sub="Projects will appear here once you create or manage them."
                    />
                  ) : (
                    <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                      {taskList.tasks?.map((t: any) => {
                        // taskList for 'projects' tab shows project summaries from task stats
                        const p = t.project;
                        if (!p) return null;
                        return (
                          <div key={p._id || p.id} className="pt-card" style={{ padding: 12, border: '1px solid var(--border)' }}>
                            <div className="pt-modal-summary">
                              <div>
                                <b>{p.projectId ? `[${p.projectId}] ` : ''}{p.name}</b>
                                {p.client ? ` · ${p.client}` : ''}
                                {p.category ? ` · ${p.category}` : ''}
                              </div>
                              <div className="pt-row-actions">
                                <statusPill status={p.status} />
                                <priorityPill status={p.priority} />
                                <Progress value={p.progress} label={p.progress} />
                              </div>
                            </div>
                            <div className="pt-small">
                              <span>Members: {p.members?.length || 0}</span>
                              <span>Progress: {p.progress ?? 0}%</span>
                              <span>Start: {dateFmt(p.startDate)}</span>
                              <span>Due: {dateFmt(p.endDate)}</span>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              onClick={() => navigate(`/projects/${p._id}`, { state: { project: p } })}
                            >
                              View
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => setProjectSelectorOpen(true)}
                    style={{ marginTop: 8 }}
                  >
                    <Icon name="plus" size={14} /> Create project
                  </button>
                </section>
              )}
            </div>
          ) : null}

          {/* ── New task button (always visible when not on project/detail) ───────────────────────── */}
          {activeTab !== 'projects' && activeTab !== 'reports' && (
            <div style={{ marginTop: 12, textAlign: 'right' }}>
              <button
                className="btn btn-primary"
                onClick={() => navigate('/tasks/new', { state: { options } })} // open task form modal
                disabled={!options || (!options.capabilities.canCreateAssigned && !options.capabilities.canCreateSelf)}
              >
                <Icon name="plus" size={14} /> New task
              </button>
            </div>
          )}

        </main>

        {/* ── Project selector modal (quick project pick) ───────────────────── */}
        {projectSelectorOpen && (
          <Modal
            title="Select a project"
            onClose={() => setProjectSelectorOpen(false)}
            large
          >
            <div style={{ padding: 16 }}>
              {options?.projects?.length
                ? (
                  <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
                    <select
                      onChange={(e) => {
                        setSelectedProjectForTasks(e.target.value);
                        loadTaskList('project', e.target.value);
                        setProjectSelectorOpen(false);
                      }}
                    >
                      <option value="">— Select project —</option>
                      {(options.projects || []).map((p: any) => (
                        <option key={idOf(p)} value={idOf(p)}>
                          {p.projectId ? `[${p.projectId}] ` : ''}{p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p>No projects are visible in your scope.</p>
                )}
              <button
                className="btn btn-sm btn-primary"
                onClick={() => setProjectSelectorOpen(false)}
                style={{ marginTop: 8, justifyContent: 'flex-end' }}
              >
                Cancel
              </button>
            </div>
          </Modal>
        )}
      </div>
    </div>
  );
}
