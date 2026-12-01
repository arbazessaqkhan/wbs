import sqlite3

conn = sqlite3.connect('dev.db')
c = conn.cursor()
tables = [t[0] for t in c.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma%'").fetchall()]

counts = {}
for t in sorted(tables):
    try:
        cnt = c.execute(f'SELECT count(*) FROM "{t}"').fetchone()[0]
        counts[t] = cnt
    except Exception as e:
        counts[t] = f"Error: {e}"

for t, cnt in counts.items():
    if cnt > 0:
        print(f"{t}: {cnt}")

