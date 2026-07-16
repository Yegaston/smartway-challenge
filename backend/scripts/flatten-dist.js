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

function moveContentsUp(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const from = path.join(dir, entry.name);
    const to = path.join(path.dirname(dir), entry.name);
    if (exists(to)) {
      fs.rmSync(to, { recursive: true, force: true });
    }
    fs.renameSync(from, to);
  }
  fs.rmdirSync(dir);
}

let changed = true;
while (changed) {
  changed = false;
  function walk(dir) {
    if (!exists(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      if (entry.name === 'src' || entry.name === 'backend') {
        moveContentsUp(full);
        changed = true;
        return;
      } else {
        walk(full);
        if (changed) return;
      }
    }
  }
  walk(root);
}
