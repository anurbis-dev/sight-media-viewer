# Overrides the pyinstaller-hooks-contrib hook for PyMuPDF (hooks passed with --additional-hooks-dir win).
# Same data files, minus pymupdf/layout (~49 MB of ONNX models for document-layout analysis, pymupdf4llm) and
# pymupdf/mupdf-devel (C headers + static lib for building against MuPDF). Sight only renders pages and builds
# PDFs with Story; it never imports pymupdf.layout (the build scripts also pass --exclude-module pymupdf.layout,
# so find_spec() in the frozen app reports it as not installed).
from PyInstaller.utils.hooks import collect_data_files, is_module_satisfies

if is_module_satisfies('pymupdf >= 2.0'):
    datas = collect_data_files('pymupdf', excludes=['layout', 'mupdf-devel'])
