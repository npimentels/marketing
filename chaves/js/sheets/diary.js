/* Folha "Anotação do diário de obra": texto livre, tipo, horário e destaque */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, ui = App.ui, c = App.ui.c;

  /** opts: { id?: editar, day? } */
  function open(opts) {
    opts = opts || {};
    var DI = App.diary;
    var editing = opts.id ? store.findIn('diary', opts.id) : null;
    var category = editing ? editing.category : DI.CATEGORIES[0];

    var textInput = h('textarea', { class: 'input diary-text', rows: '6', placeholder: 'O que aconteceu? Ex.: concretagem da laje do 3º andar concluída às 15h; faltou 1 caminhão de areia.',
      oninput: renderSubmit });
    textInput.value = editing ? editing.text : '';
    var chips = h('div', { class: 'chips no-scrollbar' });
    function renderChips() {
      App.dom.clear(chips);
      DI.CATEGORIES.forEach(function (cat) {
        chips.appendChild(c.chip(cat, { small: true, accent: true, active: cat === category, onClick: function () { category = cat; ui.vibrate(6); renderChips(); } }));
      });
    }
    var dayInput = h('input', { class: 'input', type: 'date', max: D.today(), value: editing ? editing.day : (opts.day || D.today()), 'aria-label': 'Dia' });
    var timeInput = h('input', { class: 'input input--time', type: 'time', value: editing ? editing.time : D.hm(new Date()), 'aria-label': 'Horário' });
    var important = h('input', { type: 'checkbox', checked: editing ? !!editing.important : false });

    var submit = h('button', { class: 'btn btn--accent btn--lg btn--block', type: 'button', onclick: save });
    function renderSubmit() {
      var ok = !!textInput.value.trim();
      submit.disabled = !ok;
      submit.textContent = editing ? 'Salvar alterações' : ok ? 'Salvar anotação' : 'Escreva a anotação';
    }

    function save() {
      var data = { text: textInput.value.trim(), category: category, day: dayInput.value || D.today(), time: timeInput.value || D.hm(new Date()), important: important.checked };
      if (!data.text) return;
      App.actions.saveItem('diary', editing && editing.id, data, editing ? 'Anotação atualizada' : 'Anotação salva no diário');
      sheet.close();
    }

    var sheet = ui.openSheet({
      title: editing ? 'Editar anotação' : 'Nova anotação',
      body: [
        h('section', { class: 'step' }, [c.stepTitle(1, 'Anotação'), textInput]),
        h('section', { class: 'step' }, [c.stepTitle(2, 'Tipo'), chips]),
        h('section', { class: 'step' }, [c.stepTitle(3, 'Quando'), h('div', { class: 'grid-2' }, [c.field('Dia', dayInput), c.field('Horário', timeInput)])]),
        h('label', { class: 'check' }, [important, h('span', { class: 'row' }, [icon('star'), 'Marcar como importante'])]),
        editing ? h('button', { class: 'btn btn--danger btn--block', type: 'button', text: 'Excluir anotação', onclick: function () {
          App.actions.deleteItem('diary', editing, 'Excluir anotação?', DI.title(editing)).then(function (done) { if (done) sheet.close(); });
        } }) : null
      ],
      foot: [submit]
    });
    renderChips();
    renderSubmit();
    if (!editing) setTimeout(function () { textInput.focus(); }, 300);
  }

  App.sheets = App.sheets || {};
  App.sheets.diary = open;
})(window.App = window.App || {});
