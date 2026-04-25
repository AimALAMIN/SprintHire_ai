import os

file_path = r"d:\all files\Documents\MY PROJECTS\SprintHire_ai\backend\core\settings.py"
with open(file_path, "rb") as f:
    content = f.read()

# Replace null bytes
clean_content = content.replace(b'\x00', b'')

with open(file_path, "wb") as f:
    f.write(clean_content)

print("Fixed settings.py")
