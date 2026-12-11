"""Generate complete, indexable pages from original templates and Markdown."""
from pathlib import Path
from html import escape
import json
import math
import re
import textwrap
from datetime import datetime, timezone
from email.utils import format_datetime
from xml.etree.ElementTree import Element, SubElement, tostring

import markdown

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
CONTENT = ROOT / "content"
BASE_URL = "https://wallacetang.com"
NAV = [("About", "/about"), ("Games", "/games"), ("Writing", "/writing"), ("Notes", "/notes"), ("Photos", "/photography"), ("Work", "/showcase")]


def reading_time(text):
    return max(1, math.ceil(len(re.findall(r"\b\w+\b", text)) / 200))


def pdf_document(title, source):
    """A one-page, selectable-text PDF for the short reference notes."""
    plain = re.sub(r"[#*`\[\]]", "", source)
    lines = [title, "Wallace Tang / website reference notes", ""]
    for line in plain.splitlines():
        lines.extend(textwrap.wrap(line, 83) or [""])
    def literal(value):
        return value.encode("latin-1", "replace").decode("latin-1").replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    commands = "BT /F1 10 Tf 48 790 Td 14 TL\n" + "\n".join(f"({literal(line)}) Tj T*" for line in lines) + "\nET"
    stream = commands.encode("latin-1")
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>", b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"\nendstream"]
    output = b"%PDF-1.4\n"; offsets = [0]
    for index, obj in enumerate(objects, 1):
        offsets.append(len(output)); output += f"{index} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(output)
    output += f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode()
    output += b"".join(f"{offset:010d} 00000 n \n".encode() for offset in offsets[1:])
    return output + f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()


def board_section():
    return '''<section class="board-section" aria-labelledby="board-title"><div class="section-heading"><div><h2 id="board-title">The dorm door</h2><p>What made you smile today?</p></div><button class="primary-button" data-new-note>Leave a note ↗</button></div><div class="notice-board"><div class="board-topline"><span class="tiny-dot"></span>OPEN TO EVERYONE<span class="board-question">make yourself at home.</span></div><p class="board-error" id="board-error" role="status" hidden></p><div class="notes-grid" id="notes-grid" aria-label="Public message board" aria-busy="true"></div><div class="board-bottom"><span id="board-count" role="status">Opening the door…</span><button class="refresh-board" id="refresh-board">Refresh ↻</button></div></div><noscript><p>The live board needs JavaScript to load shared notes and the drawing pad.</p></noscript></section>'''


def build_site():
    generated = PUBLIC / "generated"
    generated.mkdir(exist_ok=True)
    catalog = json.loads((CONTENT / "catalog.json").read_text())
    template = (ROOT / "templates/base.html").read_text()
    board = (ROOT / "templates/board.html").read_text()
    routes = {}

    def page(path, title, body, section="", description="Wallace Tang's personal space: writing, projects, notes, photography, and a shared dorm-door board.", article=False):
        filename = (path.strip("/").replace("/", "--") or "home") + ".html"
        full_title = f"{title} — Wallace Tang" if path != "/" else "Wallace Tang"
        nav = "".join(f'<a href="{url}"' + (' aria-current="page"' if section == url else '') + f'>{label}</a>' for label, url in NAV)
        values = {"title": escape(full_title), "description": escape(description, quote=True), "canonical": BASE_URL + ("/" if path == "/" else path), "ogtype": "article" if article else "website", "page": section.strip("/") or "home", "nav": nav, "main": body, "board": board}
        html = re.sub(r"\{\{(\w+)\}\}", lambda match: values[match[1]], template)
        (generated / filename).write_text(html)
        routes[path] = filename

    home = '''<section class="home-intro"><div><h1>Hi, I'm Wallace.</h1><p>A place for things I make, thoughts I want to keep, and the little things in between.</p><p>Glad you stopped by.</p></div><div class="portrait-mark" aria-hidden="true"><svg viewBox="0 0 110 110"><path d="M20 36 34 80 55 42 75 80 90 30M24 23h15M77 91h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></div></section><section class="visitor-section" aria-label="A few ways in"><p class="muted">Are you…</p><div class="visitor-options" role="group" aria-label="Choose your way in"><a href="/" data-visitor="exploring" aria-current="true">Just exploring</a><a href="/?visitor=gamer" data-visitor="gamer">A gamer</a><a href="/?visitor=recruiter" data-visitor="recruiter">A recruiter</a></div><p id="visitor-description" aria-live="polite">Start with the <a href="/writing">writing</a>, look through <a href="/showcase">things I've made</a>, or leave a little mark on <a href="/door">the door</a>.</p></section>'''
    page("/", "Wallace Tang", home + board_section())
    page("/door", "The dorm door", '<div class="page-intro"><span class="kicker">A SHARED LITTLE SPACE</span><h1>Leave a little of yourself.</h1><p>A few words, a quick doodle, a hello. No account needed.</p></div>' + board_section())
    page("/about", "About", '''<div class="page-intro"><span class="kicker">A LITTLE CONTEXT</span><h1>About this corner.</h1><p>I'm Wallace Tang. This is my space for writing, things made, and moments worth keeping.</p></div><section class="about-section"><h2>What lives here</h2><details open><summary>Things I'm making <span>01</span></summary><p>The first project in the collection is this website itself: a notebook, a shoebox, and a shared dorm door. <a href="/showcase">Explore the project →</a></p></details><details><summary>A few words <span>02</span></summary><p>A home for thoughts that need a little more room, alongside reference notes and longer field guides. <a href="/writing">Open the notebook →</a></p></details><details><summary>A shoebox of moments <span>03</span></summary><p>The photography collection is waiting for its first real photos. No borrowed memories, no stock-photo stand-ins. <a href="/photography">Visit the shoebox →</a></p></details></section><section class="about-section"><h2>Say hello</h2><p>The best way to reach me is <a href="mailto:wallacelhtang@gmail.com">email</a>. You can also find me on <a href="https://github.com/wallacelhtang">GitHub</a>, or <a href="mailto:wallacelhtang@gmail.com?subject=Resume%20request">request my résumé</a>.</p><p class="muted">Or just leave a note. That's what the door is for.</p></section>''', "/about")

    lists = []
    feed_entries = []
    for collection, prefix in [("posts", "/writing"), ("books", "/books"), ("notes", "/notes")]:
        for entry in catalog[collection]:
            slug = entry["slug"]
            source = (CONTENT / collection / f"{slug}.md").read_text()
            md = markdown.Markdown(extensions=["toc", "fenced_code", "tables", "footnotes", "sane_lists"], extension_configs={"toc": {"permalink": False}})
            html = md.convert(source)
            minutes = reading_time(source)
            url = f"{prefix}/{slug}"
            heading = f'<a class="back-link" href="/{"notes" if collection == "notes" else "writing"}">← All {"notes" if collection == "notes" else "writing"}</a><header class="article-heading"><span class="kicker">{escape(entry.get("kind", "REFERENCE NOTE"))}</span><h1>{escape(entry["title"])}</h1><p class="article-meta">{escape(entry.get("date", "WEBSITE REFERENCE"))} <span>· {minutes} MIN READ</span></p></header>'
            if collection == "books":
                toc = f'<details class="book-toc" open><summary>On this page</summary><nav aria-label="Table of contents">{md.toc}</nav></details>'
                body = heading + f'<div class="book-layout">{toc}<article class="prose book-prose">{html}</article></div>'
            else:
                body = heading + f'<article class="prose">{html}</article>'
            if collection == "notes":
                (generated / f"{slug}.pdf").write_bytes(pdf_document(entry["title"], source))
                body += f'<p><a class="download-link" href="/generated/{slug}.pdf" download>Download this note as a PDF ↓</a></p>'
            page(url, entry["title"], body, "/notes" if collection == "notes" else "/writing", entry["description"], article=True)
            if collection in ("posts", "books"):
                lists.append((collection, f'<a class="writing-row" href="{url}"><time datetime="{entry["date"]}">{datetime.fromisoformat(entry["date"]).strftime("%b %d")}</time><span><strong>{escape(entry["title"])}</strong><small>{escape(entry["description"])}</small><span class="row-meta">{escape(entry["kind"])} · {minutes} min read</span></span><span aria-hidden="true">↗</span></a>'))
                feed_entries.append((entry, url, html))

    writing = '<div class="page-intro"><span class="kicker">THE OCCASIONAL FIELD NOTE</span><h1>Writing.</h1><p>Thoughts, notes, and things worth remembering.</p></div><section><h2 class="list-heading">Posts <span>2026</span></h2>' + ''.join(row for kind, row in lists if kind == "posts") + '</section><section class="book-list"><h2 class="list-heading">Books & field guides</h2>' + ''.join(row for kind, row in lists if kind == "books") + '</section><p class="quiet-note">Read at your own pace. <a href="/feed.xml">Subscribe by RSS ↗</a></p>'
    page("/writing", "Writing", writing, "/writing")
    notes = '<div class="page-intro"><span class="kicker">A WORKING REFERENCE SHELF</span><h1>Notes.</h1><p>Short references for making and caring for a small website. Hover or focus a title for a preview; read online or keep a PDF.</p></div><details class="disclaimer"><summary>A note on these notes</summary><p>These are original website reference notes, not a claim about courses Wallace has taken. Personal course notes can be added to this same shelf.</p></details>'
    for category in dict.fromkeys(entry["category"] for entry in catalog["notes"]):
        notes += f'<section class="notes-section"><h2>{escape(category)}</h2>'
        for entry in catalog["notes"]:
            if entry["category"] != category: continue
            notes += f'<div class="note-row"><a href="/notes/{entry["slug"]}" data-preview="{escape(entry["description"], quote=True)}">{escape(entry["title"])}</a><span class="note-code">{escape(entry["code"])}</span><a class="pdf-link" href="/generated/{entry["slug"]}.pdf" download aria-label="Download {escape(entry["title"], quote=True)} as PDF">PDF ↓</a></div>'
        notes += '</section>'
    page("/notes", "Notes", notes, "/notes")

    project = '''<article class="project-card" data-category="projects"><div class="project-graphic" aria-hidden="true"><span class="tiny-window"><i></i><i></i><i></i><b>hello, internet.</b><em>✳ &nbsp; hello! &nbsp; ↗</em></span></div><div><span class="kicker">001 / INDEPENDENT WEB</span><h2>This little website.</h2><p>A notebook, a shoebox, and a digital dorm door. The first thing in the collection is the collection itself.</p><div class="project-links"><a href="/door">Try the board ↗</a><a href="https://github.com/wallacelhtang/portfolio" target="_blank" rel="noreferrer">View the code ↗</a></div></div></article>'''
    page("/showcase", "Things made", '<div class="page-intro"><span class="kicker">A GROWING COLLECTION</span><h1>Things & moments.</h1><p>A place for projects, small wins, and photographs.</p></div><div class="filters" role="group" aria-label="Showcase filter"><button data-filter="all" aria-pressed="true">Everything</button><button data-filter="projects" aria-pressed="false">Projects</button><button data-filter="photos" aria-pressed="false">Photos</button></div>' + project + '<div class="photo-empty" data-category="photos"><span aria-hidden="true">▧</span><h2>Still filling the shoebox.</h2><p>The photo collection is waiting for its first real moments.</p><a href="/photography">Open photography →</a></div>', "/showcase")

    gallery = '<div class="page-intro"><span class="kicker">THROUGH A SMALLER FRAME</span><h1>Photography.</h1><p>A shoebox of moments, still waiting for its first photographs.</p></div>'
    if not catalog["photos"]:
        gallery += '<section class="empty-gallery" id="empty-gallery"><span class="empty-frame" aria-hidden="true">+</span><h2>Not everything needs filling yet.</h2><p>Real photos will live here. Until then, this space stays honest.</p><a class="subtle-button" href="/photography?demo=1" id="preview-gallery">Preview the gallery with sample artwork →</a></section>'
    gallery += '<p class="demo-label" id="demo-label" hidden>GALLERY PREVIEW · Original illustrations, not personal photographs. <a href="/photography">Close preview</a></p><section class="masonry" id="photo-grid" aria-label="Image collection"></section>'
    (generated / "photos.json").write_text(json.dumps(catalog["photos"]))
    studies = []
    palettes = [("#e5d6bd", "#536b57", "#aeb896"), ("#d2dde1", "#354d5a", "#7e9eaa"), ("#dfcbc2", "#745a4a", "#b28a70"), ("#e5dfc6", "#697158", "#b9bb91"), ("#c7d5d4", "#355d60", "#80a3a0"), ("#e8d9cb", "#946748", "#c6a280")]
    names = ["A quiet horizon", "Blue, in layers", "The shape of afternoon", "Somewhere green", "A little further out", "The last warm light"]
    for i, (sky, dark, middle) in enumerate(palettes):
        height = [800, 480, 680, 500, 760, 440][i]
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 {height}"><rect width="640" height="{height}" fill="{sky}"/><circle cx="{150+i*47}" cy="{height*.24}" r="60" fill="{middle}" opacity=".6"/><path d="M0 {height*.65} Q220 {height*.2} 640 {height*.64} V{height} H0Z" fill="{middle}"/><path d="M0 {height*.8} Q350 {height*.45} 640 {height*.82} V{height} H0Z" fill="{dark}"/><path d="M0 {height*.91} Q300 {height*.75} 640 {height*.95}" fill="none" stroke="{sky}" opacity=".4" stroke-width="2"/></svg>'
        (generated / f"study-{i}.svg").write_text(svg)
        studies.append({"src": f"/generated/study-{i}.svg", "alt": f"Original abstract landscape illustration in {['sage','blue','clay','olive','teal','ochre'][i]} tones", "caption": names[i] + " / illustration", "width": 640, "height": height})
    (generated / "studies.json").write_text(json.dumps(studies))
    page("/photography", "Photography", gallery, "/photography")
    page("/games", "A small diversion", '''<div class="page-intro"><span class="kicker">JUST FOR A MINUTE</span><h1>A small diversion.</h1><p>An original little memory game. Find eight matching pairs. No timer, no rush.</p></div><section class="memory-game" aria-labelledby="game-title"><div class="game-heading"><h2 id="game-title">Pairs</h2><button id="reset-game" class="subtle-button" type="button">New game ↻</button></div><p id="game-status" aria-live="polite">Choose a card to begin.</p><div class="memory-grid" id="memory-grid" aria-label="Memory cards"></div><p class="muted" id="game-best"></p><noscript>This little game needs JavaScript.</noscript></section>''', "/games")
    page("/404", "A little lost?", '<div class="page-intro not-found"><span class="kicker">404 / A WRONG TURN</span><h1>A little lost?</h1><p>This corner does not exist, but the door is still open.</p><a class="subtle-button" href="/">Back to the front door →</a></div>')

    rss = Element("rss", version="2.0"); channel = SubElement(rss, "channel")
    for tag, value in [("title", "Wallace Tang — writing"), ("link", BASE_URL), ("description", "Writing and field guides from Wallace Tang's personal website.")]: SubElement(channel, tag).text = value
    for entry, url, html in sorted(feed_entries, key=lambda row: row[0]["date"], reverse=True):
        item = SubElement(channel, "item")
        for tag, value in [("title", entry["title"]), ("link", BASE_URL + url), ("guid", BASE_URL + url), ("description", html), ("pubDate", format_datetime(datetime.fromisoformat(entry["date"]).replace(tzinfo=timezone.utc)))]: SubElement(item, tag).text = value
    (PUBLIC / "feed.xml").write_bytes(tostring(rss, encoding="utf-8", xml_declaration=True))
    sitemap = Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for path in routes:
        if path != "/404": SubElement(SubElement(sitemap, "url"), "loc").text = BASE_URL + path
    (PUBLIC / "sitemap.xml").write_bytes(tostring(sitemap, encoding="utf-8", xml_declaration=True))
    (generated / "routes.json").write_text(json.dumps(routes))
    return routes


if __name__ == "__main__":
    print(f"Generated {len(build_site())} pages, RSS, sitemap and note PDFs.")
