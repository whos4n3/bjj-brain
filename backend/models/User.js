const mongoose = require('mongoose');
const { createId } = require('@paralleldrive/cuid2');

const userSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: () => createId()
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  username: {
    type: String,
    unique: true,
    sparse: true,
    trim: true
  },
  passwordHash: {
    type: String,
    required: true,
    select: false // Don't include password hash by default
  },
  firstName: {
    type: String,
    trim: true
  },
  lastName: {
    type: String,
    trim: true
  },
  skillLevel: {
    type: String,
    enum: ['WHITE_BELT', 'BLUE_BELT', 'PURPLE_BELT', 'BROWN_BELT', 'BLACK_BELT'],
    default: 'WHITE_BELT'
  },
  bodyType: {
    type: String,
    enum: ['SHORTER', 'AVERAGE', 'TALLER'],
    default: 'AVERAGE'
  },
  trainingFocus: {
    type: String,
    enum: ['GI_ONLY', 'NOGI_ONLY', 'BOTH'],
    default: 'BOTH'
  },
  role: {
    type: String,
    enum: ['USER', 'MODERATOR', 'ADMIN'],
    default: 'USER'
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  beltRank: {
    type: String
  },
  yearsTraining: {
    type: Number,
    min: 0
  },
  gymName: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  collection: 'users'
});

// Indexes
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ role: 1 });

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName || ''} ${this.lastName || ''}`.trim();
});

// Ensure virtual fields are serialized
userSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash; // Never return password hash
    return ret;
  }
});

module.exports = mongoose.model('User', userSchema);