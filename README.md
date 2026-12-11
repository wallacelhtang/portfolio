# Wallace Tang

Personal website for [wallacetang.com](https://wallacetang.com).

An intentionally small personal website: a home page with a shared dorm-door
message board, a writing page, and a project/photo showcase. The design takes
inspiration from [plett.dev](https://plett.dev)'s quiet, personal approach, but
the code and design here are original. No copied personal content or photos.

## Run it

You need Python 3.10 or newer. There is no Node.js build step.

```sh
./setup.sh
.venv/bin/python server.py
```

Open <http://localhost:8000>. To use a different port, run
`PORT=8080 .venv/bin/python server.py`.

The server is [Waitress](https://docs.pylonsproject.org/projects/waitress/en/stable/),
a production WSGI server. HTML, CSS and JavaScript are served directly; a small
Python API saves text and drawing strokes in SQLite. Notes are shared between
visitors and survive restarts. This is **not** a browser-local guestbook.

## A quick tour of the code

| File                | What to change                                           |
| ------------------- | -------------------------------------------------------- |
| `public/app.js`     | Page wording, contact links, blog entries, project cards |
| `public/style.css`  | Colors, type, layout, mobile styles                      |
| `public/index.html` | Page metadata, navigation and note editor                |
| `server.py`         | Shared board API, validation and storage                 |
| `public/fonts/`     | Self-hosted Caveat font and its open font license        |

The writing page includes an initial site note, not a made-up personal biography.
The showcase starts with this website as its first real project. The photos
section is intentionally empty until Wallace supplies his own photos. Résumé
requests open an email; no résumé PDF has been supplied. The email link currently
uses the repository author's email, `wallacelhtang@gmail.com`; change it in
`public/app.js` if you prefer a separate public address.

To add an entry, add its article function and route in `public/app.js`, add the
link to `writingPage()`, and add that URL to the `pages` mapping in `server.py`
so opening the article directly also works. To add photos, put your own images
under `public/` and replace the `photo-placeholder` in `showcasePage()` with
images, captions and meaningful alt text.

## Guestbook data and moderation

- `DATA_DIR` defaults to `./data`. Set it to a persistent path in production.
- Keep this directory **outside** your rebuilt code/image. Never commit it.
- Visitors can remove their own notes from the browser they used to post them.
- Messages are limited to 280 characters, names to 32, and drawings to 3,000 points.
- The board shows the most recent 60 notes; older notes remain in the database.
- The two clearly labeled examples are not visitor messages and disappear after
  three real notes have arrived.
- Posting is throttled to three notes per browser per minute and 30 globally.
  This is lightweight abuse protection, not bot-proof authentication.

Owner-only moderation from your server's console:

```sh
.venv/bin/python manage.py list
.venv/bin/python manage.py delete NOTE_ID
```

On Render's native Python service, use `python` instead of `.venv/bin/python`.
Alternatively, set a strong `BOARD_ADMIN_TOKEN` environment variable. A request
to `DELETE /api/notes/NOTE_ID` with `Authorization: Bearer $BOARD_ADMIN_TOKEN`
can remove any note. Never put that token in frontend code or a commit.

Back up live SQLite safely with Python's `sqlite3.Connection.backup()` or the
SQLite `.backup` command, not by copying only the main file while WAL is active.

## Go live on wallacetang.com

The first live version can run as a Devin App, which is a private-to-shared-users
preview, **not** the public domain. It depends on its managing session; archiving
that session takes it offline. Permanent public hosting is a separate step.

This repo includes a `Dockerfile` and a `render.yaml` for a straightforward
[Render Python web service](https://render.com/docs/deploy-flask). No Render
service, paid plan, or DNS change is created just by committing these files.

1. After the website PR is merged, create/sign in to <https://dashboard.render.com>.
   Choose **New → Blueprint**, connect this repository, and select `main`.
2. Review pricing before approving: the supplied blueprint uses a paid Starter
   service with a 1 GB persistent disk. SQLite notes **will be lost** on an
   ephemeral filesystem; a free stateless service is not a substitute.
3. Deploy. The blueprint installs `requirements.txt`, runs `python server.py`,
   mounts `/var/data`, and generates an owner moderation token. First confirm the
   `onrender.com` URL works and notes remain after a service restart.
4. In the service's **Settings → Custom Domains**, add `wallacetang.com`.
5. At your domain registrar/DNS provider, use the exact records Render displays
   for the root domain and `www`. Preserve unrelated MX/TXT email records. Don't
   guess IPs or change nameservers. Check Render's provider-specific guidance
   for conflicting A/AAAA/CNAME records.
6. Return to Render and click **Verify**. Render provisions HTTPS. Confirm both
   `wallacetang.com` and `www.wallacetang.com` work before sharing publicly.

Official references: [custom domains](https://render.com/docs/custom-domains),
[persistent disks](https://render.com/docs/disks),
[Blueprints](https://render.com/docs/infrastructure-as-code).
The registrar and hosting account still need to be chosen/connected; no domain
credentials were provided for this first version.

## Checks

```sh
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python -m compileall -q server.py manage.py
```

GitHub Actions runs the API tests and a JavaScript syntax check for every PR.
