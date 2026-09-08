#!/usr/bin/env node

/**
 * Extract techniques from the legacy Prisma-era seed files into the JSON shape
 * that add-techniques-from-json.js consumes.
 *
 * Those files were written against Prisma, which is no longer a dependency, so
 * they can no longer be executed. The technique data in them is still good, so
 * rather than requiring the modules (which would pull in @prisma/client) this
 * script slices out the array literals and evaluates them in a bare VM context.
 *
 * Two different shapes exist across the sources and are normalised here:
 *   - rich:   steps are objects  { stepNumber, description, keyPoints, commonMistakes }
 *   - simple: steps are strings, plus a legacy `category` field with no Mongo equivalent
 *
 * Usage: node database/extract-legacy-techniques.js [output.json]
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Technique = require('../models/Technique');

// Source enums from the schema so this cannot drift from the model.
const VALID_POSITION = new Set(Technique.schema.path('position').enumValues);
const VALID_DIFFICULTY = new Set(Technique.schema.path('difficulty').enumValues);
const VALID_TRAINING_TYPE = new Set(Technique.schema.path('trainingType').enumValues);
const VALID_BODY_TYPE = new Set(Technique.schema.path('bodyTypes').caster.enumValues);

const SOURCES = [
  { file: 'comprehensive-techniques.js', variable: 'comprehensiveTechniques' },
  { file: 'additional-techniques.js', variable: 'additionalTechniques' },
  { file: 'advanced-techniques.js', variable: 'advancedTechniques' },
  { file: 'import-mindmaps.js', variable: 'mindMapTechniques' },
  { file: 'import-mindmaps-extended.js', variable: 'additionalTechniques' },
  { file: 'seed.js', variable: 'techniques' },
];

/**
 * Slice a balanced array literal out of source text, starting at the
 * declaration of `variable`. Bracket counting is string- and comment-aware so
 * that brackets inside descriptions do not throw the balance off.
 */
function extractArrayLiteral(source, variable) {
  const declaration = new RegExp(`(?:const|let|var)\\s+${variable}\\s*=\\s*\\[`);
  const match = declaration.exec(source);
  if (!match) return null;

  const start = match.index + match[0].length - 1; // position of the opening [
  let depth = 0;
  let inString = null;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];
    const prev = source[i - 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') { inBlockComment = false; i++; }
      continue;
    }
    if (inString) {
      if (ch === '\\') { i++; continue; }       // skip escaped character
      if (ch === inString) inString = null;
      continue;
    }
    if (ch === '/' && next === '/') { inLineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { inString = ch; continue; }

    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
    void prev;
  }
  return null;
}

function normaliseSteps(steps) {
  if (!Array.isArray(steps)) return [];
  return steps
    .map((step, index) => {
      if (typeof step === 'string') {
        return {
          stepNumber: index + 1,
          description: step.trim(),
          keyPoints: [],
          commonMistakes: [],
        };
      }
      if (step && typeof step === 'object' && step.description) {
        return {
          stepNumber: typeof step.stepNumber === 'number' ? step.stepNumber : index + 1,
          description: String(step.description).trim(),
          keyPoints: Array.isArray(step.keyPoints) ? step.keyPoints.filter(Boolean) : [],
          commonMistakes: Array.isArray(step.commonMistakes)
            ? step.commonMistakes.filter(Boolean)
            : [],
        };
      }
      return null;
    })
    .filter(Boolean);
}

function normalise(raw, sourceFile) {
  if (!raw || !raw.name || !raw.description) return null;

  const position = VALID_POSITION.has(raw.position)
    ? raw.position
    : VALID_POSITION.has(raw.category)
      ? raw.category
      : null;

  // position is required by the schema; without a valid one the document
  // would be rejected at insert time, so drop it here with a reason.
  if (!position) return null;

  const tags = new Set(
    (Array.isArray(raw.tags) ? raw.tags : [])
      .filter((t) => typeof t === 'string')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
  );

  // The legacy `category` field has no Mongo equivalent. Preserve it as a tag
  // rather than discarding the information.
  if (typeof raw.category === 'string' && raw.category !== position) {
    tags.add(raw.category.trim().toLowerCase().replace(/_/g, '-'));
  }

  const bodyTypes = (Array.isArray(raw.bodyTypes) ? raw.bodyTypes : []).filter((b) =>
    VALID_BODY_TYPE.has(b)
  );

  return {
    name: String(raw.name).trim(),
    description: String(raw.description).trim(),
    position,
    difficulty: VALID_DIFFICULTY.has(raw.difficulty) ? raw.difficulty : 'BEGINNER',
    trainingType: VALID_TRAINING_TYPE.has(raw.trainingType) ? raw.trainingType : 'BOTH',
    bodyTypes: bodyTypes.length ? bodyTypes : ['SHORTER', 'AVERAGE', 'TALLER'],
    videoUrl: raw.videoUrl || null,
    thumbnailUrl: raw.thumbnailUrl || null,
    steps: normaliseSteps(raw.steps),
    tags: [...tags],
    sourceFile,
  };
}

const dedupeKey = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

function main() {
  const outputPath = path.resolve(
    process.argv[2] || path.join(__dirname, 'legacy-techniques.json')
  );

  const byKey = new Map();
  const stats = [];

  for (const { file, variable } of SOURCES) {
    const filePath = path.join(__dirname, file);
    if (!fs.existsSync(filePath)) {
      stats.push({ file, found: 0, note: 'file not found' });
      continue;
    }

    const literal = extractArrayLiteral(fs.readFileSync(filePath, 'utf8'), variable);
    if (!literal) {
      stats.push({ file, found: 0, note: `no array literal for '${variable}'` });
      continue;
    }

    let parsed;
    try {
      parsed = vm.runInNewContext(`(${literal})`, Object.create(null), { timeout: 5000 });
    } catch (error) {
      stats.push({ file, found: 0, note: `eval failed: ${error.message}` });
      continue;
    }

    let kept = 0;
    let skipped = 0;
    for (const entry of parsed) {
      const technique = normalise(entry, file);
      if (!technique) {
        skipped++;
        continue;
      }
      kept++;
      const key = dedupeKey(technique.name);
      const existing = byKey.get(key);
      // On a name collision keep the richer record (more steps wins, then more tags).
      if (
        !existing ||
        technique.steps.length > existing.steps.length ||
        (technique.steps.length === existing.steps.length &&
          technique.tags.length > existing.tags.length)
      ) {
        byKey.set(key, technique);
      }
    }
    stats.push({ file, found: parsed.length, kept, skipped });
  }

  const techniques = [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));

  console.log('Source files:');
  for (const s of stats) {
    if (s.note) {
      console.log(`  ${s.file.padEnd(32)} ${s.note}`);
    } else {
      console.log(
        `  ${s.file.padEnd(32)} parsed ${String(s.found).padStart(3)}  ` +
          `usable ${String(s.kept).padStart(3)}  skipped ${s.skipped}`
      );
    }
  }

  const withSteps = techniques.filter((t) => t.steps.length > 0).length;
  console.log(`\nUnique techniques after dedupe: ${techniques.length}`);
  console.log(`  with step-by-step detail:      ${withSteps}`);
  console.log(`  without video link:            ${techniques.filter((t) => !t.videoUrl).length}`);

  fs.writeFileSync(outputPath, JSON.stringify(techniques, null, 2) + '\n');
  console.log(`\nWrote ${outputPath}`);
}

main();
