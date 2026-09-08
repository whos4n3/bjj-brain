const mongoose = require('mongoose');
const { createId } = require('@paralleldrive/cuid2');

const favoriteSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: () => createId()
  },
  userId: {
    type: String,
    ref: 'User',
    required: true
  },
  techniqueId: {
    type: String,
    ref: 'Technique',
    required: true
  },
  notes: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  collection: 'favorites'
});

// Indexes
favoriteSchema.index({ userId: 1, techniqueId: 1 }, { unique: true });
favoriteSchema.index({ userId: 1 });
favoriteSchema.index({ techniqueId: 1 });
favoriteSchema.index({ createdAt: -1 });

// Ensure virtual fields are serialized
favoriteSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Favorite', favoriteSchema);