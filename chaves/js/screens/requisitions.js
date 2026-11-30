/* Pedidos de material — requisições numeradas, histórico por mês e Excel no modelo da empresa */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, c = App.ui.c, motion = App.motion;

  function reqCard(req, deliveries) {
    var REQ = App.requisitions, st = REQ.status(req, deliveries);
    var badgeCls = st === 'received' ? 'badge--ok' : st === 'partial' ? 'badge--partial' : 'badge--pending';
    return h('article', { class: 'req-card', role: 'button', tabindex: '0', 'data-flip': 'req-' + req.id,
      onclick: function () { App.sheets.requisitionDetail(req.id); } }, [
      h('div', { class: 'req-card__head' }, [
        h('span', { class: 'req-card__num' }, [h('small', { text: 'Nº' }), h('strong', { text: String(req.number) })]),
        h('div', { class: 'grow' }, [
          h('div', { class: 'req-card__title', text: req.purpose || req.supplier || (req.items.length + (req.items.length === 1 ? ' item' : ' itens')) }),
          h('div', { class: 'req-card__sub', text: D.dmy(D.parseDay(req.day)) + (req.supplier && req.purpose ? ' · ' + req.supplier : '') + (req.destination ? ' · ' + req.destination : '') })
        ])
      ]),
      h('p', { class: 'req-card__items', text: REQ.itemsSummary(req.items, 3) }),
      h('div', { class: 'req-card__foot' }, [
        h('span', { class: 'badge ' + badgeCls, text: REQ.STATUS[st] }),
        h('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: function (e) { e.stopPropagation(); App.actions.exportRequisition(req, false); } }, [icon('sheet'), 'Excel'])
      ])
    ]);
  }

  function render(root, ctx) {
    var view = ctx.view, state = store.state, REQ = App.requisitions;
    var all = REQ.sorted(state.requisitions), dels = state.deliveries;
    var status = {};
    all.forEach(function (r) { status[r.id] = REQ.status(r, dels); });
    var open = all.filter(function (r) { return status[r.id] !== 'received'; });
    var partial = all.filter(function (r) { return status[r.id] === 'partial'; }).length;
    var next = REQ.nextNumber(state.requisitions, state.settings);
    var listBox = h('div', { class: 'stack' });

    function drawList(animate) {
      App.dom.clear(listBox);
      var list = (view.reqFilter === 'received' ? all.filter(function (r) { return status[r.id] === 'received'; }) : view.reqFilter === 'all' ? all : open)
        .filter(function (r) { return REQ.matches(r, view.reqSearch); });
      var nodes = [];
      if (!list.length) {
        nodes.push(view.reqSearch ? c.emptyState({ icon: 'search', title: 'Nada encontrado', text: 'Nenhuma requisição com “' + view.reqSearch + '”.' })
          : c.emptyState({ icon: 'clipboard', title: view.reqFilter === 'received' ? 'Nenhuma requisição recebida' : 'Nenhuma requisição em aberto',
              text: 'Crie uma requisição e baixe o Excel no modelo da empresa.', action: { label: 'Nova requisição', run: function () { App.sheets.requisition(); } } }));
      }
      var lastMonth = '';
      list.forEach(function (r) {
        var m = r.day.slice(0, 7);
        if (m !== lastMonth) { lastMonth = m; nodes.push(h('div', { class: 'tool-group__title', text: D.monthLabel(+m.slice(0, 4), +m.slice(5, 7) - 1) })); }
        nodes.push(reqCard(r, dels));
      });
      App.dom.append(listBox, nodes);
      if (animate) motion.stagger(nodes, 'anim-rise');
    }

    var countEl = h('strong');
    countEl.textContent = 'Nº ' + next;
    var blocks = [
      h('section', { class: 'hero' }, [
        h('div', { class: 'hero__body' }, [
          h('span', { class: 'hero__eyebrow', text: 'Próxima requisição' }),
          h('p', { class: 'hero__title' }, [countEl, open.length ? (open.length === 1 ? '1 requisição aguardando material' : open.length + ' requisições aguardando material') : 'Nada aguardando']),
          h('span', { class: 'hero__text', text: partial ? partial + ' com entrega parcial' : all.length + (all.length === 1 ? ' requisição no histórico' : ' requisições no histórico') })
        ]),
        h('div', { class: 'hero__actions' }, [
          h('button', { class: 'btn btn--accent btn--sm', type: 'button', onclick: function () { App.sheets.requisition(); } }, [icon('plus'), 'Nova requisição']),
          h('button', { class: 'btn btn--on-dark btn--sm', type: 'button', onclick: function () { ctx.go('deliveries'); } }, ['Recebidos', icon('arrowRight')])
        ])
      ]),
      h('div', { class: 'search' }, [icon('search'), h('input', { type: 'search', placeholder: 'Buscar nº, material ou fornecedor', value: view.reqSearch, autocomplete: 'off',
        oninput: function (e) { view.reqSearch = e.target.value; drawList(false); } })]),
      c.segmented([
        { id: 'open', label: 'Em aberto', count: open.length },
        { id: 'received', label: 'Recebidas', count: all.length - open.length },
        { id: 'all', label: 'Todas', count: all.length }
      ], view.reqFilter, function (id) { view.reqFilter = id; drawList(true); }),
      listBox
    ];

    App.dom.append(root, [
      c.header('Compras', 'Pedidos de', 'material', null, ctx.back),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    drawList(false);
    if (ctx.mode !== 'update') motion.stagger(blocks.slice(0, 3).concat([].slice.call(listBox.children, 0, 4)), 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.requisitions = { render: render };
})(window.App = window.App || {});
