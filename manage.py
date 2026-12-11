"""Owner-only local moderation. Run in the hosting console with the same DATA_DIR."""
import argparse
from server import Website

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("action", choices=["list", "delete"])
parser.add_argument("note_id", nargs="?")
args = parser.parse_args()
with Website().connect() as db:
    if args.action == "list":
        for row in db.execute("SELECT id, author, message FROM notes ORDER BY created DESC"):
            print(dict(row))
    elif not args.note_id:
        parser.error("delete requires a note ID; use list first")
    else:
        result = db.execute("DELETE FROM notes WHERE id=?", (args.note_id,))
        print(f"Removed {result.rowcount} note(s).")
