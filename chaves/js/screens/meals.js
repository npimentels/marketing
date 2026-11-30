/* Tela Marmitas — entregas por dia e por empresa, mês a mês */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, c = App.ui.c, motion = App.motion, meals = App.meals;

  function entry(x) {
    return h('button', { class: 'entry', type: 'button', 'data-flip': 'meal-' + x.id, onclick: function () { App.sheets.meal({ id: x.id }); } }, [
      h('span', { class: 'entry__badge' }, [h('strong', { text: String(x.qty) }), h('small', { text: x.qty === 1 ? 'marmita' : 'marmitas' })]),
      h('div', { class: 'entry__main' }, [
        h('div', { class: 'entry__title', text: x.company }),
        h('div', { class: 'entry__sub', text: x.notes || 'Registrado às ' + D.hm(x.createdAt) })
      ]),
      h('span', { class: 'entry__chev' }, [icon('chevronRight')])
    ]);
  }

  function render(root, ctx) {
    var view = ctx.view, all = store.state.meals, fromZero = ctx.mode === 'nav';
    var monthList = meals.inMonth(all, view.month), dayList = meals.onDay(all, view.date);
    var groups = meals.byCompany(monthList), dayTotal = meals.total(dayList);
    var monthName = D.monthLabel(+view.month.slice(0, 4), +view.month.slice(5, 7) - 1);

    var blocks = [
      c.planner({
        month: view.month, day: view.date, marks: meals.totalsByDay(monthList), onDay: ctx.setDate, onMonth: ctx.setMonth,
        actions: [
          h('button', { class: 'btn btn--accent', type: 'button', onclick: function () { App.sheets.meal({ day: view.date }); } }, [icon('plus'), 'Registrar']),
          h('button', { class: 'btn btn--on-dark', type: 'button', onclick: function () {
            App.platform.pdfActions('Marmitas · ' + monthName, function () { return App.report.mealsMonth(store.state, view.month); });
          } }, [icon('report'), 'PDF do mês'])
        ]
      }),
      h('div', { class: 'stats' }, [
        c.stat(meals.total(monthList), 'No mês', 'peach', 'meals-month', fromZero),
        c.stat(dayTotal, view.date === D.today() ? 'Hoje' : 'Neste dia', null, 'meals-day', fromZero),
        c.stat(groups.length, groups.length === 1 ? 'Empresa' : 'Empresas', null, 'meals-companies', fromZero)
      ]),
      c.sectionHead('Por empresa', monthName),
      groups.length
        ? c.barList(groups.map(function (g) {
            return { label: g.label, value: g.total, display: g.total + (g.total === 1 ? ' marmita' : ' marmitas'), sub: g.days + (g.days === 1 ? ' dia com entrega' : ' dias com entrega') };
          }))
        : c.emptyState({ icon: 'meal', title: 'Nenhuma entrega no mês', text: 'As entregas registradas aparecem aqui somadas por empresa.' }),
      c.sectionHead(D.mediumDate(view.date), dayTotal ? dayTotal + (dayTotal === 1 ? ' marmita' : ' marmitas') : ''),
      dayList.length
        ? h('div', { class: 'stack stack--sm' }, dayList.map(entry))
        : c.emptyState({ icon: 'meal', title: 'Nenhuma entrega neste dia', action: { label: 'Registrar entrega', run: function () { App.sheets.meal({ day: view.date }); } } })
    ];

    App.dom.append(root, [
      c.header('Controle mensal', 'Marmitas', 'entregues', null, ctx.back),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    if (ctx.mode !== 'update') motion.stagger(blocks, 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.meals = { render: render, fab: function (ctx) { App.sheets.meal({ day: ctx.view.date }); } };
})(window.App = window.App || {});
