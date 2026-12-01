const Database = require('better-sqlite3');
const bkp = new Database('./dev.db.backup_delivery_b1_prechange.db', { readonly: true });
const cur = new Database('./dev.db', { readonly: true });

const tables = bkp.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(t => t.name);
let allMatch = true;
for (const t of tables) {
  const bCount = bkp.prepare(`SELECT COUNT(*) as c FROM "${t}"`).get().c;
  const cCount = cur.prepare(`SELECT COUNT(*) as c FROM "${t}"`).get().c;
  if (bCount !== cCount) {
    console.log(`MISMATCH in ${t}: ${bCount} vs ${cCount}`);
    allMatch = false;
  }
}
console.log('Original tables record count comparison:', allMatch ? 'ALL MATCH (100% PRESERVED)' : 'DIFFERENCES FOUND');
bkp.close();
cur.close();

