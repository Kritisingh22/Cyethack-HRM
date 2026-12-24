/* Project — a project with its members, delivery metadata and legacy embedded tasks.
 *
 * Legacy `tasks` remain for backwards compatibility with the old project board
 * API. New project task management stores every task in the dedicated Task
 * collection and links it through Task.project.
 */
'use strict';

const mongoose = require('mongoose');
const Counter = require('./Counter');
const { ROLES } = require('../utils/permissions');

const legacyTaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    status: { type: String, enum: ['To Do', 'In Progress', 'Done'], default: 'To Do' },
    due: { type: Date },
  },
  { _id: true, timestamps: true },
);

const PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled'];
const PROJECT_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const PROJECT_CATEGORIES = [
  'Software Development',
  'Design',
  'Operations',
  'HR',
  'Recruitment',
  'Marketing',
  'Finance',
  'Research',
  'Internal',
  'Other',
];

const projectSchema = new mongoose.Schema(
  {
    /** Human reference (PRJ-YYYY-0001); supplied legacy IDs such as PRJ-001 work. */
    projectId: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    client: { type: String, trim: true, maxlength: 200 },
    department: { type: String, trim: true, maxlength: 200 },
    category: { type: String, enum: PROJECT_CATEGORIES, default: 'Other', index: true },
    priority: { type: String, enum: PROJECT_PRIORITIES, default: 'Medium', index: true },
    status: { type: String, enum: PROJECT_STATUSES, default: 'Planning', index: true },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', index: true },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
    startDate: { type: Date },
    endDate: { type: Date, index: true },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    tags: [{ type: String, trim: true, maxlength: 50 }],

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    createdByRole: { type: String, enum: ROLES },

    /** Legacy embedded tasks retained for the old API/UI compatibility. */
    tasks: { type: [legacyTaskSchema], default: [] },

    deletedAt: { type: Date, index: true },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);

projectSchema.index({ manager: 1, status: 1, deletedAt: 1 });
projectSchema.index({ members: 1, status: 1, deletedAt: 1 });
projectSchema.index({ status: 1, endDate: 1 });
projectSchema.index({ createdBy: 1, createdAt: -1 });

projectSchema.pre('validate', async function prepareProject() {
  if (Array.isArray(this.members)) {
    const seen = new Set();
    this.members = this.members.filter((id) => {
      const key = String(id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (this.startDate && this.endDate && new Date(this.endDate) < new Date(this.startDate)) {
    this.invalidate('endDate', 'End date cannot be earlier than the start date.');
  }
  if (!this.projectId) {
    const year = new Date().getFullYear();
    const counter = await Counter.findOneAndUpdate(
      { _id: `project-ref:${year}` },
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    const seq = Number(counter && counter.seq) || 1;
    this.projectId = `PRJ-${year}-${String(seq).padStart(4, '0')}`;
  }
});

const Project = mongoose.model('Project', projectSchema);
Project.PROJECT_STATUSES = PROJECT_STATUSES;
Project.PROJECT_PRIORITIES = PROJECT_PRIORITIES;
Project.PROJECT_CATEGORIES = PROJECT_CATEGORIES;

module.exports = Project;
