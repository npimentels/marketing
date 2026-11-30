/* Tela "Mais" — atalhos para Marmitas, Horas extras, Ferramentas e Ajustes */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, domain = App.domain, c = App.ui.c, motion = App.motion;

  function tile(o) {
    return h('button', { class: 'module-tile module-tile--' + o.variant, type: 'button', onclick: o.onClick, 'aria-label': o.title + ': ' + o.value + ' ' + o.sub }, [
      h('span', { class: 'module-tile__icon' }, [icon(o.icon)]),
      h('span', { class: 'module-tile__title', text: o.title }),
      h('span', { class: 'module-tile__value', text: o.value }),
      h('span', { class: 'module-tile__sub', text: o.sub }),
      o.alert ? h('span', { class: 'badge badge--late module-tile__alert', text: o.alert }) : null
    ]);
  }

  /** Aviso para exportar backup (dados ficam só no celular) */
  function backupNotice(settings) {
    var last = settings.lastBackupAt;
    var days = last ? D.daysBetween(D.dayKey(last), D.today()) : null;
    if (last && days < 7) return null;
    return h('div', { class: 'notice' }, [
      h('span', { class: 'notice__icon' }, [icon('shield')]),
      h('div', { class: 'notice__text' }, [
        h('strong', { text: 'Faça um backup' }),
        h('span', { text: last ? 'Último backup há ' + days + ' dias. Os dados ficam só neste celular.' : 'Você ainda não fez nenhum. Os dados ficam só neste celular.' })
      ]),
      h('button', { class: 'btn btn--accent btn--sm', type: 'button', text: 'Exportar', onclick: function () { App.actions.exportBackup(); } })
    ]);
  }

  function render(root, ctx) {
    var state = store.state, now = new Date(), today = D.today(), month = today.slice(0, 7);
    var mealsMonth = App.meals.inMonth(state.meals, month);
    var otMonth = App.overtime.inMonth(state.overtime, month);
    var openLoans = domain.openMovements(state.loans);
    var toolsOut = openLoans.reduce(function (a, l) { return a + domain.openKeys(l).length; }, 0);
    var lateLoans = domain.lateMovements(state.loans, now).length;

    var tiles = [
      tile({ variant: 'peach', icon: 'meal', title: 'Marmitas', value: String(App.meals.total(mealsMonth)),
        sub: 'no mês · ' + App.meals.total(App.meals.onDay(state.meals, today)) + ' hoje', onClick: function () { ctx.go('meals'); } }),
      tile({ variant: 'white', icon: 'timer', title: 'Horas extras', value: App.overtime.format(App.overtime.total(otMonth)),
        sub: 'no mês · ' + App.overtime.byPerson(otMonth).length + ' pessoas', onClick: function () { ctx.go('overtime'); } }),
      tile({ variant: 'dark', icon: 'tool', title: 'Ferramentas', value: toolsOut + ' fora',
        sub: state.tools.length + ' no catálogo', alert: lateLoans ? lateLoans + ' atrasada' + (lateLoans > 1 ? 's' : '') : null,
        onClick: function () { ctx.go('tools'); } }),
      tile({ variant: 'white', icon: 'settings', title: 'Ajustes', value: state.settings.floors.length + ' andares',
        sub: 'prédio, chaves e backup', onClick: function () { ctx.go('settings'); } })
    ];
    var notice = backupNotice(state.settings);
    var blocks = [notice, c.sectionHead('Controles', D.monthLabel(+month.slice(0, 4), +month.slice(5, 7) - 1)), h('div', { class: 'module-grid' }, tiles)].filter(Boolean);

    App.dom.append(root, [
      c.header(state.settings.place || 'Controle de Almoxarifado', 'Controles do', 'dia a dia'),
      h('div', { class: 'stack stack--lg' }, blocks)
    ]);
    if (ctx.mode !== 'update') { motion.stagger(blocks.slice(0, -1), 'anim-rise'); motion.stagger(tiles, 'anim-pop', 3); }
  }

  App.screens = App.screens || {};
  App.screens.more = { render: render };
})(window.App = window.App || {});
