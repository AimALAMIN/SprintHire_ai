import os

def replace_in_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # We replace "http://localhost:8000" with ${process.env.NEXT_PUBLIC_API_URL}
    # For strings like `"http://localhost:8000/api/..."`, it becomes `` `${process.env.NEXT_PUBLIC_API_URL}/api/...` ``
    # Let's handle string replacement carefully.
    
    new_content = content
    
    # Simple replace of `http://localhost:8000
    # There are two cases:
    # 1. `"http://localhost:8000/..."` -> `` `${process.env.NEXT_PUBLIC_API_URL}/...` ``
    # 2. `\http://localhost:8000/...` (already template literal) -> `\${process.env.NEXT_PUBLIC_API_URL}/...`

    import re
    # Case 1: Template literal already has `http://localhost:8000
    # e.g. `http://localhost:8000/api/jobs/company/jobs/${jobId}/`
    new_content = new_content.replace('`http://localhost:8000', '`${process.env.NEXT_PUBLIC_API_URL}')
    
    # Case 2: Standard string `"http://localhost:8000..."`
    # We replace "http://localhost:8000/api/..." with `${process.env.NEXT_PUBLIC_API_URL}/api/...`
    # regex to find "http://localhost:8000/something"
    new_content = re.sub(r'"http://localhost:8000(/[^"]*)"', r'`${process.env.NEXT_PUBLIC_API_URL}\1`', new_content)
    
    # Any leftovers
    new_content = new_content.replace('"http://localhost:8000"', 'process.env.NEXT_PUBLIC_API_URL')
    
    if new_content != content:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated {filepath}")

for root, dirs, files in os.walk('frontend/src/app'):
    for file in files:
        if file.endswith('.tsx') or file.endswith('.ts'):
            replace_in_file(os.path.join(root, file))

print("Done")
