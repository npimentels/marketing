/* Folha "O que você quer registrar?" — usada pelo botão + nas telas gerais */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon;

  var OPTIONS = [
    { icon: 'key', title: 'Retirada de chaves', text: 'Quem pegou e quais apartamentos', run: function () { App.sheets.checkout(); } },
    { icon: 'tool', title: 'Saída de ferramentas', text: 'Empréstimo com prazo de devolução', run: function () { App.sheets.loan(); } },
    { icon: 'meal', title: 'Entrega de marmitas', text: 'Quantidade por empresa no dia', run: function (ctx) { App.sheets.meal({ day: ctx.view.date }); } },
    { icon: 'timer', title: 'Hora extra', text: 'Horas feitas por pessoa no dia', run: function (ctx) { App.sheets.overtime({ day: ctx.view.date }); } },
    { icon: 'clipboard', title: 'Pedido de material', text: 'Requisição numerada com Excel no modelo', run: function () { App.sheets.requisition(); } },
    { icon: 'truck', title: 'Material recebido', text: 'O que chegou, quanto e de qual requisição', run: function (ctx) { App.sheets.delivery({ day: ctx.view.date }); } },
    { icon: 'userx', title: 'Falta de funcionário', text: 'Quem faltou e o tipo (justificada, atestado…)', run: function (ctx) { App.sheets.absence({ day: ctx.view.date }); } },
    { icon: 'note', title: 'Anotação no diário', text: 'Diário de obra: o que aconteceu no dia', run: function (ctx) { App.sheets.diary({ day: ctx.view.date }); } }
  ];

  function open(ctx) {
    var sheet = App.ui.openSheet({
      title: 'O que vamos registrar?',
      body: [h('div', { class: 'action-list' }, OPTIONS.map(function (o) {
        return h('button', { class: 'action-item', type: 'button', onclick: function () {
          sheet.close();
          setTimeout(function () { o.run(ctx); }, 180);
        } }, [
          h('span', { class: 'action-item__icon' }, [icon(o.icon)]),
          h('div', null, [h('div', { class: 'action-item__title', text: o.title }), h('div', { class: 'action-item__text', text: o.text })])
        ]);
      }))]
    });
    App.motion.stagger([].slice.call(sheet.body.querySelectorAll('.action-item')), 'anim-rise');
  }

  App.sheets = App.sheets || {};
  App.sheets.quickAdd = open;
})(window.App = window.App || {});
