"use strict";

const themeButton = document.querySelector('#theme-toggle');
function syncTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeButton.textContent = dark ? '☾' : '☼';
  themeButton.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  document.querySelector('meta[name="theme-color"]').content = dark ? '#1b1d1b' : '#fafaf8';
}
syncTheme();
themeButton.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  try { localStorage.setItem('wallace-dark', JSON.stringify(dark)); } catch {}
  syncTheme();
});

// Full document navigation gives every page server-rendered content and native Back.
document.querySelectorAll('.site-header a').forEach(anchor => anchor.addEventListener('click', event => {
  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && new URL(anchor.href).pathname === location.pathname) event.preventDefault();
}));

const introductions = {
  exploring: 'Start with the <a href="/writing">writing</a>, look through <a href="/showcase">things I\'ve made</a>, or leave a little mark on <a href="/door">the door</a>.',
  gamer: 'Take a break with <a href="/games">a little memory game</a>. When you\'re done, leave your high score or a doodle on <a href="/door">the door</a>.',
  recruiter: 'The <a href="/showcase">project shelf</a> is a good place to start. You can <a href="mailto:wallacelhtang@gmail.com?subject=Resume%20request">request my résumé</a> or <a href="mailto:wallacelhtang@gmail.com">get in touch</a> directly.'
};
function applyVisitor() {
  if (!document.querySelector('#visitor-description')) return;
  const value = new URL(location.href).searchParams.get('visitor');
  const visitor = Object.hasOwn(introductions, value) ? value : 'exploring';
  document.querySelector('#visitor-description').innerHTML = introductions[visitor];
  document.querySelectorAll('[data-visitor]').forEach(link => {
    if (link.dataset.visitor === visitor) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
}
document.querySelectorAll('[data-visitor]').forEach(link => link.addEventListener('click', event => {
  if(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const url = new URL(link.href);
  if(url.search !== location.search) history.replaceState({}, '', url.pathname + url.search);
  applyVisitor();
}));
applyVisitor();

function applyFilter() {
  const value = new URL(location.href).searchParams.get('view');
  const selected = ['photos','projects'].includes(value) ? value : 'all';
  document.querySelectorAll('[data-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === selected)));
  document.querySelectorAll('[data-category]').forEach(item => { item.hidden = selected !== 'all' && item.dataset.category !== selected; });
}
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
  const url = new URL(location.href);
  if(button.dataset.filter === 'all') url.searchParams.delete('view');
  else url.searchParams.set('view', button.dataset.filter);
  history.replaceState({}, '', url.pathname + url.search);
  applyFilter();
}));
applyFilter();
window.addEventListener('popstate', () => { applyVisitor(); applyFilter(); });

// Notes have both a mouse-following preview and the same description on focus.
const tooltip = document.querySelector('#note-tooltip');
let previewOwner;
function positionTooltip(x, y) {
  const box = tooltip.getBoundingClientRect();
  tooltip.style.left = `${Math.max(12, Math.min(x + 16, innerWidth - box.width - 12))}px`;
  tooltip.style.top = `${Math.max(12, Math.min(y + 18, innerHeight - box.height - 12))}px`;
}
function hidePreview() {
  tooltip.hidden = true;
  previewOwner?.removeAttribute('aria-describedby');
  previewOwner = null;
}
document.querySelectorAll('[data-preview]').forEach(link => {
  function show(event) {
    previewOwner?.removeAttribute('aria-describedby');
    previewOwner = link;
    tooltip.textContent = link.dataset.preview;
    tooltip.hidden = false;
    link.setAttribute('aria-describedby', 'note-tooltip');
    const box = link.getBoundingClientRect();
    positionTooltip(event.clientX || box.left, event.clientY || box.bottom);
  }
  link.addEventListener('mouseenter', show);
  link.addEventListener('focus', show);
  link.addEventListener('mousemove', event => positionTooltip(event.clientX, event.clientY));
  link.addEventListener('mouseleave', () => { if(document.activeElement !== link) hidePreview(); });
  link.addEventListener('blur', hidePreview);
});
document.addEventListener('keydown', event => { if(event.key === 'Escape') hidePreview(); });

// A responsive, scroll-aware table of contents, with native deep links.
const toc = document.querySelector('.book-toc');
if(toc) {
  if(innerWidth < 1000) toc.open = false;
  const headings = [...document.querySelectorAll('.book-prose h2, .book-prose h3')];
  const tocLinks = [...toc.querySelectorAll('a')];
  let scheduled = false;
  function updateContents() {
    scheduled = false;
    const active = headings.filter(heading => heading.getBoundingClientRect().top <= 145).at(-1) || headings[0];
    tocLinks.forEach(link => {
      if(decodeURIComponent(link.hash.slice(1)) === active?.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', () => { if(!scheduled) { scheduled = true; requestAnimationFrame(updateContents); } }, {passive:true});
  updateContents();
}

async function initializeGallery() {
  const grid = document.querySelector('#photo-grid');
  if(!grid) return;
  const demo = new URL(location.href).searchParams.get('demo') === '1';
  let photos;
  try {
    const response = await fetch(`/generated/${demo ? 'studies' : 'photos'}.json`);
    if(!response.ok) throw new Error();
    photos = await response.json();
  } catch {
    grid.textContent = 'The collection could not load. Please refresh to try again.';
    return;
  }
  if(!photos.length) return;
  document.querySelector('#empty-gallery')?.setAttribute('hidden','');
  document.querySelector('#demo-label').hidden = !demo;
  const dialog = document.querySelector('#photo-dialog');
  const image = document.querySelector('#lightbox-image');
  let current = 0;
  function show(index) {
    current = (index + photos.length) % photos.length;
    const photo = photos[current];
    image.src = photo.src; image.alt = photo.alt;
    document.querySelector('#photo-caption').textContent = photo.caption;
    document.querySelector('#photo-position').textContent = `${current+1} / ${photos.length}`;
  }
  photos.forEach((photo,index) => {
    const figure = document.createElement('figure');
    const button = document.createElement('button');
    button.className = 'photo-open'; button.type = 'button';
    button.setAttribute('aria-label', `View ${photo.caption}`);
    const img = document.createElement('img');
    img.src = photo.src; img.alt = photo.alt; img.width = photo.width; img.height = photo.height;
    img.loading = index < 2 ? 'eager' : 'lazy'; img.decoding = 'async';
    const caption = document.createElement('figcaption'); caption.textContent = photo.caption;
    button.append(img); figure.append(button,caption); grid.append(figure);
    button.addEventListener('click', () => { show(index); dialog.showModal(); });
  });
  document.querySelector('#close-photo').addEventListener('click', () => dialog.close());
  document.querySelector('#previous-photo').addEventListener('click', () => show(current-1));
  document.querySelector('#next-photo').addEventListener('click', () => show(current+1));
  dialog.addEventListener('keydown', event => {
    if(event.key === 'ArrowLeft') { event.preventDefault(); show(current-1); }
    if(event.key === 'ArrowRight') { event.preventDefault(); show(current+1); }
  });
  dialog.addEventListener('click', event => { if(event.target === dialog) { const box = dialog.getBoundingClientRect(); if(event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close(); } });
}
initializeGallery();

// An original no-dependency memory game; only the personal best stays locally.
const memoryGrid = document.querySelector('#memory-grid');
if(memoryGrid) {
  const symbols = ['✳','☀','◇','✿','☾','△','≈','↗'];
  let selected = [], matched = new Set(), moves = 0, busy = false, generation = 0;
  let best;
  try { best = Number(localStorage.getItem('wallace-pairs-best')) || null; } catch {}
  function resetGame() {
    generation++; selected = []; matched = new Set(); moves = 0; busy = false;
    const cards = [...symbols,...symbols];
    for(let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i+1)); [cards[i],cards[j]] = [cards[j],cards[i]]; }
    memoryGrid.replaceChildren();
    document.querySelector('#game-status').textContent = 'Choose a card to begin.';
    document.querySelector('#game-best').textContent = best ? `Your best: ${best} moves.` : 'Your best stays in this browser. Nothing is sent to a server.';
    cards.forEach((symbol,index) => {
      const card = document.createElement('button'); card.type = 'button'; card.className = 'memory-card';
      card.textContent = '·'; card.setAttribute('aria-label', `Card ${index+1}, face down`);
      function conceal() { card.textContent = '·'; card.classList.remove('revealed'); card.setAttribute('aria-label', `Card ${index+1}, face down`); }
      card.addEventListener('click', () => {
        if(busy || matched.has(index) || selected.some(item => item.index === index)) return;
        card.textContent = symbol; card.classList.add('revealed'); card.setAttribute('aria-label', `Card ${index+1}: ${symbol}`);
        selected.push({index,symbol,card,conceal});
        if(selected.length < 2) return;
        moves++;
        const [a,b] = selected;
        if(a.symbol === b.symbol) {
          selected.forEach(item => { matched.add(item.index); item.card.classList.add('matched'); item.card.setAttribute('aria-disabled','true'); item.card.setAttribute('aria-label',`Matched ${item.symbol}`); });
          selected = [];
        } else {
          busy = true; const round = generation;
          setTimeout(() => { if(generation !== round) return; a.conceal(); b.conceal(); selected = []; busy = false; }, 850);
        }
        document.querySelector('#game-status').textContent = `${matched.size/2} of 8 pairs · ${moves} moves`;
        if(matched.size === 16) {
          document.querySelector('#game-status').textContent = `All pairs found in ${moves} moves. Nicely done.`;
          if(!best || moves < best) { best = moves; try { localStorage.setItem('wallace-pairs-best', String(best)); } catch {} }
          document.querySelector('#game-best').textContent = `Your best: ${best} moves.`;
        }
      });
      memoryGrid.append(card);
    });
  }
  document.querySelector('#reset-game').addEventListener('click', resetGame);
  resetGame();
}
