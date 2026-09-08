const mongoose = require('mongoose');
const { createId } = require('@paralleldrive/cuid2');

const tagSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: () => createId()
  },
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  category: {
    type: String,
    enum: ['POSITION', 'CONCEPT', 'MOVEMENT', 'GRIP', 'SUBMISSION_TYPE'],
    default: 'CONCEPT'
  }
}, {
  timestamps: true,
  collection: 'tags'
});

// Indexes
tagSchema.index({ name: 1 });
tagSchema.index({ category: 1 });

// Ensure virtual fields are serialized
tagSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Tag', tagSchema);