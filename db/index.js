const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

function getAppDataDir() {
  const root = process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');
  const dir = path.join(root, 'ClassPoints');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getDb() {
  const appDir = getAppDataDir();
  const dbPath = path.join(appDir, 'classpoints.db');
  const firstTime = !fs.existsSync(dbPath);
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  if (firstTime) {
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    db.exec(schema);
  }
  return db;
}

module.exports = { getDb, getAppDataDir };


