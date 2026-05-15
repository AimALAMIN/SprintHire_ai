import os

file_path = r"d:\all files\Documents\MY PROJECTS\SprintHire_ai\backend\core\urls.py"
with open(file_path, "rb") as f:
    content = f.read()
    print(f"core/urls.py content: {repr(content)}")

file_path = r"d:\all files\Documents\MY PROJECTS\SprintHire_ai\backend\jobs\urls.py"
with open(file_path, "rb") as f:
    content = f.read()
    print(f"jobs/urls.py content: {repr(content)}")
