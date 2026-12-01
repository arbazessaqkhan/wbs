const fs = require('fs');
let content = fs.readFileSync('lib/db.ts', 'utf8');
if (!content.includes('BigInt.prototype')) {
  const polyfill = `
// BigInt JSON serialization polyfill for financial precision
if (typeof BigInt !== 'undefined' && !(BigInt.prototype as any).toJSON) {
  (BigInt.prototype as any).toJSON = function () {
    return this.toString();
  };
}
`;
  content = content.replace('const CURRENT_SCHEMA_VERSION', polyfill + '\nconst CURRENT_SCHEMA_VERSION');
  fs.writeFileSync('lib/db.ts', content, 'utf8');
  console.log('Successfully added BigInt polyfill to lib/db.ts');
} else {
  console.log('BigInt polyfill already present in lib/db.ts');
}

