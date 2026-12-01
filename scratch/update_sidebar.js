const fs = require('fs');
let code = fs.readFileSync('components/layout/sidebar.tsx', 'utf8');

if (!code.includes('Briefcase')) {
  code = code.replace('FolderKanban,', 'FolderKanban,\n  Briefcase,');
}

const target = '{ name: "Projects", href: "/projects", icon: FolderKanban, roles: ["ALL"] },';
const replacement = '{ name: "Works Register", href: "/works", icon: Briefcase, roles: ["ALL"] },\n    { name: "Projects (Packages)", href: "/projects", icon: FolderKanban, roles: ["ALL"] },';

if (code.includes(target)) {
  code = code.replace(target, replacement);
  fs.writeFileSync('components/layout/sidebar.tsx', code);
  console.log('Sidebar successfully updated with Works Register!');
} else {
  console.error('Target not found in sidebar.tsx');
  process.exit(1);
}

