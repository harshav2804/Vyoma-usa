const mongoose = require('mongoose');

const SubmissionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    location: { type: String, default: '', trim: true },
    pathway: { type: String, default: 'Free Membership', trim: true },
    message: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Submission', SubmissionSchema);

