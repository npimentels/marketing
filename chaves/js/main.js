/* =========================================================
   Inicialização: navegação (abas + telas dentro de "Mais"),
   indicador deslizante da barra inferior, botão "+" que muda
   conforme a tela, botão "voltar" do Android e atualização
   automática a cada minuto.
   ========================================================= */
(function (App) {
  'use strict';
  var $ = App.dom.$, clear = App.dom.clear, D = App.dates, ui = App.ui, store = App.store, motion = App.motion, domain = App.domain;

  /**
   * Tela -> aba destacada, posição (define o lado da transição) e tela "pai" (voltar).
   * Abas: Início · PDF · (+) · Histórico · Ajustes. Os 4 serviços abrem a partir do Início.
   */
  var SCREENS = {
    home: { tab: 'home', order: 0 },
    reports: { tab: 'reports', order: 1 },
    history: { tab: 'history', order: 2 },
    settings: { tab: 'settings', order: 3 },
    keys: { tab: 'home', order: 4, parent: 'home' },
    tools: { tab: 'home', order: 4, parent: 'home' },
    meals: { tab: 'home', order: 4, parent: 'home' },
    overtime: { tab: 'home', order: 4, parent: 'home' },
    requisitions: { tab: 'home', order: 4, parent: 'home' },
    deliveries: { tab: 'home', order: 4, parent: 'home' },
    diary: { tab: 'home', order: 4, parent: 'home' },
    absences: { tab: 'home', order: 4, parent: 'home' },
    board: { tab: 'home', order: 5, parent: 'keys' }
  };

  /** Estado da interface (não é gravado) */
  var view = {
    name: 'home',
    date: D.today(),           // dia escolhido nos calendários
    month: D.today().slice(0, 7),
    homeFilter: 'open',
    homeMode: 'people',
    search: '',
    showReturned: false,
    boardOnlyOut: false,
    reportOlder: true,
    historyKind: '',
    reqFilter: 'open',
    reqSearch: '',
    diarySearch: '',
    toolsTab: 'out',
    toolsType: '',
    toolsBrand: '',
    toolsSearch: ''
  };

  /**
   * ctx.mode diz às telas como animar:
   *  'nav'    — chegou trocando de tela (desliza + cascata + contadores do zero)
   *  'swap'   — mesma tela, conteúdo trocado (cascata)
   *  'update' — dados mudaram (só reposiciona suavemente, sem piscar)
   */
  var ctx = {
    view: view, mode: 'nav', go: go,
    rerender: function (mode) { render(mode || 'swap'); },
    back: function () { go(SCREENS[view.name].parent || 'home'); },
    /** muda o dia dos calendários (e o mês junto) */
    setDate: function (day) { view.date = day; view.month = day.slice(0, 7); render('swap'); },
    setMonth: function (month) {
      // ao trocar de mês, seleciona o último dia dele (ou hoje, no mês atual)
      var last = new Date(+month.slice(0, 4), +month.slice(5, 7), 0);
      view.month = month;
      view.date = D.dayKey(last) < D.today() ? D.dayKey(last) : D.today();
      render('swap');
    }
  };

  // ---------- Barra inferior ----------
  var indicator = $('tab-indicator');

  function placeIndicator(animate) {
    var active = document.querySelector('.tab.is-active .tab__icon');
    if (!active) return;
    var bar = $('tabbar').getBoundingClientRect(), r = active.getBoundingClientRect();
    if (!animate) indicator.classList.add('is-instant');
    indicator.style.transform = 'translate3d(' + (r.left - bar.left) + 'px, 0, 0)';
    if (!animate) { void indicator.offsetWidth; requestAnimationFrame(function () { indicator.classList.remove('is-instant'); }); }
  }

  function updateTabs(animate) {
    var tab = SCREENS[view.name].tab;
    document.querySelectorAll('.tab').forEach(function (t) {
      var active = t.dataset.tab === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-current', active ? 'page' : 'false');
    });
    placeIndicator(animate);
    // número de atrasos (chaves + ferramentas) no Início
    var now = new Date();
    setBadge('home', domain.lateMovements(store.state.movs, now).length + domain.lateMovements(store.state.loans, now).length);
  }

  function setBadge(tab, n) {
    var icon = document.querySelector('.tab[data-tab="' + tab + '"] .tab__icon');
    var badge = icon.querySelector('.tab__badge');
    if (!n) { if (badge) badge.remove(); return; }
    if (!badge) { badge = App.dom.h('span', { class: 'tab__badge', 'aria-hidden': 'true' }); icon.appendChild(badge); }
    badge.textContent = n > 9 ? '9+' : String(n);
  }

  // ---------- Desenho das telas ----------
  function draw(root) { clear(root); App.screens[view.name].render(root, ctx); }

  function render(mode, direction) {
    var root = $('screen');
    ctx.mode = mode || 'update';
    if (ctx.mode === 'update') motion.flip(root, function () { draw(root); });
    else draw(root);

    if (ctx.mode === 'nav' && direction && !motion.reduced) {
      root.classList.remove('enter-left', 'enter-right');
      void root.offsetWidth;
      root.classList.add(direction > 0 ? 'enter-right' : 'enter-left');
    }
    updateTabs(ctx.mode === 'nav');
  }

  $('screen').addEventListener('animationend', function (e) {
    if (e.target === e.currentTarget) e.currentTarget.classList.remove('enter-left', 'enter-right');
  });

  function go(name) {
    if (view.name === name) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    var dir = SCREENS[name].order - SCREENS[view.name].order;
    view.name = name;
    window.scrollTo({ top: 0, behavior: 'instant' });
    render('nav', dir || 1);
    ui.vibrate(6);
  }

  function isTyping() {
    var el = document.activeElement;
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
  }

  // ---------- Eventos globais ----------
  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { go(t.dataset.tab); });
  });
  /** O "+" sempre oferece os 4 registros (chaves, ferramentas, marmitas, horas extras) */
  $('fab').addEventListener('click', function () { App.sheets.quickAdd(ctx); });
  window.addEventListener('resize', function () { placeIndicator(false); });

  store.subscribe(function () { render('update'); });
  store.onSaveError = function () { ui.toast('Não foi possível salvar no aparelho', { tone: 'error' }); };

  /** Botão "voltar" do Android (chamado pelo APK): true = tratado aqui */
  window.__back = function () {
    if (ui.closeTop()) return true;
    if (SCREENS[view.name].parent) { ctx.back(); return true; }
    if (view.name !== 'home') { go('home'); return true; }
    return false;
  };

  // A cada minuto: atualiza tempos ("2h15") e acompanha a virada do dia
  var lastToday = D.today();
  setInterval(function () {
    var t = D.today();
    if (t !== lastToday) {
      if (view.date === lastToday) { view.date = t; view.month = t.slice(0, 7); }
      lastToday = t;
    }
    if (!ui.hasOpen() && !isTyping()) render('update');
  }, 60000);

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  App.nav = ctx;
  render('nav');
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeIndicator(false); });
})(window.App = window.App || {});
