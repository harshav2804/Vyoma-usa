const mongoose = require('mongoose');

const matchingClaimSchema = new mongoose.Schema(
  {
    claimCode: { type: String, required: true, unique: true, index: true },
    employeeName: { type: String, required: true, trim: true },
    employeeEmail: { type: String, required: true, trim: true, lowercase: true },
    employeePhone: { type: String, required: true, trim: true },
    employeeAddress: { type: String, required: true, trim: true },
    employerName: { type: String, required: true, trim: true },
    matchingPortal: { type: String, default: 'Corporate Portal / HR', trim: true },
    donationAmount: { type: Number, required: true, min: 1 },
    matchRatio: { type: Number, default: 1, min: 0.5, max: 5 },
    expectedMatchAmount: { type: Number, required: true, min: 1 },
    donationDate: { type: String, default: '', trim: true },
    receiptNumber: { type: String, default: '', trim: true },
    proofUrl: { type: String, default: '', trim: true },
    hrEmail: { type: String, default: '', trim: true, lowercase: true },
    hrName: { type: String, default: '', trim: true },
    confirmToken: { type: String, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: ['SUBMITTED', 'PENDING_HR', 'HR_CONFIRMED', 'HR_DECLINED', 'VYOMA_VERIFIED', 'FUNDS_RECEIVED'],
      default: 'SUBMITTED',
    },
    hrConfirmedBy: { type: String, default: '', trim: true },
    hrTitle: { type: String, default: '', trim: true },
    hrNote: { type: String, default: '', trim: true },
    hrConfirmedAt: { type: Date, default: null },
    hrEmailSent: { type: Boolean, default: false },
    notes: { type: String, default: '', trim: true },
    adminNote: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MatchingClaim', matchingClaimSchema);

