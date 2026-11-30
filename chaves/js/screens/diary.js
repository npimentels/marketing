/* Diário de obra — anotações livres ao longo do dia, com busca e PDF do mês */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, c = App.ui.c, motion = App.motion;

  /** Cartão de anotação; withDay mostra também a data (resultados da busca) */
  function noteCard(x, withDay) {
    return h('button', { class: 'note-card' + (x.important ? ' is-important' : ''), type: 'button', 'data-flip': 'note-' + x.id,
      onclick: function () { App.sheets.diary({ id: x.id }); } }, [
      h('div', { class: 'note-card__top' }, [
        h('span', { class: 'note-card__time', text: (withDay ? D.dm(D.parseDay(x.day)) + ' · ' : '') + x.time }),
        h('span', { class: 'note-card__tag', text: x.category }),
        x.important ? h('span', { class: 'note-card__star', 'aria-label': 'Importante' }, [icon('star')]) : null
      ]),
      h('p', { class: 'note-card__text', text: x.text })
    ]);
  }

  function render(root, ctx) {
    var view = ctx.view, state = store.state, DI = App.diary, fromZero = ctx.mode === 'nav';
    var monthList = DI.inMonth(state.diary, view.month), dayList = DI.onDay(state.diary, view.date);
    var monthName = D.monthLabel(+view.month.slice(0, 4), +view.month.slice(5, 7) - 1);
    var listBox = h('div', { class: 'stack' });

    function drawList(animate) {
      App.dom.clear(listBox);
      var q = view.diarySearch.trim(), nodes = [];
      if (q) {
        var found = DI.search(state.diary, q);
        nodes.push(c.sectionHead('Busca', found.length + (found.length === 1 ? ' anotação' : ' anotações')));
        if (!found.length) nodes.push(c.emptyState({ icon: 'search', title: 'Nada encontrado', text: 'Nenhuma anotação com “' + q + '”.' }));
        found.slice(0, 50).forEach(function (x) { nodes.push(noteCard(x, true)); });
      } else {
        nodes.push(c.sectionHead(D.mediumDate(view.date), dayList.length ? dayList.length + (dayList.length === 1 ? ' anotação' : ' anotações') : ''));
        if (!dayList.length) nodes.push(c.emptyState({ icon: 'note', title: 'Nenhuma anotação neste dia', text: 'Anote serviços, ocorrências, visitas e o que mais acontecer.',
          action: { label: 'Nova anotação', run: function () { App.sheets.diary({ day: view.date }); } } }));
        dayList.forEach(function (x) { nodes.push(noteCard(x, false)); });
      }
      App.dom.append(listBox, nodes);
      if (animate) motion.stagger(nodes, 'anim-rise');
    }

    var blocks = [
      c.planner({
        month: view.month, day: view.date, marks: DI.totalsByDay(monthList), onDay: ctx.setDate, onMonth: ctx.setMonth,
        actions: [
          h('button', { class: 'btn btn--accent', type: 'button', onclick: function () { App.sheets.diary({ day: view.date }); } }, [icon('plus'), 'Anotar']),
          h('button', { class: 'btn btn--on-dark', type: 'button', onclick: function () {
            App.platform.pdfActions('Diário de obra · ' + monthName, function () { return App.report.diaryMonth(store.state, view.month); });
          } }, [icon('report'), 'PDF do mês'])
        ]
      }),
      h('div', { class: 'stats' }, [
        c.stat(monthList.length, 'No mês', 'peach', 'diary-month', fromZero),
        c.stat(dayList.length, view.date === D.today() ? 'Hoje' : 'Neste dia', null, 'diary-day', fromZero),
        c.stat(monthList.filter(function (x) { return x.important; }).length, 'Importantes', null, 'diary-imp', fromZero)
      ]),
      h('div', { class: 'search' }, [icon('search'), h('input', { type: 'search', placeholder: 'Buscar em todo o diário', value: view.diarySearch, autocomplete: 'off',
        oninput: function (e) { view.diarySearch = e.target.value; drawList(false); } })]),
      listBox
    ];

    App.dom.append(root, [
      c.header('Registro do dia a dia', 'Diário de', 'obra', null, ctx.back),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    drawList(false);
    if (ctx.mode !== 'update') motion.stagger(blocks.slice(0, 3).concat([].slice.call(listBox.children, 0, 5)), 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.diary = { render: render };
})(window.App = window.App || {});
