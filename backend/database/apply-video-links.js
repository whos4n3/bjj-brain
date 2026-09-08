#!/usr/bin/env node

/**
 * Attach verified YouTube links to techniques already in the database,
 * matching on technique name.
 *
 * Every link in the input file was confirmed live through YouTube's oEmbed
 * endpoint before being written; see existing-video-verification.json for the
 * resolved title and channel of each one.
 *
 * thumbnailUrl is set explicitly to hqdefault.jpg. The frontend derives
 * maxresdefault.jpg from videoUrl when thumbnailUrl is empty, but that size
 * does not exist for every upload and 404s on a significant share of them.
 *
 * Usage:
 *   node database/apply-video-links.js [links.json] [--dry-run] [--overwrite]
 *
 * By default only techniques with no videoUrl are updated; pass --overwrite to
 * replace links that are already set.
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const { connectDB, Technique } = require('../models');
const mongoose = require('mongoose');

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const overwrite = args.includes('--overwrite');
  const fileArg = args.find((a) => !a.startsWith('--'));
  const linksPath = path.resolve(
    fileArg || path.join(__dirname, 'existing-video-links.json')
  );

  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
    process.exit(1);
  }
  if (!fs.existsSync(linksPath)) {
    console.error(`Links file not found: ${linksPath}`);
    process.exit(1);
  }

  const links = JSON.parse(fs.readFileSync(linksPath, 'utf8'));
  console.log(`Read ${Object.keys(links).length} verified links from ${linksPath}`);
  if (dryRun) console.log('DRY RUN - no writes will be made\n');

  await connectDB();

  let matched = 0;
  let updated = 0;
  let skippedExisting = 0;
  const notFound = [];

  for (const [name, videoId] of Object.entries(links)) {
    const filter = { name };
    if (!overwrite) {
      // Only fill in techniques that have no link yet.
      filter.$or = [{ videoUrl: null }, { videoUrl: '' }, { videoUrl: { $exists: false } }];
    }

    const candidates = await Technique.countDocuments({ name });
    if (candidates === 0) {
      notFound.push(name);
      continue;
    }
    matched += candidates;

    // The count must be taken before any write, and the write must not happen
    // at all under --dry-run.
    let n;
    if (dryRun) {
      n = await Technique.countDocuments(filter);
    } else {
      const res = await Technique.updateMany(filter, {
        $set: {
          videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
          thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        },
      });
      n = res.modifiedCount;
    }
    updated += n;
    skippedExisting += candidates - n;
  }

  const total = await Technique.countDocuments();
  const withVideo = await Technique.countDocuments({
    videoUrl: { $nin: [null, ''], $exists: true },
  });

  console.log(`\nTechniques matched by name:      ${matched}`);
  console.log(`Documents ${dryRun ? 'that would be updated' : 'updated'}:  ${updated}`);
  if (skippedExisting) {
    console.log(`Skipped (already had a link):    ${skippedExisting}  [use --overwrite to replace]`);
  }
  if (notFound.length) {
    console.log(`\nNo technique in the database named (${notFound.length}):`);
    notFound.forEach((n) => console.log(`  - ${n}`));
  }
  console.log(`\nDatabase now: ${withVideo}/${total} techniques have a video link`);

  await mongoose.connection.close();
}

main().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
