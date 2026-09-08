#!/usr/bin/env node

/**
 * Direct import of techniques from extracted data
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
const { connectDB, Technique } = require('../models');

// Technique columns from COPY statement
const TECHNIQUE_COLUMNS = [
  'id', 'name', 'description', 'position', 'difficulty', 'videoUrl', 
  'createdAt', 'updatedAt', 'bodyTypes', 'favoriteCount', 'status', 
  'submittedById', 'successRate', 'thumbnailUrl', 'trainingType', 'viewCount'
];

function parseValue(val) {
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
}

async function extractTechniquesFromFile() {
  try {
    console.log('🚀 Starting direct techniques import...\n');
    
    // Connect to MongoDB
    await connectDB();
    
    // Read the SQL dump and extract techniques section
    const sqlPath = path.join(__dirname, '../bjjbraindump_2025-09-05_14_36_27.sql');
    const sqlContent = await fs.readFile(sqlPath, 'utf8');
    
    // Find techniques COPY block
    const techniquesStart = sqlContent.indexOf('COPY public.techniques');
    if (techniquesStart === -1) {
      throw new Error('Techniques COPY block not found');
    }
    
    // Find the start of data (after FROM stdin;)
    const dataStart = sqlContent.indexOf('FROM stdin;', techniquesStart) + 'FROM stdin;\n'.length;
    
    // Find the end of data (next COPY or \.)
    let dataEnd = sqlContent.indexOf('\nCOPY public.', dataStart);
    if (dataEnd === -1) {
      dataEnd = sqlContent.indexOf('\n\\.', dataStart);
    }
    if (dataEnd === -1) {
      dataEnd = sqlContent.length;
    }
    
    const dataSection = sqlContent.substring(dataStart, dataEnd).trim();
    const lines = dataSection.split('\n').filter(line => line.trim() && !line.startsWith('--'));
    
    console.log(`📦 Found ${lines.length} technique records`);
    
    // Parse each line
    const techniques = lines.map((line, lineIndex) => {
      const values = line.split('\t').map(parseValue);
      const technique = {};
      
      TECHNIQUE_COLUMNS.forEach((col, index) => {
        technique[col] = values[index];
      });
      
      // Debug first technique
      if (lineIndex === 0) {
        console.log('📋 First technique columns:');
        TECHNIQUE_COLUMNS.forEach((col, index) => {
          console.log(`   ${index}: ${col} = ${technique[col]}`);
        });
      }
      
      // Transform to MongoDB format
      const mongoTechnique = {
        _id: technique.id,
        name: technique.name,
        description: technique.description,
        position: technique.position,
        difficulty: technique.difficulty,
        trainingType: technique.trainingType,
        bodyTypes: technique.bodyTypes || [],
        videoUrl: technique.videoUrl,
        thumbnailUrl: technique.thumbnailUrl,
        status: technique.status,
        viewCount: technique.viewCount || 0,
        favoriteCount: technique.favoriteCount || 0,
        successRate: technique.successRate,
        submittedById: technique.submittedById,
        createdAt: technique.createdAt,
        updatedAt: technique.updatedAt,
        steps: [], // Will be added later if we have steps data
        tags: [] // Will be added later if we have tags data
      };
      
      // Validate required fields
      if (!mongoTechnique.name || !mongoTechnique.description || !mongoTechnique.position || !mongoTechnique.submittedById) {
        console.warn(`⚠️  Skipping technique ${lineIndex + 1}: missing required fields`, {
          name: mongoTechnique.name,
          description: mongoTechnique.description?.substring(0, 50),
          position: mongoTechnique.position,
          submittedById: mongoTechnique.submittedById
        });
        return null;
      }
      
      return mongoTechnique;
    }).filter(Boolean); // Remove null entries
    
    console.log('🥋 Importing techniques to MongoDB...');
    
    // Clear existing techniques and import new ones
    await Technique.deleteMany({});
    const result = await Technique.insertMany(techniques);
    
    console.log(`   ✅ Successfully imported ${result.length} techniques`);
    
    // Show some sample techniques
    console.log('\n📋 Sample techniques:');
    result.slice(0, 5).forEach(tech => {
      console.log(`   - ${tech.name} (${tech.position}, ${tech.difficulty})`);
    });
    
    console.log('\n🎉 Direct import completed successfully!');
    
    return result;
    
  } catch (error) {
    console.error('❌ Import failed:', error);
    throw error;
  } finally {
    process.exit(0);
  }
}

// Run import if this file is executed directly
if (require.main === module) {
  extractTechniquesFromFile();
}

module.exports = { extractTechniquesFromFile };