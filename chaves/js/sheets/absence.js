/* Folha "Registrar falta": funcionário, tipo, dia e observação */
(function (App) {
  'use strict';
  var h = App.dom.h, D = App.dates;
  var store = App.store, ui = App.ui, c = App.ui.c;

  /** opts: { id?: editar, day?, name? } */
  function open(opts) {
    opts = opts || {};
    var AB = App.absences, state = store.state;
    var editing = opts.id ? store.findIn('absences', opts.id) : null;
    var type = editing ? editing.type : AB.TYPES[0];

    var nameInput = h('input', { class: 'input', type: 'text', placeholder: 'Nome do funcionário', autocomplete: 'off', autocapitalize: 'words',
      value: editing ? editing.name : opts.name || '', oninput: function () { sugg.update(nameInput.value); renderSubmit(); } });
    var roleInput = h('input', { class: 'input', type: 'text', placeholder: 'Função (opcional)', autocomplete: 'off', value: editing ? editing.role || '' : '' });
    var sugg = c.suggestions(AB.people(state.absences, state.overtime), function (p) {
      nameInput.value = p.value; if (p.extra) roleInput.value = p.extra; sugg.update(p.value); renderSubmit();
    }, editing ? editing.name : opts.name || '');

    var chips = h('div', { class: 'chips no-scrollbar' });
    function renderChips() {
      App.dom.clear(chips);
      AB.TYPES.forEach(function (t) {
        chips.appendChild(c.chip(t, { small: true, accent: true, active: t === type, onClick: function () { type = t; ui.vibrate(6); renderChips(); } }));
      });
    }
    var dayInput = h('input', { class: 'input', type: 'date', max: D.today(), value: editing ? editing.day : (opts.day || D.today()), oninput: renderSubmit, 'aria-label': 'Dia da falta' });
    var hint = h('span', { class: 'field__hint' });
    var notesInput = h('textarea', { class: 'input', rows: '2', placeholder: 'Ex.: avisou por telefone às 7h' });
    notesInput.value = editing ? editing.notes || '' : '';

    var submit = h('button', { class: 'btn btn--accent btn--lg btn--block', type: 'button', onclick: save });
    function renderSubmit() {
      var name = nameInput.value.trim(), day = dayInput.value || D.today();
      var dup = name && AB.exists(state.absences, name, day, editing && editing.id);
      hint.textContent = dup ? 'Já existe falta de ' + name + ' em ' + D.dm(D.parseDay(day)) + '.' : '';
      hint.classList.toggle('is-late', !!dup);
      submit.disabled = !name || dup;
      submit.textContent = editing ? 'Salvar alterações' : !name ? 'Informe o funcionário' : 'Registrar falta de ' + App.domain.firstName(name);
    }

    function save() {
      var data = { name: nameInput.value.trim().replace(/\s+/g, ' '), role: roleInput.value.trim(), type: type, day: dayInput.value || D.today(), notes: notesInput.value.trim() };
      if (!data.name || AB.exists(state.absences, data.name, data.day, editing && editing.id)) return;
      App.actions.saveItem('absences', editing && editing.id, data,
        editing ? 'Falta atualizada' : type + ' registrada para ' + App.domain.firstName(data.name));
      sheet.close();
    }

    var sheet = ui.openSheet({
      title: editing ? 'Editar falta' : 'Registrar falta',
      body: [
        h('section', { class: 'step' }, [c.stepTitle(1, 'Funcionário'), nameInput, sugg, roleInput]),
        h('section', { class: 'step' }, [c.stepTitle(2, 'Tipo'), chips]),
        h('section', { class: 'step' }, [c.stepTitle(3, 'Dia'), dayInput, hint]),
        h('section', { class: 'step' }, [c.stepTitle(4, 'Observação (opcional)'), notesInput]),
        editing ? h('button', { class: 'btn btn--danger btn--block', type: 'button', text: 'Excluir falta', onclick: function () {
          App.actions.deleteItem('absences', editing, 'Excluir falta?', editing.name + ' · ' + D.dm(D.parseDay(editing.day)))
            .then(function (done) { if (done) sheet.close(); });
        } }) : null
      ],
      foot: [submit]
    });
    renderChips();
    renderSubmit();
    if (!editing && !opts.name) setTimeout(function () { nameInput.focus(); }, 300);
  }

  App.sheets = App.sheets || {};
  App.sheets.absence = open;
})(window.App = window.App || {});
