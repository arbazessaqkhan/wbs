const Database = require('better-sqlite3');
const db = new Database('dev.db');

const items = db.prepare('SELECT id, projectId, itemNumber, quantity, acceptedRate, totalAmount FROM ContractScopeItem').all();
console.log('--- Scope Items in dev.db ---');
for (const item of items) {
  const calc = item.quantity && item.acceptedRate ? Math.round(item.quantity * item.acceptedRate * 100) / 100 : null;
  const rawCalc = item.quantity && item.acceptedRate ? item.quantity * item.acceptedRate : null;
  console.log(`${item.itemNumber} (Project: ${item.projectId}): qty=${item.quantity}, rate=${item.acceptedRate}, total=${item.totalAmount}, rawCalc=${rawCalc}, rounded2Dec=${calc}`);
}

console.log('\n--- Packages Reconciliation in dev.db ---');
const packages = db.prepare("SELECT id, contractValue FROM Project WHERE id LIKE 'pkg-demo-%'").all();
for (const p of packages) {
  const sum = db.prepare('SELECT SUM(totalAmount) as s FROM ContractScopeItem WHERE projectId = ?').get(p.id).s;
  console.log(`${p.id}: contractVal=${p.contractValue}, scopeSum=${sum}, diff=${p.contractValue - sum}`);
}

// Precision test on 2-decimal values
console.log('\n--- Floating-Point Edge Cases Verification ---');
const testCases = [
  { qty: 12.35, rate: 1045.67 }, // 12.35 * 1045.67 = 12914.0245 -> 12914.02
  { qty: 0.1, rate: 0.2 },       // 0.1 * 0.2 = 0.020000000000000004
  { qty: 3, rate: 19.99 },       // 3 * 19.99 = 59.970000000000006
  { qty: 1000.55, rate: 250.35 } // 1000.55 * 250.35 = 250487.6925 -> 250487.69
];

testCases.forEach(tc => {
  const raw = tc.qty * tc.rate;
  const rounded = Math.round(raw * 100) / 100;
  console.log(`qty=${tc.qty}, rate=${tc.rate} => raw=${raw}, rounded=${rounded}, diff=${raw - rounded}`);
});

db.close();

