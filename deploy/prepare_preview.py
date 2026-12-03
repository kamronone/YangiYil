"""Build a disposable deployment source directory. Never copy .env files."""
from pathlib import Path
import shutil
import sys

ROOT=Path(__file__).resolve().parents[1]
FRONT_FILES=("index.html","package.json","package-lock.json","postcss.config.cjs","tailwind.config.cjs","tsconfig.json","vite.config.ts")
BACK_FILES=("__init__.py","main.py","db.py","auth.py","api.py","domain.py","passkeys.py","security.py","notifications.py","admin.py","friends.py","telegram_bot.py")

def prepare(destination:Path):
    destination.mkdir(parents=True,exist_ok=False)
    for name in FRONT_FILES:
        source=ROOT/"frontend"/name
        if source.exists():
            shutil.copy2(source,destination/name)
        elif name!="package-lock.json":
            raise FileNotFoundError(source)
    for name in ("src","public"):
        shutil.copytree(ROOT/"frontend"/name,destination/name,ignore=shutil.ignore_patterns(".env*","__pycache__","*.pyc"))
    (destination/"backend").mkdir()
    for name in BACK_FILES:
        shutil.copy2(ROOT/"backend"/name,destination/"backend"/name)
    shutil.copytree(ROOT/"deploy"/"preview",destination,dirs_exist_ok=True)
    print("Preview source prepared:",destination)

if __name__=="__main__":
    if len(sys.argv)!=2:
        raise SystemExit("Usage: python deploy/prepare_preview.py /path/to/new-preview-directory")
    prepare(Path(sys.argv[1]).resolve())
