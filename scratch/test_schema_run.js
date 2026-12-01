const fs = require('fs');
const Database = require('better-sqlite3');
const { applyDeliveryCSchema } = require('./apply_delivery_c_schema.js');

const testDbPath = 'scratch/test_delivery_c_migration.db';
for (const ext of ['', '-wal', '-shm']) {
  if (fs.existsSync(testDbPath + ext)) fs.unlinkSync(testDbPath + ext);
}
fs.copyFileSync('dev.db', testDbPath);

applyDeliveryCSchema(testDbPath);

const db = new Database(testDbPath);
console.log('Integrity check:', db.pragma('integrity_check'));
console.log('Foreign key check:', db.pragma('foreign_key_check'));

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE 'Contract%' OR name LIKE '%Closure%' OR name LIKE '%Defect%')").all();
console.log('Created tables:', tables.map(t => t.name));
db.close();

for (const ext of ['', '-wal', '-shm']) {
  if (fs.existsSync(testDbPath + ext)) fs.unlinkSync(testDbPath + ext);
}
console.log('Cleaned up test db clone.');

