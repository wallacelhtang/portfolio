"use strict";

const main = document.querySelector("#main");
const dialog = document.querySelector("#note-dialog");
const form = document.querySelector("#note-form");
const canvas = document.querySelector("#drawing-canvas");
const ctx = canvas.getContext("2d");
const storage = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* The site also works without storage. */
    }
  },
};
let ownNotes = storage.get("wallace-own-notes", {});
let strokes = [];
let activeStroke = null;
let pen = "#34332f";
let toastTimer;
let notesRequest = 0;

const door = `<div class="door-illustration" aria-hidden="true"><svg viewBox="0 0 140 170" fill="none"><path d="M30 155 27 15 111 13 113 155M21 155h101M37 155l-2-131 68-2 3 133" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="m47 48 43-2 1 41-43 2Z" fill="#f2e7a7" stroke="#b7ae84" stroke-width=".7"/><path d="m54 59 24-1m-24 8 29-1m-27 8 17-1" stroke="#7e785c" stroke-width="1.3" stroke-linecap="round"/><path d="m59 43 19-1 2 7-20 1Z" fill="#e4d9bd" opacity=".9"/><circle cx="94" cy="109" r="3" stroke="currentColor" stroke-width="1.2"/><path d="m123 47 8-3m-8-6 3-7M15 67l-8-2m9-7-4-6" stroke="#aa4b32" stroke-width="1.4" stroke-linecap="round"/></svg><p>come on in, it's open.</p></div>`;
const flower = `<svg class="note-drawing" viewBox="0 0 180 125" fill="none" aria-label="An example hand-drawn flower"><path d="M90 110V64m0 29c-23 1-26-18-26-18 20 0 26 18 26 18Zm1-9c21 0 24-17 24-17-18 2-24 17-24 17Z" stroke="#42634b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M83 36c-26-29-45 3-17 15-34 6-16 34 8 18-6 33 30 32 24 2 23 21 44-7 15-17 30-11 11-40-12-18 7-32-27-32-18 0Z" stroke="#486486" stroke-width="2" stroke-linecap="round"/><circle cx="91" cy="53" r="13" fill="#f2e7a7" stroke="#486486" stroke-width="1.5"/><path d="m86 51 1 1m9-1 1 1m-10 6q5 5 10-1" stroke="#486486" stroke-width="1.6" stroke-linecap="round"/></svg>`;

function homePage() {
  return `<section class="hero"><div><span class="eyebrow">WALLACE TANG / A PERSONAL SPACE</span><h1>A small corner<br>of the <em>internet.</em></h1><div class="intro"><p class="hello">Hey, I'm Wallace.</p><p>This is my place for things I make, thoughts I want to keep, and the little things in between. Glad you stopped by.</p></div><div class="hero-links"><a href="mailto:wallacelhtang@gmail.com">Email me ↗</a><a href="https://github.com/wallacelhtang" target="_blank" rel="noreferrer">GitHub ↗</a><a href="mailto:wallacelhtang@gmail.com?subject=Resume%20request">Request résumé ↗</a></div></div>${door}</section>
  <hr class="section-rule"><section class="board-section" aria-labelledby="board-title"><div class="section-heading"><div><h2 id="board-title">The dorm door<span class="little-arrow" aria-hidden="true">↓ leave your mark</span></h2><p>A little message board for whoever passes by.</p></div><button class="primary-button" data-new-note>Leave a note <span aria-hidden="true">↗</span></button></div><div class="notice-board"><div class="board-topline"><span class="tiny-dot"></span><span>OPEN TO EVERYONE</span><span class="board-question">what made you smile today?</span></div><p class="board-error" id="board-error" role="status" hidden></p><div class="notes-grid" id="notes-grid" aria-label="Public message board" aria-busy="true"></div><div class="board-bottom"><span id="board-count" role="status">Opening the door…</span><button class="refresh-board" id="refresh-board">Refresh the board ↻</button></div></div></section><section class="explore" aria-label="Elsewhere on this site"><a class="explore-link" href="/writing"><span>A few words</span><span aria-hidden="true">↗</span><p>Thoughts, notes, and things worth remembering.</p></a><a class="explore-link" href="/showcase"><span>Things & moments</span><span aria-hidden="true">↗</span><p>Projects, small wins, and a growing shoebox of photos.</p></a></section>`;
}

function writingPage() {
  return `<section class="page-heading"><span class="eyebrow">THE OCCASIONAL FIELD NOTE</span><h1>A few <em>words.</em></h1><p>A home for thoughts that need a little more room.<br>Not everything has to be a big idea.</p></section><section class="writing-list" aria-label="Blog posts"><p class="year-label">2026</p><a class="post-link" href="/writing/leaving-the-door-open"><time datetime="2026-12-10">Dec 10</time><div><h2>Leaving the door open.</h2><p>A first note on making a small, more personal place on the internet.</p><span class="post-meta">SITE NOTE &nbsp;·&nbsp; 2 MIN READ</span></div><span aria-hidden="true">↗</span></a><p class="quiet-note">A first page in a new notebook. More to come.</p></section>`;
}

function showcasePage() {
  return `<section class="page-heading"><span class="eyebrow">A WORK IN PROGRESS, LIKE MOST THINGS</span><h1>Things & <em>moments.</em></h1><p>A collection of things made, things learned,<br>and things I don't want to forget.</p></section><div class="filters" role="group" aria-label="Showcase filter"><button aria-pressed="true" data-filter="all">Everything</button><button aria-pressed="false" data-filter="projects">Projects</button><button aria-pressed="false" data-filter="photos">Photos</button></div><section class="showcase-content" aria-label="Showcase"><article class="project-card" data-category="projects"><div class="project-art" aria-hidden="true"><div class="mini-window"><span class="mini-title">a small corner of the internet.</span><div class="mini-notes"><span>hello!</span><span>☺</span><span>✿</span></div></div></div><div class="project-info"><span class="eyebrow">001 / A PERSONAL PROJECT</span><h2>This little website.</h2><p>A digital dorm door, a notebook, and a place to put things. The first thing in the collection is the collection itself.</p><div class="project-links"><a href="/">Look around ↗</a><a href="https://github.com/wallacelhtang/portfolio" target="_blank" rel="noreferrer">View the code ↗</a></div></div></article><div class="photo-placeholder" data-category="photos"><div class="photo-icon" aria-hidden="true">▧</div><h2>Still filling the shoebox.</h2><p>There aren't any photos here yet. A few favorite moments will find their way here.</p><p class="small-muted">No stock photos pretending to be memories.</p></div></section>`;
}

function articlePage() {
  return `<article class="article"><a class="back-link" href="/writing">← All writing</a><h1>Leaving the<br><em>door open.</em></h1><div class="article-meta">DECEMBER 10, 2026 &nbsp; / &nbsp; SITE NOTE &nbsp; / &nbsp; 2 MIN READ</div><div class="article-body"><p>A personal website can be a résumé, a portfolio, or a carefully arranged list of accomplishments. This one has room for those things. But it starts with a door.</p><p>The idea is simple: the little whiteboard outside a dorm room. A question at the top, a marker on a string, and a few messages left by people passing through.</p><blockquote>What made you smile today?</blockquote><p>You don't need an introduction to answer. A few words are enough. So is a flower drawn badly, or a quick hello.</p><h2>A place to put things</h2><p>The rest of this site is a notebook and a shoebox: writing on one shelf, projects and photos on another. Some pages will stay a little empty while they find their shape. That's fine. A personal space should have room to grow.</p><p>This first version is intentionally small. There are no follower counts and no algorithm deciding what belongs here. Just a few pages, some links, and a board where you can leave a little mark.</p><p>If you've made it this far, <a href="/">the door is open</a>.</p></div><p class="article-end">Thanks for stopping by. ↗</p></article>`;
}

function renderPage(moveFocus = false) {
  let path = location.pathname.replace(/\/$/, "") || "/";
  if (path === "/blog") {
    history.replaceState({}, "", "/writing");
    path = "/writing";
  }
  notesRequest++;
  let page = "home";
  if (path === "/writing/leaving-the-door-open") {
    main.innerHTML = articlePage();
    page = "writing";
    document.title = "Leaving the door open — Wallace Tang";
  } else if (path === "/writing") {
    main.innerHTML = writingPage();
    page = "writing";
    document.title = "Writing — Wallace Tang";
  } else if (path === "/showcase") {
    main.innerHTML = showcasePage();
    applyShowcaseFilter();
    page = "showcase";
    document.title = "Showcase — Wallace Tang";
  } else if (path === "/") {
    main.innerHTML = homePage();
    document.title = "Wallace Tang — come on in";
    loadNotes();
  } else {
    page = "not-found";
    main.innerHTML = `<section class="page-heading not-found"><span class="eyebrow">404 / A WRONG TURN</span><h1>A little <em>lost?</em></h1><p>This corner doesn't exist, but the door is still open.</p><a class="primary-button" href="/">Back to the front door <span aria-hidden="true">↗</span></a></section>`;
    document.title = "A little lost? — Wallace Tang";
  }
  document.querySelectorAll("[data-page]").forEach((link) => {
    if (link.dataset.page === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (moveFocus) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}

document.addEventListener("click", (event) => {
  const anchor = event.target.closest("a");
  if (
    anchor &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    event.button === 0 &&
    !anchor.target
  ) {
    const url = new URL(anchor.href);
    if (
      url.origin === location.origin &&
      !url.hash &&
      ["/", "/writing", "/showcase", "/writing/leaving-the-door-open"].includes(
        url.pathname,
      )
    ) {
      event.preventDefault();
      // Clicking the current navigation item must not trap Back in duplicates.
      if (url.pathname === (location.pathname.replace(/\/$/, "") || "/"))
        return;
      history.pushState({}, "", url.pathname + url.search);
      renderPage(true);
      return;
    }
  }
  if (event.target.closest("[data-new-note]")) openNote();
  if (event.target.closest("#refresh-board")) loadNotes();
  const filter = event.target.closest("[data-filter]");
  if (filter) {
    const url = new URL(location.href);
    if (filter.dataset.filter === "all") url.searchParams.delete("view");
    else url.searchParams.set("view", filter.dataset.filter);
    history.replaceState({}, "", url.pathname + url.search);
    applyShowcaseFilter();
  }
});
function applyShowcaseFilter() {
  const value = new URL(location.href).searchParams.get("view");
  const selected = ["projects", "photos"].includes(value) ? value : "all";
  document
    .querySelectorAll("[data-filter]")
    .forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.filter === selected),
      ),
    );
  document.querySelectorAll("[data-category]").forEach((item) => {
    item.hidden = selected !== "all" && item.dataset.category !== selected;
  });
}
window.addEventListener("popstate", () => renderPage(true));

function setTheme(dark) {
  document.body.classList.toggle("dark", dark);
  const toggle = document.querySelector("#theme-toggle");
  toggle.textContent = dark ? "☾" : "☼";
  toggle.setAttribute(
    "aria-label",
    dark ? "Switch to light mode" : "Switch to dark mode",
  );
  document.querySelector('meta[name="theme-color"]').content = dark
    ? "#232622"
    : "#f8f7f3";
}
setTheme(storage.get("wallace-dark", false));
document.querySelector("#theme-toggle").addEventListener("click", () => {
  const dark = !document.body.classList.contains("dark");
  setTheme(dark);
  storage.set("wallace-dark", dark);
});

function exampleNotes() {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = `<article class="sticky yellow"><p class="note-text">The best part of<br>a little corner?<br>The people who<br>stop by. ☺</p><div class="note-signature"><span>— a hello from the site</span><span class="example">EXAMPLE</span></div></article><article class="sticky blue">${flower}<p class="note-text">a flower for your day.</p><div class="note-signature"><span>— a small doodle</span><span class="example">EXAMPLE</span></div></article>`;
  return [...wrapper.children];
}

function noteElement(note, index) {
  const article = document.createElement("article");
  article.className = `sticky ${note.color}`;
  article.dataset.noteId = note.id;
  article.style.setProperty(
    "--rotation",
    `${[-2, 2, -1.5, 1, -3, 2.5][index % 6]}deg`,
  );
  if (note.strokes.length) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 600 360");
    svg.classList.add("note-drawing");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `A doodle by ${note.author}`);
    note.strokes.forEach((stroke) => {
      const path = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      const points = stroke.points;
      let data = points
        .map((p, i) => `${i ? "L" : "M"}${p[0] * 600},${p[1] * 360}`)
        .join(" ");
      if (points.length === 1) data += ` l0.1,0.1`;
      path.setAttribute("d", data);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", stroke.color);
      path.setAttribute("stroke-width", "4");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      svg.append(path);
    });
    article.append(svg);
  }
  if (note.message) {
    const message = document.createElement("p");
    message.className = `note-text${note.message.length > 95 ? " long" : ""}`;
    message.textContent = note.message;
    if (note.message.length > 95 || note.message.split("\n").length > 5) {
      message.classList.add("long");
      message.tabIndex = 0;
      message.setAttribute("role", "region");
      message.setAttribute(
        "aria-label",
        `Note by ${note.author}. Scroll to read the full message.`,
      );
      message.title = "Scroll to read the full message";
    }
    article.append(message);
  }
  const signature = document.createElement("div");
  signature.className = "note-signature";
  const author = document.createElement("span");
  author.textContent = `— ${note.author}`;
  const date = document.createElement("time");
  date.dateTime = new Date(note.created * 1000).toISOString();
  date.textContent = new Date(note.created * 1000).toLocaleDateString(
    undefined,
    { month: "short", day: "numeric" },
  );
  signature.append(author, date);
  article.append(signature);
  if (ownNotes[note.id]) {
    const remove = document.createElement("button");
    remove.className = "remove-note";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove your note");
    remove.addEventListener("click", async () => {
      const restoreFocus = document.activeElement === remove;
      if (!window.confirm("Take your note off the door?")) return;
      remove.disabled = true;
      try {
        const response = await fetch(`/api/notes/${note.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${ownNotes[note.id]}` },
        });
        if (!response.ok)
          throw new Error("Could not remove your note. Please try again.");
        delete ownNotes[note.id];
        storage.set("wallace-own-notes", ownNotes);
        await loadNotes();
        if (restoreFocus) {
          const tile = document.querySelector("#notes-grid [data-new-note]");
          tile?.focus({ preventScroll: true });
          tile?.scrollIntoView({ block: "nearest", behavior: "instant" });
        }
        toast("Note taken down.");
      } catch (error) {
        toast(error.message);
        remove.disabled = false;
      }
    });
    article.append(remove);
  }
  return article;
}

async function loadNotes({ background = false } = {}) {
  const grid = document.querySelector("#notes-grid");
  if (!grid) return;
  // Don't rearrange a board someone is navigating with a keyboard.
  if (background && grid.contains(document.activeElement)) return;
  const request = ++notesRequest;
  const error = document.querySelector("#board-error");
  const count = document.querySelector("#board-count");
  grid.setAttribute("aria-busy", "true");
  try {
    const response = await fetch("/api/notes", { cache: "no-store" });
    if (!response.ok)
      throw new Error("The board is taking a moment. Please try refreshing.");
    const data = await response.json();
    if (request !== notesRequest) return;
    if (background && grid.contains(document.activeElement)) return;
    const focused = grid.contains(document.activeElement)
      ? document.activeElement
      : null;
    const focusedNote = focused?.closest("[data-note-id]")?.dataset.noteId;
    grid.replaceChildren();
    data.notes.forEach((note, index) => grid.append(noteElement(note, index)));
    if (data.total < 3) grid.append(...exampleNotes());
    const add = document.createElement("button");
    add.type = "button";
    add.className = "empty-sticky";
    add.dataset.newNote = "";
    add.innerHTML =
      '<span aria-hidden="true">+</span><span>your note goes here</span>';
    grid.append(add);
    if (focused) {
      const target = focusedNote
        ? grid.querySelector(`[data-note-id="${focusedNote}"] .remove-note`)
        : add;
      (target || add).focus({ preventScroll: true });
    }
    count.textContent = `${data.total === 0 ? "Be the first to leave a note." : `${data.total} visitor note${data.total === 1 ? "" : "s"} on the door.`}${data.total < 3 ? " Two examples, just to break the ice." : data.total > 60 ? " Showing the latest 60." : ""}`;
    error.hidden = true;
  } catch (failure) {
    if (request !== notesRequest) return;
    error.textContent =
      failure.message || "The board is unavailable. Please try refreshing.";
    error.hidden = false;
    count.textContent =
      "Couldn’t open the board. Your notes have not been changed.";
    if (!grid.children.length) grid.append(...exampleNotes());
  } finally {
    if (request === notesRequest) grid.setAttribute("aria-busy", "false");
  }
}

function clearDraft() {
  form.reset();
  strokes = [];
  activeStroke = null;
  redraw();
  document.querySelector("#drawing-area").hidden = true;
  document.querySelector("#toggle-drawing").textContent = "+ Add a doodle";
  document.querySelector("#editor-paper").className = "editor-paper yellow";
  document.querySelector("#char-count").textContent = "0 / 280";
  document.querySelector("#form-error").textContent = "";
}
function openNote() {
  document.querySelector("#form-error").textContent = "";
  redraw();
  dialog.showModal();
  document.querySelector("#note-message").focus();
}
document.querySelector("#clear-draft").addEventListener("click", () => {
  clearDraft();
  document.querySelector("#note-message").focus();
});
document
  .querySelector("#close-dialog")
  .addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  )
    dialog.close();
});
form.addEventListener("change", (event) => {
  if (event.target.name === "color")
    document.querySelector("#editor-paper").className =
      `editor-paper ${event.target.value}`;
});
document.querySelector("#note-message").addEventListener("input", (event) => {
  document.querySelector("#char-count").textContent =
    `${event.target.value.length} / 280`;
});
document.querySelector("#toggle-drawing").addEventListener("click", () => {
  const area = document.querySelector("#drawing-area");
  area.hidden = !area.hidden;
  document.querySelector("#toggle-drawing").textContent = area.hidden
    ? "+ Add a doodle"
    : "− Hide doodle tools";
});
document.querySelectorAll("[data-pen]").forEach((button) =>
  button.addEventListener("click", () => {
    pen = button.dataset.pen;
    document.querySelectorAll("[data-pen]").forEach((item) => {
      item.classList.toggle("selected", item === button);
      item.setAttribute("aria-pressed", String(item === button));
    });
  }),
);
function redraw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  strokes.forEach((stroke) => {
    ctx.strokeStyle = stroke.color;
    ctx.beginPath();
    stroke.points.forEach((p, i) => {
      if (!i) ctx.moveTo(p[0] * 600, p[1] * 360);
      else ctx.lineTo(p[0] * 600, p[1] * 360);
    });
    if (stroke.points.length === 1) {
      const p = stroke.points[0];
      ctx.lineTo(p[0] * 600 + 0.1, p[1] * 360 + 0.1);
    }
    ctx.stroke();
  });
}
function pointerPoint(event) {
  const r = canvas.getBoundingClientRect();
  return [
    Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)),
    Math.max(0, Math.min(1, (event.clientY - r.top) / r.height)),
  ].map((v) => Math.round(v * 10000) / 10000);
}
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || activeStroke) return;
  if (
    strokes.length >= 100 ||
    strokes.reduce((n, s) => n + s.points.length, 0) >= 3000
  ) {
    toast("A full little canvas! Undo or clear to keep drawing.");
    return;
  }
  activeStroke = { color: pen, points: [pointerPoint(event)] };
  strokes.push(activeStroke);
  canvas.setPointerCapture(event.pointerId);
  redraw();
});
canvas.addEventListener("pointermove", (event) => {
  if (!activeStroke || strokes.reduce((n, s) => n + s.points.length, 0) >= 3000)
    return;
  const next = pointerPoint(event);
  const previous = activeStroke.points.at(-1);
  if (Math.hypot(next[0] - previous[0], next[1] - previous[1]) > 0.003) {
    activeStroke.points.push(next);
    redraw();
  }
});
function endStroke() {
  activeStroke = null;
}
canvas.addEventListener("pointerup", endStroke);
canvas.addEventListener("pointercancel", endStroke);
canvas.addEventListener("lostpointercapture", endStroke);
document.querySelector("#undo-drawing").addEventListener("click", () => {
  strokes.pop();
  redraw();
});
document.querySelector("#clear-drawing").addEventListener("click", () => {
  strokes = [];
  redraw();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = document.querySelector("#form-error");
  const submit = document.querySelector("#submit-note");
  const message = form.elements.message.value.trim();
  if (!message && !strokes.length) {
    error.textContent =
      "A blank note is a little mysterious. Add a few words or a doodle.";
    document.querySelector("#submit-note").scrollIntoView({ block: "nearest" });
    return;
  }
  error.textContent = "";
  submit.disabled = true;
  submit.textContent = "Sticking…";
  try {
    const response = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        author: form.elements.author.value.trim(),
        color: form.elements.color.value,
        strokes,
      }),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error || "That didn’t stick. Please try again.");
    ownNotes[result.id] = result.deleteToken;
    storage.set("wallace-own-notes", ownNotes);
    clearDraft();
    dialog.close();
    await loadNotes();
    toast("A little piece of you, on the door. Thank you.");
  } catch (failure) {
    error.textContent =
      failure.message ||
      "Couldn’t reach the door. Your note is still here; please try again.";
  } finally {
    submit.disabled = false;
    submit.innerHTML =
      'Stick it on the door <span aria-hidden="true">↗</span>';
  }
});

function toast(message) {
  const element = document.querySelector("#toast");
  clearTimeout(toastTimer);
  element.textContent = message;
  element.hidden = false;
  toastTimer = setTimeout(() => {
    element.hidden = true;
  }, 4500);
}
setInterval(() => {
  if (
    !document.hidden &&
    !dialog.open &&
    (location.pathname === "/" || location.pathname === "")
  )
    loadNotes({ background: true });
}, 30000);
renderPage();
