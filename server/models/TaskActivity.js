/* TaskActivity — append-only chronological history for every task mutation.
 *
 * Rows are created once and never updated or deleted through the API. Each row
 * snapshots the updater, role, previous/new status, progress, update
 * description, comment text and any attached document references.
 */
'use strict';

const mongoose = require('mongoose');
const { ROLES } = require('../utils/permissions');
const Task = require('./Task');

const taskActivitySchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', index: true },

    type: {
      type: String,
      required: true,
      enum: [
        'created',
        'updated',
        'status_changed',
        'progress_updated',
        'assigned',
        'comment_added',
        'document_added',
        'document_removed',
        'deadline_proposed',
        'deadline_approved',
        'deadline_rejected',
        'deleted',
      ],
      index: true,
    },

    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedByRole: { type: String, enum: ROLES, required: true },
    actorName: { type: String, trim: true, maxlength: 200 },

    previousStatus: { type: String, enum: [...Task.TASK_STATUSES, null], default: null },
    newStatus: { type: String, enum: [...Task.TASK_STATUSES, null], default: null },
    previousProgress: { type: Number, min: 0, max: 100 },
    progress: { type: Number, min: 0, max: 100 },

    updateDescription: { type: String, trim: true, maxlength: 5000 },
    comments: { type: String, trim: true, maxlength: 5000 },
    commentId: { type: mongoose.Schema.Types.ObjectId, ref: 'TaskComment' },
    attachedDocuments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],

    metadata: { type: mongoose.Schema.Types.Mixed },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false, versionKey: false },
);

taskActivitySchema.index({ task: 1, createdAt: 1 });
taskActivitySchema.index({ project: 1, createdAt: -1 });
taskActivitySchema.index({ updatedBy: 1, createdAt: -1 });

module.exports = mongoose.model('TaskActivity', taskActivitySchema);
