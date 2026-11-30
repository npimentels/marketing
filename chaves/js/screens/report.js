/* =========================================================
   Tela Relatório — agenda do dia (calendário + linha do tempo)
   e geração do PDF.
   ========================================================= */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, domain = App.domain, c = App.ui.c, platform = App.platform, motion = App.motion;

  /** Linha do tempo das retiradas do dia, com a marca "agora" */
  function agenda(list, day, now) {
    var cells = [];
    var nowPlaced = day !== D.today();
    var nowIso = now.toISOString();
    list.forEach(function (m) {
      if (!nowPlaced && m.createdAt > nowIso) { cells.push(nowLine(now)); nowPlaced = true; }
      var st = domain.status(m, now);
      cells.push(h('span', { class: 'agenda__time', text: D.hm(m.createdAt) }));
      cells.push(h('div', { class: 'agenda__item' }, [h('button', {
        class: 'agenda-card' + (st === 'devolvida' ? ' is-done' : st === 'atrasada' ? ' is-late' : ''), type: 'button',
        'data-flip': 'ag-' + m.id, onclick: function () { App.sheets.movement(m.id); }
      }, [
        h('div', { class: 'agenda-card__title', text: m.name }),
        h('div', { class: 'agenda-card__sub', text: (m.role ? m.role + ' · ' : '') + c.statusText(m, now) }),
        c.keyTags(m)
      ])]));
    });
    if (!nowPlaced) cells.push(nowLine(now));
    return h('div', { class: 'agenda' }, cells);
  }

  function nowLine(now) { return h('div', { class: 'agenda__now', text: 'agora · ' + D.hm(now) }); }

  function daysWithItems(movs) {
    var marks = {};
    movs.forEach(function (m) { marks[D.dayKey(m.createdAt)] = true; });
    return marks;
  }

  /** Resumo das outras seções no mesmo dia (atalhos) */
  function otherSections(day, ctx) {
    var state = store.state;
    var mealsDay = App.meals.total(App.meals.onDay(state.meals, day));
    var otDay = App.overtime.total(App.overtime.onDay(state.overtime, day));
    var loansDay = App.tools.loansOn(state.loans, day).length;
    function row(ic, label, value, screen) {
      return h('button', { class: 'tool-row', type: 'button', onclick: function () { ctx.go(screen); } }, [
        h('span', { class: 'tool-row__icon' }, [icon(ic)]),
        h('div', { class: 'tool-row__main' }, [h('div', { class: 'tool-row__name', text: label })]),
        h('strong', { class: 'bar-list__value', text: value }),
        h('span', { class: 'entry__chev' }, [icon('chevronRight')])
      ]);
    }
    return h('div', { class: 'card card--flush' }, [h('div', { class: 'list-rows' }, [
      row('meal', 'Marmitas entregues', String(mealsDay), 'meals'),
      row('timer', 'Horas extras', otDay ? App.overtime.format(otDay) : '0', 'overtime'),
      row('tool', 'Saídas de ferramentas', String(loansDay), 'tools')
    ])]);
  }

  function render(root, ctx) {
    var view = ctx.view, state = store.state, now = new Date();
    var day = view.date;
    var stats = domain.dayStats(state.movs, day, now);
    var list = domain.createdOn(state.movs, day).reverse();

    var respInput = h('input', {
      class: 'input', type: 'text', placeholder: 'Seu nome', value: state.settings.resp, autocomplete: 'name',
      onchange: function (e) { store.updateSettings({ resp: e.target.value.trim() }); }
    });
    var olderCheck = h('input', { type: 'checkbox', checked: view.reportOlder, onchange: function (e) { view.reportOlder = e.target.checked; } });

    function build() {
      var resp = respInput.value.trim();
      if (resp !== state.settings.resp) store.updateSettings({ resp: resp });
      return App.report.daily(store.state, { day: day, resp: resp, includeOlder: view.reportOlder });
    }

    var blocks = [
      c.planner({
        month: view.month, day: day, marks: daysWithItems(state.movs), onDay: ctx.setDate, onMonth: ctx.setMonth,
        actions: [
          h('button', { class: 'btn btn--accent', type: 'button', onclick: function () { var r = build(); platform.saveFile(r.bytes, r.name, 'application/pdf'); } }, [icon('download'), 'Baixar PDF']),
          h('button', { class: 'btn btn--on-dark', type: 'button', onclick: function () { var r = build(); platform.shareFile(r.bytes, r.name, 'application/pdf', 'Relatório de chaves'); } }, [icon('share'), 'Compartilhar'])
        ]
      }),
      c.sectionHead(D.mediumDate(day), list.length ? list.length + (list.length === 1 ? ' retirada' : ' retiradas') : ''),
      h('div', { class: 'stats' }, [
        c.stat(stats.keys, 'Chaves retiradas', 'peach', 'rep-keys-' + day, ctx.mode === 'nav'),
        c.stat(stats.returned, 'Devolvidas', null, 'rep-ret-' + day, ctx.mode === 'nav'),
        c.stat(stats.use + stats.late, stats.late ? stats.late + ' atrasadas' : 'Em aberto', stats.late ? 'late' : null, 'rep-open-' + day, ctx.mode === 'nav')
      ]),
      list.length ? agenda(list, day, now)
        : c.emptyState({ icon: 'report', title: 'Nenhuma retirada neste dia', text: 'O PDF sai mesmo assim, com as chaves que estão fora do quadro.' }),
      c.sectionHead('Também neste dia'),
      otherSections(day, ctx),
      h('section', { class: 'card stack' }, [
        h('h2', { class: 'card__title', text: 'Opções do PDF de chaves' }),
        c.field('Responsável pelo turno', respInput, 'Aparece no PDF, junto da assinatura.'),
        h('label', { class: 'check' }, [olderCheck, 'Incluir chaves ainda em aberto de dias anteriores'])
      ])
    ];

    App.dom.append(root, [
      c.header('Chaves dia a dia e PDF', 'Agenda', 'do dia'),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    if (ctx.mode !== 'update') motion.stagger(ctx.mode === 'nav' ? blocks : blocks.slice(1), 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.report = { render: render };
})(window.App = window.App || {});
