const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', 'dist');

function exists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function walk(dir, cb) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, cb);
    } else {
      cb(full);
    }
  }
}

let count = 0;
walk(root, (file) => {
  if (!file.endsWith('.js') && !file.endsWith('.d.ts')) return;
  let src = fs.readFileSync(file, 'utf8');
  const before = src;
  src = src.replace(
    /require\(["']\.\.\/\.\.\/\.\.\/shared\/types["']\)/g,
    'require("../shared/types")',
  );
  if (src !== before) {
    fs.writeFileSync(file, src);
    count++;
  }
});

console.log(`Rewrote ${count} files.`);
