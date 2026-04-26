import os
import re

def fix_project():
    # 1. Fix Gemini model names in backend
    print("Updating Gemini model names...")
    backend_dir = 'backend'
    for root, dirs, files in os.walk(backend_dir):
        for file in files:
            if file.endswith('.py'):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Replace any gemini model with gemini-2.5-flash
                new_content = re.sub(r"genai\.GenerativeModel\(['\"].*?['\"]\)", "genai.GenerativeModel('gemini-2.5-flash')", content)
                
                if content != new_content:
                    with open(path, 'w', encoding='utf-8') as f:
                        f.write(new_content)
                    print(f"  Updated {path}")

    # 2. Fix API URLs in frontend
    print("Updating Frontend API URLs...")
    frontend_dir = 'frontend/src'
    for root, dirs, files in os.walk(frontend_dir):
        for file in files:
            if file.endswith(('.tsx', '.ts', '.js')):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Replace localhost:8000 with 127.0.0.1:8000
                new_content = content.replace("localhost:8000", "127.0.0.1:8000")
                
                if content != new_content:
                    with open(path, 'w', encoding='utf-8') as f:
                        f.write(new_content)
                    print(f"  Updated {path}")

if __name__ == "__main__":
    fix_project()
