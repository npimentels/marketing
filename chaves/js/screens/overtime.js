/* Tela Horas extras — lançamentos por dia e total por pessoa no mês */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, c = App.ui.c, motion = App.motion, ot = App.overtime;

  function entry(x) {
    var when = x.start && x.end ? x.start + ' – ' + x.end : 'Total informado';
    return h('button', { class: 'entry', type: 'button', 'data-flip': 'ot-' + x.id, onclick: function () { App.sheets.overtime({ id: x.id }); } }, [
      h('span', { class: 'entry__badge' }, [h('strong', { text: ot.format(x.minutes) }), h('small', { text: 'extra' })]),
      h('div', { class: 'entry__main' }, [
        h('div', { class: 'entry__title', text: x.name }),
        h('div', { class: 'entry__sub', text: [x.role, when, x.notes].filter(Boolean).join(' · ') })
      ]),
      h('span', { class: 'entry__chev' }, [icon('chevronRight')])
    ]);
  }

  function render(root, ctx) {
    var view = ctx.view, all = store.state.overtime, fromZero = ctx.mode === 'nav';
    var monthList = ot.inMonth(all, view.month), dayList = ot.onDay(all, view.date);
    var people = ot.byPerson(monthList), dayTotal = ot.total(dayList);
    var monthName = D.monthLabel(+view.month.slice(0, 4), +view.month.slice(5, 7) - 1);

    var totalStat = c.stat(ot.format(ot.total(monthList)), 'No mês', 'peach');
    var blocks = [
      c.planner({
        month: view.month, day: view.date, marks: ot.totalsByDay(monthList), onDay: ctx.setDate, onMonth: ctx.setMonth,
        actions: [
          h('button', { class: 'btn btn--accent', type: 'button', onclick: function () { App.sheets.overtime({ day: view.date }); } }, [icon('plus'), 'Lançar']),
          h('button', { class: 'btn btn--on-dark', type: 'button', onclick: function () {
            App.platform.pdfActions('Horas extras · ' + monthName, function () { return App.report.overtimeMonth(store.state, view.month); });
          } }, [icon('report'), 'PDF do mês'])
        ]
      }),
      h('div', { class: 'stats' }, [
        totalStat,
        c.stat(dayTotal ? ot.format(dayTotal) : '0', view.date === D.today() ? 'Hoje' : 'Neste dia'),
        c.stat(people.length, people.length === 1 ? 'Pessoa' : 'Pessoas', null, 'ot-people', fromZero)
      ]),
      c.sectionHead('Por pessoa', monthName),
      people.length
        ? c.barList(people.map(function (p) {
            return { label: p.label, value: p.total, display: ot.format(p.total), sub: p.days + (p.days === 1 ? ' dia' : ' dias') + ' · ' + p.count + (p.count === 1 ? ' lançamento' : ' lançamentos') };
          }))
        : c.emptyState({ icon: 'timer', title: 'Nenhuma hora extra no mês', text: 'Os lançamentos aparecem aqui somados por pessoa.' }),
      c.sectionHead(D.mediumDate(view.date), dayTotal ? ot.format(dayTotal) + ' no dia' : ''),
      dayList.length
        ? h('div', { class: 'stack stack--sm' }, dayList.map(entry))
        : c.emptyState({ icon: 'timer', title: 'Nenhuma hora extra neste dia', action: { label: 'Lançar horas', run: function () { App.sheets.overtime({ day: view.date }); } } })
    ];

    App.dom.append(root, [
      c.header('Controle mensal', 'Horas', 'extras', null, ctx.back),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    if (ctx.mode !== 'update') motion.stagger(blocks, 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.overtime = { render: render, fab: function (ctx) { App.sheets.overtime({ day: ctx.view.date }); } };
})(window.App = window.App || {});
