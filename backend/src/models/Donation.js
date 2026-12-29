const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true, index: true },
    donorName: { type: String, required: true, trim: true },
    donorEmail: { type: String, required: true, trim: true, lowercase: true },
    donorPhone: { type: String, default: '', trim: true },
    donorAddress: { type: String, default: '', trim: true },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'USD', uppercase: true },
    frequency: { type: String, default: 'one-time' },
    provider: { type: String, default: 'paypal' },
    paypalOrderId: { type: String, default: '', index: true },
    paypalCaptureId: { type: String, default: '' },
    payerId: { type: String, default: '' },
    zelleReference: { type: String, default: '', trim: true },
    zelleDate: { type: String, default: '', trim: true },
    zelleSender: { type: String, default: '', trim: true },
    proofUrl: { type: String, default: '', trim: true },
    verifiedBy: { type: String, default: '', trim: true },
    verifiedAt: { type: Date, default: null },
    status: { type: String, default: 'COMPLETED' },
    note: { type: String, default: '', trim: true },
    emailSent: { type: Boolean, default: false },
    emailError: { type: String, default: '' },
    statusReason: { type: String, default: '', trim: true }, // why a gift was rejected or did not go through
    noticeSent: { type: Boolean, default: false }, // donor was emailed about that
  },
  { timestamps: true }
);

module.exports = mongoose.model('Donation', donationSchema);

