#!/usr/bin/env python3
# The release's version into the public pages: the website (docs/index.html: every `vX.Y.Z`, the zip's name, its
# download URL) and the README's install line (the zip's name, the release's tag link). The README's screenshot keys
# (`?v=`) are left alone: they change only with the pictures.
#   tools/site-version.py 0.9.11      (a leading v is accepted)
# Run by .github/workflows/site-version.yml on each published release, and by hand when bumping (docs/workflow.md),
# so the Action usually finds nothing to change. Never moves a page back to an older version.
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VER = r"\d+\.\d+\.\d+"


def key(v):
	return tuple(int(x) for x in v.split("."))


def main():
	if len(sys.argv) != 2:
		sys.exit("usage: site-version.py X.Y.Z")
	new = sys.argv[1].strip().lstrip("v")
	if not re.fullmatch(VER, new):
		sys.exit(f"not a version: {sys.argv[1]!r}")
	changed = []

	site = ROOT / "docs" / "index.html"
	if site.exists():
		s = site.read_text(encoding="utf-8")
		olds = set(re.findall(r"\bv(" + VER + r")\b", s)) | set(re.findall(r"BananaPlayer-(" + VER + r")-aarch64\.zip", s))
		if olds and max(key(o) for o in olds) > key(new):
			print(f"{site.relative_to(ROOT)}: already at {max(olds, key=key)}, newer than {new}: left alone")
		else:
			t = re.sub(r"\bv" + VER + r"\b", "v" + new, s)
			t = re.sub(r"BananaPlayer-" + VER + r"-aarch64\.zip", f"BananaPlayer-{new}-aarch64.zip", t)
			if t != s:
				site.write_text(t, encoding="utf-8")
				changed.append(str(site.relative_to(ROOT)))

	readme = ROOT / "README.md"
	s = readme.read_text(encoding="utf-8")
	olds = set(re.findall(r"BananaPlayer-(" + VER + r")-aarch64\.zip", s)) | set(re.findall(r"releases/tag/v(" + VER + r")", s))
	if olds and max(key(o) for o in olds) > key(new):
		print(f"README.md: already at {max(olds, key=key)}, newer than {new}: left alone")
	else:
		t = re.sub(r"BananaPlayer-" + VER + r"-aarch64\.zip", f"BananaPlayer-{new}-aarch64.zip", s)
		t = re.sub(r"releases/tag/v" + VER, f"releases/tag/v{new}", t)
		if t != s:
			readme.write_text(t, encoding="utf-8")
			changed.append("README.md")

	print(("updated to " + new + ": " + ", ".join(changed)) if changed else f"already at {new}: nothing to change")


if __name__ == "__main__":
	main()
