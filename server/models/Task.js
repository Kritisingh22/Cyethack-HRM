/* Task — the canonical project / team task record.
 *
 * A Task may be:
 *   - self_declared: created by an employee for their own work, or
 *   - assigned: created by HR / Manager / Admin and assigned to one or more
 *     employees (optionally inside a Project and/or a Hiring recruitment job).
 *
 * Historical changes are never stored inline: every mutation appends an
 * immutable TaskActivity row and every comment appends a TaskComment row.
 * Document attachments are Document rows linked through `task` / `taskUpdate`.
 *
 * `optimisticConcurrency: true` makes concurrent saves contend on __v and fail
 * with a VersionError (mapped to HTTP 409) instead of silently overwriting the
 * newer task state.
 */
'use strict';

const mongoose = require('mongoose');
const Counter = require('./Counter');
const { ROLES } = require('../utils/permissions');

const TASK_STATUSES = ['To Do', 'In Progress', 'On Hold', 'Review', 'Completed', 'Cancelled', 'Awaiting Team Lead'];
const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const TASK_CATEGORIES = [
  'General',
  'Project Delivery',
  'Development',
  'Design',
  'QA & Testing',
  'Documentation',
  'Operations',
  'HR',
  'Recruitment',
  'Resume Screening',
  'Interview Scheduling',
  'Candidate Evaluation',
  'Technical Assessment',
  'Offer Letter Preparation',
  'Onboarding Documentation',
  'Finance',
  'Marketing',
  'Other',
];
const RECRUITMENT_CATEGORIES = [
  'Recruitment',
  'Resume Screening',
  'Interview Scheduling',
  'Candidate Evaluation',
  'Technical Assessment',
  'Offer Letter Preparation',
  'Onboarding Documentation',
];

const recruitmentCandidateSchema = new mongoose.Schema(
  {
    candidateId: { type: mongoose.Schema.Types.ObjectId },
    name: { type: String, trim: true, maxlength: 200 },
    email: { type: String, trim: true, lowercase: true, maxlength: 200 },
    stage: { type: String, trim: true, maxlength: 60 },
  },
  { _id: false },
);

const taskSchema = new mongoose.Schema(
  {
    /** Human reference (TSK-YYYY-NNNNNN), minted atomically from Counter. */
    referenceId: { type: String, unique: true, sparse: true, trim: true, index: true },

    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },

    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', index: true },
    category: { type: String, enum: TASK_CATEGORIES, default: 'General', index: true },

    taskType: { type: String, enum: ['self_declared', 'assigned'], default: 'assigned', index: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    creatorRole: { type: String, enum: ROLES, required: true },
    creatorEmployee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', index: true },

    assignedTo: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
      default: [],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'At least one employee must be assigned to a task.',
      },
    },
    assignedManager: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', index: true },
    assignedHr: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', index: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    assignedByRole: { type: String, enum: ROLES },

    teamLead: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', index: true },
    assignmentMode: { type: String, enum: ['shared', 'split'], default: 'shared' },
    parentTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', index: true },
    assignedByLead: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    leadAssignedAt: { type: Date },

    /* Per-employee progress for shared tasks (only used when assignmentMode === 'shared') */
    assignees: {
      type: [
        {
          employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
          status: { type: String, enum: TASK_STATUSES, default: 'To Do' },
          progress: { type: Number, min: 0, max: 100, default: 0 },
          updatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },

    priority: { type: String, enum: TASK_PRIORITIES, default: 'Medium', index: true },
    status: { type: String, enum: TASK_STATUSES, default: 'To Do', index: true },
    startDate: { type: Date },
    dueDate: { type: Date, index: true },
    completedAt: { type: Date },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    estimatedHours: { type: Number, min: 0, max: 10000 },
    actualHours: { type: Number, min: 0, max: 10000 },
    tags: [{ type: String, trim: true, maxlength: 50 }],

    /** Optional recruitment linkage (job opening + candidate snapshot). */
    recruitment: { type: mongoose.Schema.Types.ObjectId, ref: 'Hiring', index: true },
    recruitmentCandidate: { type: recruitmentCandidateSchema, default: undefined },

    /** Employee deadline proposal workflow for assigned tasks. */
    proposedDueDate: { type: Date },
    proposedDueDateNote: { type: String, trim: true, maxlength: 1000 },
    proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    proposedAt: { type: Date },
    deadlineProposalStatus: {
      type: String,
      enum: ['none', 'pending', 'accepted', 'rejected'],
      default: 'none',
    },

    lastActivityAt: { type: Date, default: Date.now, index: true },

    deletedAt: { type: Date, index: true },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);

taskSchema.index({ project: 1, status: 1, deletedAt: 1 });
taskSchema.index({ assignedTo: 1, status: 1, deletedAt: 1 });
taskSchema.index({ createdBy: 1, taskType: 1, deletedAt: 1 });
taskSchema.index({ dueDate: 1, status: 1, deletedAt: 1 });
taskSchema.index({ recruitment: 1, status: 1, deletedAt: 1 });
taskSchema.index({ priority: 1, status: 1 });
taskSchema.index({ title: 'text', description: 'text', referenceId: 'text' });

/* Normalise duplicate assignees and validate date ordering before validation. */
taskSchema.pre('validate', function normalizeTask(next) {
  try {
    if (Array.isArray(this.assignedTo)) {
      const seen = new Set();
      this.assignedTo = this.assignedTo.filter((id) => {
        const key = String(id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    if (this.startDate && this.dueDate && new Date(this.dueDate) < new Date(this.startDate)) {
      this.invalidate('dueDate', 'Due date cannot be earlier than the start date.');
    }
    if (this.proposedDueDate && this.startDate && new Date(this.proposedDueDate) < new Date(this.startDate)) {
      this.invalidate('proposedDueDate', 'Proposed due date cannot be earlier than the start date.');
    }
    next();
  } catch (err) {
    next(err);
  }
});

/* Mint the public reference (TSK-YYYY-000001) on first save. */
taskSchema.pre('save', async function mintTaskReference(next) {
  if (!this.isNew || this.referenceId) return next();
  try {
    const year = new Date().getFullYear();
    const counter = await Counter.findOneAndUpdate(
      { _id: `task-ref:${year}` },
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    const seq = Number(counter && counter.seq) || 1;
    this.referenceId = `TSK-${year}-${String(seq).padStart(6, '0')}`;
  } catch (err) {
    return next(err);
  }
  next();
});

const Task = mongoose.model('Task', taskSchema);
Task.TASK_STATUSES = TASK_STATUSES;
Task.TASK_PRIORITIES = TASK_PRIORITIES;
Task.TASK_CATEGORIES = TASK_CATEGORIES;
Task.RECRUITMENT_CATEGORIES = RECRUITMENT_CATEGORIES;

module.exports = Task;
