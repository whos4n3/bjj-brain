#!/usr/bin/env node

/**
 * Fix PostgreSQL array format in technique steps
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

function parsePostgreSQLArray(value) {
  if (!value) return [];
  if (Array.isArray(value) && value.length === 1 && typeof value[0] === 'string') {
    const str = value[0];
    // Handle PostgreSQL array format: {"item1","item2","item3"}
    if (str.startsWith('{"') && str.endsWith('"}')) {
      // Remove outer braces and split by ","
      const inner = str.slice(2, -2); // Remove {"..."} 
      return inner.split('","').map(item => item.trim());
    }
  }
  return Array.isArray(value) ? value : [];
}

async function fixPostgreSQLArrays() {
  try {
    console.log('🚀 Starting PostgreSQL array format fix...\n');
    
    // Connect to MongoDB
    await connectDB();
    
    // Find all techniques with steps
    const techniques = await Technique.find({ 'steps.0': { $exists: true } });
    console.log(`📦 Found ${techniques.length} techniques with steps`);
    
    let fixedCount = 0;
    
    for (const technique of techniques) {
      let needsUpdate = false;
      const updatedSteps = technique.steps.map(step => {
        let updatedStep = { ...step.toObject() };
        
        // Fix keyPoints
        if (step.keyPoints && step.keyPoints.length > 0) {
          const parsedKeyPoints = parsePostgreSQLArray(step.keyPoints);
          if (JSON.stringify(parsedKeyPoints) !== JSON.stringify(step.keyPoints)) {
            updatedStep.keyPoints = parsedKeyPoints;
            needsUpdate = true;
          }
        }
        
        // Fix commonMistakes
        if (step.commonMistakes && step.commonMistakes.length > 0) {
          const parsedMistakes = parsePostgreSQLArray(step.commonMistakes);
          if (JSON.stringify(parsedMistakes) !== JSON.stringify(step.commonMistakes)) {
            updatedStep.commonMistakes = parsedMistakes;
            needsUpdate = true;
          }
        }
        
        return updatedStep;
      });
      
      if (needsUpdate) {
        await Technique.findByIdAndUpdate(technique._id, { $set: { steps: updatedSteps } });
        fixedCount++;
        
        if (fixedCount <= 3) {
          console.log(`   ✅ Fixed PostgreSQL arrays for "${technique.name}"`);
          console.log(`      Sample keyPoints: ${JSON.stringify(updatedSteps[0]?.keyPoints || [])}`);
          console.log(`      Sample commonMistakes: ${JSON.stringify(updatedSteps[0]?.commonMistakes || [])}`);
        }
      }
    }
    
    console.log(`\n🎉 Fixed PostgreSQL array formatting for ${fixedCount} techniques!`);
    
    // Verify a sample
    const sampleTechnique = await Technique.findOne({ name: 'Hip Escape (Shrimp)' }).lean();
    if (sampleTechnique && sampleTechnique.steps[0]) {
      console.log('\n📋 Final verification:');
      console.log(`   Technique: ${sampleTechnique.name}`);
      console.log(`   Step 1 keyPoints: ${JSON.stringify(sampleTechnique.steps[0].keyPoints)}`);
      console.log(`   Step 1 commonMistakes: ${JSON.stringify(sampleTechnique.steps[0].commonMistakes)}`);
      console.log(`   Step 1 description: "${sampleTechnique.steps[0].description}"`);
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
  fixPostgreSQLArrays();
}

module.exports = { fixPostgreSQLArrays };