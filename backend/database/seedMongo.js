#!/usr/bin/env node

/**
 * MongoDB seed script - creates sample users and techniques
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const bcrypt = require('bcryptjs');
const { connectDB, User, Technique, Tag } = require('../models');

async function seedDatabase() {
  try {
    console.log('🌱 Starting MongoDB seed...');
    
    // Connect to MongoDB
    await connectDB();
    
    // Clear existing data (optional - uncomment if you want to reset)
    // await User.deleteMany({});
    // await Technique.deleteMany({});
    // await Tag.deleteMany({});
    
    // Create admin user
    const adminPassword = await bcrypt.hash('admin123', 12);
    const adminUser = await User.findOneAndUpdate(
      { email: 'admin@bjjbrain.com' },
      {
        email: 'admin@bjjbrain.com',
        username: 'admin',
        passwordHash: adminPassword,
        firstName: 'BJJ',
        lastName: 'Admin',
        skillLevel: 'BLACK_BELT',
        bodyType: 'AVERAGE',
        trainingFocus: 'BOTH',
        role: 'ADMIN',
        isVerified: true,
        beltRank: 'Black Belt',
        yearsTraining: 15
      },
      { 
        upsert: true, 
        new: true,
        setDefaultsOnInsert: true 
      }
    );
    
    console.log('✅ Admin user created/updated');
    
    // Create sample tags
    const tags = [
      { name: 'submission', category: 'SUBMISSION_TYPE' },
      { name: 'choke', category: 'SUBMISSION_TYPE' },
      { name: 'armbar', category: 'SUBMISSION_TYPE' },
      { name: 'guard', category: 'POSITION' },
      { name: 'mount', category: 'POSITION' },
      { name: 'back-control', category: 'POSITION' },
      { name: 'fundamental', category: 'CONCEPT' },
      { name: 'hip-movement', category: 'MOVEMENT' },
      { name: 'collar-grip', category: 'GRIP' }
    ];
    
    for (const tagData of tags) {
      await Tag.findOneAndUpdate(
        { name: tagData.name },
        tagData,
        { upsert: true, new: true }
      );
    }
    
    console.log('✅ Sample tags created/updated');
    
    // Create sample techniques if they don't exist
    const existingTechniques = await Technique.countDocuments();
    
    if (existingTechniques === 0) {
      const sampleTechniques = [
        {
          name: 'Hip Escape (Shrimp)',
          description: 'Fundamental escaping movement used to create space and escape from bad positions by moving the hips away from the opponent.',
          difficulty: 'FUNDAMENTAL',
          position: 'ESCAPE',
          trainingType: 'BOTH',
          bodyTypes: ['SHORTER', 'AVERAGE', 'TALLER'],
          submittedById: adminUser._id,
          status: 'APPROVED',
          steps: [
            {
              stepNumber: 1,
              description: 'Lie on your back with knees bent and feet flat on the ground',
              keyPoints: ['Keep your chin tucked', 'Arms ready to frame'],
              commonMistakes: ['Lifting head up', 'Keeping legs straight']
            },
            {
              stepNumber: 2,
              description: 'Turn to your side and drive off your outside foot',
              keyPoints: ['Push with the outside foot', 'Turn your hip away'],
              commonMistakes: ['Using the wrong foot', 'Not turning the hip']
            },
            {
              stepNumber: 3,
              description: 'Slide your hip away from your opponent',
              keyPoints: ['Create as much distance as possible', 'Keep frames active'],
              commonMistakes: ['Moving too little', 'Dropping frames']
            }
          ]
        },
        {
          name: 'Closed Guard Armbar',
          description: 'Classic armbar submission from closed guard, one of the most fundamental submissions in BJJ.',
          difficulty: 'BEGINNER',
          position: 'CLOSED_GUARD',
          trainingType: 'BOTH',
          bodyTypes: ['SHORTER', 'AVERAGE', 'TALLER'],
          submittedById: adminUser._id,
          status: 'APPROVED',
          steps: [
            {
              stepNumber: 1,
              description: 'Control your opponent\'s posture in closed guard',
              keyPoints: ['Break down their posture', 'Control their head'],
              commonMistakes: ['Letting them posture up', 'Loose guard']
            },
            {
              stepNumber: 2,
              description: 'Secure an overhook on one arm',
              keyPoints: ['Deep overhook', 'Control the wrist with other hand'],
              commonMistakes: ['Shallow overhook', 'Wrong hand placement']
            },
            {
              stepNumber: 3,
              description: 'Pivot and throw your leg over their head',
              keyPoints: ['High leg placement', 'Control their posture'],
              commonMistakes: ['Low leg position', 'Losing arm control']
            },
            {
              stepNumber: 4,
              description: 'Fall back and extend the arm',
              keyPoints: ['Hips up', 'Control the wrist', 'Slow pressure'],
              commonMistakes: ['Yanking the arm', 'Low hips', 'Losing control']
            }
          ]
        },
        {
          name: 'Triangle Choke from Guard',
          description: 'Powerful submission using your legs to create a triangle around opponent\'s neck and arm.',
          difficulty: 'INTERMEDIATE',
          position: 'CLOSED_GUARD',
          trainingType: 'BOTH',
          bodyTypes: ['AVERAGE', 'TALLER'],
          submittedById: adminUser._id,
          status: 'APPROVED',
          steps: [
            {
              stepNumber: 1,
              description: 'Control opponent\'s posture and secure an underhook',
              keyPoints: ['Break their posture down', 'Deep underhook'],
              commonMistakes: ['Shallow underhook', 'Letting them posture']
            },
            {
              stepNumber: 2,
              description: 'Pivot your hips and throw your leg over their shoulder',
              keyPoints: ['High leg placement', 'Control their arm'],
              commonMistakes: ['Low leg', 'Losing arm control']
            },
            {
              stepNumber: 3,
              description: 'Lock your legs and adjust the angle',
              keyPoints: ['Tight lock', 'Correct angle on neck'],
              commonMistakes: ['Loose triangle', 'Wrong angle']
            },
            {
              stepNumber: 4,
              description: 'Pull their head down and squeeze',
              keyPoints: ['Pull head down', 'Squeeze legs together'],
              commonMistakes: ['Not pulling head', 'Weak squeeze']
            }
          ]
        }
      ];
      
      await Technique.insertMany(sampleTechniques);
      console.log('✅ Sample techniques created');
    } else {
      console.log('📚 Techniques already exist, skipping sample creation');
    }
    
    console.log('\n🎉 Database seeding completed successfully!');
    console.log(`👤 Admin login: admin@bjjbrain.com / admin123`);
    
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run seeding if this file is executed directly
if (require.main === module) {
  seedDatabase();
}

module.exports = { seedDatabase };