#!/usr/bin/env node

/**
 * Fix technique steps arrays that were imported as JSON strings
 */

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

function parseArrayString(str) {
  if (!str) return [];
  if (Array.isArray(str)) return str;
  
  try {
    // If it's a JSON string, parse it
    if (typeof str === 'string' && str.startsWith('{') && str.endsWith('}')) {
      // Handle PostgreSQL array format like {"item1","item2"}
      const cleaned = str.slice(1, -1); // Remove { and }
      if (!cleaned.trim()) return [];
      
      // Split by comma and clean quotes
      return cleaned.split(',').map(item => {
        return item.replace(/^"/, '').replace(/"$/, '').trim();
      }).filter(item => item);
    }
    
    return str;
  } catch (error) {
    console.warn('Failed to parse array string:', str, error.message);
    return [];
  }
}

async function fixTechniqueStepsArrays() {
  try {
    console.log('🚀 Starting technique steps array fix...\n');
    
    // Connect to MongoDB
    await connectDB();
    
    // Find all techniques with steps
    const techniques = await Technique.find({ 'steps.0': { $exists: true } });
    console.log(`📦 Found ${techniques.length} techniques with steps`);
    
    let fixedCount = 0;
    
    for (const technique of techniques) {
      let needsUpdate = false;
      const updatedSteps = technique.steps.map(step => {
        let updatedStep = { ...step };
        
        // Fix keyPoints if it's a string
        if (step.keyPoints && step.keyPoints.length > 0) {
          const firstKeyPoint = step.keyPoints[0];
          if (typeof firstKeyPoint === 'string' && firstKeyPoint.startsWith('{')) {
            updatedStep.keyPoints = parseArrayString(firstKeyPoint);
            needsUpdate = true;
          }
        }
        
        // Fix commonMistakes if needed (though this one seems to be working correctly)
        if (step.commonMistakes && typeof step.commonMistakes[0] === 'string' && step.commonMistakes[0].startsWith('{')) {
          updatedStep.commonMistakes = parseArrayString(step.commonMistakes[0]);
          needsUpdate = true;
        }
        
        return updatedStep;
      });
      
      if (needsUpdate) {
        await Technique.findByIdAndUpdate(technique._id, { $set: { steps: updatedSteps } });
        fixedCount++;
        
        if (fixedCount <= 3) {
          console.log(`   ✅ Fixed arrays for "${technique.name}"`);
          console.log(`      Sample keyPoints: ${JSON.stringify(updatedSteps[0]?.keyPoints || [])}`);
        }
      }
    }
    
    console.log(`\n🎉 Fixed array formatting for ${fixedCount} techniques!`);
    
    // Verify a sample
    const sampleTechnique = await Technique.findOne({ name: 'Hip Escape (Shrimp)' }, { name: 1, 'steps.keyPoints': 1, 'steps.commonMistakes': 1 });
    if (sampleTechnique && sampleTechnique.steps[0]) {
      console.log('\n📋 Sample verification:');
      console.log(`   Technique: ${sampleTechnique.name}`);
      console.log(`   Step 1 keyPoints: ${JSON.stringify(sampleTechnique.steps[0].keyPoints)}`);
      console.log(`   Step 1 commonMistakes: ${JSON.stringify(sampleTechnique.steps[0].commonMistakes)}`);
    }
    
  } catch (error) {
    console.error('❌ Fix failed:', error);
    throw error;
  } finally {
    process.exit(0);
  }
}

// Run fix if this file is executed directly
if (require.main === module) {
  fixTechniqueStepsArrays();
}

module.exports = { fixTechniqueStepsArrays };