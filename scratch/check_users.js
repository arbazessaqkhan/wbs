const Database = require('better-sqlite3');
const db = new Database('./dev.db', { readonly: true });
const users = db.prepare('SELECT id, name, email, role, companyId FROM User').all();
console.log(JSON.stringify(users, null, 2));
const companies = db.prepare('SELECT id, name, type FROM Company').all();
console.log('Companies:', JSON.stringify(companies, null, 2));
db.close();

