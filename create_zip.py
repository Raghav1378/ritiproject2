import os
import zipfile

def zipdir(path, ziph):
    # Walk through the source directory
    for root, dirs, files in os.walk(path):
        # Safely skip system and node weight directories
        for skip in ['node_modules', '.git', '__pycache__', '.vite', '.claude', 'dist', '.idea', '.vscode']:
            if skip in dirs:
                dirs.remove(skip)

        for file in files:
            # Skip pre-existing backups, dynamic system files, and logs
            if file.endswith('.pyc') or file.endswith('.zip') or file.endswith('.log'):
                continue
            if 'complete_backup' in file:
                continue

            file_path = os.path.join(root, file)
            # Calculate path relative to source_dir parent to include main folder name in the ZIP
            # or relative to source_dir to have contents directly. 
            # Let's use direct contents relative to the project folder.
            rel_path = os.path.relpath(file_path, path)
            ziph.write(file_path, rel_path)

source_dir = r"c:\Users\91800\Desktop\riti_project_2"
output_filename = r"c:\Users\91800\Desktop\riti_project_complete_backup2.zip"

print(f"Packing files from: {source_dir}")
print("Filtering node_modules, caches, and existing zips...")

try:
    zipf = zipfile.ZipFile(output_filename, 'w', zipfile.ZIP_DEFLATED)
    zipdir(source_dir, zipf)
    zipf.close()
    print("\n=============================================")
    print(f"SUCCESS: Created COMPLETE ZIP at:")
    print(f"{output_filename}")
    print("=============================================")
except Exception as e:
    print(f"ERROR: {str(e)}")
