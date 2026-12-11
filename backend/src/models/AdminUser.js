const mongoose = require('mongoose');

const AdminUserSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'primary-admin' },
    username: { type: String, required: true, trim: true },
    primaryEmail: { type: String, default: 'support@vyomausa.org', trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    passwordVaultEnc: { type: String, default: '' },
    passwordLoginEnabled: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 1 },
    totpEnabled: { type: Boolean, default: false },
    totpSecret: { type: String, default: '' },
    totpTempSecret: { type: String, default: '' },
    backupCodes: { type: [String], default: [] },
    allowedEmails: { type: [String], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AdminUser', AdminUserSchema);

