import os
import re

tabs_dir = "/Users/mac/Documents/GitHub/POS-NEW-2026/mobile-owner/src/app/(tabs)"
files = [f for f in os.listdir(tabs_dir) if f.endswith(".tsx")]

for filename in sorted(files):
    path = os.path.join(tabs_dir, filename)
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    
    # Let's search for arrow-left or backBtn in the JSX
    if "arrow-left" in content:
        print(f"=== File: {filename} ===")
        # Find lines containing arrow-left and around it
        lines = content.split("\n")
        for idx, line in enumerate(lines):
            if "arrow-left" in line:
                start_line = max(0, idx - 4)
                end_line = min(len(lines), idx + 8)
                print(f"Line {idx+1}:")
                for i in range(start_line, end_line):
                    print(f"  {i+1}: {lines[i]}")
        print("="*40 + "\n")
