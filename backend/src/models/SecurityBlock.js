const mongoose = require('mongoose');

const BlockedIpSchema = new mongoose.Schema(
  {
    ip: { type: String, required: true, unique: true, trim: true },
    reason: { type: String, default: 'Blocked by Admin' },
    blockedBy: { type: String, default: 'admin' },
    hits: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const SpamLogSchema = new mongoose.Schema(
  {
    ip: { type: String, default: '' },
    path: { type: String, default: '/api/submissions' },
    reason: { type: String, required: true },
    payloadPreview: { type: String, default: '' },
    userAgent: { type: String, default: '' },
  },
  { timestamps: true }
);

const BlockedIp = mongoose.model('BlockedIp', BlockedIpSchema);
const SpamLog = mongoose.model('SpamLog', SpamLogSchema);

module.exports = { BlockedIp, SpamLog };

