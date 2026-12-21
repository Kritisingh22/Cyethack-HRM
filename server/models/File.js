/* File — metadata for a generic private file stored in Cloudflare R2.
 *
 * Bytes live in the configured private R2 bucket; MongoDB only stores this
 * record. `key` is the R2 object key (storage-internal, selected explicitly by
 * the server) and is stripped from JSON responses by the toJSON transform.
 * Public API fields: originalName, type, size, uploadedBy, createdAt.
 */
'use strict';

const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    type: { type: String, required: true, trim: true, maxlength: 127 },
    size: { type: Number, required: true, min: 0 },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.key;
        delete ret.__v;
        delete ret.updatedAt;
        return ret;
      },
    },
  },
);

fileSchema.index({ uploadedBy: 1, createdAt: -1 });

module.exports = mongoose.model('File', fileSchema);
