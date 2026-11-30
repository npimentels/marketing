/* Materiais recebidos — o que chegou por dia, com fornecedor, nota e requisição */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates, domain = App.domain;
  var store = App.store, c = App.ui.c, motion = App.motion;

  function entry(d) {
    var REQ = App.requisitions, req = d.requisitionId ? store.findIn('requisitions', d.requisitionId) : null;
    var sub = [REQ.itemsSummary(d.items, 2), d.invoice ? 'NF ' + d.invoice : '', req ? 'Req. ' + req.number : '', d.receivedBy ? 'recebido por ' + d.receivedBy : ''].filter(Boolean).join(' · ');
    return h('button', { class: 'entry', type: 'button', 'data-flip': 'del-' + d.id, onclick: function () { App.sheets.delivery({ id: d.id }); } }, [
      h('span', { class: 'entry__badge' }, [h('strong', { text: String(d.items.length) }), h('small', { text: d.items.length === 1 ? 'item' : 'itens' })]),
      h('div', { class: 'entry__main' }, [
        h('div', { class: 'entry__title', text: d.supplier || REQ.itemText(d.items[0]) }),
        h('div', { class: 'entry__sub', text: sub })
      ]),
      h('span', { class: 'entry__chev' }, [icon('chevronRight')])
    ]);
  }

  function render(root, ctx) {
    var view = ctx.view, state = store.state, DEL = App.deliveries, fromZero = ctx.mode === 'nav';
    var monthList = DEL.inMonth(state.deliveries, view.month), dayList = DEL.onDay(state.deliveries, view.date);
    var monthName = D.monthLabel(+view.month.slice(0, 4), +view.month.slice(5, 7) - 1);
    var itemsMonth = monthList.reduce(function (a, d) { return a + d.items.length; }, 0);

    // fornecedores do mês (quantos recebimentos de cada)
    var bySupplier = {};
    monthList.forEach(function (d) {
      var k = domain.norm(d.supplier) || '—';
      (bySupplier[k] = bySupplier[k] || { label: d.supplier || 'Sem fornecedor', total: 0 }).total++;
    });
    var groups = Object.keys(bySupplier).map(function (k) { return bySupplier[k]; }).sort(function (a, b) { return b.total - a.total; });

    var blocks = [
      c.planner({
        month: view.month, day: view.date, marks: DEL.totalsByDay(monthList), onDay: ctx.setDate, onMonth: ctx.setMonth,
        actions: [
          h('button', { class: 'btn btn--accent', type: 'button', onclick: function () { App.sheets.delivery({ day: view.date }); } }, [icon('plus'), 'Registrar']),
          h('button', { class: 'btn btn--on-dark', type: 'button', onclick: function () { ctx.go('requisitions'); } }, [icon('clipboard'), 'Pedidos'])
        ]
      }),
      h('div', { class: 'stats' }, [
        c.stat(monthList.length, 'Recebimentos no mês', 'peach', 'del-month', fromZero),
        c.stat(itemsMonth, 'Itens no mês', null, 'del-items', fromZero),
        c.stat(dayList.length, view.date === D.today() ? 'Hoje' : 'Neste dia', null, 'del-day', fromZero)
      ]),
      c.sectionHead(D.mediumDate(view.date), dayList.length ? dayList.length + (dayList.length === 1 ? ' recebimento' : ' recebimentos') : ''),
      dayList.length ? h('div', { class: 'stack stack--sm' }, dayList.map(entry))
        : c.emptyState({ icon: 'truck', title: 'Nada recebido neste dia', action: { label: 'Registrar recebimento', run: function () { App.sheets.delivery({ day: view.date }); } } }),
      c.sectionHead('Por fornecedor', monthName),
      groups.length ? c.barList(groups.map(function (g) { return { label: g.label, value: g.total, display: g.total + (g.total === 1 ? ' entrega' : ' entregas') }; }))
        : c.emptyState({ icon: 'truck', title: 'Nenhum recebimento no mês' })
    ];

    App.dom.append(root, [
      c.header('Almoxarifado', 'Materiais', 'recebidos', null, ctx.back),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    if (ctx.mode !== 'update') motion.stagger(blocks, 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.deliveries = { render: render };
})(window.App = window.App || {});
