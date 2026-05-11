import os
import zipfile

def zipdir(path, ziph):
    # ziph is zipfile handle
    for root, dirs, files in os.walk(path):
        # skip large directories
        if 'node_modules' in dirs:
            dirs.remove('node_modules')
        if '.git' in dirs:
            dirs.remove('.git')
        if '__pycache__' in dirs:
            dirs.remove('__pycache__')
        if '.vite' in dirs:
            dirs.remove('.vite')

        for file in files:
            if file.endswith('.pyc') or file.endswith('.zip'):
                continue
            file_path = os.path.join(root, file)
            rel_path = os.path.relpath(file_path, os.path.join(path, '..'))
            ziph.write(file_path, rel_path)

source_dir = r"c:\Users\91800\Desktop\riti_project_2\manthaan_rules_engine"
output_filename = r"c:\Users\91800\Desktop\riti_project_2\manthaan_rules_engine_shareable.zip"

zipf = zipfile.ZipFile(output_filename, 'w', zipfile.ZIP_DEFLATED)
zipdir(source_dir, zipf)
zipf.close()

print(f"Created ZIP at: {output_filename}")
