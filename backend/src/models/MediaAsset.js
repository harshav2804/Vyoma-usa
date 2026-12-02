const mongoose = require('mongoose');

const MediaAssetSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MediaAsset', MediaAssetSchema);

