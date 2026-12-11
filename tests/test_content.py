"""Check that content is real server-rendered HTML, not a client-only shell."""
import json
import unittest
from xml.etree import ElementTree
from build import PUBLIC, build_site, reading_time


class ContentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.routes = build_site()

    def page(self, route):
        return (PUBLIC / "generated" / self.routes[route]).read_text()

    def test_markdown_article_and_metadata_are_rendered_without_javascript(self):
        html = self.page("/writing/leaving-the-door-open")
        self.assertIn("<blockquote>", html)
        self.assertIn("A place to put things", html)
        self.assertIn('property="og:type" content="article"', html)
        self.assertIn('rel="canonical" href="https://wallacetang.com/writing/leaving-the-door-open"', html)
        self.assertNotIn("{{main}}", html)

    def test_book_contents_deep_links_and_dynamic_reading_time(self):
        html = self.page("/books/a-small-website")
        self.assertIn('aria-label="Table of contents"', html)
        self.assertIn('href="#1-a-page-is-a-place"', html)
        self.assertIn('id="1-a-page-is-a-place"', html)
        self.assertEqual(reading_time("word " * 401), 3)
        self.assertEqual(reading_time(""), 1)

    def test_rss_and_sitemap_contain_real_published_routes(self):
        feed = ElementTree.parse(PUBLIC / "feed.xml")
        items = feed.findall("./channel/item")
        self.assertEqual(len(items), 2)
        for item in items:
            self.assertIn(item.findtext("link").removeprefix("https://wallacetang.com"), self.routes)
            self.assertTrue(item.findtext("pubDate"))
        sitemap = ElementTree.parse(PUBLIC / "sitemap.xml")
        locations = [node.text for node in sitemap.findall(".//{*}loc")]
        self.assertIn("https://wallacetang.com/photography", locations)
        self.assertNotIn("https://wallacetang.com/404", locations)

    def test_reference_notes_have_complete_downloadable_pdfs(self):
        for slug in ("web-foundations", "guestbook-design", "launch-checklist"):
            data = (PUBLIC / "generated" / f"{slug}.pdf").read_bytes()
            self.assertTrue(data.startswith(b"%PDF-1.4"))
            self.assertTrue(data.endswith(b"%%EOF\n"))
            self.assertIn(b"xref", data)
            self.assertIn(f"/generated/{slug}.pdf", self.page(f"/notes/{slug}"))

    def test_real_photo_collection_is_not_fabricated(self):
        self.assertEqual(json.loads((PUBLIC / "generated/photos.json").read_text()), [])
        studies = json.loads((PUBLIC / "generated/studies.json").read_text())
        self.assertEqual(len(studies), 6)
        self.assertTrue(all("illustration" in item["caption"] for item in studies))
        self.assertIn("not personal photographs", self.page("/photography"))


if __name__ == "__main__":
    unittest.main()
