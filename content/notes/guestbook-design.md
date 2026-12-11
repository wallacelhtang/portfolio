## Shared state

A guestbook needs server-side storage. This board uses SQLite so that notes survive server restarts when its data directory is persistent.

## Drawings as data

Store a doodle as colored strokes with normalized points. Validate the colors and the number and range of points. Render the resulting lines in an SVG rather than accepting arbitrary visitor HTML.

## Removing a note

The author receives a private key when posting. The server stores a hash of it. A removal request must supply the matching key or the owner's moderation token. Public responses contain neither of those secrets.

## Limits

This board allows 280 characters of text and up to 3,000 drawing points. Lightweight browser and global rate limits reduce accidental flooding. They are not a replacement for moderation.
