"""Read the local pilot archive without extracting customer data into Git."""
import pathlib
import subprocess
import sys
import zipfile

archive = pathlib.Path(sys.argv[1])
with zipfile.ZipFile(archive) as source:
    lines = source.read("sample_conversations.jsonl")
script = pathlib.Path(__file__).with_suffix(".mjs")
sys.exit(subprocess.run(["node", str(script)], input=lines).returncode)
