/**
 * Calculates a unique JKSPDC Employee ID Code based on:
 * 1. Department name (e.g. CIV, ELE, FIN, SITE, MGT)
 * 2. System Role (e.g. SE, NO, FO, ADM, MD)
 * 3. Employee Name (initials after removing titles like Er., Dr., Mr.)
 * 4. Unique 3-digit index sequence or random seed
 */
export function calculateEmployeeCode(params: {
  name?: string;
  role?: string;
  department?: string;
  existingCodes?: (string | null | undefined)[];
}): string {
  const { name = "", role = "SITE_ENGINEER", department = "Civil", existingCodes = [] } = params;

  // 1. Department code (3-4 characters)
  let deptCode = "CIV";
  const deptLower = (department || "").toLowerCase().trim();
  if (deptLower.includes("civil") || deptLower.includes("hydro")) {
    deptCode = "CIV";
  } else if (deptLower.includes("elect") || deptLower.includes("sitc")) {
    deptCode = "ELE";
  } else if (deptLower.includes("site") || deptLower.includes("qual") || deptLower.includes("execut")) {
    deptCode = "SITE";
  } else if (deptLower.includes("fin") || deptLower.includes("acc")) {
    deptCode = "FIN";
  } else if (deptLower.includes("exec") || deptLower.includes("manag")) {
    deptCode = "MGT";
  } else if (deptLower.includes("admin") || deptLower.includes("it")) {
    deptCode = "ADM";
  } else {
    const lettersOnly = department.replace(/[^a-zA-Z]/g, "").toUpperCase();
    deptCode = lettersOnly.slice(0, 3) || "GEN";
  }

  // 2. Role code
  let roleCode = "SE";
  const rUpper = (role || "").toUpperCase();
  if (rUpper === "SITE_ENGINEER" || rUpper.includes("SITE")) {
    roleCode = "SE";
  } else if (rUpper === "NODAL_OFFICER" || rUpper.includes("NODAL")) {
    roleCode = "NO";
  } else if (rUpper === "FINANCE_OFFICER" || rUpper.includes("FINANCE")) {
    roleCode = "FO";
  } else if (rUpper === "ADMIN" || rUpper.includes("ADMIN")) {
    roleCode = "ADM";
  } else if (rUpper === "MANAGEMENT" || rUpper.includes("MANAG")) {
    roleCode = "MD";
  } else if (rUpper === "CONTRACTOR" || rUpper.includes("CONTRACT")) {
    roleCode = "CON";
  } else {
    roleCode = rUpper.replace(/[^A-Z]/g, "").slice(0, 3) || "EMP";
  }

  // 3. Name initials (cleaning titles like Er., Dr., Mr., etc.)
  const cleanName = name
    .replace(/^(er\.|er\s+|dr\.|dr\s+|mr\.|mr\s+|ms\.|ms\s+|mrs\.|mrs\s+|engr\.|engr\s+)/i, "")
    .trim();

  const words = cleanName.split(/\s+/).filter(Boolean);
  let nameInitials = "XX";
  if (words.length >= 2) {
    nameInitials = (words[0][0] + words[words.length - 1][0]).toUpperCase();
  } else if (words.length === 1 && words[0].length >= 2) {
    nameInitials = words[0].slice(0, 2).toUpperCase();
  } else if (words.length === 1 && words[0].length === 1) {
    nameInitials = (words[0][0] + "X").toUpperCase();
  }
  nameInitials = nameInitials.replace(/[^A-Z]/g, "X");

  // 4. Ensure uniqueness against existing codes
  const validExisting = new Set((existingCodes || []).filter(Boolean));
  let suffixNumber = 101;
  let candidate = `JKSPDC-${deptCode}-${roleCode}-${nameInitials}${suffixNumber}`;

  while (validExisting.has(candidate)) {
    suffixNumber++;
    candidate = `JKSPDC-${deptCode}-${roleCode}-${nameInitials}${suffixNumber}`;
  }

  return candidate;
}
