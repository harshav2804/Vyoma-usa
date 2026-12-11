const mongoose = require('mongoose');

const SiteVisitSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true, index: true },
    path: { type: String, required: true, default: '/', index: true },
    dateKey: { type: String, required: true, index: true }, // YYYY-MM-DD (UTC)
    ip: { type: String, default: '' },
    referrer: { type: String, default: '' },
    userAgent: { type: String, default: '' },
  },
  { timestamps: true }
);

SiteVisitSchema.index({ dateKey: 1, visitorId: 1 });

module.exports = mongoose.model('SiteVisit', SiteVisitSchema);

