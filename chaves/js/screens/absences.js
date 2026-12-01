/* =========================================================
   Faltas — quem faltou no dia e, no mês, quantas faltas cada
   funcionário tem e em quais datas (acumulando).
   ========================================================= */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, c = App.ui.c, motion = App.motion;

  function typeClass(t) { return t === 'Atestado médico' ? ' is-medical' : t === 'Falta justificada' ? ' is-justified' : t === 'Meio período' ? ' is-half' : ''; }

  /** Cartão do funcionário: total no mês, total no ano e as datas */
  function personCard(p, year, all) {
    var yearCount = App.absences.countInYear(all, p.name, year);
    var PLURAL = { 'Falta': 'faltas', 'Falta justificada': 'faltas justificadas', 'Atestado médico': 'atestados médicos', 'Meio período': 'meios períodos' };
    var types = Object.keys(p.byType).map(function (t) { var n = p.byType[t]; return n + ' ' + (n === 1 ? t.toLowerCase() : PLURAL[t] || t.toLowerCase()); }).join(' · ');
    return h('article', { class: 'absence-card', 'data-flip': 'abs-' + p.name }, [
      h('div', { class: 'absence-card__head' }, [
        h('span', { class: 'avatar', text: App.domain.initials(p.name), 'aria-hidden': 'true' }),
        h('div', { class: 'grow' }, [
          h('div', { class: 'mov-card__name', text: p.name }),
          h('div', { class: 'mov-card__role', text: (p.role ? p.role + ' · ' : '') + yearCount + (yearCount === 1 ? ' falta no ano' : ' faltas no ano') })
        ]),
        h('span', { class: 'absence-card__count' }, [h('strong', { text: String(p.count) }), h('small', { text: p.count === 1 ? 'falta' : 'faltas' })])
      ]),
      h('div', { class: 'absence-card__dates' }, p.days.map(function (d) {
        var item = all.filter(function (x) { return x.day === d.day && App.domain.norm(x.name) === App.domain.norm(p.name); })[0];
        return h('button', { class: 'date-chip' + typeClass(d.type), type: 'button', title: d.type,
          onclick: function () { if (item) App.sheets.absence({ id: item.id }); } }, [D.dm(D.parseDay(d.day))]);
      })),
      h('div', { class: 'absence-card__types', text: types })
    ]);
  }

  function entry(x) {
    return h('button', { class: 'entry', type: 'button', 'data-flip': 'absd-' + x.id, onclick: function () { App.sheets.absence({ id: x.id }); } }, [
      h('span', { class: 'avatar' + (x.type === 'Falta' ? ' avatar--late' : ''), text: App.domain.initials(x.name), 'aria-hidden': 'true' }),
      h('div', { class: 'entry__main' }, [
        h('div', { class: 'entry__title', text: x.name }),
        h('div', { class: 'entry__sub', text: [x.type, x.role, x.notes].filter(Boolean).join(' · ') })
      ]),
      h('span', { class: 'entry__chev' }, [icon('chevronRight')])
    ]);
  }

  function render(root, ctx) {
    var view = ctx.view, state = store.state, AB = App.absences, fromZero = ctx.mode === 'nav';
    var monthList = AB.inMonth(state.absences, view.month), dayList = AB.onDay(state.absences, view.date);
    var people = AB.byPerson(monthList), year = view.month.slice(0, 4);
    var monthName = D.monthLabel(+year, +view.month.slice(5, 7) - 1);

    var blocks = [
      c.planner({
        month: view.month, day: view.date, marks: AB.totalsByDay(monthList), onDay: ctx.setDate, onMonth: ctx.setMonth,
        actions: [
          h('button', { class: 'btn btn--accent', type: 'button', onclick: function () { App.sheets.absence({ day: view.date }); } }, [icon('plus'), 'Registrar']),
          h('button', { class: 'btn btn--on-dark', type: 'button', onclick: function () {
            App.platform.pdfActions('Faltas · ' + monthName, function () { return App.report.absencesMonth(store.state, view.month); });
          } }, [icon('report'), 'PDF do mês'])
        ]
      }),
      h('div', { class: 'stats' }, [
        c.stat(monthList.length, 'Faltas no mês', 'peach', 'abs-month', fromZero),
        c.stat(people.length, people.length === 1 ? 'Funcionário' : 'Funcionários', null, 'abs-people', fromZero),
        c.stat(dayList.length, view.date === D.today() ? 'Hoje' : 'Neste dia', dayList.length ? 'late' : null, 'abs-day', fromZero)
      ]),
      c.sectionHead(D.mediumDate(view.date), dayList.length ? dayList.length + (dayList.length === 1 ? ' falta' : ' faltas') : ''),
      dayList.length ? h('div', { class: 'stack stack--sm' }, dayList.map(entry))
        : c.emptyState({ icon: 'check', title: 'Ninguém faltou neste dia', action: { label: 'Registrar falta', run: function () { App.sheets.absence({ day: view.date }); } } }),
      c.sectionHead('Faltas por funcionário', monthName),
      people.length ? h('div', { class: 'stack' }, people.map(function (p) { return personCard(p, year, state.absences); }))
        : c.emptyState({ icon: 'userx', title: 'Nenhuma falta no mês', text: 'As faltas aparecem aqui somadas por funcionário, com as datas.' }),
      people.length ? h('div', { class: 'legend' }, [
        h('span', { class: 'legend__item' }, [h('span', { class: 'date-chip date-chip--mini' }), 'Falta']),
        h('span', { class: 'legend__item' }, [h('span', { class: 'date-chip date-chip--mini is-justified' }), 'Justificada']),
        h('span', { class: 'legend__item' }, [h('span', { class: 'date-chip date-chip--mini is-medical' }), 'Atestado']),
        h('span', { class: 'legend__item' }, [h('span', { class: 'date-chip date-chip--mini is-half' }), 'Meio período'])
      ]) : null
    ].filter(Boolean);

    App.dom.append(root, [
      c.header('Controle mensal', 'Faltas dos', 'funcionários', null, ctx.back),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    if (ctx.mode !== 'update') motion.stagger(blocks, 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.absences = { render: render };
})(window.App = window.App || {});
