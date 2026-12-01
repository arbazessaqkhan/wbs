const { verifyPassword } = require('better-auth/crypto');
const Database = require('better-sqlite3');
const db = new Database('dev.db');
const adminHash = db.prepare("SELECT a.password FROM Account a JOIN User u ON a.userId = u.id WHERE u.email = 'admin@jkspdc.in'").get().password;

const candidates = [
  'admin', 'admin123', 'admin@123', 'admin@2026', 'admin@jkspdc.in', 'Admin@123', 'Admin@2026',
  'jkspdc', 'jkspdc123', 'jkspdc@2026', 'Jkspdc@2026', 'JKSPDC@2026', 'Jkspdc@123', 'JKSPDC@123',
  'password', 'password123', 'Password@123', 'Password123', 'pass@123', 'Pass@123',
  '12345678', '123456789', '1234567', '000000', '111111', 'nodal123', 'nodal@123', 'bhep@123',
  'superadmin', 'admin@pdc', 'jkspdc@admin', 'jkspdc-admin', 'test@123', 'Test@123', 'testing'
];

(async () => {
  for (const c of candidates) {
    try {
      const match = await verifyPassword({ password: c, hash: adminHash });
      if (match) {
        console.log('MATCH FOUND for admin:', c);
        return;
      }
    } catch(e) {}
  }
  console.log('Admin password not in list');
})();

