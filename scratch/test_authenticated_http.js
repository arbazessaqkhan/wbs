const http = require('http');

function loginAndTest(email, password, testPath) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ email, password });
    const req = http.request({
      hostname: 'localhost',
      port: 3000,
      path: '/api/auth/sign-in/email',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        'Origin': 'http://localhost:3000'
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const cookies = res.headers['set-cookie'];
        if (!cookies) return resolve({ status: res.statusCode, error: 'No cookie returned' });
        const cookieHeader = cookies.map(c => c.split(';')[0]).join('; ');

        // Now test path
        const testReq = http.request({
          hostname: 'localhost',
          port: 3000,
          path: testPath,
          method: 'GET',
          headers: {
            'Cookie': cookieHeader
          }
        }, testRes => {
          let testData = '';
          testRes.on('data', chunk => testData += chunk);
          testRes.on('end', () => {
            resolve({
              loginStatus: res.statusCode,
              user: JSON.parse(data || '{}').user?.name,
              testStatus: testRes.statusCode,
              testData: JSON.parse(testData || '[]')
            });
          });
        });
        testReq.end();
      });
    });
    req.write(postData);
    req.end();
  });
}

(async () => {
  console.log('--- TESTING AUTHENTICATED API REQUESTS OVER HTTP ---');
  const adminTest = await loginAndTest('admin@jkspdc.in', 'Admin@123', '/api/works');
  console.log('Admin login:', adminTest.loginStatus, 'user:', adminTest.user, '-> GET /api/works:', adminTest.testStatus);

  const nodalTest = await loginAndTest('nodal.officer@jkspdc.in', 'Admin@123', '/api/works');
  console.log('Nodal login:', nodalTest.loginStatus, 'user:', nodalTest.user, '-> GET /api/works:', nodalTest.testStatus);

  const contractorTest = await loginAndTest('arbaazforgames@gmail.com', '123456', '/api/works');
  console.log('Contractor login:', contractorTest.loginStatus, 'user:', contractorTest.user, '-> GET /api/works:', contractorTest.testStatus);

  console.log('\n--- TESTING UNAUTHENTICATED REQUEST ---');
  http.get('http://localhost:3000/api/works', res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => console.log('Unauthenticated GET /api/works:', res.statusCode, d));
  });
})();

