const { verifyPassword } = require('better-auth/crypto');
const Database = require('better-sqlite3');
const db = new Database('dev.db');
const accounts = db.prepare("SELECT u.email, a.password FROM Account a JOIN User u ON a.userId = u.id").all();

const candidates = ['Admin@123', 'Nodal@123', 'Site@123', 'Finance@123', 'Management@123', 'Md@123', '123456', 'Password@123'];

(async () => {
  for (const a of accounts) {
    for (const c of candidates) {
      if (await verifyPassword({ password: c, hash: a.password })) {
        console.log(a.email, '->', c);
        break;
      }
    }
  }
})();

