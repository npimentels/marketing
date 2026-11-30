/* Folha "Entrega de marmitas": empresa, quantidade e dia */
(function (App) {
  'use strict';
  var h = App.dom.h, D = App.dates;
  var store = App.store, ui = App.ui, c = App.ui.c, meals = App.meals;

  /** opts: { id?: editar, day?: 'AAAA-MM-DD' } */
  function open(opts) {
    opts = opts || {};
    var editing = opts.id ? store.findIn('meals', opts.id) : null;
    var all = store.state.meals;
    var qty = editing ? editing.qty : 1;

    var companyInput = h('input', {
      class: 'input', type: 'text', placeholder: 'Nome da empresa', autocomplete: 'off', autocapitalize: 'words',
      value: editing ? editing.company : '', oninput: function () { sugg.update(companyInput.value); renderSubmit(); }
    });
    var sugg = c.suggestions(meals.companies(all), function (name) {
      companyInput.value = name;
      // repete a última quantidade usada para essa empresa
      var last = all.filter(function (m) { return m.company === name; }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; })[0];
      if (last && !editing) setQty(last.qty);
      sugg.update(name); renderSubmit();
    }, editing ? editing.company : '');

    var stepper = c.stepper(qty, { min: 1, label: 'Quantidade de marmitas', onChange: function (v) { qty = v; renderSubmit(); } });
    function setQty(v) { stepper.input.value = String(v); qty = v; renderSubmit(); }
    var quick = h('div', { class: 'quick-values' }, [5, 10, 20, 30, 50].map(function (v) {
      return c.chip(String(v), { small: true, onClick: function () { setQty(v); ui.vibrate(6); } });
    }));

    var dayInput = h('input', { class: 'input', type: 'date', max: D.today(), value: editing ? editing.day : (opts.day || D.today()) });
    var notesInput = h('textarea', { class: 'input', rows: '2', placeholder: 'Ex.: 3 sem salada, entregue às 11:40' });
    notesInput.value = editing ? editing.notes || '' : '';

    var submit = h('button', { class: 'btn btn--accent btn--lg btn--block', type: 'button', onclick: save });
    function renderSubmit() {
      var ok = companyInput.value.trim() && qty > 0;
      submit.disabled = !ok;
      submit.textContent = editing ? 'Salvar alterações' : !companyInput.value.trim() ? 'Informe a empresa' : 'Registrar ' + qty + (qty === 1 ? ' marmita' : ' marmitas');
    }

    function save() {
      var data = {
        company: companyInput.value.trim().replace(/\s+/g, ' '), qty: qty,
        day: dayInput.value || D.today(), notes: notesInput.value.trim()
      };
      if (!data.company || !data.qty) return;
      App.actions.saveItem('meals', editing && editing.id, data,
        editing ? 'Entrega atualizada' : data.qty + (data.qty === 1 ? ' marmita' : ' marmitas') + ' para ' + data.company);
      sheet.close();
    }

    var sheet = ui.openSheet({
      title: editing ? 'Editar entrega' : 'Entrega de marmitas',
      body: [
        h('section', { class: 'step' }, [c.stepTitle(1, 'Empresa'), companyInput, sugg]),
        h('section', { class: 'step' }, [c.stepTitle(2, 'Quantidade'), stepper, quick]),
        h('section', { class: 'step' }, [c.stepTitle(3, 'Dia'), dayInput]),
        h('section', { class: 'step' }, [c.stepTitle(4, 'Observação (opcional)'), notesInput]),
        editing ? h('button', { class: 'btn btn--danger btn--block', type: 'button', text: 'Excluir entrega', onclick: function () {
          App.actions.deleteItem('meals', editing, 'Excluir entrega?', editing.qty + ' marmitas · ' + editing.company + ' · ' + D.dm(D.parseDay(editing.day)))
            .then(function (done) { if (done) sheet.close(); });
        } }) : null
      ],
      foot: [submit]
    });
    renderSubmit();
    if (!editing) setTimeout(function () { companyInput.focus(); }, 300);
  }

  App.sheets = App.sheets || {};
  App.sheets.meal = open;
})(window.App = window.App || {});
