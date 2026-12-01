import json

with open(r'C:\Users\LGS\.gemini\antigravity\brain\388673f4-e658-4bec-b789-024fd0485a13\.system_generated\logs\transcript_full.jsonl', encoding='utf-8') as f:
    for line in f:
        data = json.loads(line)
        if data.get('media'):
            print(f"Step {data.get('step_index')}: {data.get('media')}")

