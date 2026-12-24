/* Employee Task List — shows tasks assigned to the employee with status/progress update controls.
 * Employees can:
 *   - Change status (To Do, In Progress, On Hold, Review, Completed)
 *   - Add progress %
 *   - Add comments
 *   - Upload attachments (if project supports it)
 * ============================================================ */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '@/store/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useNavigate } from 'react-router-dom';
import { Modal, Icon, Pill, Progress, Tabs, EmptyState, Btn, Input, Select, Table, Tbody, Td, Tr, Th } from '@/components/ui/primitives';
import { useToast as useSystemToast } from '@/context/ToastContext';
import { listTasks, updateTaskProgress, updateTaskStatus, addTaskComment, assignTask } from '@/api/projectsTasks';
import { dateInputValue, formatDate, formatWhen, idOf } from '@/api/projectsTasks';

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
  assignedTo?: Array<any>;
  assignedManager?: any;
  assignedHr?: any;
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

type EmployeeTask = TaskRecord & {
  myStatus?: string;
  myProgress?: number;
};

function employeeLabel(emp: any): string {
  const name = emp.fullName || emp.name || emp.employeeId || '—';
  const code = emp.employeeId ? ` (${emp.employeeId})` : '';
  return `${name}${code}`;
}

export function EmployeeTaskListPage() {
  const { data, dispatch } = useApp();
  const { user } = useAuth();
  const { toast } = useSystemToast();
  const navigate = useNavigate();
  const me = user?.employeeId ?? '';

  const [tasks, setTasks] = useState<EmployeeTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [openModal, setOpenModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [editingTask, setEditingTask] = useState<EmployeeTask | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');

  /* --- load tasks --- */
  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listTasks('my', { page: 1, limit: 50 });
      setTasks(res.tasks || []);
    } catch (err) {
      setError(errorText(err));
      toast(errorText(err), 'error');
    } finally {
      setLoading(false);
    }
  }, []);
  /* --------------------------------------- */

  /* --- refresh tasks --- */
  const refreshTasks = useCallback(async () => {
    await loadTasks();
  }, []);
  /* --------------------------------------- */

  /* --- open task detail modal --- */
  const handleOpenDetail = useCallback((taskId: string) => {
    navigate(`/tasks/${taskId}`);
  }, [navigate]);
  /* --------------------------------------- */

  /* --- effect: load on mount --- */
  useEffect(() => {
    loadTasks();
  }, [loadTasks]);
  /* --------------------------------------- */

  /* --- new task --- */
  const handleNewTask = useCallback(() => {
    setNewTaskTitle('');
    setNewTaskDesc('');
    setOpenModal(true);
  }, []);
  /* --------------------------------------- */

  /* --- close modals --- */
  const handleClose = useCallback(() => {
    setOpenModal(false);
    setOpenEditModal(false);
    setEditingTask(null);
  }, []);
  /* --------------------------------------- */

  /* --- render task row --- */
  const renderTaskRow = useCallback((t: EmployeeTask) => (
    <Tr>
      <Td style={{ padding: 8 }}>{t.referenceId || t.title}</Td>
      <Td style={{ padding: 8, fontSize: 12 }}>{employeeLabel(t.assignedTo?.[0]) || '—'}</Td>
      <Td style={{ padding: 8 }}>{t.category || '—'}</Td>
      <Td style={{ padding: 8, fontSize: 12, color: 'var(--muted)' }}>{formatDate(t.dueDate)}</Td>
      <Td style={{ padding: 8 }}>
        <Pill status={t.status} />
      </Td>
      <Td style={{ padding: 8, textAlign: 'right' }}>
        {t.progress}%
      </Td>
      <Td style={{ padding: 8, textAlign: 'right', width: 120 }}>
        <Btn
          size="sm"
          variant="ghost"
          onClick={() => handleOpenDetail(t._id)}
        >
          View
        </Btn>
        {user.role !== 'EMPLOYEE' || t.assignedTo?.some((a: any) => String(a._id || a) === String(me)) ? (
          <Btn
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingTask(t);
              setOpenEditModal(true);
            }}
          >
            Edit
          </Btn>
        ) : null}
      </Td>
    </Tr>
  ), []);
  /* --------------------------------------- */

  /* --- task table --- */
  const taskTable = useMemo(() => {
    if (tasks.length === 0) return null;
    return (
      <Table>
        <Tbody>
          {tasks.map(renderTaskRow)}
        </Tbody>
      </Table>
    );
  }, [tasks]);
  /* --------------------------------------- */

  return (
    <div className="pt-page">
      <div className="pt-header">
        <h2>My Tasks</h2>
        <p>Your assigned tasks — update status and progress</p>
      </div>

      {loading && <div className="pt-state">Loading…</div>}

      {error && (
        <div className="pt-banner pt-banner-error">
          <Icon name="alertTriangle" size={16} /> {error}
        </div>
      )}

      {tasks.length === 0 ? (
        <EmptyState
          icon="clipboardCheck"
          title="No tasks yet"
          sub="Your task list will appear here once you have tasks assigned or created."
        />
      ) : (
        <Table>
          <Thead>
            <Tr>
              <Th style={{ padding: 8 }}>Task</Th>
              <Th style={{ padding: 8 }}>Assignee</Th>
              <Th style={{ padding: 8 }}>Category</Th>
              <Th style={{ padding: 8 }}>Due Date</Th>
              <Th style={{ padding: 8 }}>Status</Th>
              <Th style={{ padding: 8, textAlign: 'right' }}>Progress</Th>
              <Th style={{ padding: 8, textAlign: 'right', width: 120 }}>Actions</Th>
            </Tr>
          </Thead>
          {taskTable}
        </Table>
      )}

      {/* --- New task modal --- */}
      {openModal && (
        <Modal title="New task" onClose={handleClose} large className="task-detail-modal">
          <form style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Title *</label>
              <Input value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} required placeholder="Task title" />
            </div>
            <div className="field">
              <label>Description</label>
              <Input value={newTaskDesc} onChange={(e) => setNewTaskDesc(e.target.value)} placeholder="Task description" rows={3} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Priority</label>
                <Select>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </Select>
              </div>
              <div className="field">
                <label>Due Date</label>
                <Input type="date" />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
              <Btn type="button" className="btn btn-secondary" onClick={handleClose}>Cancel</Btn>
              <Btn type="submit" className="btn btn-primary" disabled={!!openModal}>Create task</Btn>
            </div>
          </form>
        </Modal>
      )}

      {/* --- Edit task modal --- */}
      {openEditModal && editingTask && (
        <Modal title={`Edit Task: ${editingTask.title}`} onClose={handleClose} large className="task-detail-modal">
          <form style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Title *</label>
              <Input value={editingTask.title} onChange={(e) => /* update */} required placeholder="Task title" />
            </div>
            <div className="field">
              <label>Description</label>
              <Input value={editingTask.description || ''} onChange={(e) => /* update */} rows={3} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Priority</label>
                <Select>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </Select>
              </div>
              <div className="field">
                <label>Status</label>
                <Select>
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Review">Review</option>
                  <option value="Completed">Completed</option>
                </Select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
              <Btn type="button" className="btn btn-secondary" onClick={handleClose}>Cancel</Btn>
              <Btn type="submit" className="btn btn-primary">Save changes</Btn>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}