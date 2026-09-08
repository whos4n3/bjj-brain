const express = require('express');
const { body, query, validationResult } = require('express-validator');
const { Technique, User, Tag, Favorite, Transition } = require('../../models');
const { auth, requireRole, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Validation rules
const createTechniqueValidation = [
  body('name').isLength({ min: 1, max: 200 }).trim(),
  body('description').isLength({ min: 10, max: 2000 }).trim(),
  body('difficulty').isIn(['FUNDAMENTAL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT']),
  body('position').isIn([
    'STANDING', 'CLINCH', 'TAKEDOWN', 'CLOSED_GUARD', 'OPEN_GUARD', 
    'HALF_GUARD', 'BUTTERFLY_GUARD', 'DE_LA_RIVA', 'SPIDER_GUARD', 
    'RUBBER_GUARD', 'SIDE_CONTROL', 'MOUNT', 'BACK_CONTROL', 
    'KNEE_ON_BELLY', 'NORTH_SOUTH', 'TURTLE', 'SCRAMBLE', 
    'GUARD_PASS', 'SWEEP', 'ESCAPE', 'SUBMISSION', 'COUNTER'
  ]),
  body('trainingType').isIn(['GI_ONLY', 'NOGI_ONLY', 'BOTH']),
  body('bodyTypes').isArray().custom((value) => {
    return value.every(type => ['SHORTER', 'AVERAGE', 'TALLER'].includes(type));
  }),
  body('steps').isArray().isLength({ min: 1, max: 20 }),
  body('steps.*.description').isLength({ min: 1, max: 500 }),
  body('steps.*.keyPoints').optional().isArray(),
  body('steps.*.commonMistakes').optional().isArray()
];

// Get all techniques with filtering and pagination
router.get('/', optionalAuth, [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('difficulty').optional().isIn(['FUNDAMENTAL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT']),
  query('position').optional().isString(),
  query('trainingType').optional().isIn(['GI_ONLY', 'NOGI_ONLY', 'BOTH']),
  query('bodyType').optional().isIn(['SHORTER', 'AVERAGE', 'TALLER']),
  query('search').optional().isLength({ min: 1, max: 100 }),
  query('sortBy').optional().isIn(['name', 'difficulty', 'successRate', 'viewCount', 'createdAt']),
  query('sortOrder').optional().isIn(['asc', 'desc'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    // Build MongoDB query
    const match = {
      status: 'APPROVED' // Only show approved techniques
    };

    if (req.query.difficulty) {
      match.difficulty = req.query.difficulty;
    }

    if (req.query.position) {
      match.position = req.query.position;
    }

    if (req.query.trainingType) {
      match.trainingType = req.query.trainingType;
    }

    if (req.query.bodyType) {
      match.bodyTypes = { $in: [req.query.bodyType] };
    }

    if (req.query.search) {
      match.$text = { $search: req.query.search };
    }

    // Build sort
    const sortBy = req.query.sortBy || 'name';
    const sortOrder = req.query.sortOrder === 'desc' ? -1 : 1;
    const sort = { [sortBy]: sortOrder };

    // Get techniques with pagination
    const [techniques, totalCount] = await Promise.all([
      Technique.find(match)
        .populate('submittedById', 'username skillLevel')
        .populate('tags')
        .sort(sort)
        .skip(offset)
        .limit(limit)
        .lean(),
      Technique.countDocuments(match)
    ]);

    // Add user-specific data if authenticated
    if (req.user) {
      const userFavorites = await Favorite.find({
        userId: req.user.id,
        techniqueId: { $in: techniques.map(t => t._id) }
      }).select('techniqueId').lean();
      
      const favoriteIds = new Set(userFavorites.map(f => f.techniqueId.toString()));
      
      techniques.forEach(technique => {
        technique.isFavorited = favoriteIds.has(technique._id.toString());
        
        // Calculate recommendation score
        let recommendationScore = 0;
        
        // Body type match
        if (technique.bodyTypes.includes(req.user.bodyType)) {
          recommendationScore += 30;
        }
        
        // Skill level appropriateness
        const skillLevels = ['FUNDAMENTAL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'];
        const userSkillIndex = skillLevels.indexOf(req.user.skillLevel.replace('_BELT', '').replace('WHITE', 'BEGINNER').replace('BLUE', 'INTERMEDIATE').replace('PURPLE', 'ADVANCED').replace('BROWN', 'EXPERT').replace('BLACK', 'EXPERT'));
        const techniqueSkillIndex = skillLevels.indexOf(technique.difficulty);
        
        if (Math.abs(userSkillIndex - techniqueSkillIndex) <= 1) {
          recommendationScore += 20;
        }
        
        // Training type match
        if (technique.trainingType === req.user.trainingFocus || technique.trainingType === 'BOTH') {
          recommendationScore += 10;
        }
        
        technique.recommendationScore = recommendationScore;
      });
    }

    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      techniques: techniques.map(t => ({
        ...t,
        id: t._id,
        submittedBy: t.submittedById
      })),
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      },
      filters: {
        difficulty: req.query.difficulty,
        position: req.query.position,
        trainingType: req.query.trainingType,
        bodyType: req.query.bodyType,
        search: req.query.search
      }
    });

  } catch (error) {
    console.error('Get techniques error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single technique by ID
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;

    const technique = await Technique.findById(id)
      .populate('submittedById', 'username skillLevel beltRank')
      .populate('tags')
      .lean();

    if (!technique) {
      return res.status(404).json({ error: 'Technique not found' });
    }

    // Check if user can view this technique
    if (technique.status !== 'APPROVED' && 
        (!req.user || (req.user.id !== technique.submittedById._id.toString() && !['MODERATOR', 'ADMIN'].includes(req.user.role)))) {
      return res.status(404).json({ error: 'Technique not found' });
    }

    // Increment view count
    await Technique.findByIdAndUpdate(id, { $inc: { viewCount: 1 } });

    // Get transitions
    const [transitionsFrom, transitionsTo] = await Promise.all([
      Transition.find({ fromTechniqueId: id }).populate('toTechniqueId', 'name difficulty position').lean(),
      Transition.find({ toTechniqueId: id }).populate('fromTechniqueId', 'name difficulty position').lean()
    ]);

    // Check if favorited by user
    let isFavorited = false;
    if (req.user) {
      const favorite = await Favorite.findOne({ userId: req.user.id, techniqueId: id });
      isFavorited = !!favorite;
    }

    const formattedTechnique = {
      ...technique,
      id: technique._id,
      isFavorited,
      submittedBy: technique.submittedById,
      transitions: {
        from: transitionsFrom.map(t => ({
          ...t,
          toTechnique: t.toTechniqueId
        })),
        to: transitionsTo.map(t => ({
          ...t,
          fromTechnique: t.fromTechniqueId
        }))
      }
    };

    res.json({ technique: formattedTechnique });

  } catch (error) {
    console.error('Get technique error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new technique
router.post('/', auth, createTechniqueValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const {
      name,
      description,
      difficulty,
      position,
      trainingType,
      bodyTypes,
      steps,
      videoUrl,
      thumbnailUrl,
      tags = []
    } = req.body;

    // Create technique steps with proper structure
    const formattedSteps = steps.map((step, index) => ({
      stepNumber: index + 1,
      description: step.description,
      keyPoints: step.keyPoints || [],
      commonMistakes: step.commonMistakes || [],
      imageUrl: step.imageUrl
    }));

    // Handle tags - create if they don't exist
    const tagIds = [];
    if (tags && tags.length > 0) {
      for (const tagName of tags) {
        let tag = await Tag.findOne({ name: tagName.toLowerCase() });
        if (!tag) {
          tag = await Tag.create({
            name: tagName.toLowerCase(),
            category: 'CONCEPT'
          });
        }
        tagIds.push(tag._id);
      }
    }

    // Create the technique
    const technique = await Technique.create({
      name,
      description,
      difficulty,
      position,
      trainingType,
      bodyTypes,
      videoUrl,
      thumbnailUrl,
      submittedById: req.user.id,
      status: req.user.role === 'ADMIN' ? 'APPROVED' : 'PENDING_REVIEW',
      steps: formattedSteps,
      tags: tagIds
    });

    res.status(201).json({
      message: 'Technique created successfully',
      technique: {
        ...technique.toJSON(),
        status: technique.status === 'PENDING_REVIEW' ? 
          'Your technique has been submitted for review' : 
          'Technique approved and published'
      }
    });

  } catch (error) {
    console.error('Create technique error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Toggle favorite technique
router.post('/:id/favorite', auth, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if technique exists
    const technique = await Technique.findOne({ _id: id, status: 'APPROVED' });

    if (!technique) {
      return res.status(404).json({ error: 'Technique not found' });
    }

    // Check if already favorited
    const existingFavorite = await Favorite.findOne({
      userId: req.user.id,
      techniqueId: id
    });

    let isFavorited;
    if (existingFavorite) {
      // Remove favorite
      await Promise.all([
        Favorite.findByIdAndDelete(existingFavorite._id),
        Technique.findByIdAndUpdate(id, { $inc: { favoriteCount: -1 } })
      ]);
      isFavorited = false;
    } else {
      // Add favorite
      await Promise.all([
        Favorite.create({
          userId: req.user.id,
          techniqueId: id,
          notes: req.body.notes
        }),
        Technique.findByIdAndUpdate(id, { $inc: { favoriteCount: 1 } })
      ]);
      isFavorited = true;
    }

    res.json({
      message: isFavorited ? 'Technique added to favorites' : 'Technique removed from favorites',
      isFavorited
    });

  } catch (error) {
    console.error('Toggle favorite error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's favorite techniques
router.get('/favorites/me', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const [favorites, totalCount] = await Promise.all([
      Favorite.find({ userId: req.user.id })
        .populate({
          path: 'techniqueId',
          populate: [
            { path: 'submittedById', select: 'username skillLevel' },
            { path: 'tags' }
          ]
        })
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      Favorite.countDocuments({ userId: req.user.id })
    ]);

    const formattedFavorites = favorites.map(fav => ({
      id: fav._id,
      notes: fav.notes,
      favoritedAt: fav.createdAt,
      technique: {
        ...fav.techniqueId,
        id: fav.techniqueId._id,
        isFavorited: true,
        submittedBy: fav.techniqueId.submittedById
      }
    }));

    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      favorites: formattedFavorites,
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });

  } catch (error) {
    console.error('Get favorites error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;