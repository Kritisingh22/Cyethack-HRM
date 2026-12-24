/* ============================================================
   New Task modal — self-declared tasks for employees and
   assigned project/recruitment tasks for managers, HR and admins.
   ============================================================ */
import { useMemo, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import { InfoNote } from '@/components/ui/primitives';
import { useToast } from '@/context/ToastContext';
import {
  createTask,
  employeeLabel,
  errorText,
  idOf,
  type CreateTaskPayload,
  type TaskOptions,
  type TaskPriority,
  type TaskRecord,
  type TaskType,
} from '@/api/projectsTasks';

interface Props {
  options: TaskOptions;
  onClose: () => void;
  onCreated: (task: TaskRecord) => void;
}

const FALLBACK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export function TaskFormModal({ options, onClose, onCreated }: Props) {
  const { toast } = useToast();
  const canAssigned = Boolean(options.capabilities.canCreateAssigned);
  const canSelf = Boolean(options.capabilities.canCreateSelf);
  const privileged = ['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(options.me?.role || '');

  const [taskType, setTaskType] = useState<TaskType>(
    canAssigned ? 'assigned' : 'self_declared',
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [project, setProject] = useState('');
  const [category, setCategory] = useState('General');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [assignedTo, setAssignedTo] = useState<string[]>([]);
  const [assignedManager, setAssignedManager] = useState('');
  const [assignedHr, setAssignedHr] = useState('');
  const [teamLead, setTeamLead] = useState<string | null>(null);
  const [assignmentMode, setAssignmentMode] = useState<'shared' | 'split'>('shared');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [tags, setTags] = useState('');
  const [recruitmentJob, setRecruitmentJob] = useState('');
  const [candidateId, setCandidateId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const priorities = options.priorities?.length ? options.priorities : FALLBACK_PRIORITIES;
  const recruitmentCategorySet = useMemo(
    () => new Set(options.recruitmentCategories || []),
    [options.recruitmentCategories],
  );
  const categoryOptions = useMemo(() => {
    const list = options.categories || [];
    if (!options.capabilities.canViewRecruitment) {
      return list.filter((c) => !recruitmentCategorySet.has(c));
    }
    return list;
  }, [options.categories, options.capabilities.canViewRecruitment, recruitmentCategorySet]);

  const selectedJob = options.recruitmentJobs.find((j) => j.id === recruitmentJob);
  const canUseAssigned = canAssigned;
  const forcedSelf = !canAssigned && canSelf;

  const toggleAssignee = (id: string) => {
    setAssignedTo((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    if (taskType === 'assigned' && !assignedTo.length) {
      setError('Select at least one employee to assign this task to.');
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setError('Due date cannot be earlier than the start date.');
      return;
    }
    let hours: number | undefined;
    if (estimatedHours.trim() !== '') {
      const n = Number(estimatedHours);
      if (!Number.isFinite(n) || n < 0) {
        setError('Estimated hours must be a non-negative number.');
        return;
      }
      hours = n;
    }
    if (candidateId && !recruitmentJob) {
      setError('Select a recruitment job before choosing a candidate.');
      return;
    }

    const payload: CreateTaskPayload = {
      title: title.trim(),
      description: description.trim() || undefined,
      taskType,
      project: project || undefined,
      category: category || undefined,
      priority,
      startDate: startDate || undefined,
      dueDate: dueDate || undefined,
      estimatedHours: hours,
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      recruitment: recruitmentJob || undefined,
      candidateId: candidateId || undefined,
      teamLead: teamLead || undefined,
      assignmentMode: assignmentMode || 'shared',
    };
    if (taskType === 'assigned') {
      payload.assignedTo = assignedTo;
      if (assignedManager) payload.assignedManager = assignedManager;
      if (assignedHr) payload.assignedHr = assignedHr;
    }

    setBusy(true);
    try {
      const res = await createTask(payload);
      toast('Task created', 'success');
      onCreated(res.task);
      onClose();
    } catch (err) {
      const msg = errorText(err);
      setError(msg);
      toast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="New task" onClose={onClose} large className="task-detail-modal">
      <form id="task-create-form" onSubmit={submit}>
        {error ? (
          <div className="pt-banner pt-banner-error" role="alert">
            <Icon name="alertTriangle" size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        {forcedSelf ? (
          <div style={{ marginBottom: 12 }}>
            <InfoNote>
              Self-declared tasks are assigned to you and visible to you, your manager and HR.
            </InfoNote>
          </div>
        ) : null}

        <div className="pt-grid-2">
          {canAssigned && canSelf ? (
            <div className="field">
              <label htmlFor="tf-type">Task type</label>
              <select
                id="tf-type"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as TaskType)}
              >
                <option value="assigned">Assigned task</option>
                <option value="self_declared">Self-declared task (for me)</option>
              </select>
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="tf-project">Project (optional)</label>
            <select id="tf-project" value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">No project</option>
              {(options.projects || []).map((p) => (
                <option key={idOf(p)} value={idOf(p)}>
                  {p.projectId ? `[${p.projectId}] ` : ''}
                  {p.name || idOf(p)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="tf-title">Title</label>
          <input
            id="tf-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to be done?"
            maxLength={200}
            data-autofocus
            required
          />
        </div>
        <div className="field">
          <label htmlFor="tf-desc">Description</label>
          <textarea
            id="tf-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Context, acceptance criteria, links…"
            maxLength={5000}
          />
        </div>

        <div className="pt-grid-3">
          <div className="field">
            <label htmlFor="tf-category">Category</label>
            <select
              id="tf-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {!categoryOptions.includes(category) ? (
                <option value={category}>{category}</option>
              ) : null}
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tf-priority">Priority</label>
            <select
              id="tf-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              {priorities.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tf-est">Estimated hours (optional)</label>
            <input
              id="tf-est"
              type="number"
              min={0}
              step="0.25"
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
            />
          </div>
        </div>

        {taskType === 'assigned' ? (
          <>
            <div className="field">
              <label>Assigned employees</label>
              <div className="pt-check-grid">
                {(options.employees || [])
                  .filter((e) => idOf(e))
                  .map((e) => {
                    const id = idOf(e);
                    return (
                      <label key={id} className="pt-check-item">
                        <input
                          type="checkbox"
                          checked={assignedTo.includes(id)}
                          onChange={() => toggleAssignee(id)}
                        />
                        <span>{employeeLabel(e)}</span>
                      </label>
                    );
                  })}
              </div>
              {options.employees.length === 0 ? (
                <div className="pt-small" style={{ marginTop: 4 }}>
                  No employees are available in your authorised scope.
                </div>
              ) : null}
            </div>
            {privileged && (
              <div className="field">
                <label htmlFor="tf-team-lead">Team Lead (optional)</label>
                <select
                  id="tf-team-lead"
                  value={teamLead || ''}
                  onChange={(e) => setTeamLead(e.target.value || null)}
                >
                  <option value="">No team lead</option>
                  {(options.employees || []).map((e) => {
                    const id = idOf(e);
                    return (
                      <option key={id} value={id}>
                        {employeeLabel(e)}
                      </option>
                    );
                  })}
                </select>
                <small style={{ color: 'var(--muted)' }}>
                  Select a manager who will be responsible for this task.
                </small>
              </div>
            )}
            {privileged && (
              <>
                <div className="field">
                  <label htmlFor="tf-assignment-mode">Assignment mode</label>
                  <select
                    id="tf-assignment-mode"
                    value={assignmentMode}
                    onChange={(e) => setAssignmentMode(e.target.value)}
                  >
                    <option value="shared">Shared — one task, all employees work together</option>
                    <option value="split">Split — each employee gets their own sub-task</option>
                  </select>
                </div>
              </>
            )}
            <div className="pt-grid-2">
              <div className="field">
                <label htmlFor="tf-manager">Assigned manager (optional)</label>
                <select
                  id="tf-manager"
                  value={assignedManager}
                  onChange={(e) => setAssignedManager(e.target.value)}
                >
                  <option value="">Auto (project manager / me)</option>
                  {(options.employees || []).map((e) => (
                    <option key={idOf(e)} value={idOf(e)}>
                      {employeeLabel(e)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="tf-hr">Assigned HR (optional)</label>
                <select
                  id="tf-hr"
                  value={assignedHr}
                  onChange={(e) => setAssignedHr(e.target.value)}
                >
                  <option value="">Auto ({options.me ? personFallback(options.me) : 'HR'})</option>
                  {(options.employees || []).map((e) => (
                    <option key={idOf(e)} value={idOf(e)}>
                      {employeeLabel(e)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        ) : null}

        <div className="pt-grid-2">
          <div className="field">
            <label htmlFor="tf-start">Start date (optional)</label>
            <input
              id="tf-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="tf-due">Due date (optional)</label>
            <input
              id="tf-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>

        {options.capabilities.canViewRecruitment ? (
          <div className="pt-subcard" style={{ marginBottom: 14 }}>
            <div className="pt-card-title">
              <h4>Recruitment link (optional)</h4>
            </div>
            <div className="pt-grid-2">
              <div className="field">
                <label htmlFor="tf-job">Recruitment job</label>
                <select
                  id="tf-job"
                  value={recruitmentJob}
                  onChange={(e) => {
                    const next = e.target.value;
                    setRecruitmentJob(next);
                    setCandidateId('');
                    if (next && category === 'General') setCategory('Recruitment');
                  }}
                >
                  <option value="">Not a recruitment task</option>
                  {(options.recruitmentJobs || []).map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.jobId ? `[${j.jobId}] ` : ''}
                      {j.title}
                      {j.department ? ` · ${j.department}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="tf-candidate">Candidate (optional)</label>
                <select
                  id="tf-candidate"
                  value={candidateId}
                  onChange={(e) => setCandidateId(e.target.value)}
                  disabled={!recruitmentJob}
                >
                  <option value="">No specific candidate</option>
                  {(selectedJob?.candidates || []).map((c) => (
                    <option key={c.id || c.candidateId} value={c.id || c.candidateId}>
                      {c.name}
                      {c.stage ? ` · ${c.stage}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="pt-small">
              Candidate details and candidate documents are only visible to authorised HR, managers
              and administrators.
            </div>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="tf-tags">Tags (comma separated)</label>
          <input
            id="tf-tags"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="backend, sprint-4"
          />
        </div>

        <div className="pt-row-actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || (!canAssigned && !canSelf)}
          >
            {busy ? 'Creating…' : 'Create task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function personFallback(emp: TaskOptions['me']): string {
  if (!emp) return 'HR';
  return emp.fullName || emp.name || emp.email || 'HR';
}
