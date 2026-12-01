const http = require('http');
const Database = require('better-sqlite3');
const db = new Database('dev.db');

const adminSession = db.prepare("SELECT s.token FROM Session s JOIN User u ON s.userId = u.id WHERE u.email = 'admin@jkspdc.in' ORDER BY s.createdAt DESC LIMIT 1").get();
console.log('Using Admin Token:', adminSession.token);

const req = http.request({
  hostname: 'localhost',
  port: 3000,
  path: '/api/works',
  method: 'GET',
  headers: {
    'Cookie': 'better-auth.session_token=' + adminSession.token
  }
}, res => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('GET /api/works status:', res.statusCode);
    const parsed = JSON.parse(data);
    console.log('Works returned count:', parsed.length);
  });
});
req.end();
db.close();

