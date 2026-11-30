/* =========================================================
   Tela Ferramentas — o que está fora e com quem, catálogo
   (filtros por tipo e marca) e histórico por dia.
   ========================================================= */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, clear = App.dom.clear, D = App.dates;
  var store = App.store, c = App.ui.c, motion = App.motion, tools = App.tools, domain = App.domain;

  /** Cartão "pessoa + ferramentas" (mesmo visual dos cartões de chaves) */
  function loanCard(l, now) {
    var st = domain.status(l, now), all = store.state.tools, open = domain.openKeys(l).length;
    var meta = ['Saiu ', h('strong', { text: D.when(l.createdAt) })];
    if (st === 'devolvida') meta.push(' · voltou ', h('strong', { text: D.when(domain.lastReturnAt(l)) }));
    else if (l.due) meta.push(' · até ', h('strong', { text: D.when(l.due) }));
    var card = h('article', {
      class: 'mov-card' + (st === 'atrasada' ? ' is-late' : '') + (st === 'devolvida' ? ' is-done' : ''),
      role: 'button', tabindex: '0', 'data-flip': 'loan-' + l.id,
      onclick: function () { App.sheets.loanDetail(l.id); }
    }, [
      h('div', { class: 'mov-card__head' }, [
        c.avatar(l),
        h('div', { class: 'mov-card__who' }, [
          h('div', { class: 'mov-card__name', text: l.name }),
          h('div', { class: 'mov-card__role', text: l.role || l.keys.length + (l.keys.length === 1 ? ' ferramenta' : ' ferramentas') })
        ]),
        c.statusBadge(l, now)
      ]),
      h('div', { class: 'mov-card__label', text: st === 'devolvida' ? 'Devolveu' : 'Está com' }),
      h('div', { class: 'tool-tags' }, l.keys.map(function (id) {
        var t = store.findIn('tools', id);
        return h('span', { class: 'tool-tag' + (l.returned[id] ? ' tool-tag--returned' : st === 'atrasada' ? ' tool-tag--late' : '') }, [
          icon('tool'), t ? t.name : tools.itemLabel(l, id, all), t && t.brand ? h('small', { text: t.brand }) : null
        ]);
      })),
      h('div', { class: 'mov-card__foot' }, [
        h('div', { class: 'mov-card__meta' }, [icon('clock'), h('span', null, meta)]),
        st !== 'devolvida' ? h('button', { class: 'btn btn--accent btn--sm', type: 'button', text: open > 1 ? 'Devolver ' + open : 'Devolver',
          onclick: function (e) { e.stopPropagation(); motion.leave(card).then(function () { App.actions.returnKeys(l, null, 'loans'); }); } }) : null
      ])
    ]);
    return card;
  }

  function catalogRow(t, holders, now) {
    var s = tools.toolState(t.id, holders, now);
    var sub = s.state === 'free' ? 'Disponível' : (s.state === 'late' ? 'Atrasada · com ' : 'Com ') + s.loan.name + ' desde ' + D.when(s.loan.createdAt);
    return h('button', { class: 'tool-row' + (s.state !== 'free' ? ' is-' + s.state : ''), type: 'button', 'data-flip': 'tool-' + t.id,
      onclick: function () { App.sheets.tool({ id: t.id }); } }, [
      h('span', { class: 'tool-row__icon', text: (t.type || t.name).charAt(0).toUpperCase() }),
      h('div', { class: 'tool-row__main' }, [
        h('div', { class: 'tool-row__name', text: t.name + (t.brand ? ' · ' + t.brand : '') }),
        h('div', { class: 'tool-row__sub', text: (t.code ? '#' + t.code + ' · ' : '') + sub })
      ]),
      h('span', { class: 'entry__chev' }, [icon('chevronRight')])
    ]);
  }

  function renderOut(box, now) {
    var open = domain.openMovements(store.state.loans);
    var add = h('button', { class: 'btn btn--accent btn--block', type: 'button', onclick: function () { App.sheets.loan(); } }, [icon('plus'), 'Registrar saída de ferramentas']);
    box.appendChild(add);
    if (!open.length) {
      box.appendChild(c.emptyState({ icon: 'check', title: 'Tudo no almoxarifado', text: 'Quando alguém pegar uma ferramenta, aparece aqui com o nome da pessoa.',
        action: { label: 'Registrar saída', run: function () { App.sheets.loan(); } } }));
      return [add];
    }
    var cards = open.map(function (l) { return loanCard(l, now); });
    App.dom.append(box, cards);
    return [add].concat(cards);
  }

  function renderCatalog(box, view, now) {
    var all = store.state.tools, holders = domain.keyHolders(store.state.loans);
    var listBox = h('div', { class: 'stack' });
    var search = h('div', { class: 'search' }, [icon('search'), h('input', {
      type: 'search', placeholder: 'Buscar nome, marca ou código', value: view.toolsSearch, autocomplete: 'off',
      oninput: function (e) { view.toolsSearch = e.target.value; drawList(); }
    })]);
    function chipRow(label, values, current, onPick) {
      return h('div', { class: 'stack stack--sm' }, [
        h('span', { class: 'field__label', text: label }),
        h('div', { class: 'chips no-scrollbar' }, [''].concat(values).map(function (v) {
          return c.chip(v || 'Todas', { small: true, accent: true, active: current === v, onClick: function () { onPick(v); } });
        }))
      ]);
    }
    function drawList() {
      clear(listBox);
      var list = all.filter(function (t) {
        return (!view.toolsType || t.type === view.toolsType) && (!view.toolsBrand || t.brand === view.toolsBrand) && tools.matches(t, view.toolsSearch);
      });
      if (!all.length) {
        listBox.appendChild(c.emptyState({ icon: 'tool', title: 'Catálogo vazio', text: 'Cadastre as ferramentas com nome, tipo e marca.',
          action: { label: 'Cadastrar ferramenta', run: function () { App.sheets.tool(); } } }));
        return;
      }
      if (!list.length) { listBox.appendChild(c.emptyState({ icon: 'search', title: 'Nada encontrado', text: 'Ajuste a busca ou os filtros.' })); return; }
      var groups = {};
      list.forEach(function (t) { var k = t.type || 'Sem tipo'; (groups[k] = groups[k] || []).push(t); });
      Object.keys(groups).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).forEach(function (type) {
        var items = groups[type].sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR', { numeric: true }); });
        var out = items.filter(function (t) { return holders[t.id]; }).length;
        listBox.appendChild(h('div', { class: 'tool-group__title', text: type + ' · ' + items.length + (out ? ' (' + out + ' fora)' : '') }));
        listBox.appendChild(h('div', { class: 'card card--flush' }, [h('div', { class: 'list-rows' }, items.map(function (t) { return catalogRow(t, holders, now); }))]));
      });
    }
    var parts = [
      search,
      tools.types(all).length ? chipRow('Tipo', tools.types(all), view.toolsType, function (v) { view.toolsType = v; App.nav.rerender('update'); }) : null,
      tools.brands(all).length ? chipRow('Marca', tools.brands(all), view.toolsBrand, function (v) { view.toolsBrand = v; App.nav.rerender('update'); }) : null,
      h('button', { class: 'btn btn--outline', type: 'button', onclick: function () { App.sheets.tool(); } }, [icon('plus'), 'Cadastrar ferramenta']),
      listBox
    ].filter(Boolean);
    App.dom.append(box, parts);
    drawList();
    return parts;
  }

  function renderHistory(box, ctx, now) {
    var view = ctx.view, loans = store.state.loans;
    var monthLoans = tools.loansInMonth(loans, view.month), marks = {};
    monthLoans.forEach(function (l) { marks[D.dayKey(l.createdAt)] = true; });
    var dayLoans = tools.loansOn(loans, view.date);
    var monthName = D.monthLabel(+view.month.slice(0, 4), +view.month.slice(5, 7) - 1);
    var parts = [
      c.planner({ month: view.month, day: view.date, marks: marks, onDay: ctx.setDate, onMonth: ctx.setMonth, actions: [
        h('button', { class: 'btn btn--accent', type: 'button', onclick: function () {
          App.platform.pdfActions('Ferramentas · ' + monthName, function () { return App.report.toolsMonth(store.state, view.month); });
        } }, [icon('report'), 'PDF do mês'])
      ] }),
      c.sectionHead(D.mediumDate(view.date), dayLoans.length ? dayLoans.length + (dayLoans.length === 1 ? ' saída' : ' saídas') : ''),
      dayLoans.length ? h('div', { class: 'stack' }, dayLoans.map(function (l) { return loanCard(l, now); }))
        : c.emptyState({ icon: 'tool', title: 'Nenhuma saída neste dia' })
    ];
    App.dom.append(box, parts);
    return parts;
  }

  function render(root, ctx) {
    var view = ctx.view, state = store.state, now = new Date(), fromZero = ctx.mode === 'nav';
    var open = domain.openMovements(state.loans);
    var out = open.reduce(function (a, l) { return a + domain.openKeys(l).length; }, 0);
    var lateTools = domain.lateMovements(state.loans, now).reduce(function (a, l) { return a + domain.openKeys(l).length; }, 0);
    var box = h('div', { class: 'stack' });

    function drawTab(animate) {
      clear(box);
      var parts = view.toolsTab === 'catalog' ? renderCatalog(box, view, now)
        : view.toolsTab === 'history' ? renderHistory(box, ctx, now) : renderOut(box, now);
      if (animate) motion.stagger(parts, 'anim-rise');
    }

    var blocks = [
      h('div', { class: 'stats' }, [
        c.stat(out, 'Com alguém', 'peach', 'tools-out', fromZero),
        c.stat(lateTools, lateTools === 1 ? 'Atrasada' : 'Atrasadas', lateTools ? 'late' : null, 'tools-late', fromZero),
        c.stat(Math.max(0, state.tools.length - out), 'No almoxarifado', null, 'tools-free', fromZero)
      ]),
      c.segmented([
        { id: 'out', label: 'Fora', count: open.length, countLate: lateTools > 0 },
        { id: 'catalog', label: 'Catálogo', count: state.tools.length },
        { id: 'history', label: 'Histórico' }
      ], view.toolsTab, function (id) { view.toolsTab = id; drawTab(true); }),
      box
    ];

    App.dom.append(root, [
      c.header('Almoxarifado', 'Controle de', 'ferramentas', null, ctx.back),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    drawTab(ctx.mode !== 'update');
    if (ctx.mode !== 'update') motion.stagger(blocks.slice(0, 2), 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.tools = { render: render };
})(window.App = window.App || {});
