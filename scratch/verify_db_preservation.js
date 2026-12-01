const Database = require('better-sqlite3');
const bkp = new Database('dev.db.backup_delivery_a_premigration.db');
const cur = new Database('dev.db');

console.log('=== PRE-MIGRATION BACKUP INTEGRITY & FK CHECKS ===');
console.log('Backup integrity:', bkp.prepare('PRAGMA integrity_check').all());
console.log('Backup FK check:', bkp.prepare('PRAGMA foreign_key_check').all());

console.log('\n=== CURRENT DATABASE INTEGRITY & FK CHECKS ===');
console.log('Current integrity:', cur.prepare('PRAGMA integrity_check').all());
console.log('Current FK check:', cur.prepare('PRAGMA foreign_key_check').all());

console.log('\n=== TABLE-BY-TABLE RECORD COUNT COMPARISON ===');
const tables = bkp.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(r => r.name);

tables.forEach(t => {
  const bCount = bkp.prepare('SELECT COUNT(*) as c FROM ' + t).get().c;
  const cCount = cur.prepare('SELECT COUNT(*) as c FROM ' + t).get().c;
  const match = bCount === cCount ? 'MATCH' : 'DIFF';
  console.log(`${t.padEnd(25)} Backup: ${bCount.toString().padEnd(5)} Current: ${cCount.toString().padEnd(5)} [${match}]`);
});

console.log('\n=== PROJECT EXACT ROW COMPARISON ===');
const bProj = bkp.prepare('SELECT * FROM Project').all();
const cProj = cur.prepare('SELECT id, code, title, loaNumber, contractValue, contractorName, isEwsProject, status, workType FROM Project').all();
console.log('Backup Project:', JSON.stringify(bProj, null, 2));
console.log('Current Project:', JSON.stringify(cProj, null, 2));

console.log('\n=== CHECK DOCUMENTS / FILES IN UPLOADS ===');
const fs = require('fs');
const uploadDir = 'public/uploads';
if (fs.existsSync(uploadDir)) {
  const files = fs.readdirSync(uploadDir, { recursive: true });
  console.log('Upload directory file count:', files.length);
  console.log('Sample files:', files.slice(0, 5));
} else {
  console.log('Upload directory not found');
}

bkp.close();
cur.close();

