"""Check Jekyll output using only the Python standard library."""
import json
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

root = Path(sys.argv[1] if len(sys.argv) > 1 else "_site").resolve()
if not (root / "index.html").exists():
    raise SystemExit(f"Build the site first. Cannot find {root / 'index.html'}")


class Page(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.links = []
        self.ids = set()
        self.headings = 0
        self.feed(file.read_text(encoding="utf-8"))
        assert self.headings == 1, f"Expected one main heading in {file}"

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.headings += tag == "h1"
        if "id" in attrs:
            assert attrs["id"] not in self.ids, f"Duplicate id {attrs['id']}"
            self.ids.add(attrs["id"])
        for key in ("href", "src"):
            if attrs.get(key):
                self.links.append(attrs[key])


def target(path):
    file = root / unquote(path).lstrip("/")
    return file / "index.html" if path.endswith("/") else file


pages = {file: Page(file) for file in root.rglob("*.html")}
for file, page in pages.items():
    for link in page.links:
        url = urlsplit(link)
        if url.scheme or url.netloc:
            continue
        dest = target(url.path) if url.path.startswith("/") else file.parent / url.path if url.path else file
        assert dest.is_file(), f"Broken link from {file} to {link}"
        if url.fragment and dest in pages:
            assert unquote(url.fragment) in pages[dest].ids, f"Missing anchor in {link}"

posts = json.loads((root / "posts.json").read_text(encoding="utf-8"))
assert len(posts) == len({p["url"] for p in posts}), "Duplicate post URL"
for post in posts:
    assert target(post["url"]) in pages and post["html"].strip(), post["path"]

feed = ET.parse(root / "feed.xml")
for item in feed.findall("./channel/item"):
    assert target(urlsplit(item.findtext("link")).path) in pages
    assert item.findtext("description").strip()
sitemap = ET.parse(root / "sitemap.xml")
locations = {target(urlsplit(node.text).path) for node in sitemap.findall(".//{*}loc")}
expected = set(pages) - {root / "404.html"}
assert locations == expected, f"Check sitemap URLs: {locations ^ expected}"
print(f"OK: {len(pages)} pages, {len(posts)} articles, {len(locations)} sitemap entries")
