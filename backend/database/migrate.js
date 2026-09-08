#!/usr/bin/env node

/**
 * Migration script to convert PostgreSQL data to MongoDB
 * Reads SQL dump file and migrates data to MongoDB collections
 */

const fs = require('fs').promises;
const path = require('path');
// Resolve the .env relative to this file, not the current working directory,
// so the script behaves the same however it is invoked.
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

if (!process.env.MONGODB_URI) {
  console.error(
    'MONGODB_URI is not set. Copy .env.example to .env and fill it in, or run\n' +
    'this script through ./docker-scripts.sh migrate.'
  );
  process.exit(1);
}

// Import MongoDB models
const { connectDB, User, Technique, Tag, Favorite, Transition } = require('../models');

/**
 * Parse SQL COPY data into JavaScript objects
 */
function parseCopyData(copyBlock) {
  const lines = copyBlock.split('\n');
  const data = [];
  
  for (const line of lines) {
    if (line.trim() === '' || line.trim() === '\\.' || line.startsWith('--')) {
      continue;
    }
    
    // Split by tabs and handle PostgreSQL array format
    const values = line.split('\t').map(val => {
      if (val === '\\N') return null;
      if (val.startsWith('{') && val.endsWith('}')) {
        // Parse PostgreSQL array
        return val.slice(1, -1).split(',').filter(v => v.trim() !== '');
      }
      if (val === 't') return true;
      if (val === 'f') return false;
      
      // Try to parse as date
      if (val.includes('-') && val.includes(':')) {
        const date = new Date(val);
        if (!isNaN(date.getTime())) {
          return date;
        }
      }
      
      // Try to parse as number
      const num = parseFloat(val);
      if (!isNaN(num) && val === num.toString()) {
        return num;
      }
      
      return val;
    });
    
    data.push(values);
  }
  
  return data;
}

/**
 * Extract table data from SQL dump
 */
async function extractTableData(sqlContent) {
  const tables = {};
  
  // Find COPY statements and extract data
  const copyRegex = /COPY public\.(\w+) \(([^)]+)\) FROM stdin;\n([\s\S]*?)\n\\\./g;
  
  let match;
  while ((match = copyRegex.exec(sqlContent)) !== null) {
    const tableName = match[1];
    const columns = match[2].split(', ').map(col => col.replace(/"/g, ''));
    const dataBlock = match[3];
    
    console.log(`📦 Extracting ${tableName} table...`);
    console.log(`   Columns: ${columns.join(', ')}`);
    console.log(`   Data block length: ${dataBlock.length} characters`);
    console.log(`   First 200 chars: ${dataBlock.substring(0, 200)}`);
    
    const rows = parseCopyData(dataBlock);
    tables[tableName] = {
      columns,
      rows
    };
    
    console.log(`   Found ${rows.length} records`);
  }
  
  return tables;
}

/**
 * Migrate users data
 */
async function migrateUsers(tableData) {
  if (!tableData.users) return;
  
  console.log('👥 Migrating users...');
  
  const { columns, rows } = tableData.users;
  const users = [];
  
  for (const row of rows) {
    const userObj = {};
    columns.forEach((col, index) => {
      userObj[col] = row[index];
    });
    
    // Map to MongoDB format
    const mongoUser = {
      _id: userObj.id,
      email: userObj.email,
      username: userObj.username,
      passwordHash: userObj.passwordHash,
      firstName: userObj.firstName,
      lastName: userObj.lastName,
      skillLevel: userObj.skillLevel,
      bodyType: userObj.bodyType,
      trainingFocus: userObj.trainingFocus,
      role: userObj.role,
      isVerified: userObj.isVerified,
      beltRank: userObj.beltRank,
      yearsTraining: userObj.yearsTraining,
      gymName: userObj.gymName,
      createdAt: userObj.createdAt,
      updatedAt: userObj.updatedAt
    };
    
    users.push(mongoUser);
  }
  
  if (users.length > 0) {
    await User.deleteMany({}); // Clear existing users
    await User.insertMany(users);
    console.log(`   ✅ Migrated ${users.length} users`);
  }
}

/**
 * Migrate tags data
 */
async function migrateTags(tableData) {
  if (!tableData.tags) return;
  
  console.log('🏷️ Migrating tags...');
  
  const { columns, rows } = tableData.tags;
  const tags = [];
  
  for (const row of rows) {
    const tagObj = {};
    columns.forEach((col, index) => {
      tagObj[col] = row[index];
    });
    
    const mongoTag = {
      _id: tagObj.id,
      name: tagObj.name,
      category: tagObj.category,
      createdAt: tagObj.createdAt
    };
    
    tags.push(mongoTag);
  }
  
  if (tags.length > 0) {
    await Tag.deleteMany({});
    await Tag.insertMany(tags);
    console.log(`   ✅ Migrated ${tags.length} tags`);
  }
}

/**
 * Migrate techniques data with steps
 */
async function migrateTechniques(tableData) {
  if (!tableData.techniques) return;
  
  console.log('🥋 Migrating techniques...');
  
  const { columns: techColumns, rows: techRows } = tableData.techniques;
  const { columns: stepColumns, rows: stepRows } = tableData.technique_steps || { columns: [], rows: [] };
  const { columns: tagColumns, rows: tagRows } = tableData.technique_tags || { columns: [], rows: [] };
  
  // Group steps by technique ID
  const stepsByTechnique = {};
  for (const row of stepRows) {
    const stepObj = {};
    stepColumns.forEach((col, index) => {
      stepObj[col] = row[index];
    });
    
    const techniqueId = stepObj.techniqueId;
    if (!stepsByTechnique[techniqueId]) {
      stepsByTechnique[techniqueId] = [];
    }
    
    stepsByTechnique[techniqueId].push({
      _id: stepObj.id,
      stepNumber: stepObj.stepNumber,
      description: stepObj.description,
      keyPoints: stepObj.keyPoints || [],
      commonMistakes: stepObj.commonMistakes || [],
      imageUrl: stepObj.imageUrl
    });
  }
  
  // Group tags by technique ID
  const tagsByTechnique = {};
  for (const row of tagRows) {
    const tagObj = {};
    tagColumns.forEach((col, index) => {
      tagObj[col] = row[index];
    });
    
    const techniqueId = tagObj.techniqueId;
    if (!tagsByTechnique[techniqueId]) {
      tagsByTechnique[techniqueId] = [];
    }
    
    tagsByTechnique[techniqueId].push(tagObj.tagId);
  }
  
  const techniques = [];
  
  for (const row of techRows) {
    const techObj = {};
    techColumns.forEach((col, index) => {
      techObj[col] = row[index];
    });
    
    const mongoTechnique = {
      _id: techObj.id,
      name: techObj.name,
      description: techObj.description,
      position: techObj.position,
      difficulty: techObj.difficulty,
      trainingType: techObj.trainingType,
      bodyTypes: techObj.bodyTypes || [],
      videoUrl: techObj.videoUrl,
      thumbnailUrl: techObj.thumbnailUrl,
      status: techObj.status,
      viewCount: techObj.viewCount || 0,
      favoriteCount: techObj.favoriteCount || 0,
      successRate: techObj.successRate,
      submittedById: techObj.submittedById,
      createdAt: techObj.createdAt,
      updatedAt: techObj.updatedAt,
      steps: stepsByTechnique[techObj.id] || [],
      tags: tagsByTechnique[techObj.id] || []
    };
    
    techniques.push(mongoTechnique);
  }
  
  if (techniques.length > 0) {
    await Technique.deleteMany({});
    await Technique.insertMany(techniques);
    console.log(`   ✅ Migrated ${techniques.length} techniques`);
  }
}

/**
 * Migrate favorites data
 */
async function migrateFavorites(tableData) {
  if (!tableData.user_technique_favorites) return;
  
  console.log('⭐ Migrating favorites...');
  
  const { columns, rows } = tableData.user_technique_favorites;
  const favorites = [];
  
  for (const row of rows) {
    const favObj = {};
    columns.forEach((col, index) => {
      favObj[col] = row[index];
    });
    
    const mongoFavorite = {
      _id: favObj.id,
      userId: favObj.userId,
      techniqueId: favObj.techniqueId,
      notes: favObj.notes,
      createdAt: favObj.createdAt
    };
    
    favorites.push(mongoFavorite);
  }
  
  if (favorites.length > 0) {
    await Favorite.deleteMany({});
    await Favorite.insertMany(favorites);
    console.log(`   ✅ Migrated ${favorites.length} favorites`);
  }
}

/**
 * Migrate transitions data
 */
async function migrateTransitions(tableData) {
  if (!tableData.technique_transitions) return;
  
  console.log('🔄 Migrating transitions...');
  
  const { columns, rows } = tableData.technique_transitions;
  const transitions = [];
  
  for (const row of rows) {
    const transObj = {};
    columns.forEach((col, index) => {
      transObj[col] = row[index];
    });
    
    const mongoTransition = {
      _id: transObj.id,
      fromTechniqueId: transObj.fromTechniqueId,
      toTechniqueId: transObj.toTechniqueId,
      description: transObj.description,
      probability: transObj.probability,
      createdAt: transObj.createdAt
    };
    
    transitions.push(mongoTransition);
  }
  
  if (transitions.length > 0) {
    await Transition.deleteMany({});
    await Transition.insertMany(transitions);
    console.log(`   ✅ Migrated ${transitions.length} transitions`);
  }
}

/**
 * Main migration function
 */
async function migrate() {
  try {
    console.log('🚀 Starting PostgreSQL to MongoDB migration...\n');
    
    // Connect to MongoDB
    await connectDB();
    
    // Read SQL dump file
    // The dump is gitignored (it holds real emails and password hashes), so its
    // location is configurable: argv > env > the conventional backend/ location.
    const sqlPath = process.argv[2]
      ? path.resolve(process.argv[2])
      : process.env.SQL_DUMP_PATH
        ? path.resolve(process.env.SQL_DUMP_PATH)
        : path.join(__dirname, '../bjjbraindump_2025-09-05_14_36_27.sql');
    console.log(`📖 Reading SQL dump file: ${sqlPath}`);
    
    const sqlContent = await fs.readFile(sqlPath, 'utf8');
    console.log(`   File size: ${(sqlContent.length / 1024 / 1024).toFixed(2)} MB\n`);
    
    // Extract table data
    const tableData = await extractTableData(sqlContent);
    console.log('');
    
    // Migrate in order (due to dependencies)
    await migrateUsers(tableData);
    await migrateTags(tableData);
    await migrateTechniques(tableData);
    await migrateFavorites(tableData);
    await migrateTransitions(tableData);
    
    console.log('\n🎉 Migration completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   Users: ${tableData.users?.rows.length || 0}`);
    console.log(`   Tags: ${tableData.tags?.rows.length || 0}`);
    console.log(`   Techniques: ${tableData.techniques?.rows.length || 0}`);
    console.log(`   Favorites: ${tableData.user_technique_favorites?.rows.length || 0}`);
    console.log(`   Transitions: ${tableData.technique_transitions?.rows.length || 0}`);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run migration if this file is executed directly
if (require.main === module) {
  migrate();
}

module.exports = { migrate };