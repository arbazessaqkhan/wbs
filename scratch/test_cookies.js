const http = require('http');
const Database = require('better-sqlite3');
const db = new Database('dev.db');
const s = db.prepare("SELECT s.token FROM Session s JOIN User u ON s.userId = u.id WHERE u.email = 'admin@jkspdc.in' ORDER BY s.createdAt DESC LIMIT 1").get();

const cookieNames = [
  'better-auth.session_token=' + s.token,
  'better_auth.session_token=' + s.token,
  'session_token=' + s.token,
  '__Secure-better-auth.session_token=' + s.token,
  'better-auth.session_data=' + s.token,
];

cookieNames.forEach(c => {
  const req = http.request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/works',
    method: 'GET',
    headers: { 'Cookie': c }
  }, res => {
    let d = '';
    res.on('data', chunk => d += chunk);
    res.on('end', () => {
      console.log(c.split('=')[0], '->', res.statusCode, d.substring(0, 50));
    });
  });
  req.end();
});
db.close();

