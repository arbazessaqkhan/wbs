const Database = require('better-sqlite3');
const http = require('http');

async function api(path, options = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, 'http://localhost:3000');
    const bodyStr = options.body ? JSON.stringify(options.body) : '';
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (bodyStr) {
      headers['Content-Length'] = Buffer.byteLength(bodyStr);
    }
    const req = http.request(url, {
      method: options.method || 'GET',
      headers
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let parsed;
        try {
          parsed = JSON.parse(data);
        } catch (_) {
          parsed = data;
        }
        resolve({ status: res.statusCode, data: parsed, headers: res.headers });
      });
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function login(email, password) {
  const res = await api('/api/auth/sign-in/email', {
    method: 'POST',
    body: { email, password }
  });
  const cookies = res.headers['set-cookie'];
  return cookies ? cookies.map(c => c.split(';')[0]).join('; ') : '';
}

async function main() {
  console.log('=== VERIFYING TARGETED DATA SAFEGUARDS ===');
  const db = new Database('./dev.db');

  const adminCookie = await login('admin@jkspdc.in', '123456');
  const nodalCookie = await login('nodal.officer@jkspdc.in', 'Admin@123');

  console.log('Admin Auth:', Boolean(adminCookie), 'Nodal Auth:', Boolean(nodalCookie));

  // Test 1: Scope item controlled supersession
  console.log('\n--- 1. SCOPE ITEM CONTROLLED SUPERSESSION ---');
  const createItemRes = await api('/api/projects/pkg-demo-baglihar-01/scope', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: {
      itemType: 'BOQ_ITEM',
      itemNumber: 'TEST-SUP-01',
      description: 'Temporary Test Item to verify non-destructive supersession',
      unit: 'sqm',
      quantity: 100,
      acceptedRate: 50.25,
      totalAmount: 5025
    }
  });
  console.log('  Item created status:', createItemRes.status, 'ID:', createItemRes.data.id);
  const testItemId = createItemRes.data.id;

  // Now call DELETE on the scope item
  const delItemRes = await api(`/api/projects/pkg-demo-baglihar-01/scope/${testItemId}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
    body: {
      reason: 'Superseded due to revised design specifications',
      amendmentReference: 'VO-2026-001'
    }
  });
  console.log('  DELETE response status:', delItemRes.status, 'Message:', delItemRes.data.message);

  // Check database directly: record MUST still exist!
  const dbItem = db.prepare('SELECT id, status, revisionNumber, amendmentReference FROM ContractScopeItem WHERE id = ?').get(testItemId);
  console.log('  DB ScopeItem exists in database:', Boolean(dbItem), 'Status:', dbItem?.status, 'Revision:', dbItem?.revisionNumber);
  
  // Check revision table: audit record MUST exist!
  const dbRev = db.prepare('SELECT id, revisionNumber, changeType, reason, authorizedBy FROM ContractScopeRevision WHERE scopeItemId = ? ORDER BY revisionNumber DESC LIMIT 1').get(testItemId);
  console.log('  DB Revision recorded:', Boolean(dbRev), 'ChangeType:', dbRev?.changeType, 'Reason:', dbRev?.reason, 'Actor:', dbRev?.authorizedBy);

  const scopePreserved = Boolean(dbItem && dbItem.status === 'SUPERSEDED' && dbRev && dbRev.changeType === 'SUPERSEDED');
  console.log('  Scope Supersession Safeguard Result:', scopePreserved ? 'PASS (Non-destructive, audit trail preserved)' : 'FAIL');

  // Clean up test item
  db.prepare('DELETE FROM ContractScopeRevision WHERE scopeItemId = ?').run(testItemId);
  db.prepare('DELETE FROM ContractScopeItem WHERE id = ?').run(testItemId);

  // Test 2: Payment Term controlled supersession
  console.log('\n--- 2. PAYMENT TERM CONTROLLED SUPERSESSION ---');
  const createPtRes = await api('/api/projects/pkg-demo-baglihar-01/payment-terms', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: {
      milestoneName: 'Temporary Test Milestone',
      sequence: 99,
      percentage: 5,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      triggerEvent: 'Temporary trigger',
      requiredEvidence: 'Temporary certificate'
    }
  });
  console.log('  Payment Term created status:', createPtRes.status, 'ID:', createPtRes.data.id);
  const testPtId = createPtRes.data.id;

  // Call DELETE on payment term
  const delPtRes = await api(`/api/projects/pkg-demo-baglihar-01/payment-terms/${testPtId}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
    body: {
      reason: 'Milestone merged into final commercial handover',
      amendmentReference: 'AMEND-PAY-01'
    }
  });
  console.log('  DELETE response status:', delPtRes.status, 'Message:', delPtRes.data.message);

  // Check database directly: record MUST still exist!
  const dbPt = db.prepare('SELECT id, status, isActive, deactivatedBy, deactivationReason FROM ContractPaymentTerm WHERE id = ?').get(testPtId);
  console.log('  DB PaymentTerm exists in database:', Boolean(dbPt), 'Status:', dbPt?.status, 'IsActive:', dbPt?.isActive, 'DeactivatedBy:', dbPt?.deactivatedBy, 'Reason:', dbPt?.deactivationReason);

  const ptPreserved = Boolean(dbPt && dbPt.status === 'SUPERSEDED' && dbPt.isActive === 0 && dbPt.deactivatedBy && dbPt.deactivationReason);
  console.log('  Payment Term Supersession Safeguard Result:', ptPreserved ? 'PASS (Non-destructive, audit trail preserved)' : 'FAIL');

  // Clean up test pt
  db.prepare('DELETE FROM ContractPaymentTerm WHERE id = ?').run(testPtId);

  // Test 3: Award Authorization Server-Side Check
  console.log('\n--- 3. AWARD PERMISSION GOVERNANCE ---');
  // Attempt to award tender as NODAL_OFFICER (even with approverDesignation = "Managing Director")
  const unauthorizedAwardRes = await api('/api/tenders/tender-demo-baglihar-01/award', {
    method: 'POST',
    headers: { Cookie: nodalCookie },
    body: {
      approverDesignation: 'Managing Director',
      winningBidderName: 'M/s Fraudulent Award Claim',
      awardedValue: 10000000
    }
  });
  console.log('  Nodal Officer attempting award with designation "Managing Director": status =', unauthorizedAwardRes.status, 'Error =', unauthorizedAwardRes.data?.error);
  const awardGovernancePass = unauthorizedAwardRes.status === 403;
  console.log('  Award Permission Governance Result:', awardGovernancePass ? 'PASS (Server-side action check strictly enforced)' : 'FAIL');

  db.close();

  if (scopePreserved && ptPreserved && awardGovernancePass) {
    console.log('\n>>> ALL TARGETED CHECKS VERIFIED SUCCESSFULLY! <<<');
  } else {
    console.error('\n>>> SOME CHECKS FAILED <<<');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
