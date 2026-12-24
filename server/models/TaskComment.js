/* TaskComment — an append-only comment/feedback entry on a task.
 *
 * Comments are also mirrored into TaskActivity (type 'comment_added') so the
 * unified task timeline shows every event in chronological order.
 */
'use strict';

const mongoose = require('mongoose');
const { ROLES } = require('../utils/permissions');

const taskCommentSchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorRole: { type: String, enum: ROLES, required: true },
    authorName: { type: String, trim: true, maxlength: 200 },
    comment: { type: String, required: true, trim: true, maxlength: 5000 },
    attachedDocuments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false, versionKey: false },
);

taskCommentSchema.index({ task: 1, createdAt: 1 });

module.exports = mongoose.model('TaskComment', taskCommentSchema);
