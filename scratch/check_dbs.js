const db1 = require('better-sqlite3')('dev.db');
const db2 = require('better-sqlite3')('prisma/dev.db');
console.log('root dev.db payments:', db1.prepare('SELECT count(id) as c FROM Payment').get().c);
console.log('prisma/dev.db payments:', db2.prepare('SELECT count(id) as c FROM Payment').get().c);
console.log('root dev.db has ContractCompletionReadiness:', db1.prepare("SELECT count(name) as c FROM sqlite_master WHERE name='ContractCompletionReadiness'").get().c);
console.log('prisma/dev.db has ContractCompletionReadiness:', db2.prepare("SELECT count(name) as c FROM sqlite_master WHERE name='ContractCompletionReadiness'").get().c);

