/* Histórico — tudo o que aconteceu num dia, em todos os serviços */
(function (App) {
  'use strict';
  var h = App.dom.h, D = App.dates;
  var store = App.store, c = App.ui.c, motion = App.motion, activity = App.activity;

  function render(root, ctx) {
    var view = ctx.view, state = store.state, now = new Date();
    var events = activity.forDay(state, view.date, now);
    var counts = activity.countByKind(events);
    var shown = view.historyKind ? events.filter(function (e) { return e.kind === view.historyKind; }) : events;
    var listBox = h('div', { class: 'stack' });

    function drawList(animate) {
      App.dom.clear(listBox);
      var node = shown.length ? c.feed(shown)
        : c.emptyState({ icon: 'inbox', title: events.length ? 'Nada deste serviço no dia' : 'Nenhuma movimentação neste dia',
            text: 'Escolha outro dia no calendário.' });
      listBox.appendChild(node);
      if (animate) motion.stagger([node], 'anim-rise');
    }

    var filters = h('div', { class: 'chips no-scrollbar' }, [['', 'Tudo', counts.all]].concat(Object.keys(activity.KINDS).map(function (k) {
      return [k, activity.KINDS[k].label, counts[k]];
    })).map(function (f) {
      return c.chip(f[1] + ' · ' + f[2], { small: true, accent: true, active: (view.historyKind || '') === f[0], onClick: function () {
        view.historyKind = f[0];
        shown = f[0] ? events.filter(function (e) { return e.kind === f[0]; }) : events;
        [].forEach.call(filters.children, function (ch, i) { ch.classList.toggle('is-active', i === [''].concat(Object.keys(activity.KINDS)).indexOf(f[0])); });
        drawList(true);
      } });
    }));

    var blocks = [
      c.planner({ month: view.month, day: view.date, marks: activity.activeDays(state, view.month), onDay: ctx.setDate, onMonth: ctx.setMonth }),
      c.sectionHead(D.mediumDate(view.date), events.length ? events.length + (events.length === 1 ? ' movimentação' : ' movimentações') : ''),
      filters,
      listBox
    ];
    App.dom.append(root, [
      c.header('Tudo o que aconteceu', 'Histórico', 'do dia'),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    drawList(false);
    if (ctx.mode !== 'update') motion.stagger(blocks, 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.history = { render: render };
})(window.App = window.App || {});
