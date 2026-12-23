// Runs before anything is drawn, so the page never flashes the wrong colours.
// Space is dark unless the visitor asked for the day side.
(function () {
  var t; try { t = localStorage.getItem('theme'); } catch (e) {}
  document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark';
  document.documentElement.classList.add('js');
})();
