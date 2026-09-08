#!/usr/bin/env node

/**
 * Import JSON data to MongoDB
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
const { connectDB, User, Technique, Tag, Favorite, Transition } = require('../models');

/**
 * Import users from JSON
 */
async function importUsers(usersData) {
  if (!usersData || usersData.length === 0) return;
  
  console.log('👥 Importing users...');
  
  const users = usersData.map(user => ({
    _id: user.id,
    email: user.email,
    username: user.username,
    passwordHash: user.passwordHash,
    firstName: user.firstName,
    lastName: user.lastName,
    skillLevel: user.skillLevel,
    bodyType: user.bodyType,
    trainingFocus: user.trainingFocus,
    role: user.role,
    isVerified: user.isVerified,
    beltRank: user.beltRank,
    yearsTraining: user.yearsTraining,
    gymName: user.gymName,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  }));
  
  await User.deleteMany({});
  await User.insertMany(users);
  console.log(`   ✅ Imported ${users.length} users`);
}

/**
 * Import tags from JSON
 */
async function importTags(tagsData) {
  if (!tagsData || tagsData.length === 0) return;
  
  console.log('🏷️ Importing tags...');
  
  const tags = tagsData.map(tag => ({
    _id: tag.id,
    name: tag.name,
    category: tag.category,
    createdAt: tag.createdAt
  }));
  
  await Tag.deleteMany({});
  await Tag.insertMany(tags);
  console.log(`   ✅ Imported ${tags.length} tags`);
}

/**
 * Import techniques from JSON with embedded steps and tags
 */
async function importTechniques(techniquesData, stepsData = [], tagsData = []) {
  if (!techniquesData || techniquesData.length === 0) return;
  
  console.log('🥋 Importing techniques...');
  
  // Group steps by technique ID
  const stepsByTechnique = {};
  stepsData.forEach(step => {
    const techniqueId = step.techniqueId;
    if (!stepsByTechnique[techniqueId]) {
      stepsByTechnique[techniqueId] = [];
    }
    
    stepsByTechnique[techniqueId].push({
      _id: step.id,
      stepNumber: step.stepNumber,
      description: step.description,
      keyPoints: step.keyPoints || [],
      commonMistakes: step.commonMistakes || [],
      imageUrl: step.imageUrl
    });
  });
  
  // Group tags by technique ID
  const tagsByTechnique = {};
  tagsData.forEach(tag => {
    const techniqueId = tag.techniqueId;
    if (!tagsByTechnique[techniqueId]) {
      tagsByTechnique[techniqueId] = [];
    }
    
    tagsByTechnique[techniqueId].push(tag.tagId);
  });
  
  const techniques = techniquesData.map(tech => ({
    _id: tech.id,
    name: tech.name,
    description: tech.description,
    position: tech.position,
    difficulty: tech.difficulty,
    trainingType: tech.trainingType,
    bodyTypes: tech.bodyTypes || [],
    videoUrl: tech.videoUrl,
    thumbnailUrl: tech.thumbnailUrl,
    status: tech.status,
    viewCount: tech.viewCount || 0,
    favoriteCount: tech.favoriteCount || 0,
    successRate: tech.successRate,
    submittedById: tech.submittedById,
    createdAt: tech.createdAt,
    updatedAt: tech.updatedAt,
    steps: (stepsByTechnique[tech.id] || []).sort((a, b) => a.stepNumber - b.stepNumber),
    tags: tagsByTechnique[tech.id] || []
  }));
  
  await Technique.deleteMany({});
  await Technique.insertMany(techniques);
  console.log(`   ✅ Imported ${techniques.length} techniques`);
}

/**
 * Import favorites from JSON
 */
async function importFavorites(favoritesData) {
  if (!favoritesData || favoritesData.length === 0) return;
  
  console.log('⭐ Importing favorites...');
  
  const favorites = favoritesData.map(fav => ({
    _id: fav.id,
    userId: fav.userId,
    techniqueId: fav.techniqueId,
    notes: fav.notes,
    createdAt: fav.createdAt
  }));
  
  await Favorite.deleteMany({});
  await Favorite.insertMany(favorites);
  console.log(`   ✅ Imported ${favorites.length} favorites`);
}

/**
 * Import transitions from JSON
 */
async function importTransitions(transitionsData) {
  if (!transitionsData || transitionsData.length === 0) return;
  
  console.log('🔄 Importing transitions...');
  
  const transitions = transitionsData.map(trans => ({
    _id: trans.id,
    fromTechniqueId: trans.fromTechniqueId,
    toTechniqueId: trans.toTechniqueId,
    description: trans.description,
    probability: trans.probability,
    createdAt: trans.createdAt
  }));
  
  await Transition.deleteMany({});
  await Transition.insertMany(transitions);
  console.log(`   ✅ Imported ${transitions.length} transitions`);
}

/**
 * Import from extracted JSON files
 */
async function importFromExtractedFiles() {
  try {
    console.log('🚀 Starting JSON to MongoDB import...\n');
    
    // Connect to MongoDB
    await connectDB();
    
    const dataDir = path.join(__dirname, 'extracted-data');
    
    // Read all JSON files
    const files = await fs.readdir(dataDir);
    const jsonFiles = files.filter(f => f.endsWith('.json'));
    
    console.log(`📂 Found ${jsonFiles.length} JSON files in ${dataDir}\n`);
    
    const data = {};
    for (const file of jsonFiles) {
      const tableName = path.basename(file, '.json');
      const filePath = path.join(dataDir, file);
      const content = await fs.readFile(filePath, 'utf8');
      data[tableName] = JSON.parse(content);
      console.log(`📖 Loaded ${tableName}: ${data[tableName].length} records`);
    }
    
    console.log('');
    
    // Import in order (due to dependencies)
    await importUsers(data.users);
    await importTags(data.tags);
    await importTechniques(data.techniques, data.technique_steps, data.technique_tags);
    await importFavorites(data.user_technique_favorites);
    await importTransitions(data.technique_transitions);
    
    console.log('\n🎉 JSON import completed successfully!');
    
  } catch (error) {
    console.error('❌ Import failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

/**
 * Import techniques from a JSON array
 * Can be used to bulk upload new techniques
 */
async function importTechniquesFromJson(techniquesArray) {
  try {
    console.log(`🥋 Importing ${techniquesArray.length} techniques from JSON array...`);
    
    // Connect to MongoDB if not already connected
    if (!global.mongooseConnection) {
      await connectDB();
    }
    
    // Transform and validate techniques
    const techniques = techniquesArray.map(tech => {
      // Generate ID if not provided
      if (!tech._id && !tech.id) {
        const { createId } = require('@paralleldrive/cuid2');
        tech._id = createId();
      }
      
      // Use provided ID or generate new one
      const id = tech._id || tech.id;
      
      return {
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
        submittedById: tech.submittedById,
        steps: tech.steps || [],
        tags: tech.tags || [],
        createdAt: tech.createdAt || new Date(),
        updatedAt: tech.updatedAt || new Date()
      };
    });
    
    // Insert techniques
    const result = await Technique.insertMany(techniques, { ordered: false });
    console.log(`   ✅ Successfully imported ${result.length} techniques`);
    
    return result;
    
  } catch (error) {
    console.error('❌ Failed to import techniques:', error);
    throw error;
  }
}

// Run import if this file is executed directly
if (require.main === module) {
  importFromExtractedFiles();
}

module.exports = { 
  importFromExtractedFiles, 
  importTechniquesFromJson,
  importUsers,
  importTags,
  importTechniques,
  importFavorites,
  importTransitions
};