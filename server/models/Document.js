/* Document — the single document register for the portal.
 *
 * Replaces the old Document + EmployeeDocument split: every upload (company
 * resource, employee personal document, payslip archive) is one document row
 * with a `scope` ('personal' | 'company' | 'hr_only') and an optional `employee`
 * subject. Access is controlled by `visibility` + the owning employee + scope
 * (enforced in the controller). The bytes live in the configured object-storage
 * provider (local disk / Google Drive / Cloudflare R2); only metadata + the
 * storage key are kept here. Storage internals (storageKey, r2Key,
 * driveFileId, checksum) are stripped from every JSON response by the toJSON
 * transform.
 *
 * referenceId is the public handle (DOC-YYYY-000001, minted from the Counter
 * model on upload) — clients download by reference instead of by Mongo id:
 *   GET /api/documents/reference/:referenceId/download
 */
const mongoose = require('mongoose');
const Counter = require('./Counter');
const { ROLES } = require('../utils/permissions');

const CONTEXTUAL_SCOPES = ['project', 'task', 'recruitment'];
const CONTEXTUAL_CATEGORIES = [
  'Project Document',
  'Task Document',
  'Task Deliverable',
  'Task Progress Update',
  'Recruitment Document',
  'Candidate Document',
];

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    /** Public reference (DOC-YYYY-NNNNNN), unique across all documents. */
    referenceId: { type: String, unique: true, sparse: true },
    category: {
      type: String,
      trim: true,
      enum: [
        'Policy',
        'Contract',
        'Payslip',
        'payslip',
        'ID Proof',
        'Certificate',
        'Personal Document',
        'personal',
        'Company Document',
        'HR Manual',
        'hr_manual',
        'Circular Document',
        'onsite_manual',
        'Other',
        'id_proof',
        'contract',
        'certificate',
        'other',
        // Company-resource folder ids used by the frontend uploader.
        'hr-manual',
        'hr-policies',
        'on-site-manual',
        'on-site-policies',
        'code-of-conduct',
        'employee-guidelines',
        'company-circulars',
        'company-forms',
        ...CONTEXTUAL_CATEGORIES,
      ],
      default: 'Other',
      index: true,
    },
    /** Whose document this is (null ⇒ company-wide). */
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', index: true },
    /** The employee this document is about (personal documents / payslips). */
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', index: true },
    type: { type: String, trim: true, maxlength: 100 }, // e.g. 'Aadhaar', 'Offer Letter'
    visibility: { type: String, enum: ['private', 'hr', 'all'], default: 'private', index: true },
    /** Scope: personal (subject's own), company (company-wide), hr_only (HR only),
     *  or contextual scopes owned by a project / task / recruitment record. */
    scope: {
      type: String,
      enum: ['personal', 'company', 'hr_only', ...CONTEXTUAL_SCOPES],
      index: true,
    },
    // stored-file details (never the raw path exposed to clients)
    storageKey: { type: String, required: true }, // provider key (object-storage key)
    originalName: { type: String, required: true, maxlength: 255 },
    mimeType: { type: String, maxlength: 100 },
    /** Lower-case file extension without the dot (pdf, docx, jpg …). */
    fileExtension: { type: String, maxlength: 16, lowercase: true },
    /** Bucket the object lives in (R2 only) — internal bookkeeping. */
    bucketName: { type: String, maxlength: 128 },
    size: { type: Number, min: 0 },
    description: { type: String, trim: true, maxlength: 1000 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    uploaderRole: { type: String }, // role snapshot at upload time

    // ---- object storage bookkeeping (bytes live in the provider, never here) ----
    storageProvider: {
      type: String,
      enum: ['local', 'google-drive', 'cloudflare-r2'],
      default: 'cloudflare-r2',
    },
    r2Key: { type: String }, // R2 object key (redundant with storageKey for clarity)
    driveFileId: { type: String }, // Google Drive file ID (legacy, internal only)
    driveFolderId: { type: String },
    checksum: { type: String }, // sha256 of the bytes
    uploadStatus: { type: String, enum: ['active', 'missing', 'deleted'], default: 'active', index: true },
    deletedAt: { type: Date },
    retention: { type: String, enum: ['standard', 'retain'], default: 'standard' },

    // ---- verification workflow (HR) ----
    verified: { type: Boolean, default: false },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },

    // ---- payroll / entity linkage (payslip archives, etc.) ----
    relatedModel: { type: String }, // e.g. 'Payroll' / 'Project' / 'Task' / 'Recruitment'
    relatedId: { type: mongoose.Schema.Types.ObjectId },

    // ---- project / task / recruitment document linkage ----
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', index: true },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', index: true },
    taskUpdate: { type: mongoose.Schema.Types.ObjectId, ref: 'TaskActivity' },
    recruitment: { type: mongoose.Schema.Types.ObjectId, ref: 'Hiring', index: true },
    recruitmentCandidateId: { type: mongoose.Schema.Types.ObjectId },
    recruitmentCandidateName: { type: String, trim: true, maxlength: 200 },

    /** Explicit extra access grants for contextual documents. Base access is
     *  derived from the linked project/task/recruitment scope; these entries
     *  grant access to additional users/employees/roles (e.g. an employee
     *  explicitly authorised to view a candidate document). */
    accessPermissions: {
      roles: [{ type: String, enum: ROLES }],
      users: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      employees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        // Public field aliases (kept in sync with the canonical internal names).
        // Storage internals are still stripped below — clients never see keys.
        const contextual = CONTEXTUAL_SCOPES.includes(ret.scope);
        ret.documentName = ret.title;
        ret.documentCategory = ret.category;
        if (contextual) {
          // For contextual documents `owner` is an internal dedupe-context id,
          // never an employee subject. Keep it out of the employee-facing field.
          ret.contextOwner = ret.owner || null;
          ret.employeeId = ret.employee
            ? (ret.employee._id ? String(ret.employee._id) : ret.employee)
            : null;
          delete ret.owner;
        } else {
          ret.employeeId =
            ret.employee && ret.employee._id
              ? String(ret.employee._id)
              : ret.employee || ret.owner || null;
        }
        ret.uploadDate = ret.createdAt;
        if (!ret.fileExtension && ret.originalName) {
          const ext = String(ret.originalName).split('.').pop();
          if (ext && ext !== ret.originalName) ret.fileExtension = ext.toLowerCase();
        }
        ret.status = ret.uploadStatus || 'active';
        ret.isDeleted = ret.uploadStatus === 'deleted';
        // Legacy workspace aliases.
        ret.isVerified = Boolean(ret.verified);
        ret.fileSize = ret.size;

        delete ret.storageKey;
        delete ret.r2Key;
        delete ret.driveFileId;
        delete ret.driveFolderId;
        delete ret.checksum;
        delete ret.bucketName;
        return ret;
      },
    },
  }
);

documentSchema.index({ uploadStatus: 1, createdAt: -1 });
documentSchema.index({ r2Key: 1 }, { sparse: true });
documentSchema.index({ driveFileId: 1 }, { sparse: true });
documentSchema.index({ employee: 1, createdAt: -1 });
documentSchema.index({ employee: 1, category: 1 });
documentSchema.index({ relatedModel: 1, relatedId: 1 }, { sparse: true });
documentSchema.index({ project: 1, uploadStatus: 1, createdAt: -1 }, { sparse: true });
documentSchema.index({ task: 1, uploadStatus: 1, createdAt: -1 }, { sparse: true });
documentSchema.index({ recruitment: 1, uploadStatus: 1, createdAt: -1 }, { sparse: true });
documentSchema.index({ taskUpdate: 1 }, { sparse: true });
// One active archive per generated payroll record; concurrent downloads must
// not mint two active payslip archive records for the same payroll entry.
documentSchema.index(
  { relatedModel: 1, relatedId: 1 },
  {
    unique: true,
    partialFilterExpression: { relatedModel: 'Payroll', uploadStatus: 'active' },
    name: 'uniq_active_payroll_archive',
  },
);
// Concurrent duplicate uploads race past the application-level lookup; this
// partial unique index makes exact duplicate protection atomic. Records that
// are archived/deleted (or flagged missing) are excluded so a subject may
// re-file the same bytes later.
documentSchema.index(
  { owner: 1, category: 1, checksum: 1 },
  {
    unique: true,
    partialFilterExpression: { uploadStatus: 'active' },
    name: 'uniq_active_owner_category_checksum',
  },
);

/** Mint the public reference (DOC-YYYY-000001) before save when missing. */
documentSchema.pre('save', async function (next) {
  if (!this.isNew || this.referenceId) return next();
  try {
    const year = new Date().getFullYear();
    const counter = await Counter.findOneAndUpdate(
      { _id: `doc-ref:${year}` },
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    const seq = Number(counter && counter.seq) || 1;
    this.referenceId = `DOC-${year}-${String(seq).padStart(6, '0')}`;
  } catch (e) {
    return next(e);
  }
  next();
});

const Document = mongoose.model('Document', documentSchema);
Document.CONTEXTUAL_SCOPES = CONTEXTUAL_SCOPES;
Document.CONTEXTUAL_CATEGORIES = CONTEXTUAL_CATEGORIES;

module.exports = Document;
