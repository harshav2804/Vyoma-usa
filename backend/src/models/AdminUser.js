const mongoose = require('mongoose');

const AdminUserSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'primary-admin' },
    username: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AdminUser', AdminUserSchema);

