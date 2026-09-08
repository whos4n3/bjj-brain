#!/usr/bin/env node

/**
 * Extract SQL dump data to JSON files for easier migration
 */

const fs = require('fs').promises;
const path = require('path');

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
          return date.toISOString();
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
    
    const rows = parseCopyData(dataBlock);
    
    // Convert rows to objects
    const objects = rows.map(row => {
      const obj = {};
      columns.forEach((col, index) => {
        obj[col] = row[index];
      });
      return obj;
    });
    
    tables[tableName] = objects;
    console.log(`   Found ${objects.length} records`);
  }
  
  return tables;
}

/**
 * Main extraction function
 */
async function extractToJson() {
  try {
    console.log('🚀 Starting SQL to JSON extraction...\n');
    
    // Read SQL dump file
    const sqlPath = path.join(__dirname, '../bjjbraindump_2025-09-05_14_36_27.sql');
    console.log(`📖 Reading SQL dump file: ${sqlPath}`);
    
    const fullSqlContent = await fs.readFile(sqlPath, 'utf8');
    console.log(`   File size: ${(fullSqlContent.length / 1024 / 1024).toFixed(2)} MB`);
    
    // Extract only the bjj_brain database section (after \connect bjj_brain)
    const bjjBrainStart = fullSqlContent.indexOf('\\connect bjj_brain');
    if (bjjBrainStart === -1) {
      throw new Error('bjj_brain database section not found in SQL dump');
    }
    
    const sqlContent = fullSqlContent.substring(bjjBrainStart);
    console.log(`   BJJ Brain section size: ${(sqlContent.length / 1024 / 1024).toFixed(2)} MB\n`);
    
    // Extract table data
    const tableData = await extractTableData(sqlContent);
    console.log('');
    
    // Create output directory
    const outputDir = path.join(__dirname, 'extracted-data');
    await fs.mkdir(outputDir, { recursive: true });
    
    // Save each table to a separate JSON file
    for (const [tableName, data] of Object.entries(tableData)) {
      const outputPath = path.join(outputDir, `${tableName}.json`);
      await fs.writeFile(outputPath, JSON.stringify(data, null, 2));
      console.log(`💾 Saved ${tableName}: ${data.length} records to ${outputPath}`);
    }
    
    console.log('\n🎉 SQL to JSON extraction completed successfully!');
    console.log('\n📊 Summary:');
    Object.entries(tableData).forEach(([tableName, data]) => {
      console.log(`   ${tableName}: ${data.length} records`);
    });
    
  } catch (error) {
    console.error('❌ Extraction failed:', error);
    process.exit(1);
  }
}

// Run extraction if this file is executed directly
if (require.main === module) {
  extractToJson();
}

module.exports = { extractToJson };