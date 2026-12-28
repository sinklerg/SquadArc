"""Prepare local map resources for the source checkout or Windows package."""
import argparse
import os
from pathlib import Path
import subprocess
import sys

parser = argparse.ArgumentParser()
parser.add_argument('--app', action='store_true', help='Install maps into App04/web')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
folder = root / ('App04' if args.app else 'desktop') / 'web'
if not (folder / 'index.html').is_file():
    raise SystemExit('Missing application files in ' + str(folder))
(folder / 'maps').mkdir(exist_ok=True)
for tool in ['fetch.py', 'terrain.py']:
    subprocess.run([sys.executable, str(root / 'data-source' / tool)],
                   cwd=root, env={**os.environ, 'SQUADARC_MAP_ROOT': str(folder)}, check=True)
print('Maps installed in', folder / 'maps')
