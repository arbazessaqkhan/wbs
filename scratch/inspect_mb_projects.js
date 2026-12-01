const Database = require('better-sqlite3');
const db = new Database('dev.db');

console.log('--- PROJECTS ---');
const projects = db.prepare('SELECT id, code, title, contractorEmail FROM Project').all();
console.table(projects);

console.log('--- PROJECT USERS ---');
const projectUsers = db.prepare('SELECT * FROM ProjectUser').all();
console.table(projectUsers);

console.log('--- MEASUREMENT BOOK ENTRIES COUNT BY PROJECT ---');
const mbCounts = db.prepare('SELECT projectId, status, COUNT(*) as count, SUM(measuredQuantity) as totalQty FROM MeasurementBookEntry GROUP BY projectId, status').all();
console.table(mbCounts);

console.log('--- USERS ---');
const users = db.prepare('SELECT id, email, role FROM user').all();
console.table(users);

