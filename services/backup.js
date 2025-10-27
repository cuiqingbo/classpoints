const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getAppDataDir } = require('../db');

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function makeBackup() {
  const appDir = getAppDataDir();
  const dbPath = path.join(appDir, 'classpoints.db');
  const backupsDir = path.join(appDir, 'backups');
  ensureDir(backupsDir);
  const ts = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const dest = path.join(backupsDir, `classpoints-${ts}.bak`);
  fs.copyFileSync(dbPath, dest);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex');
  return { ok: true, file: dest, sha256: hash };
}

module.exports = { makeBackup };


