import zipfile, os

backend_dir = r"c:\Projects\Unilever - Pixel\Unilever_Pixel_Image_Correction\backend"
zip_path    = r"c:\Projects\Unilever - Pixel\Unilever_Pixel_Image_Correction\backend_deploy.zip"

skip_dirs  = {"__pycache__", ".pytest_cache", "tests"}
skip_files = {".env"}

if os.path.exists(zip_path):
    os.remove(zip_path)

with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk(backend_dir):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        for fname in files:
            if fname in skip_files:
                continue
            full = os.path.join(root, fname)
            arcname = os.path.relpath(full, backend_dir).replace("\\", "/")
            zf.write(full, arcname)

size = os.path.getsize(zip_path) / 1024
print(f"Created backend_deploy.zip ({size:.0f} KB)")

with zipfile.ZipFile(zip_path) as zf:
    for name in list(zf.namelist())[:10]:
        print(f"  {name}")
