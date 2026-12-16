// runs before the first paint, so that a dark screen never flashes white
(function () {
  var t = null;
  try { t = localStorage.getItem('foi-theme'); } catch (e) { /* storage is blocked: follow the device */ }
  document.documentElement.dataset.theme = t || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
})();
