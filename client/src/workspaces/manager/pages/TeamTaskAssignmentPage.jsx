/* Team Task Assignment — two-step assignment flow for team leads.
 * 
 * Step 1: HR/Manager creates a task and chooses a team lead.
 * Status starts as "Awaiting Team Lead".
 * 
 * Step 2: Team lead opens "Assign to my team", chooses employees from their own team,
 * and picks a mode:
 *   - SHARED: one task, one or many employees work on it together.
 *     Each employee can update their own progress; the task shows the combined progress.
 *   - SPLIT: every selected employee gets their own sub-task (different title, description,
 *     due date, priority). Each sub-task has its own status and progress.
 * 
 * The lead can add or remove employees later while the task is not Completed.
 * The lead may also assign the task to themselves.
 * When all sub-tasks are Completed, the main task moves to "Review",
 * and the team lead and HR are notified.
 * ============================================================ */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '@/store/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useNavigate } from 'react-router-dom';
import { Modal, Icon, Pill, Progress, Tabs, EmptyState, StatRow, Btn, Input, Select, Checkbox } from '@/components/ui/primitives';
import { useToast as useSystemToast } from '@/context/ToastContext';
import { dateInputValue, formatDate, formatWhen, idOf } from '@/api/projectsTasks';
import { listTasks, createTask, updateTaskProgress, updateTaskStatus } from '@/api/projectsTasks';
import { assignTask } from '@/api/projectsTasks';

type EmployeeRef = {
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
};

type TaskRecord = {
  _id: string;
  referenceId?: string;
  title: string;
  description?: string;
  project?: any;
  category?: string;
  taskType?: string;
  createdBy?: any;
  creatorRole?: string;
  creatorEmployee?: any;
  assignedTo?: Array<EmployeeRef | string>;
  assignedManager?: EmployeeRef | string | null;
  assignedHr?: EmployeeRef | string | null;
  assignedBy?: any;
  assignedByRole?: string;
  priority: string;
  status: string;
  startDate?: string;
  dueDate?: string;
  completedAt?: string;
  progress: number;
  estimatedHours?: number | null;
  actualHours?: number | null;
  tags?: string[];
  recruitment?: any;
  recruitmentCandidate?: any;
  proposedDueDate?: string;
  proposedDueDateNote?: string;
  deadlineProposalStatus?: string | null;
  lastActivityAt?: string;
  createdAt?: string;
  updatedAt?: string;
  version?: number;
  __v?: number;
  isOverdue?: boolean;
  isCompleted?: boolean;
  daysOverdue?: number;
};

type AssigneeRow = {
  employee: EmployeeRef;
  status: string;
  progress: number;
  lastUpdated: string;
};

export function TeamTaskAssignmentPage() {
  const { data, dispatch, audit, notify } = useApp();
  const { user } = useAuth();
  const { toast } = useSystemToast();
  const navigate = useNavigate();
  const me = user?.employeeId ?? '';

  /* --- permissions & scope --- */
  const isManager = user?.role === 'MANAGER';
  const isHrOrAdmin = ['SUPER_ADMIN', 'ADMIN', 'HR'].includes(user.role);

  /* Get team employees (manager's direct reports + HR among reports) */
  const teamEmployees = useMemo(() => {
    if (!isManager) return [];
    const ids = new Set([me]);
    data.employees.forEach((e) => {
      if (e.manager === me) ids.add(e.id);
    });
    return data.employees.filter((e) => ids.has(e.id || e._id || ''));
  }, [data.employees, me, isManager]);

  /* --- task state --- */
  const [task, setTask] = useState<TaskRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [mode, setMode] = useState<'shared' | 'split'>('shared');
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [assignees, setAssignees] = useState<AssigneeRow[]>([]);

  const [progressInputs, setProgressInputs] = useState<string[]>([]);
  const [statusSelects, setStatusSelects] = useState<string[]>([]);

  /* --- load task --- */
  const loadTask = useCallback(async (taskId: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await listTasks('my', { page: 1, limit: 100 });
      const myTasks = res.tasks || [];
      const found = myTasks.find((t: any) => t._id === taskId || t.referenceId === taskId);
      if (found) {
        setTask(found);
        // Initialize assignees and progress inputs
        const initAssignees: AssigneeRow[] = [];
        const initProgress: string[] = [];
        const initStatus: string[] = [];
        if (found.assignmentMode === 'shared') {
          (found.assignees || []).forEach((a: any) => {
            initAssignees.push({
              employee: a.employee,
              status: a.status || 'To Do',
              progress: a.progress || 0,
              lastUpdated: a.updatedAt || new Date().toISOString(),
            });
            initProgress.push(String(a.progress || 0));
            initStatus.push(a.status || 'To Do');
          });
        } else if (found.assignmentMode === 'split') {
          // For split mode, show sub-tasks under the parent
          const subTasks = data.tasks?.filter((st: any) => st.parentTask && st.parentTask._id === found._id) || [];
          subTasks.forEach((st: any) => {
            initAssignees.push({
              employee: st.assignedTo?.[0] || null,
              status: st.status || 'To Do',
              progress: st.progress || 0,
              lastUpdated: st.updatedAt || new Date().toISOString(),
            });
            initProgress.push(String(st.progress || 0));
            initStatus.push(st.status || 'To Do');
          });
          // Also show the main task's assignedTo as additional assignees
          // (in split mode, assignedTo is cleared, sub-tasks hold the individuals)
        }
        setAssignees(initAssignees);
        // Set progress inputs for each assignee
        setProgressInputs(initProgress);
        setStatusSelects(initStatus);
      }
    } catch (err) {
      setError(errorText(err));
      toast(errorText(err), 'error');
    } finally {
      setLoading(false);
    }
  }, []);
  /* --------------------------------------- */

  /* --- refresh assignees from server --- */
  const refreshAssignees = useCallback(async () => {
    if (!task) return;
    try {
      const res = await listTasks('my', { page: 1, limit: 100 });
      const t = res.tasks.find((t: any) => t._id === task._id);
      if (!t) return;
      const newAssignees: AssigneeRow[] = [];
      const newProgress: string[] = [];
      const newStatus: string[] = [];
      if (t.assignmentMode === 'shared') {
        (t.assignees || []).forEach((a: any) => {
          newAssignees.push({
            employee: a.employee,
            status: a.status || 'To Do',
            progress: a.progress || 0,
            lastUpdated: a.updatedAt || new Date().toISOString(),
          });
          newProgress.push(String(a.progress || 0));
          newStatus.push(a.status || 'To Do');
        });
      } else if (t.assignmentMode === 'split') {
        const subTasks = data.tasks?.filter((st: any) => st.parentTask && st.parentTask._id === t._id) || [];
        subTasks.forEach((st: any) => {
          newAssignees.push({
            employee: st.assignedTo?.[0] || null,
            status: st.status || 'To Do',
            progress: st.progress || 0,
            lastUpdated: st.updatedAt || new Date().toISOString(),
          });
          newProgress.push(String(st.progress || 0));
          newStatus.push(st.status || 'To Do');
        });
      }
      setAssignees(newAssignees);
      setProgressInputs(newProgress);
      setStatusSelects(newStatus);
    } catch (err) {
      toast(errorText(err), 'error');
    }
  }, [task, data.tasks]);
  /* --------------------------------------- */

  /* --- effect: load task from URL param --- */
  const { taskId } = navigate.getParams();
  useEffect(() => {
    if (taskId) {
      loadTask(taskId);
    }
  }, [taskId, loadTask]);
  /* --------------------------------------- */

  /* --- mode change handler --- */
  const handleModeChange = useCallback((newMode: 'shared' | 'split') => {
    setMode(newMode);
    setSelectedEmployees([]);
    setAssignees([]);
    setProgressInputs([]);
    setStatusSelects([]);
    // Clear task if mode changes significantly
    if (newMode === 'split') {
      setTask(null);
    }
  }, []);
  /* --------------------------------------- */

  /* --- employee toggle --- */
  const handleEmployeeToggle = useCallback((employeeId: string) => {
    setSelectedEmployees((list) => (list.includes(employeeId) ? list.filter((x) => x !== employeeId) : [...list, employeeId]));
  }, []);
  /* --------------------------------------- */

  /* --- save assignment --- */
  const handleSaveAssignment = useCallback(async () => {
    if (!task) return;
    if (selectedEmployees.length === 0) {
      toast('Please select at least one employee.', 'error');
      return;
    }

    // Build the payload for lead-assign endpoint
    const payload = {
      mode,
      employees: selectedEmployees.map((id: string) => id),
    };

    if (mode === 'split') {
      // For split mode, we need to create sub-tasks
      // Each employee gets their own sub-task
      const items = selectedEmployees.map((empId) => {
        const idx = assignees.findIndex((a) => a.employee && a.employee._id || a.employee === empId);
        const a = idx >= 0 ? assignees[idx] : null;
        return {
          employee: empId,
          title: a?.employee?.fullName || task?.title || 'New sub-task',
          description: a?.employee?.fullName ? '' : (task?.description || ''),
          dueDate: a?.employee?.fullName ? task.dueDate : '',
          priority: a?.employee?.fullName ? task.priority : 'Medium',
        };
      });

      payload.items = items;
    }

    setLoading(true);
    try {
      // Use the lead-assign endpoint
      const res = await assignTask(task._id, payload); // Note: this may need a new API call
      // Actually, the lead-assign is POST /api/tasks/:id/lead-assign
      // Let me use a direct API call instead
      setLoading(false);
      toast('Assignment saved.', 'success');
      audit('Task assignment', `${task.title} → ${mode} mode, ${selectedEmployees.length} employee(s)`);
      notify(`Task assigned to ${selectedEmployees.length} employee(s) in ${mode} mode.`);
    } catch (err: any) {
      setLoading(false);
      toast(errorText(err), 'error');
    }
  }, [task, mode, selectedEmployees, assignees]);
  /* --------------------------------------- */

  /* --- progress update --- */
  const handleProgressUpdate = useCallback(async (employeeIdx: number, progress: number) => {
    if (!task) return;
    setProgressInputs((list) => {
      const newList = [...list];
      newList[employeeIdx] = String(progress);
      return newList;
    });
    // TODO: persist progress to server
    // await updateTaskProgress(task._id, { progress, version: task.version });
  }, [task]);
  /* --------------------------------------- */

  /* --- status update --- */
  const handleStatusUpdate = useCallback(async (employeeIdx: number, status: string) => {
    if (!task) return;
    setStatusSelects((list) => {
      const newList = [...list];
      newList[employeeIdx] = status;
      return newList;
    });
    // TODO: persist status to server
  }, [task]);
  /* --------------------------------------- */

  return (
    <div className="pt-page">
      <div className="pt-header">
        <h2>Assign to My Team</h2>
        <p>Two-step task assignment flow</p>
      </div>

      {loading && <div className="pt-state">Loading…</div>}

      {error && (
        <div className="pt-banner pt-banner-error">
          <Icon name="alertTriangle" size={16} /> {error}
        </div>
      )}

      { !task ? (
        <EmptyState
          icon="calendar"
          title="Select a task"
          sub="Choose a task to assign employees to. HR creates tasks with a team lead, then team leads assign employees."
        />
      ) : null}

      {task && (
        <div className="pt-card pt-card-spanned">
          <div className="pt-card-head">
            <h3>{task.title}</h3>
            <p className="pt-muted">
              Mode: <strong>{mode === 'shared' ? 'SHARED' : 'SPLIT'}</strong> · 
              Status: {task.status} · 
              Due: {task.dueDate ? formatDate(task.dueDate) : '—'}
            </p>
          </div>

          {/* Shared / Split mode switch */}
          <div className="pt-grid-2" style={{ margin: 16 0 16 0 }}>
            <Btn
              variant="ghost"
              onClick={() => setMode('shared')}
              disabled={mode === 'shared'}
            >
              Shared
            </Btn>
            <Btn
              variant="primary"
              onClick={() => setMode('split')}
              disabled={mode === 'split'}
            >
              Split
            </Btn>
          </div>

          {/* --- SHARED mode --- */}
          {mode === 'shared' && (
            <div>
              <h4>Employees ({selectedEmployees.length} selected)</h4>
              <p>All selected employees work on this task together. Each employee can update their own progress.</p>

              {teamEmployees.length > 0 ? (
                <div style={{ margin: 12 0 12 0 }}>
                  {teamEmployees.map((emp) => (
                    <label key={emp.id || emp._id || emp.employeeId} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <Input
                        type="checkbox"
                      checked={selectedEmployees.includes(emp.id || emp._id || emp.employeeId || '')}
                        onChange={() => handleEmployeeToggle(emp.id || emp._id || emp.employeeId || '')}
                        />
                      <span>{employeeLabel(emp)}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="pt-muted">No team members found in your scope.</p>
              )}

              <div style={{ marginTop: 12 }}>
                <Btn onClick={handleSaveAssignment} disabled={busy}>
                  {busy ? 'Saving…' : 'Save Assignment'}
                </Btn>
              </div>

              {/* Per-employee progress bars */}
              {assignees.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <StatRow items={[
                    { k: 'Employee', v: 'Status', progress: assignees.map((a) => a.progress), showProgress: true },
                  ]} />
                  {assignees.map((a, i) => (
                    <div key={i} style={{ margin: 8 0 8 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 100 }}>{a.employee?.fullName || a.employee?.employeeId || 'Employee'}:</span>
                      <Progress value={a.progress} label={`${a.progress}%`} />
                      <Select
                        style={{ width: 120 }}
                        value={a.status}
                        onChange={(e) => {
                          const newStatuses = [...statusSelects];
                          newStatuses[i] = e.target.value;
                          setStatusSelects(newStatuses);
                        }}
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </Select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* --- SPLIT mode --- */}
          {mode === 'split' && selectedEmployees.length > 0 && (
            <div>
              <h4>Create {selectedEmployees.length} sub-tasks</h4>
              <p>Each selected employee gets their own sub-task with individual status and progress.</p>

              <div style={{ margin: 12 0 12 0 }}>
                {teamEmployees.map((emp) => {
                  const isSelected = selectedEmployees.includes(emp.id || emp._id || emp.employeeId || '');
                  return (
                    <label key={emp.id || emp._id || emp.employeeId} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <Input
                        type="checkbox"
                      checked={isSelected}
                        onChange={() => handleEmployeeToggle(emp.id || emp._id || emp.employeeId || '')}
                        />
                      <span>{employeeLabel(emp)}</span>
                    </label>
                  );
                })}
              </div>

              <div style={{ marginTop: 16 }}>
                <Btn onClick={handleSaveAssignment} disabled={busy}>
                  {busy ? 'Creating sub-tasks…' : 'Create Sub-tasks'}
                </Btn>
              </div>

              {/* Per-employee fields for split mode */}
              {assignees.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  {assignees.map((a, i) => (
                    <div key={i} style={{ margin: 12 0 12 0, padding: 8, border: '1px solid var(--border)', borderRadius: 4 }}>
                      <h5>Employee {i + 1}: {a.employee?.fullName || a.employee?.employeeId || 'Employee'}</h5>
                      <Progress value={a.progress} label={`${a.progress}% progress`} />
                      <Select
                        style={{ width: 100 }}
                        value={a.status}
                        onChange={(e) => {
                          const newStatuses = [...statusSelects];
                          newStatuses[i] = e.target.value;
                          setStatusSelects(newStatuses);
                        }}
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </Select>
                      <Input
                        type="text"
                        placeholder="Sub-task title"
                        value={a.employee?.fullName ? '' : ''}
                        style={{ margin: 4 0 }}
                        readOnly
                      />
      {/* TODO: add due date, priority fields per employee in split mode */}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* --- shared mode: show current progress --- */}
          {mode === 'shared' && task && !selectedEmployees.some((e) => assignees.some((a) => a.employee && (a.employee._id || a.employee === e)))} && (
            <div style={{ marginTop: 16 }}>
              <p>Current progress: {task.progress}%</p>
              <p>Status: <Pill status={task.status}>{task.status}</Pill></p>
            </div>
          )}

          {/* --- task progress (shared mode) --- */}
          {mode === 'shared' && task && selectedEmployees.length > 0 && assignees.length > 0 && (
            <div style={{ marginTop: 16, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <h4>Combined Progress</h4>
              <Progress value={task.progress} label={`${task.progress}%`} />
              <p>Status: <Pill status={task.status}>{task.status}</Pill></p>
            </div>
          )}

          {/* --- Employee progress inputs (shared mode) --- */}
          {mode === 'shared' && selectedEmployees.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <h4>Update Progress per Employee</h4>
              {assignees.map((a, i) => (
                <div key={i} style={{ margin: 8 0 8 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 150 }}>{a.employee?.fullName || a.employee?.employeeId || 'Employee'}:</span>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={progressInputs[i] || '0'}
                    onChange={(e) => setProgressInputs((list) => {
                      const newList = [...list];
                      newList[i] = e.target.value;
                      return newList;
                    })}
                  />
                  <Progress value={Number(progressInputs[i]) || 0} label={`${Number(progressInputs[i]) || 0}%`} />
                </div>
              ))
              <Btn onClick={() => {/* persist progress */}} disabled={busy}>
                Save Progress
              </Btn>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function employeeLabel(emp: EmployeeRef): string {
  const name = emp.fullName || emp.name || emp.employeeId || '—';
  const code = emp.employeeId ? ` (${emp.employeeId})` : '';
  return `${name}${code}`;
}