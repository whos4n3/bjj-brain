const mongoose = require('mongoose');
const { createId } = require('@paralleldrive/cuid2');

const transitionSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: () => createId()
  },
  fromTechniqueId: {
    type: String,
    ref: 'Technique',
    required: true
  },
  toTechniqueId: {
    type: String,
    ref: 'Technique',
    required: true
  },
  description: {
    type: String,
    trim: true
  },
  probability: {
    type: Number,
    min: 0,
    max: 100
  }
}, {
  timestamps: true,
  collection: 'transitions'
});

// Indexes
transitionSchema.index({ fromTechniqueId: 1, toTechniqueId: 1 }, { unique: true });
transitionSchema.index({ fromTechniqueId: 1 });
transitionSchema.index({ toTechniqueId: 1 });
transitionSchema.index({ probability: -1 });

// Ensure virtual fields are serialized
transitionSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Transition', transitionSchema);