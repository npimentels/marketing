/* Folha "Hora extra": pessoa, horário (ou total) e dia */
(function (App) {
  'use strict';
  var h = App.dom.h, D = App.dates;
  var store = App.store, ui = App.ui, c = App.ui.c, ot = App.overtime;

  var QUICK = [30, 60, 90, 120, 180, 240];

  /** opts: { id?: editar, day? } */
  function open(opts) {
    opts = opts || {};
    var editing = opts.id ? store.findIn('overtime', opts.id) : null;
    var manualMinutes = editing && !(editing.start && editing.end) ? editing.minutes : null;

    var nameInput = h('input', {
      class: 'input', type: 'text', placeholder: 'Nome completo', autocomplete: 'off', autocapitalize: 'words',
      value: editing ? editing.name : '', oninput: function () { sugg.update(nameInput.value); renderSubmit(); }
    });
    var roleInput = h('input', { class: 'input', type: 'text', placeholder: 'Função (opcional)', autocomplete: 'off', value: editing ? editing.role || '' : '' });
    var sugg = c.suggestions(ot.people(store.state.overtime), function (p) {
      nameInput.value = p.value;
      if (p.extra) roleInput.value = p.extra;
      sugg.update(p.value); renderSubmit();
    }, editing ? editing.name : '');

    var startInput = h('input', { class: 'input input--time', type: 'time', value: editing ? editing.start || '' : '', 'aria-label': 'Início', oninput: onTimes });
    var endInput = h('input', { class: 'input input--time', type: 'time', value: editing ? editing.end || '' : '', 'aria-label': 'Fim', oninput: onTimes });
    var totalEl = h('strong');
    var quickChips = QUICK.map(function (m) {
      return c.chip(ot.format(m), { small: true, onClick: function () {
        manualMinutes = m; startInput.value = ''; endInput.value = ''; ui.vibrate(6); renderTotal();
      } });
    });

    function onTimes() { if (startInput.value || endInput.value) manualMinutes = null; renderTotal(); }
    function minutes() {
      if (startInput.value && endInput.value) return ot.minutesBetween(startInput.value, endInput.value);
      return manualMinutes;
    }
    function renderTotal() {
      var m = minutes();
      totalEl.textContent = m ? ot.format(m) : '—';
      quickChips.forEach(function (chip, i) { chip.classList.toggle('is-active', manualMinutes === QUICK[i]); });
      renderSubmit();
    }

    var dayInput = h('input', { class: 'input', type: 'date', max: D.today(), value: editing ? editing.day : (opts.day || D.today()) });
    var notesInput = h('textarea', { class: 'input', rows: '2', placeholder: 'Ex.: cobriu o turno da noite' });
    notesInput.value = editing ? editing.notes || '' : '';

    var submit = h('button', { class: 'btn btn--accent btn--lg btn--block', type: 'button', onclick: save });
    function renderSubmit() {
      var m = minutes(), name = nameInput.value.trim();
      submit.disabled = !name || !m;
      submit.textContent = editing ? 'Salvar alterações' : !name ? 'Informe a pessoa' : !m ? 'Informe o horário ou o total'
        : 'Lançar ' + ot.format(m) + ' de ' + App.domain.firstName(name);
    }

    function save() {
      var m = minutes(), timed = !!(startInput.value && endInput.value);
      var data = {
        name: nameInput.value.trim().replace(/\s+/g, ' '), role: roleInput.value.trim(),
        start: timed ? startInput.value : '', end: timed ? endInput.value : '', minutes: m,
        day: dayInput.value || D.today(), notes: notesInput.value.trim()
      };
      if (!data.name || !data.minutes) return;
      App.actions.saveItem('overtime', editing && editing.id, data,
        editing ? 'Hora extra atualizada' : ot.format(m) + ' lançadas para ' + App.domain.firstName(data.name));
      sheet.close();
    }

    var sheet = ui.openSheet({
      title: editing ? 'Editar hora extra' : 'Lançar hora extra',
      body: [
        h('section', { class: 'step' }, [c.stepTitle(1, 'Quem fez'), nameInput, sugg, roleInput]),
        h('section', { class: 'step' }, [
          c.stepTitle(2, 'Horário extra'),
          h('div', { class: 'time-row' }, [c.field('Início', startInput), c.field('Fim', endInput)]),
          h('span', { class: 'field__hint', text: 'Ou escolha só o total:' }),
          h('div', { class: 'quick-values' }, quickChips),
          h('div', { class: 'total-preview' }, [h('span', { class: 'field__label', text: 'Total' }), totalEl])
        ]),
        h('section', { class: 'step' }, [c.stepTitle(3, 'Dia'), dayInput]),
        h('section', { class: 'step' }, [c.stepTitle(4, 'Observação (opcional)'), notesInput]),
        editing ? h('button', { class: 'btn btn--danger btn--block', type: 'button', text: 'Excluir lançamento', onclick: function () {
          App.actions.deleteItem('overtime', editing, 'Excluir hora extra?', editing.name + ' · ' + ot.format(editing.minutes) + ' · ' + D.dm(D.parseDay(editing.day)))
            .then(function (done) { if (done) sheet.close(); });
        } }) : null
      ],
      foot: [submit]
    });
    renderTotal();
    if (!editing) setTimeout(function () { nameInput.focus(); }, 300);
  }

  App.sheets = App.sheets || {};
  App.sheets.overtime = open;
})(window.App = window.App || {});
