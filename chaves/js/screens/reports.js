/* =========================================================
   PDF — todos os relatórios num só lugar. O calendário escolhe
   o dia (relatórios diários) e o mês (relatórios mensais).
   ========================================================= */
(function (App) {
  'use strict';
  var h = App.dom.h, D = App.dates;
  var store = App.store, domain = App.domain, c = App.ui.c, motion = App.motion;

  function render(root, ctx) {
    var view = ctx.view, state = store.state, now = new Date();
    var day = view.date, month = view.month;
    var monthName = D.monthLabel(+month.slice(0, 4), +month.slice(5, 7) - 1);
    var dayName = D.mediumDate(day);

    var respInput = h('input', {
      class: 'input', type: 'text', placeholder: 'Seu nome', value: state.settings.resp, autocomplete: 'name',
      onchange: function (e) { store.updateSettings({ resp: e.target.value.trim() }); }
    });
    var olderCheck = h('input', { type: 'checkbox', checked: view.reportOlder, onchange: function (e) { view.reportOlder = e.target.checked; } });
    function resp() {
      var v = respInput.value.trim();
      if (v !== state.settings.resp) store.updateSettings({ resp: v });
      return v;
    }

    var dayEvents = App.activity.forDay(state, day, now);
    var ot = App.overtime, meals = App.meals;
    var cards = [
      c.reportCard({ icon: 'report', title: 'Resumo do dia', period: dayName + ' · todos os serviços',
        stat: String(dayEvents.length), statLabel: 'movimentações',
        build: function () { resp(); return App.report.dayAll(store.state, day); } }),
      c.reportCard({ icon: 'key', title: 'Chaves do dia', period: dayName,
        stat: String(domain.dayStats(state.movs, day, now).checkouts), statLabel: 'retiradas',
        extra: h('label', { class: 'check' }, [olderCheck, 'Incluir chaves em aberto de dias anteriores']),
        build: function () { return App.report.daily(store.state, { day: day, resp: resp(), includeOlder: view.reportOlder }); } }),
      c.reportCard({ icon: 'tool', title: 'Ferramentas do mês', period: monthName,
        stat: String(App.tools.loansInMonth(state.loans, month).length), statLabel: 'saídas',
        build: function () { resp(); return App.report.toolsMonth(store.state, month); } }),
      c.reportCard({ icon: 'meal', title: 'Marmitas do mês', period: monthName,
        stat: String(meals.total(meals.inMonth(state.meals, month))), statLabel: 'marmitas',
        build: function () { resp(); return App.report.mealsMonth(store.state, month); } }),
      c.reportCard({ icon: 'timer', title: 'Horas extras do mês', period: monthName,
        stat: ot.format(ot.total(ot.inMonth(state.overtime, month))), statLabel: 'no mês',
        build: function () { resp(); return App.report.overtimeMonth(store.state, month); } }),
      c.reportCard({ icon: 'clipboard', title: 'Pedidos de material do mês', period: monthName + ' · o Excel de cada requisição fica em Pedidos',
        stat: String(App.requisitions.inMonth(state.requisitions, month).length), statLabel: 'requisições',
        build: function () { resp(); return App.report.requisitionsMonth(store.state, month); } }),
      c.reportCard({ icon: 'truck', title: 'Materiais recebidos do mês', period: monthName,
        stat: String(App.deliveries.inMonth(state.deliveries, month).length), statLabel: 'recebimentos',
        build: function () { resp(); return App.report.deliveriesMonth(store.state, month); } }),
      c.reportCard({ icon: 'note', title: 'Diário de obra do mês', period: monthName,
        stat: String(App.diary.inMonth(state.diary, month).length), statLabel: 'anotações',
        build: function () { resp(); return App.report.diaryMonth(store.state, month); } }),
      c.reportCard({ icon: 'userx', title: 'Faltas do mês', period: monthName + ' · por funcionário, com as datas',
        stat: String(App.absences.inMonth(state.absences, month).length), statLabel: 'faltas',
        build: function () { resp(); return App.report.absencesMonth(store.state, month); } })
    ];

    var blocks = [
      c.planner({ month: month, day: day, marks: App.activity.activeDays(state, month), onDay: ctx.setDate, onMonth: ctx.setMonth }),
      h('section', { class: 'card stack' }, [c.field('Responsável (aparece nos PDFs)', respInput)]),
      c.sectionHead('Diários', dayName),
      cards[0], cards[1],
      c.sectionHead('Mensais', monthName),
      cards[2], cards[3], cards[4], cards[8], cards[5], cards[6], cards[7]
    ];
    App.dom.append(root, [
      c.header('Relatórios em PDF', 'Gerar', 'relatórios'),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    if (ctx.mode !== 'update') motion.stagger(blocks, 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.reports = { render: render };
})(window.App = window.App || {});
