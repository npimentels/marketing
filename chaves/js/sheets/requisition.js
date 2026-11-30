/* =========================================================
   Pedidos de material (requisições):
   - App.sheets.requisition({ id?, copyFrom? })  formulário (nova, edição ou duplicar)
   - App.sheets.requisitionDetail(id)             detalhe, Excel, recebimentos
   ========================================================= */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, ui = App.ui, c = App.ui.c;

  /** Gera o Excel no modelo da empresa e salva/compartilha */
  function exportExcel(req, share) {
    var r = App.report.requisitionXlsx(req);
    if (share) App.platform.shareFile(r.bytes, r.name, App.report.XLSX_MIME, 'Requisição Nº ' + req.number);
    else App.platform.saveFile(r.bytes, r.name, App.report.XLSX_MIME);
  }

  function open(opts) {
    opts = opts || {};
    var REQ = App.requisitions, state = store.state;
    var editing = opts.id ? store.findIn('requisitions', opts.id) : null;
    var base = editing || (opts.copyFrom ? store.findIn('requisitions', opts.copyFrom) : null);
    var next = REQ.nextNumber(state.requisitions, state.settings);

    var numberInput = h('input', { class: 'input input--time', type: 'number', inputmode: 'numeric', min: '1', value: String(editing ? editing.number : next), oninput: renderSubmit, 'aria-label': 'Número da requisição' });
    var numberHint = h('span', { class: 'field__hint' });
    var dayInput = h('input', { class: 'input', type: 'date', value: editing ? editing.day : D.today(), 'aria-label': 'Data da solicitação' });
    var editor = App.ui.itemsEditor(base ? base.items.map(function (i) { return Object.assign({}, i, editing ? {} : { needBy: '' }); }) : [], { withNeedBy: true, onChange: renderSubmit });

    function textField(placeholder, value, values) {
      var input = h('input', { class: 'input', type: 'text', placeholder: placeholder, autocomplete: 'off', autocapitalize: 'sentences', value: value || '' });
      var sugg = c.suggestions(values, function (v) { input.value = typeof v === 'string' ? v : v.value; sugg.update(input.value); }, value);
      input.addEventListener('input', function () { sugg.update(input.value); });
      return { input: input, sugg: sugg };
    }
    var supplier = textField('Ex.: Casa do Construtor (opcional)', base && base.supplier, REQ.suppliers(state.requisitions, state.deliveries));
    var purpose = textField('Ex.: reforma da portaria (opcional)', base && base.purpose, REQ.purposes(state.requisitions));
    var destination = textField('Obra destino', base ? base.destination : state.settings.reqDestination, REQ.destinations(state.requisitions));
    var notesInput = h('textarea', { class: 'input', rows: '2', placeholder: 'Anotação interna (não vai para o Excel)' });
    notesInput.value = base ? base.notes || '' : '';

    var saveBtn = h('button', { class: 'btn btn--outline btn--lg', type: 'button', text: 'Salvar', onclick: function () { save(false); } });
    var excelBtn = h('button', { class: 'btn btn--accent btn--lg', type: 'button', onclick: function () { save(true); } }, [icon('sheet'), 'Salvar e baixar Excel']);

    function numberTaken(n) {
      return state.requisitions.some(function (r) { return Number(r.number) === n && (!editing || r.id !== editing.id); });
    }
    function renderSubmit() {
      var n = parseInt(numberInput.value, 10), items = editor.count();
      var taken = n && numberTaken(n);
      numberHint.textContent = !n ? 'Informe o número' : taken ? 'Já existe uma requisição Nº ' + n : n === next && !editing ? 'Próximo da sequência' : '';
      numberHint.classList.toggle('is-late', !n || taken);
      var ok = n > 0 && !taken && items > 0;
      saveBtn.disabled = excelBtn.disabled = !ok;
    }

    function save(download) {
      var data = {
        number: parseInt(numberInput.value, 10), day: dayInput.value || D.today(), items: editor.getItems(),
        supplier: supplier.input.value.trim(), purpose: purpose.input.value.trim(),
        destination: destination.input.value.trim(), notes: notesInput.value.trim()
      };
      if (!data.number || !data.items.length || numberTaken(data.number)) return;
      if (!editing) data.closed = false;
      var item = App.actions.saveItem('requisitions', editing && editing.id, data,
        editing ? 'Requisição Nº ' + data.number + ' atualizada' : 'Requisição Nº ' + data.number + ' salva');
      if (data.destination && data.destination !== state.settings.reqDestination && !editing) store.updateSettings({ reqDestination: data.destination });
      sheet.close();
      if (download) exportExcel(item, false);
    }

    var sheet = ui.openSheet({
      title: editing ? 'Editar requisição' : opts.copyFrom ? 'Nova requisição (cópia)' : 'Nova requisição',
      body: [
        h('section', { class: 'step' }, [
          c.stepTitle(1, 'Número e data'),
          h('div', { class: 'grid-2' }, [c.field('Requisição Nº', numberInput), c.field('Data da solicitação', dayInput)]),
          numberHint
        ]),
        h('section', { class: 'step' }, [c.stepTitle(2, 'Materiais'), editor.el]),
        h('section', { class: 'step' }, [
          c.stepTitle(3, 'Detalhes da requisição'),
          c.field('Indicação de fornecedor', supplier.input), supplier.sugg,
          c.field('Material para', purpose.input), purpose.sugg,
          c.field('Obra destino', destination.input), destination.sugg
        ]),
        h('section', { class: 'step' }, [c.stepTitle(4, 'Observação (opcional)'), notesInput])
      ],
      foot: [h('div', { class: 'btn-row' }, [saveBtn, excelBtn])]
    });
    renderSubmit();
  }

  // ---------- Detalhe ----------
  function detail(id) {
    var REQ = App.requisitions, sheet = null;

    function render() {
      var req = store.findIn('requisitions', id);
      if (!req) { sheet.close(); return; }
      var st = REQ.status(req, store.state.deliveries);
      var linked = REQ.deliveriesOf(req, store.state.deliveries);
      var badgeCls = st === 'received' ? 'badge--ok' : st === 'partial' ? 'badge--partial' : 'badge--pending';
      function info(label, value) { return value ? h('div', { class: 'info-row' }, [h('span', { text: label }), h('strong', { text: value })]) : null; }

      sheet.setBody([
        h('div', { class: 'req-card__head' }, [
          h('span', { class: 'req-card__num' }, [h('small', { text: 'Nº' }), h('strong', { text: String(req.number) })]),
          h('div', { class: 'grow' }, [
            h('div', { class: 'req-card__title', text: 'Pedida em ' + D.dmy(D.parseDay(req.day)) }),
            h('div', { class: 'req-card__sub', text: req.items.length + (req.items.length === 1 ? ' item' : ' itens') })
          ]),
          h('span', { class: 'badge ' + badgeCls, text: REQ.STATUS[st] })
        ]),
        h('div', { class: 'card card--flush' }, [h('div', { class: 'info-list' }, [
          info('Fornecedor', req.supplier), info('Material para', req.purpose), info('Obra destino', req.destination), info('Observação', req.notes)
        ].filter(Boolean).concat(!req.supplier && !req.purpose && !req.destination && !req.notes ? [h('p', { class: 'field__hint', text: 'Sem detalhes adicionais.' })] : []))]),
        h('section', { class: 'step' }, [
          h('span', { class: 'step-title__label', text: 'Materiais' }),
          h('div', { class: 'item-list' }, req.items.map(function (it) {
            return h('div', { class: 'item-line' }, [
              h('span', { class: 'item-line__qty', text: REQ.fmtQty(it.qty) + ' ' + String(it.unit).toUpperCase() }),
              h('span', { class: 'item-line__desc', text: it.description }),
              it.needBy ? h('span', { class: 'item-line__date', text: 'p/ ' + D.dm(D.parseDay(it.needBy)) }) : null
            ]);
          }))
        ]),
        h('section', { class: 'step' }, [
          h('div', { class: 'step-title' }, [h('span', { class: 'step-title__label', text: 'Recebimentos' }),
            h('button', { class: 'link-btn', type: 'button', text: '+ Registrar', onclick: function () { sheet.close(); App.sheets.delivery({ requisitionId: req.id }); } })]),
          linked.length ? h('div', { class: 'list-rows' }, linked.map(function (d) {
            return h('div', { class: 'list-row', role: 'button', tabindex: '0', onclick: function () { sheet.close(); App.sheets.delivery({ id: d.id }); } }, [
              h('span', { class: 'list-row__time', text: D.dm(D.parseDay(d.day)) }),
              h('div', { class: 'list-row__main' }, [
                h('div', { class: 'list-row__title', text: REQ.itemsSummary(d.items, 2) }),
                h('div', { class: 'list-row__sub', text: [d.supplier, d.invoice ? 'NF ' + d.invoice : '', d.completes ? 'completou a requisição' : ''].filter(Boolean).join(' · ') || 'Recebido' })
              ])
            ]);
          })) : h('p', { class: 'field__hint', text: 'Nenhum material desta requisição chegou ainda.' })
        ]),
        h('div', { class: 'btn-row btn-row--wrap' }, [
          h('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: function () { sheet.close(); open({ id: req.id }); } }, [icon('edit'), 'Editar']),
          h('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: function () { sheet.close(); open({ copyFrom: req.id }); } }, [icon('copy'), 'Duplicar']),
          h('button', { class: 'btn btn--outline btn--sm', type: 'button', text: req.closed ? 'Reabrir' : 'Marcar recebida', onclick: function () {
            App.actions.saveItem('requisitions', req.id, { closed: !req.closed }, req.closed ? 'Requisição reaberta' : 'Requisição marcada como recebida');
            render();
          } }),
          h('button', { class: 'btn btn--danger btn--sm', type: 'button', onclick: function () {
            App.actions.deleteItem('requisitions', req, 'Excluir requisição Nº ' + req.number + '?', 'Os recebimentos ligados a ela continuam registrados.')
              .then(function (done) { if (done) sheet.close(); });
          } }, [icon('trash'), 'Excluir'])
        ])
      ]);
      sheet.setFoot([h('div', { class: 'btn-row' }, [
        h('button', { class: 'btn btn--accent btn--lg', type: 'button', onclick: function () { exportExcel(req, false); } }, [icon('download'), 'Baixar Excel']),
        h('button', { class: 'btn btn--outline btn--lg', type: 'button', onclick: function () { exportExcel(req, true); } }, [icon('share'), 'Enviar'])
      ])]);
    }
    if (!store.findIn('requisitions', id)) return;
    sheet = ui.openSheet({ title: 'Requisição' });
    render();
  }

  App.sheets = App.sheets || {};
  App.sheets.requisition = open;
  App.sheets.requisitionDetail = detail;
  App.actions.exportRequisition = exportExcel;
})(window.App = window.App || {});
