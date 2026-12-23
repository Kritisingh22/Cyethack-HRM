'use strict';
const mongoose = require('mongoose');
const { ROLES } = require('../utils/permissions');

const leaveSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    applicantRole: { type: String, enum: ROLES },
    type: { type: String, enum: ['Casual Leave', 'Sick Leave', 'Earned Leave', 'Unpaid Leave'], required: true, index: true },
    from: { type: Date, required: true },
    to: { type: Date, required: true },
    days: { type: Number, required: true, min: 0.5 },
    halfDay: { type: Boolean, default: false },
    reason: { type: String, trim: true },
    emergencyContact: { type: String, trim: true, maxlength: 100 },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'], default: 'Pending', index: true },
    approvalAuthority: { type: String, enum: ['Manager', 'HR', 'Admin', 'Self'], default: 'Manager', index: true },
    /** The one individual selected to approve this request (null only on legacy rows). */
    assignedApprover: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    /** Snapshot of the selected approver's actual account role at assignment time. */
    assignedApproverRole: { type: String, enum: ROLES },
    managerNote: { type: String, trim: true },
    decisionNote: { type: String, trim: true },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedByRole: { type: String, enum: ROLES },
    decidedAt: { type: Date },
    selfApproved: { type: Boolean, default: false, index: true },
    appliedOn: { type: Date, default: Date.now },

    // ---- optional leave attachment bookkeeping (bytes live in object storage) ----
    attachmentFileKey: { type: String },
    attachmentOriginalName: { type: String, trim: true, maxlength: 255 },
    attachmentMimeType: { type: String, maxlength: 100 },
    attachmentSize: { type: Number, min: 0 },
    attachmentStorageProvider: { type: String, enum: ['local', 'google-drive', 'cloudflare-r2'], default: 'local' },
    attachmentDriveFileId: { type: String },
    attachmentChecksum: { type: String },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        // Convenience aliases for clients/tests without duplicating stored fields.
        const approver = ret.assignedApprover;
        ret.selectedApproverId = approver && approver._id
          ? String(approver._id)
          : approver
            ? String(approver)
            : null;
        ret.selectedApproverRole = ret.assignedApproverRole || (approver && approver.role) || null;
        const applicant = ret.employee;
        ret.applicantId = applicant && applicant._id ? String(applicant._id) : applicant ? String(applicant) : null;

        const decider = ret.decidedBy;
        const deciderId = decider && decider._id ? String(decider._id) : decider ? String(decider) : null;
        if (ret.status === 'Approved') {
          ret.approvedBy = deciderId;
          ret.approvedAt = ret.decidedAt || null;
          ret.approvalRemarks = ret.decisionNote || '';
        } else if (ret.status === 'Rejected') {
          ret.rejectedBy = deciderId;
          ret.rejectedAt = ret.decidedAt || null;
          ret.rejectionRemarks = ret.decisionNote || '';
        }

        ret.attachment = ret.attachmentOriginalName
          ? {
              name: ret.attachmentOriginalName,
              mimeType: ret.attachmentMimeType || '',
              size: Number(ret.attachmentSize || 0),
            }
          : null;

        // Storage internals are never exposed.
        delete ret.attachmentFileKey;
        delete ret.attachmentStorageProvider;
        delete ret.attachmentDriveFileId;
        delete ret.attachmentChecksum;
        return ret;
      },
    },
  },
);

leaveSchema.index({ employee: 1, status: 1 });
leaveSchema.index({ employee: 1, from: 1, to: 1 });
leaveSchema.index({ from: 1, to: 1 });
leaveSchema.index({ assignedApprover: 1, status: 1 });

module.exports = mongoose.model('Leave', leaveSchema);
