#!/usr/bin/env node

/**
 * Utility to add techniques from JSON file or array
 * Usage: node add-techniques-from-json.js [path-to-json-file]
 * Or require and use programmatically
 */

const fs = require('fs').promises;
const path = require('path');
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

if (!process.env.MONGODB_URI) {
  console.error(
    'MONGODB_URI is not set. Copy .env.example to .env and fill it in, or run\n' +
    'this script inside the backend container (docker compose exec backend ...).'
  );
  process.exit(1);
}

// Import MongoDB models
const { connectDB, Technique, User } = require('../models');
const { createId } = require('@paralleldrive/cuid2');

/**
 * Add techniques from JSON array
 */
async function addTechniquesFromJson(techniquesArray, options = {}) {
  try {
    const { replace = false, userId = null } = options;
    
    console.log(`🥋 Adding ${techniquesArray.length} techniques from JSON...`);
    
    // Connect to MongoDB if not already connected
    if (!global.mongooseConnection) {
      await connectDB();
    }

    // submittedById is a required ref. Falling back to the literal string
    // 'system' would leave every imported technique pointing at a user that
    // does not exist, so resolve a real owner: the explicit --user-id if
    // given, otherwise the admin account.
    let ownerId = userId;
    if (!ownerId) {
      const admin = await User.findOne({ role: 'ADMIN' }).select('_id email');
      if (admin) {
        ownerId = admin._id;
        console.log(`   👤 Attributing techniques to admin (${admin.email})`);
      } else {
        throw new Error(
          'No --user-id given and no ADMIN user found. Seed the database first ' +
          '(./docker-scripts.sh seed) or pass --user-id=<id>.'
        );
      }
    }
    
    // Transform and validate techniques
    const techniques = techniquesArray.map((tech, index) => {
      // Generate ID if not provided
      const id = tech._id || tech.id || createId();
      
      // Set default submittedById if not provided
      const submittedById = tech.submittedById || ownerId;
      
      const technique = {
        _id: id,
        name: tech.name,
        description: tech.description,
        position: tech.position,
        difficulty: tech.difficulty || 'BEGINNER',
        trainingType: tech.trainingType || 'BOTH',
        bodyTypes: tech.bodyTypes || ['SHORTER', 'AVERAGE', 'TALLER'],
        videoUrl: tech.videoUrl || null,
        thumbnailUrl: tech.thumbnailUrl || null,
        status: tech.status || 'APPROVED',
        viewCount: tech.viewCount || 0,
        favoriteCount: tech.favoriteCount || 0,
        successRate: tech.successRate || null,
        submittedById: submittedById,
        steps: tech.steps || [],
        tags: tech.tags || [],
        createdAt: tech.createdAt ? new Date(tech.createdAt) : new Date(),
        updatedAt: tech.updatedAt ? new Date(tech.updatedAt) : new Date()
      };
      
      // Validate required fields
      if (!technique.name || !technique.description || !technique.position) {
        throw new Error(`Technique ${index + 1}: missing required fields (name, description, position)`);
      }
      
      return technique;
    });
    
    let result;
    if (replace) {
      // Clear existing and replace
      await Technique.deleteMany({});
      result = await Technique.insertMany(techniques);
      console.log(`   ✅ Replaced all techniques with ${result.length} new techniques`);
    } else {
      // Add to existing
      result = await Technique.insertMany(techniques, { ordered: false });
      console.log(`   ✅ Added ${result.length} new techniques`);
    }
    
    // Show sample techniques
    console.log('\\n📋 Sample added techniques:');
    result.slice(0, 5).forEach(tech => {
      console.log(`   - ${tech.name} (${tech.position}, ${tech.difficulty})`);
    });
    
    return result;
    
  } catch (error) {
    console.error('❌ Failed to add techniques:', error.message);
    throw error;
  }
}

/**
 * Add techniques from JSON file
 */
async function addTechniquesFromFile(filePath, options = {}) {
  try {
    console.log(`📖 Reading techniques from: ${filePath}`);
    
    const fileContent = await fs.readFile(filePath, 'utf8');
    const data = JSON.parse(fileContent);
    
    // Handle different JSON structures
    let techniques;
    if (Array.isArray(data)) {
      techniques = data;
    } else if (data.techniques && Array.isArray(data.techniques)) {
      techniques = data.techniques;
    } else {
      throw new Error('JSON file must contain an array of techniques or an object with a "techniques" array property');
    }
    
    return await addTechniquesFromJson(techniques, options);
    
  } catch (error) {
    console.error('❌ Failed to read JSON file:', error.message);
    throw error;
  }
}

/**
 * Command line interface
 */
async function main() {
  try {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
      console.log('Usage: node add-techniques-from-json.js <path-to-json-file> [--replace] [--user-id=<id>]');
      console.log('');
      console.log('Example JSON format:');
      console.log(JSON.stringify([
        {
          name: "New Technique",
          description: "Description of the technique",
          position: "CLOSED_GUARD",
          difficulty: "BEGINNER",
          trainingType: "BOTH",
          bodyTypes: ["AVERAGE", "TALLER"],
          steps: [
            {
              stepNumber: 1,
              description: "Step 1 description",
              keyPoints: ["Key point 1", "Key point 2"],
              commonMistakes: ["Common mistake 1"]
            }
          ],
          tags: ["tag1", "tag2"]
        }
      ], null, 2));
      process.exit(1);
    }
    
    const filePath = args[0];
    const replace = args.includes('--replace');
    const userIdArg = args.find(arg => arg.startsWith('--user-id='));
    const userId = userIdArg ? userIdArg.split('=')[1] : null;
    
    await connectDB();
    
    const result = await addTechniquesFromFile(filePath, { replace, userId });
    
    console.log('\\n🎉 Techniques added successfully!');
    console.log(`Total techniques in database: ${await Technique.countDocuments()}`);
    
  } catch (error) {
    console.error('❌ Operation failed:', error.message);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Export for programmatic use
module.exports = {
  addTechniquesFromJson,
  addTechniquesFromFile
};

// Run CLI if executed directly
if (require.main === module) {
  main();
}