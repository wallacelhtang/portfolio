import io
import json
import tempfile
import unittest
from unittest.mock import patch

from server import Website


class WebsiteTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.site = Website(self.directory.name)

    def request(self, path="/api/notes", method="GET", body=None, headers=None, site=None):
        raw = json.dumps(body).encode() if body is not None else b""
        env = {"PATH_INFO": path, "REQUEST_METHOD": method, "HTTP_HOST": "example.com", "CONTENT_TYPE": "application/json", "CONTENT_LENGTH": str(len(raw)), "wsgi.input": io.BytesIO(raw)}
        env.update(headers or {})
        response = {}
        def start(status, response_headers):
            response["status"] = int(status.split()[0])
            response["headers"] = dict(response_headers)
        data = b"".join((site or self.site)(env, start))
        response["raw"] = data
        response["body"] = json.loads(data) if response["headers"]["Content-Type"].startswith("application/json") and data else None
        return response

    def test_persistence_and_visibility_to_another_visitor(self):
        posted = self.request(method="POST", body={"message": "hello from another room", "author": "friend", "color": "pink"})
        self.assertEqual(posted["status"], 201)
        restarted = Website(self.directory.name)
        notes = self.request(site=restarted)["body"]
        self.assertEqual(notes["total"], 1)
        self.assertEqual(notes["notes"][0]["message"], "hello from another room")
        self.assertNotIn("deleteToken", notes["notes"][0])
        self.assertNotIn("delete_hash", notes["notes"][0])
        self.assertNotIn("visitor", notes["notes"][0])

    def test_drawings_and_text_can_share_one_note(self):
        strokes = [{"color": "#34332f", "points": [[0.1, 0.2], [0.5, 0.6]]}]
        posted = self.request(method="POST", body={"message": "a doodle", "strokes": strokes})
        self.assertEqual(posted["status"], 201)
        self.assertEqual(self.request()["body"]["notes"][0]["strokes"], strokes)
        self.assertEqual(self.request()["body"]["notes"][0]["author"], "a passerby")

    def test_only_author_token_or_admin_can_delete(self):
        posted = self.request(method="POST", body={"message": "keep me"})["body"]
        url = "/api/notes/" + posted["id"]
        self.assertEqual(self.request(url, "DELETE")["status"], 403)
        self.assertEqual(self.request(url, "DELETE", headers={"HTTP_AUTHORIZATION": "Bearer wrong"})["status"], 403)
        removed = self.request(url, "DELETE", headers={"HTTP_AUTHORIZATION": "Bearer " + posted["deleteToken"]})
        self.assertEqual(removed["status"], 200)
        self.assertEqual(self.request()["body"]["total"], 0)
        other = self.request(method="POST", body={"message": "moderate me"})["body"]
        with patch.dict("os.environ", {"BOARD_ADMIN_TOKEN": "test-admin"}):
            self.assertEqual(self.request("/api/notes/" + other["id"], "DELETE", headers={"HTTP_AUTHORIZATION": "Bearer test-admin"})["status"], 200)

    def test_validation_rejects_blank_oversize_and_invalid_drawings(self):
        invalid = [{}, {"message": "x" * 281}, {"message": "ok", "author": 7}, {"message": "ok", "color": "red"}, {"strokes": [{"color": "#34332f", "points": [[float("nan"), 0]]}]}, {"strokes": [{"color": "#34332f", "points": [[2, 0]]}]}, {"strokes": [{"color": "red", "points": [[0, 0]]}]}, {"strokes": [{"color": "#34332f", "points": []}]}, {"strokes": [{"color": "#34332f", "points": [[0, 0]] * 3001}]}]
        for body in invalid:
            with self.subTest(body=str(body)[:70]):
                self.assertEqual(self.request(method="POST", body=body)["status"], 400)
        self.assertEqual(self.request(method="POST", body={"message": "x" * 100001})["status"], 413)

    def test_cross_site_posts_are_rejected(self):
        self.assertEqual(self.request(method="POST", body={"message": "no"}, headers={"HTTP_ORIGIN": "https://evil.example"})["status"], 403)
        self.assertEqual(self.request(method="POST", body={"message": "no"}, headers={"HTTP_SEC_FETCH_SITE": "cross-site"})["status"], 403)

    def test_browser_and_global_throttles(self):
        first = self.request(method="POST", body={"message": "one"})
        cookie = first["headers"]["Set-Cookie"].split(";", 1)[0]
        for _ in range(2):
            self.assertEqual(self.request(method="POST", body={"message": "two"}, headers={"HTTP_COOKIE": cookie})["status"], 201)
        self.assertEqual(self.request(method="POST", body={"message": "wait"}, headers={"HTTP_COOKIE": cookie})["status"], 429)
        for _ in range(27):
            self.assertEqual(self.request(method="POST", body={"message": "new visitor"})["status"], 201)
        self.assertEqual(self.request(method="POST", body={"message": "too many"})["status"], 429)

    def test_unknown_api_and_static_paths_and_head(self):
        for path in ("/writing", "/showcase", "/writing/leaving-the-door-open", "/style.css", "/app.js"):
            self.assertEqual(self.request(path)["status"], 200)
        for path in ("/api/missing", "/../server.py", "/server.py", "/missing"):
            self.assertEqual(self.request(path)["status"], 404)
        self.assertEqual(self.request("/", "HEAD")["raw"], b"")
        self.assertIn("Content-Security-Policy", self.request("/")["headers"])

    def test_blog_redirect_and_styled_404_shell(self):
        redirect = self.request("/blog")
        self.assertEqual(redirect["status"], 308)
        self.assertEqual(redirect["headers"]["Location"], "/writing")
        missing = self.request("/not-a-real-page")
        self.assertEqual(missing["status"], 404)
        self.assertIn(b'Main navigation', missing["raw"])
        self.assertIn(b'/site.js', missing["raw"])

    def test_script_text_is_stored_as_data_not_html(self):
        text = '<script>alert("hello")</script>'
        self.assertEqual(self.request(method="POST", body={"message": text})["status"], 201)
        self.assertEqual(self.request()["body"]["notes"][0]["message"], text)
        self.assertTrue(self.request()["headers"]["Content-Type"].startswith("application/json"))


if __name__ == "__main__":
    unittest.main()
