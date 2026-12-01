const fs = require('fs');
let code = fs.readFileSync('app/(dashboard)/projects/new/page.tsx', 'utf8');

// 1. Add useSearchParams
code = code.replace(
  'import { useRouter } from "next/navigation";',
  'import { useRouter, useSearchParams } from "next/navigation";'
);

// 2. Read query params and initialize workId and workTitle
const initTarget = '  const [formData, setFormData] = useState({';
const initReplacement = `  const searchParams = useSearchParams();
  const parentWorkId = searchParams.get("workId") || "";
  const parentWorkType = searchParams.get("workType") || "CAPITAL_WORKS";
  const parentWorkTitle = searchParams.get("title") || "";

  const [formData, setFormData] = useState({
    workId: parentWorkId,`;

code = code.replace(initTarget, initReplacement);

// 3. Pre-fill in useEffect
const effectTarget = '  useEffect(() => {\n    if (session?.user) {\n      setUserRole((session.user as any).role || "NODAL_OFFICER");\n    }\n  }, [session]);';
const effectTargetCRLF = '  useEffect(() => {\r\n    if (session?.user) {\r\n      setUserRole((session.user as any).role || "NODAL_OFFICER");\r\n    }\r\n  }, [session]);';

const effectReplacement = `  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
    if (parentWorkId) {
      setFormData((prev) => ({
        ...prev,
        workId: parentWorkId,
        workType: parentWorkType || prev.workType,
        title: parentWorkTitle ? "Package for " + parentWorkTitle : prev.title,
      }));
    }
  }, [session, parentWorkId, parentWorkType, parentWorkTitle]);`;

if (code.includes(effectTarget)) {
  code = code.replace(effectTarget, effectReplacement);
} else if (code.includes(effectTargetCRLF)) {
  code = code.replace(effectTargetCRLF, effectReplacement);
}

// 4. Update redirect on success: if parentWorkId, redirect to /works/[parentWorkId]
const redirectTarget = 'router.push("/projects");';
const redirectReplacement = 'if (parentWorkId) { router.push("/works/" + parentWorkId); } else { router.push("/projects"); }';
code = code.replace(redirectTarget, redirectReplacement);

fs.writeFileSync('app/(dashboard)/projects/new/page.tsx', code);
console.log('Successfully updated projects/new/page.tsx with workId query param handling!');

