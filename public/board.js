(() => {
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
const flower = `<svg class="note-drawing" viewBox="0 0 180 125" fill="none" role="img" aria-label="An example hand-drawn flower"><path d="M90 112V67m0 28q-24 0-27-20 22 0 27 20m0-12q20 0 25-17-20 1-25 17" stroke="#42634b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M80 39c-27-25-41 7-15 16-29 8-11 32 10 18-4 29 28 27 24 0 24 16 40-12 14-20 26-13 6-38-13-18 3-26-25-27-20 4Z" stroke="#486486" stroke-width="2"/><circle cx="91" cy="54" r="12" fill="#f2e7a7" stroke="#486486" stroke-width="1.5"/></svg>`;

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
    (["/", "/door"].includes(location.pathname))
  )
    loadNotes({ background: true });
}, 30000);


document.addEventListener("click", event => { if(event.target.closest("[data-new-note]")) openNote(); if(event.target.closest("#refresh-board")) loadNotes(); });
if(document.querySelector("#notes-grid")) loadNotes();
})();
