const Database = require('better-sqlite3');
const db = new Database('./dev.db');

try {
  console.log('Adding supersession/deactivation columns to ContractPaymentTerm...');
  const existingCols = db.prepare('PRAGMA table_info(ContractPaymentTerm)').all().map(c => c.name);

  if (!existingCols.includes('status')) {
    db.prepare("ALTER TABLE ContractPaymentTerm ADD COLUMN status TEXT DEFAULT 'ACTIVE'").run();
    console.log('Added status');
  }
  if (!existingCols.includes('isActive')) {
    db.prepare("ALTER TABLE ContractPaymentTerm ADD COLUMN isActive INTEGER DEFAULT 1").run();
    console.log('Added isActive');
  }
  if (!existingCols.includes('deactivatedAt')) {
    db.prepare("ALTER TABLE ContractPaymentTerm ADD COLUMN deactivatedAt TEXT").run();
    console.log('Added deactivatedAt');
  }
  if (!existingCols.includes('deactivatedBy')) {
    db.prepare("ALTER TABLE ContractPaymentTerm ADD COLUMN deactivatedBy TEXT").run();
    console.log('Added deactivatedBy');
  }
  if (!existingCols.includes('deactivationReason')) {
    db.prepare("ALTER TABLE ContractPaymentTerm ADD COLUMN deactivationReason TEXT").run();
    console.log('Added deactivationReason');
  }
  if (!existingCols.includes('amendmentReference')) {
    db.prepare("ALTER TABLE ContractPaymentTerm ADD COLUMN amendmentReference TEXT").run();
    console.log('Added amendmentReference');
  }

  const check = db.prepare('PRAGMA table_info(ContractPaymentTerm)').all().map(c => c.name);
  console.log('Updated columns in ContractPaymentTerm:', check);
} finally {
  db.close();
}

