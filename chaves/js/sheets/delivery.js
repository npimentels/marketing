/* Folha "Material recebido": o que chegou, quantidade/unidade, fornecedor, nota e requisição */
(function (App) {
  'use strict';
  var h = App.dom.h, D = App.dates;
  var store = App.store, ui = App.ui, c = App.ui.c;

  /** opts: { id?: editar, requisitionId?: já ligada, day? } */
  function open(opts) {
    opts = opts || {};
    var REQ = App.requisitions, state = store.state;
    var editing = opts.id ? store.findIn('deliveries', opts.id) : null;
    var linkedId = editing ? editing.requisitionId || '' : opts.requisitionId || '';
    var linkedReq = linkedId ? store.findIn('requisitions', linkedId) : null;
    var initialItems = editing ? editing.items : linkedReq ? linkedReq.items.map(function (i) { return { qty: i.qty, unit: i.unit, description: i.description }; }) : [];

    var dayInput = h('input', { class: 'input', type: 'date', max: D.today(), value: editing ? editing.day : (opts.day || D.today()) });
    var editor = App.ui.itemsEditor(initialItems, { withNeedBy: false, onChange: renderSubmit });

    // requisições em aberto (ou a já ligada) para escolher
    var openReqs = REQ.sorted(state.requisitions).filter(function (r) {
      return r.id === linkedId || REQ.status(r, state.deliveries) !== 'received';
    }).slice(0, 12);
    var reqChips = h('div', { class: 'chips no-scrollbar' });
    var completesBox = h('label', { class: 'check' });
    var completes = h('input', { type: 'checkbox', checked: editing ? !!editing.completes : false });
    completesBox.appendChild(completes);
    completesBox.appendChild(document.createTextNode('Chegou tudo (completa a requisição)'));

    function renderReqChips() {
      App.dom.clear(reqChips);
      [{ id: '', label: 'Sem requisição' }].concat(openReqs.map(function (r) { return { id: r.id, label: 'Nº ' + r.number }; })).forEach(function (o) {
        reqChips.appendChild(c.chip(o.label, { small: true, accent: true, active: linkedId === o.id, onClick: function () {
          linkedId = o.id;
          var req = o.id ? store.findIn('requisitions', o.id) : null;
          if (req) {
            if (!editor.count()) editor.setItems(req.items.map(function (i) { return { qty: i.qty, unit: i.unit, description: i.description }; }));
            if (!supplier.input.value && req.supplier) supplier.input.value = req.supplier;
          }
          renderReqChips(); renderSubmit();
        } }));
      });
      completesBox.classList.toggle('is-hidden', !linkedId);
    }

    function textField(placeholder, value, values) {
      var input = h('input', { class: 'input', type: 'text', placeholder: placeholder, autocomplete: 'off', autocapitalize: 'sentences', value: value || '' });
      var sugg = c.suggestions(values, function (v) { input.value = typeof v === 'string' ? v : v.value; sugg.update(input.value); }, value);
      input.addEventListener('input', function () { sugg.update(input.value); });
      return { input: input, sugg: sugg };
    }
    var supplier = textField('Fornecedor (opcional)', editing ? editing.supplier : linkedReq && linkedReq.supplier, REQ.suppliers(state.requisitions, state.deliveries));
    var invoiceInput = h('input', { class: 'input', type: 'text', inputmode: 'numeric', placeholder: 'Nº da nota fiscal (opcional)', autocomplete: 'off', value: editing ? editing.invoice || '' : '' });
    var receiver = textField('Quem recebeu', editing ? editing.receivedBy : state.settings.resp, App.deliveries.receivers(state.deliveries));
    var notesInput = h('textarea', { class: 'input', rows: '2', placeholder: 'Ex.: 2 sacos rasgados, devolvidos ao entregador' });
    notesInput.value = editing ? editing.notes || '' : '';

    var submit = h('button', { class: 'btn btn--accent btn--lg btn--block', type: 'button', onclick: save });
    function renderSubmit() {
      var n = editor.count();
      submit.disabled = !n;
      submit.textContent = editing ? 'Salvar alterações' : !n ? 'Informe o que chegou' : 'Registrar recebimento de ' + n + (n === 1 ? ' item' : ' itens');
    }

    function save() {
      var data = {
        day: dayInput.value || D.today(), items: editor.getItems(), requisitionId: linkedId || null, completes: !!(linkedId && completes.checked),
        supplier: supplier.input.value.trim(), invoice: invoiceInput.value.trim(), receivedBy: receiver.input.value.trim(), notes: notesInput.value.trim()
      };
      if (!data.items.length) return;
      var req = linkedId ? store.findIn('requisitions', linkedId) : null;
      App.actions.saveItem('deliveries', editing && editing.id, data,
        editing ? 'Recebimento atualizado' : 'Recebido: ' + REQ.itemsSummary(data.items, 1) + (req ? ' (Req. ' + req.number + ')' : ''));
      sheet.close();
    }

    var sheet = ui.openSheet({
      title: editing ? 'Editar recebimento' : 'Material recebido',
      body: [
        h('section', { class: 'step' }, [c.stepTitle(1, 'Dia e requisição'), dayInput,
          h('span', { class: 'field__hint', text: 'É de alguma requisição? Os itens dela já entram na lista.' }), reqChips, completesBox]),
        h('section', { class: 'step' }, [c.stepTitle(2, 'O que chegou'), editor.el]),
        h('section', { class: 'step' }, [c.stepTitle(3, 'Detalhes'), supplier.input, supplier.sugg, invoiceInput, receiver.input, receiver.sugg]),
        h('section', { class: 'step' }, [c.stepTitle(4, 'Observação (opcional)'), notesInput]),
        editing ? h('button', { class: 'btn btn--danger btn--block', type: 'button', text: 'Excluir recebimento', onclick: function () {
          App.actions.deleteItem('deliveries', editing, 'Excluir recebimento?', REQ.itemsSummary(editing.items, 2) + ' · ' + D.dm(D.parseDay(editing.day)))
            .then(function (done) { if (done) sheet.close(); });
        } }) : null
      ],
      foot: [submit]
    });
    renderReqChips();
    renderSubmit();
  }

  App.sheets = App.sheets || {};
  App.sheets.delivery = open;
})(window.App = window.App || {});
