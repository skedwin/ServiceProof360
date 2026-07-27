const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'node_modules', 'tailwind-sidebar', 'dist');
if (!fs.existsSync(dist)) {
  process.exit(0);
}

for (const file of fs.readdirSync(dist)) {
  if (!/\.(js|mjs|cjs)$/.test(file)) continue;
  const full = path.join(dist, file);
  let source = fs.readFileSync(full, 'utf8');
  const next = source
    .replace(/console\.log\(a\),/g, '')
    .replace(/console\.log\(v,\s*"My Menu item classname "\);?/g, '');
  if (next !== source) {
    fs.writeFileSync(full, next);
  }
}
