// Stops the build if someone types a course count into the code instead of using {courses}.
const fs = require('fs');
const path = require('path');

const TYPED = /\b\d{3,}\s?\+\s+(?:[A-Za-z&-]+\s+){0,3}courses?\b/i;
const found = [];

(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.jsx?$/.test(entry.name) && !['liveCounts.js', 'coursesData.js'].includes(entry.name)) {
      fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        const hit = line.match(TYPED);
        if (hit) found.push(`  ${file}:${i + 1}  "${hit[0]}"`);
      });
    }
  }
})(path.join(__dirname, '..', 'src'));

if (found.length) {
  console.error('\nCourse counts must come live from Edmingle. Replace the typed number with {courses}');
  console.error('and show the text through withLiveCounts() (see src/utils/liveCounts.js):\n');
  console.error(`${found.join('\n')}\n`);
  process.exit(1);
}
console.log('[check:counts] OK - no typed course counts.');
