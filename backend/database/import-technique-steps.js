#!/usr/bin/env node

/**
 * Import technique steps from SQL dump and update existing techniques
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

// Technique steps columns from COPY statement
const TECHNIQUE_STEPS_COLUMNS = [
  'id', 'stepNumber', 'techniqueId', 'commonMistakes', 'description', 'imageUrl', 'keyPoints'
];

function parseValue(val) {
  if (val === '\\N') return null;
  if (val.startsWith('{') && val.endsWith('}')) {
    // Parse PostgreSQL array - handle quoted strings properly
    const arrayContent = val.slice(1, -1);
    if (!arrayContent.trim()) return [];
    
    // Handle arrays with quoted strings
    const items = [];
    let current = '';
    let inQuotes = false;
    let escaped = false;
    
    for (let i = 0; i < arrayContent.length; i++) {
      const char = arrayContent[i];
      
      if (escaped) {
        current += char;
        escaped = false;
        continue;
      }
      
      if (char === '\\') {
        escaped = true;
        continue;
      }
      
      if (char === '"' && !escaped) {
        inQuotes = !inQuotes;
        continue;
      }
      
      if (char === ',' && !inQuotes) {
        if (current.trim()) {
          items.push(current.trim());
        }
        current = '';
        continue;
      }
      
      current += char;
    }
    
    if (current.trim()) {
      items.push(current.trim());
    }
    
    return items;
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

async function extractTechniqueStepsFromFile() {
  try {
    console.log('🚀 Starting technique steps import...\n');
    
    // Connect to MongoDB
    await connectDB();
    
    // Read the SQL dump and extract technique_steps section
    const sqlPath = path.join(__dirname, '../bjjbraindump_2025-09-05_14_36_27.sql');
    const sqlContent = await fs.readFile(sqlPath, 'utf8');
    
    // Find technique_steps COPY block
    const stepsStart = sqlContent.indexOf('COPY public.technique_steps');
    if (stepsStart === -1) {
      throw new Error('Technique steps COPY block not found');
    }
    
    // Find the start of data (after FROM stdin;)
    const dataStart = sqlContent.indexOf('FROM stdin;', stepsStart) + 'FROM stdin;\n'.length;
    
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
    
    console.log(`📦 Found ${lines.length} technique step records`);
    
    // Parse each line
    const steps = lines.map((line, lineIndex) => {
      const values = line.split('\t').map(parseValue);
      const step = {};
      
      TECHNIQUE_STEPS_COLUMNS.forEach((col, index) => {
        step[col] = values[index];
      });
      
      // Debug first step
      if (lineIndex === 0) {
        console.log('📋 First step columns:');
        TECHNIQUE_STEPS_COLUMNS.forEach((col, index) => {
          console.log(`   ${index}: ${col} = ${step[col]}`);
        });
      }
      
      return step;
    });
    
    // Group steps by technique ID
    const stepsByTechnique = {};
    steps.forEach(step => {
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
    
    console.log(`🥋 Found steps for ${Object.keys(stepsByTechnique).length} techniques`);
    
    // Update each technique with its steps
    let updatedCount = 0;
    for (const [techniqueId, techniqueSteps] of Object.entries(stepsByTechnique)) {
      try {
        // Sort steps by step number
        techniqueSteps.sort((a, b) => a.stepNumber - b.stepNumber);
        
        const result = await Technique.findByIdAndUpdate(
          techniqueId,
          { $set: { steps: techniqueSteps } },
          { new: true }
        );
        
        if (result) {
          updatedCount++;
          if (updatedCount <= 3) {
            console.log(`   ✅ Updated "${result.name}" with ${techniqueSteps.length} steps`);
          }
        }
      } catch (error) {
        console.warn(`   ⚠️  Failed to update technique ${techniqueId}:`, error.message);
      }
    }
    
    console.log(`\n🎉 Successfully updated ${updatedCount} techniques with steps!`);
    
    // Show some sample updated techniques
    const sampleTechniques = await Technique.find({ 'steps.0': { $exists: true } })
      .select('name steps')
      .limit(3)
      .lean();
    
    console.log('\n📋 Sample updated techniques:');
    sampleTechniques.forEach(tech => {
      console.log(`   - "${tech.name}" has ${tech.steps.length} steps`);
      if (tech.steps[0]) {
        console.log(`     Step 1: ${tech.steps[0].description.substring(0, 80)}...`);
      }
    });
    
    return updatedCount;
    
  } catch (error) {
    console.error('❌ Import failed:', error);
    throw error;
  } finally {
    process.exit(0);
  }
}

// Run import if this file is executed directly
if (require.main === module) {
  extractTechniqueStepsFromFile();
}

module.exports = { extractTechniqueStepsFromFile };