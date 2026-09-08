const mongoose = require('mongoose');
const { createId } = require('@paralleldrive/cuid2');

const techniqueStepSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: () => createId()
  },
  stepNumber: {
    type: Number,
    required: true
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  keyPoints: [{
    type: String,
    trim: true
  }],
  commonMistakes: [{
    type: String,
    trim: true
  }],
  imageUrl: {
    type: String,
    trim: true
  }
}, { _id: true });

const techniqueSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: () => createId()
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2000
  },
  difficulty: {
    type: String,
    enum: ['FUNDAMENTAL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'],
    default: 'BEGINNER'
  },
  position: {
    type: String,
    enum: [
      'STANDING', 'CLINCH', 'TAKEDOWN', 'CLOSED_GUARD', 'OPEN_GUARD',
      'HALF_GUARD', 'BUTTERFLY_GUARD', 'DE_LA_RIVA', 'SPIDER_GUARD',
      'RUBBER_GUARD', 'SIDE_CONTROL', 'MOUNT', 'BACK_CONTROL',
      'KNEE_ON_BELLY', 'NORTH_SOUTH', 'TURTLE', 'SCRAMBLE',
      'GUARD_PASS', 'SWEEP', 'ESCAPE', 'SUBMISSION', 'COUNTER'
    ],
    required: true
  },
  trainingType: {
    type: String,
    enum: ['GI_ONLY', 'NOGI_ONLY', 'BOTH'],
    default: 'BOTH'
  },
  bodyTypes: [{
    type: String,
    enum: ['SHORTER', 'AVERAGE', 'TALLER']
  }],
  videoUrl: {
    type: String,
    trim: true
  },
  thumbnailUrl: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['PENDING_REVIEW', 'APPROVED', 'REJECTED'],
    default: 'APPROVED'
  },
  viewCount: {
    type: Number,
    default: 0,
    min: 0
  },
  favoriteCount: {
    type: Number,
    default: 0,
    min: 0
  },
  successRate: {
    type: Number,
    min: 0,
    max: 100
  },
  submittedById: {
    type: String,
    ref: 'User',
    required: true
  },
  steps: [techniqueStepSchema],
  tags: [{
    type: String,
    ref: 'Tag'
  }]
}, {
  timestamps: true,
  collection: 'techniques'
});

// Indexes
techniqueSchema.index({ name: 'text', description: 'text' });
techniqueSchema.index({ difficulty: 1 });
techniqueSchema.index({ position: 1 });
techniqueSchema.index({ trainingType: 1 });
techniqueSchema.index({ status: 1 });
techniqueSchema.index({ submittedById: 1 });
techniqueSchema.index({ favoriteCount: -1 });
techniqueSchema.index({ viewCount: -1 });
techniqueSchema.index({ createdAt: -1 });

// Virtual for step count
techniqueSchema.virtual('stepCount').get(function() {
  return this.steps ? this.steps.length : 0;
});

// Ensure virtual fields are serialized
techniqueSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Technique', techniqueSchema);