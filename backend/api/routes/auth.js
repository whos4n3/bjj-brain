const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { User, Technique, Favorite } = require('../../models');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Validation rules
const registerValidation = [
  body('email').isEmail().normalizeEmail(),
  body('username').isLength({ min: 3, max: 30 }).matches(/^[a-zA-Z0-9_]+$/),
  body('password').isLength({ min: 6 }),
  body('firstName').optional().isLength({ min: 1, max: 50 }),
  body('lastName').optional().isLength({ min: 1, max: 50 }),
  body('skillLevel').optional().isIn(['WHITE_BELT', 'BLUE_BELT', 'PURPLE_BELT', 'BROWN_BELT', 'BLACK_BELT']),
  body('bodyType').optional().isIn(['SHORTER', 'AVERAGE', 'TALLER']),
  body('trainingFocus').optional().isIn(['GI_ONLY', 'NOGI_ONLY', 'BOTH'])
];

const loginValidation = [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
];

// Helper function to generate JWT
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

// Register new user
router.post('/register', registerValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const {
      email,
      username,
      password,
      firstName,
      lastName,
      skillLevel = 'WHITE_BELT',
      bodyType = 'AVERAGE',
      trainingFocus = 'BOTH',
      beltRank,
      yearsTraining,
      gymName
    } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        { email },
        { username }
      ]
    });

    if (existingUser) {
      return res.status(400).json({
        error: existingUser.email === email ? 'Email already registered' : 'Username already taken'
      });
    }

    // Hash password
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await User.create({
      email,
      username,
      passwordHash,
      firstName,
      lastName,
      skillLevel,
      bodyType,
      trainingFocus,
      beltRank,
      yearsTraining: yearsTraining ? parseInt(yearsTraining) : null,
      gymName
    });

    // Generate JWT token
    const token = generateToken(user.id);

    res.status(201).json({
      message: 'User registered successfully',
      user,
      token
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Login user
router.post('/login', loginValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { email, password } = req.body;

    // Find user (including password hash for authentication)
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Note: lastLoginAt field not available in current schema

    // Generate JWT token
    const token = generateToken(user.id);

    // Return user data (without password hash)
    const userResponse = user.toJSON();
    delete userResponse.passwordHash;

    res.json({
      message: 'Login successful',
      user: userResponse,
      token
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user profile
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    // Get additional counts
    const [techniqueCount, favoriteCount] = await Promise.all([
      Technique.countDocuments({ submittedById: req.user.id }),
      Favorite.countDocuments({ userId: req.user.id })
    ]);
    
    const userWithCounts = {
      ...user.toJSON(),
      _count: {
        submittedTechniques: techniqueCount,
        userTechniqueFavorites: favoriteCount
      }
    };

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user: userWithCounts });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user profile
router.put('/profile', auth, [
  body('firstName').optional().isLength({ min: 1, max: 50 }),
  body('lastName').optional().isLength({ min: 1, max: 50 }),
  body('skillLevel').optional().isIn(['WHITE_BELT', 'BLUE_BELT', 'PURPLE_BELT', 'BROWN_BELT', 'BLACK_BELT']),
  body('bodyType').optional().isIn(['SHORTER', 'AVERAGE', 'TALLER']),
  body('trainingFocus').optional().isIn(['GI_ONLY', 'NOGI_ONLY', 'BOTH']),
  body('beltRank').optional().isString(),
  body('yearsTraining').optional().isInt({ min: 0 }),
  body('gymName').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const updateData = {};
    const allowedFields = [
      'firstName', 'lastName', 'skillLevel', 'bodyType', 
      'trainingFocus', 'beltRank', 'yearsTraining', 'gymName'
    ];

    // Only include fields that are provided in the request
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      { new: true, runValidators: true }
    );

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Change password
router.put('/change-password', auth, [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 6 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { currentPassword, newPassword } = req.body;

    // Get user with password hash
    const user = await User.findById(req.user.id).select('+passwordHash');

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const saltRounds = 12;
    const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await User.findByIdAndUpdate(req.user.id, { passwordHash: newPasswordHash });

    res.json({ message: 'Password changed successfully' });

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Verify JWT token
router.post('/verify-token', async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: 'Token required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const user = await User.findById(decoded.userId).select(
      'email username role isVerified'
    );

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    res.json({ 
      valid: true,
      user 
    });

  } catch (error) {
    res.status(401).json({ 
      valid: false,
      error: 'Invalid token'
    });
  }
});

module.exports = router;
