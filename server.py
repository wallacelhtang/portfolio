"""Wallace's website. A small WSGI app with a persistent SQLite guestbook."""
import hashlib
import hmac
import json
import math
import mimetypes
import os
from pathlib import Path
import secrets
import sqlite3
import time
from http.cookies import SimpleCookie
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "public"
COLORS = {"yellow", "pink", "blue", "green"}


class Website:
    def __init__(self, data_dir=None):
        self.data_dir = Path(data_dir or os.environ.get("DATA_DIR", ROOT / "data"))
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.database = self.data_dir / "guestbook.sqlite3"
        with self.connect() as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("""CREATE TABLE IF NOT EXISTS notes (
                id TEXT PRIMARY KEY, author TEXT NOT NULL, message TEXT NOT NULL,
                strokes TEXT NOT NULL, color TEXT NOT NULL, created REAL NOT NULL,
                delete_hash TEXT NOT NULL, visitor TEXT NOT NULL)""")
            db.execute("CREATE INDEX IF NOT EXISTS notes_created ON notes(created)")

    def connect(self):
        db = sqlite3.connect(self.database, timeout=10)
        db.row_factory = sqlite3.Row
        return db

    def __call__(self, env, start_response):
        path = env.get("PATH_INFO", "/")
        method = env.get("REQUEST_METHOD", "GET")
        headers = [("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "strict-origin-when-cross-origin"),
                   ("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'")]

        def respond(code, body, content_type="application/json; charset=utf-8", extra=()):
            if isinstance(body, (dict, list)):
                body = json.dumps(body, ensure_ascii=False).encode()
            elif isinstance(body, str):
                body = body.encode()
            start_response(code, headers + [("Content-Type", content_type), ("Content-Length", str(len(body)))] + list(extra))
            return [b"" if method == "HEAD" else body]

        try:
            if path == "/healthz" and method in ("GET", "HEAD"):
                return respond("200 OK", {"ok": True})
            if path.startswith("/api/"):
                headers.append(("Cache-Control", "no-store"))
                if method not in ("GET", "HEAD"):
                    origin = env.get("HTTP_ORIGIN")
                    if env.get("HTTP_SEC_FETCH_SITE") == "cross-site" or (origin and urlsplit(origin).netloc != env.get("HTTP_HOST")):
                        return respond("403 Forbidden", {"error": "Please post from this website."})
                if path == "/api/notes" and method in ("GET", "HEAD"):
                    with self.connect() as db:
                        rows = db.execute("SELECT id, author, message, strokes, color, created FROM notes ORDER BY created DESC LIMIT 60").fetchall()
                        count = db.execute("SELECT count(*) FROM notes").fetchone()[0]
                    notes = [dict(row) for row in rows]
                    for note in notes:
                        note["strokes"] = json.loads(note["strokes"])
                    return respond("200 OK", {"notes": notes, "total": count})
                if path == "/api/notes" and method == "POST":
                    if env.get("CONTENT_TYPE", "").split(";")[0] != "application/json":
                        return respond("415 Unsupported Media Type", {"error": "Please send a JSON note."})
                    try:
                        length = int(env.get("CONTENT_LENGTH") or 0)
                    except ValueError:
                        length = 0
                    if not 0 < length <= 100_000:
                        return respond("413 Payload Too Large", {"error": "That note is too large. Try a smaller drawing."})
                    try:
                        body = json.loads(env["wsgi.input"].read(length))
                        note = validate_note(body)
                    except (ValueError, TypeError, KeyError):
                        return respond("400 Bad Request", {"error": "Add a message (up to 280 characters) or a drawing, and try again."})
                    cookie = SimpleCookie()
                    try:
                        cookie.load(env.get("HTTP_COOKIE", ""))
                    except Exception:
                        pass
                    visitor = cookie["visitor"].value if "visitor" in cookie else ""
                    if len(visitor) != 48 or any(c not in "0123456789abcdef" for c in visitor):
                        visitor = secrets.token_hex(24)
                    # Per-browser throttling plus a global cap limits accidental spam.
                    now = time.time()
                    with self.connect() as db:
                        db.execute("BEGIN IMMEDIATE")
                        recent = db.execute("SELECT count(*) FROM notes WHERE visitor=? AND created>?", (visitor, now - 60)).fetchone()[0]
                        global_recent = db.execute("SELECT count(*) FROM notes WHERE created>?", (now - 60,)).fetchone()[0]
                        if recent >= 3 or global_recent >= 30:
                            return respond("429 Too Many Requests", {"error": "The door is a little busy. Try again in a minute."}, extra=[("Retry-After", "60")])
                        note_id, token = secrets.token_hex(12), secrets.token_urlsafe(32)
                        db.execute("INSERT INTO notes VALUES (?,?,?,?,?,?,?,?)", (note_id, note["author"], note["message"], json.dumps(note["strokes"]), note["color"], now, hashlib.sha256(token.encode()).hexdigest(), visitor))
                    secure = "; Secure" if env.get("wsgi.url_scheme") == "https" or env.get("HTTP_X_FORWARDED_PROTO") == "https" else ""
                    return respond("201 Created", {"id": note_id, "deleteToken": token}, extra=[("Set-Cookie", f"visitor={visitor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000{secure}")])
                if path.startswith("/api/notes/") and method == "DELETE":
                    note_id = path.rsplit("/", 1)[-1]
                    authorization = env.get("HTTP_AUTHORIZATION", "")
                    token = authorization.removeprefix("Bearer ") if authorization.startswith("Bearer ") else ""
                    admin = os.environ.get("BOARD_ADMIN_TOKEN", "")
                    with self.connect() as db:
                        row = db.execute("SELECT delete_hash FROM notes WHERE id=?", (note_id,)).fetchone()
                        allowed = row and token and (hmac.compare_digest(hashlib.sha256(token.encode()).hexdigest(), row["delete_hash"]) or (admin and hmac.compare_digest(token, admin)))
                        if not allowed:
                            return respond("403 Forbidden", {"error": "Only the author or site owner can remove this note."})
                        db.execute("DELETE FROM notes WHERE id=?", (note_id,))
                    return respond("200 OK", {"ok": True})
                return respond("404 Not Found", {"error": "Not found."})
            if method not in ("GET", "HEAD"):
                return respond("405 Method Not Allowed", "Method not allowed.", "text/plain; charset=utf-8", [("Allow", "GET, HEAD")])
            if path.rstrip("/") == "/blog":
                return respond("308 Permanent Redirect", b"", "text/html; charset=utf-8", [("Location", "/writing")])
            pages = {"/": "index.html", "/writing": "index.html", "/showcase": "index.html", "/writing/leaving-the-door-open": "index.html"}
            filename = (STATIC / pages.get(path.rstrip("/") or "/", path.lstrip("/"))).resolve()
            if not filename.is_relative_to(STATIC) or not filename.is_file():
                return respond("404 Not Found", (STATIC / "index.html").read_bytes(), "text/html; charset=utf-8")
            mime = mimetypes.guess_type(filename)[0] or "application/octet-stream"
            if mime.startswith("text/") or mime == "application/javascript":
                mime += "; charset=utf-8"
            return respond("200 OK", filename.read_bytes(), mime, [("Cache-Control", "no-cache")])
        except (sqlite3.Error, OSError):
            import logging
            logging.exception("Website request failed")
            return respond("503 Service Unavailable", {"error": "The door is stuck for a moment. Please try again."})


def validate_note(body):
    if not isinstance(body, dict):
        raise ValueError()
    author = body.get("author", "").strip() if isinstance(body.get("author", ""), str) else None
    message = body.get("message", "").strip() if isinstance(body.get("message", ""), str) else None
    strokes = body.get("strokes", [])
    color = body.get("color", "yellow")
    if author is None or message is None or len(author) > 32 or len(message) > 280 or not isinstance(color, str) or color not in COLORS:
        raise ValueError()
    if not isinstance(strokes, list) or len(strokes) > 100:
        raise ValueError()
    points = 0
    for stroke in strokes:
        if not isinstance(stroke, dict) or stroke.get("color") not in ("#34332f", "#bd563b", "#42634b", "#486486"):
            raise ValueError()
        if not isinstance(stroke.get("points"), list) or not stroke["points"]:
            raise ValueError()
        points += len(stroke["points"])
        for point in stroke["points"]:
            if not isinstance(point, list) or len(point) != 2 or not all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) and 0 <= v <= 1 for v in point):
                raise ValueError()
    if points > 3000 or not (message or strokes):
        raise ValueError()
    return {"author": author or "a passerby", "message": message, "strokes": strokes, "color": color}


if __name__ == "__main__":
    from waitress import serve
    serve(Website(), host="0.0.0.0", port=int(os.environ.get("PORT", "8000")))
