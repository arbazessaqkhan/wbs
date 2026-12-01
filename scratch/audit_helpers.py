import re

with open('app/(dashboard)/works/[workId]/page.tsx', encoding='utf-8') as f:
    text = f.read()

tabs = re.findall(r'{\s*id:\s*["\']([^"\']+)["\'],\s*label:\s*["\']([^"\']+)["\']', text)
print("Work Detail Tabs:")
for t in tabs:
    print(" -", t)

with open('app/(dashboard)/projects/[projectId]/page.tsx', encoding='utf-8') as f:
    text2 = f.read()

tabs2 = re.findall(r'{\s*id:\s*["\']([^"\']+)["\'],\s*label:\s*["\']([^"\']+)["\']', text2)
print("\nPackage Detail Tabs:")
for t in tabs2:
    print(" -", t)

