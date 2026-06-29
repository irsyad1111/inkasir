import os

src_dir = 'src'
replacements = {
    '#fe961f': '#f06209',
    '#fe961F': '#f06209',
    '#FE961F': '#f06209'
}

count = 0
for root, dirs, files in os.walk(src_dir):
    for file in files:
        if file.endswith(('.ts', '.tsx')):
            path = os.path.join(root, file)
            with open(path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            new_content = content
            changed = False
            for old, new in replacements.items():
                if old in new_content:
                    new_content = new_content.replace(old, new)
                    changed = True
            
            if changed:
                with open(path, 'w', encoding='utf-8') as f:
                    f.write(new_content)
                print(f'Updated: {path}')
                count += 1

print(f'Completed. Updated {count} files.')
