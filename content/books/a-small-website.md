This is a field guide to this little website, not a finished memoir. It explains what lives here, how the pieces fit together, and the steps between a preview link and a personal domain.

## 1. A page is a place

The home page is an introduction, not a dashboard. A few sentences, a few ways in, and room to breathe. The visitor choices offer different paths through the same place. They do not track you or change who you are allowed to be.

### Words before decoration

HTML gives a page its structure. A heading says that a new thought is starting. A link says there is somewhere else to go. A button does something here. Those small distinctions make a site easier to understand, especially without a mouse.

### A little visual language

CSS gives the page its rhythm: the width of a line, the space between thoughts, and the contrast of ink against paper. The useful question is not how many effects can fit, but whether a visitor can find what they came for.

## 2. A notebook, not a feed

Writing lives in ordinary Markdown files. Markdown is text with a few conventions: a hash for a heading, a pair of brackets for a link. The server turns those files into complete HTML pages before serving them. That makes a post readable even when JavaScript is unavailable.

### A contents list that keeps up

Longer pieces have a contents list. Each heading has a permanent anchor so a link can point directly to one section. On a wide screen the list sits beside the writing. On a phone it folds into a small disclosure above it.

### A quiet way to subscribe

RSS is a small file describing recent posts.[^rss] A feed reader checks it for changes. No account on this website, no inbox to manage, and no recommendation system deciding what you should read next.

[^rss]: RSS is an open syndication format. This site's feed is available at [/feed.xml](/feed.xml).

## 3. The shared dorm door

The notes on the door are not saved only in your browser. They go to a small server and into a SQLite database, so a visitor in another browser can see them too.

### A doodle is a collection of lines

The drawing pad records strokes. Each stroke has a color and a series of positions. Those positions are stored relative to the canvas rather than in screen pixels, so the same doodle fits on both a phone and a laptop.

### Ownership without an account

When a note is posted, its author receives a private deletion key. The browser keeps that key; the public board never sends it to other visitors. The Remove button only appears where that key is available. Clearing browser storage also clears the ability to remove an old note from that browser.

### Small boundaries matter

Text has a length limit. Drawings have a point limit. Posting has a rate limit. Text is displayed as text rather than interpreted as HTML. None of these choices makes a guestbook invincible, but each keeps a small public space more manageable.

## 4. A shoebox for images

A photography page should hold real memories, not stock pictures pretending to be them. Until personal photographs are added, the collection stays honestly empty. A separate gallery preview uses clearly labeled original illustrations to demonstrate the layout.

### Different shapes, one collection

A masonry layout lets tall images stay tall and wide images stay wide. Images declare their dimensions so the page does not jump while loading. A lightbox makes room to look closer and supports both arrow keys and on-screen buttons.

## 5. From a preview to a domain

The current preview is hosted by Devin and requires an authorized sign-in. It is useful for trying the site, but it is not the same as publishing on wallacetang.com.

### Pick a persistent home

The web server needs somewhere to run, and the guestbook needs somewhere permanent to store its database. A host with an ephemeral filesystem will lose notes when its instance is replaced. A persistent disk, a backup, and a tested restore are part of the website, not optional finishing touches.

### Point the domain, carefully

After deploying to a permanent host, add the domain in that host's dashboard. Use the exact DNS records it provides. Preserve unrelated email records. Verify HTTPS and both the root and www addresses before sharing the new address.

### Keep it small enough to care for

Publishing is not the end. A useful personal site is easy to change: add a Markdown file, place a photo in the collection, revise a sentence. The best structure is the one that still makes sense when it is time to add the next small thing.
