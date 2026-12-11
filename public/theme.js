// Runs before first paint; unavailable local storage never prevents rendering.
(() => {
  let dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  try { dark = JSON.parse(localStorage.getItem('wallace-dark')) ?? dark; } catch {}
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
