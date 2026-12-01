/* =========================================================
   Início — painel do almoxarifado: resumo do dia, os 4 serviços
   (Chaves, Ferramentas, Marmitas, Horas extras), o que precisa de
   atenção e as movimentações de hoje.
   ========================================================= */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, domain = App.domain, c = App.ui.c, motion = App.motion, activity = App.activity;

  var FEED_LIMIT = 8;

  function greeting(now) {
    var hr = now.getHours();
    return hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /** Resumo do dia + anel com o quanto está no lugar (chaves e ferramentas) */
  function hero(state, events, ctx, now) {
    var keys = domain.boardCounts(state, now);
    var toolHolders = domain.keyHolders(state.loans);
    var toolsOut = state.tools.filter(function (t) { return toolHolders[t.id]; }).length;
    var lateCount = activity.lateItems(state, now).length;
    var total = keys.total + state.tools.length, inPlace = keys.available + (state.tools.length - toolsOut);
    var fraction = total ? inPlace / total : 1;
    var countEl = h('strong');
    motion.count(countEl, 'home-events', events.length, ctx.mode === 'nav');
    var out = keys.use + keys.late + toolsOut;
    return h('section', { class: 'hero' }, [
      h('div', { class: 'hero__body' }, [
        h('span', { class: 'hero__eyebrow', text: D.shortDate(D.today()) }),
        h('p', { class: 'hero__title' }, [countEl, events.length === 1 ? 'movimentação hoje' : 'movimentações hoje']),
        h('span', { class: 'hero__text', text: out ? plural(out, 'item fora', 'itens fora') + (lateCount ? ' · ' + plural(lateCount, 'atraso', 'atrasos') : ' · nada atrasado') : 'Tudo no lugar' }),
      ]),
      motion.ring('home', fraction, Math.round(fraction * 100) + '%', 'no lugar', ctx.mode === 'nav'),
      h('div', { class: 'hero__actions' }, [
        h('button', { class: 'btn btn--accent btn--sm', type: 'button', onclick: function () { App.sheets.quickAdd(ctx); } }, [icon('plus'), 'Registrar']),
        h('button', { class: 'btn btn--on-dark btn--sm', type: 'button', onclick: function () { ctx.go('history'); } }, ['Histórico', icon('arrowRight')])
      ])
    ]);
  }

  function services(state, ctx, now) {
    var today = D.today(), month = today.slice(0, 7);
    var keys = domain.boardCounts(state, now);
    var lateKeys = domain.lateMovements(state.movs, now).length;
    var toolHolders = domain.keyHolders(state.loans);
    var toolsOut = state.tools.filter(function (t) { return toolHolders[t.id]; }).length;
    var lateTools = domain.lateMovements(state.loans, now).length;
    var ot = App.overtime, meals = App.meals;
    var otToday = ot.total(ot.onDay(state.overtime, today));
    var REQ = App.requisitions;
    var notesToday = App.diary.onDay(state.diary, today), diaryToday = notesToday.length, lastNote = notesToday[notesToday.length - 1];
    var absToday = App.absences.onDay(state.absences, today).length, absMonth = App.absences.inMonth(state.absences, month).length;
    var openReqs = state.requisitions.filter(function (r) { return REQ.status(r, state.deliveries) !== 'received'; }).length;
    return h('div', { class: 'service-grid' }, [
      c.serviceTile({ variant: 'dark', icon: 'key', title: 'Chaves', value: (keys.use + keys.late) + ' fora', sub: 'de ' + keys.total + ' chaves',
        alert: lateKeys ? plural(lateKeys, 'retirada atrasada', 'retiradas atrasadas') : null,
        onOpen: function () { ctx.go('keys'); }, onAdd: function () { App.sheets.checkout(); } }),
      c.serviceTile({ variant: 'white', icon: 'tool', title: 'Ferramentas', value: toolsOut + ' fora', sub: state.tools.length + ' no catálogo',
        alert: lateTools ? plural(lateTools, 'saída atrasada', 'saídas atrasadas') : null,
        onOpen: function () { ctx.go('tools'); }, onAdd: function () { App.sheets.loan(); } }),
      c.serviceTile({ variant: 'soft', icon: 'meal', title: 'Marmitas', value: String(meals.total(meals.onDay(state.meals, today))),
        sub: 'hoje · ' + meals.total(meals.inMonth(state.meals, month)) + ' no mês',
        onOpen: function () { ctx.go('meals'); }, onAdd: function () { App.sheets.meal({ day: today }); } }),
      c.serviceTile({ variant: 'white', icon: 'timer', title: 'Horas extras', value: otToday ? ot.format(otToday) : '0h',
        sub: 'hoje · ' + ot.format(ot.total(ot.inMonth(state.overtime, month))) + ' no mês',
        onOpen: function () { ctx.go('overtime'); }, onAdd: function () { App.sheets.overtime({ day: today }); } }),
      c.serviceTile({ variant: 'soft', icon: 'clipboard', title: 'Pedidos de material', value: openReqs + (openReqs === 1 ? ' aberto' : ' abertos'),
        sub: 'próxima Nº ' + REQ.nextNumber(state.requisitions, state.settings),
        onOpen: function () { ctx.go('requisitions'); }, onAdd: function () { App.sheets.requisition(); } }),
      c.serviceTile({ variant: 'white', icon: 'truck', title: 'Materiais recebidos', value: String(App.deliveries.onDay(state.deliveries, today).length),
        sub: 'hoje · ' + App.deliveries.inMonth(state.deliveries, month).length + ' no mês',
        onOpen: function () { ctx.go('deliveries'); }, onAdd: function () { App.sheets.delivery({ day: today }); } }),
      c.serviceTile({ variant: 'soft', icon: 'userx', title: 'Faltas', value: absToday + ' hoje',
        sub: absMonth + (absMonth === 1 ? ' falta no mês' : ' faltas no mês'),
        onOpen: function () { ctx.go('absences'); }, onAdd: function () { App.sheets.absence({ day: today }); } }),
      c.serviceTile({ variant: 'white', icon: 'note', title: 'Diário de obra',
        value: diaryToday + (diaryToday === 1 ? ' anotação' : ' anotações'),
        sub: lastNote ? 'última às ' + lastNote.time : 'hoje',
        onOpen: function () { ctx.go('diary'); }, onAdd: function () { App.sheets.diary({ day: today }); } })
    ]);
  }

  function alerts(items) {
    return h('div', { class: 'alert-list' }, items.map(function (it) {
      return h('button', { class: 'alert-row', type: 'button', onclick: function () {
        if (it.kind === 'keys') App.sheets.movement(it.m.id); else App.sheets.loanDetail(it.m.id);
      } }, [
        h('span', { class: 'alert-row__icon' }, [icon(it.kind === 'keys' ? 'key' : 'tool')]),
        h('div', { class: 'alert-row__main' }, [
          h('div', { class: 'alert-row__title', text: it.m.name }),
          h('div', { class: 'alert-row__text', text: it.text + ' · desde ' + D.when(it.m.createdAt) })
        ]),
        h('span', { class: 'entry__chev' }, [icon('chevronRight')])
      ]);
    }));
  }

  function render(root, ctx) {
    var state = store.state, now = new Date();
    var events = activity.forDay(state, D.today(), now);
    var late = activity.lateItems(state, now);
    var notice = c.backupNotice(state.settings);

    var blocks = [
      hero(state, events, ctx, now),
      c.sectionHead('Serviços', 'toque para abrir'),
      services(state, ctx, now)
    ];
    if (late.length) blocks.push(c.sectionHead('Precisa de atenção', plural(late.length, 'atraso', 'atrasos')), alerts(late));
    if (notice) blocks.push(notice);
    blocks.push(c.sectionHead('Movimentações de hoje', events.length ? String(events.length) : ''));
    if (events.length) {
      blocks.push(c.feed(events.slice(0, FEED_LIMIT)));
      if (events.length > FEED_LIMIT) blocks.push(h('div', { class: 'link-row' }, [
        h('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: function () { ctx.view.date = D.today(); ctx.view.month = D.today().slice(0, 7); ctx.go('history'); } },
          ['Ver todas (' + events.length + ')', icon('arrowRight')])
      ]));
    } else {
      blocks.push(c.emptyState({ icon: 'inbox', title: 'Nenhuma movimentação hoje', text: 'Use o botão + para registrar chaves, ferramentas, marmitas ou horas extras.',
        action: { label: 'Registrar', run: function () { App.sheets.quickAdd(ctx); } } }));
    }

    App.dom.append(root, [
      c.header(greeting(now) + (state.settings.place ? ' · ' + state.settings.place : ''), 'Controle de', 'Almoxarifado',
        c.iconButton(App.theme.current() === 'dark' ? 'sun' : 'moon', App.theme.current() === 'dark' ? 'Usar tema claro' : 'Usar tema escuro', function () { App.theme.toggle(); })),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    if (ctx.mode !== 'update') motion.stagger(blocks, 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.home = { render: render };
})(window.App = window.App || {});
