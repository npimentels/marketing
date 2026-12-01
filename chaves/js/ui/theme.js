/* =========================================================
   Tema claro / escuro / automático (segue o celular).
   Guardado em settings.theme: 'light' | 'dark' | 'auto'.
   Também pinta a barra de status do Android (ponte do APK).
   ========================================================= */
(function (App) {
  'use strict';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function preference() { return (App.store && App.store.state.settings.theme) || 'light'; }
  function resolved(pref) { return pref === 'auto' ? (media && media.matches ? 'dark' : 'light') : pref; }
  function current() { return resolved(preference()); }

  function apply(animate) {
    var mode = current();
    if (animate) {
      root.classList.add('is-theme-switching');
      setTimeout(function () { root.classList.remove('is-theme-switching'); }, 450);
    }
    if (mode === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    // cor da barra do navegador / sistema = fundo do app
    var bg = getComputedStyle(root).getPropertyValue('--c-bg').trim() || (mode === 'dark' ? '#0D1411' : '#F3F6F4');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', bg);
    if (window.AndroidApp && window.AndroidApp.setSystemBars) {
      try { window.AndroidApp.setSystemBars(bg, mode !== 'dark'); } catch (e) { /* versão antiga do APK */ }
    }
  }

  /** pref: 'light' | 'dark' | 'auto' */
  function set(pref) {
    App.store.updateSettings({ theme: pref });
    apply(true);
  }

  /** Alterna claro/escuro (atalho do Início) */
  function toggle() { set(current() === 'dark' ? 'light' : 'dark'); }

  if (media) {
    var onChange = function () { if (preference() === 'auto') apply(true); };
    if (media.addEventListener) media.addEventListener('change', onChange); else if (media.addListener) media.addListener(onChange);
  }

  App.theme = { apply: apply, set: set, toggle: toggle, current: current, preference: preference };
  apply(false);   // aplica já no carregamento, antes de desenhar as telas
})(window.App = window.App || {});
