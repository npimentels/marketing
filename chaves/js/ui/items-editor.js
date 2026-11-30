/* =========================================================
   Editor de lista de materiais (requisições e recebimentos):
   descrição, quantidade, unidade e (opcional) data para utilização.

   var ed = App.ui.itemsEditor(itensIniciais, { withNeedBy, onChange })
   ed.el (nó) · ed.getItems() -> itens válidos · ed.setItems(lista) · ed.count()
   ========================================================= */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, store = App.store, motion = App.motion;

  var listId = 0;

  function parseQty(v) { return parseFloat(String(v || '').replace(',', '.')); }

  function itemsEditor(initial, opts) {
    opts = opts || {};
    var REQ = App.requisitions;
    var datalistId = 'materiais-' + (++listId);
    var datalist = h('datalist', { id: datalistId }, REQ.knownItems(store.state.requisitions, store.state.deliveries).map(function (it) {
      return h('option', { value: it.value });
    }));
    var rowsBox = h('div', { class: 'items-editor__rows' });
    var rows = [];

    function changed() { if (opts.onChange) opts.onChange(); }

    function addRow(item, animate) {
      item = item || { qty: '', unit: 'UN', needBy: '', description: '' };
      var desc = h('input', { class: 'input', type: 'text', placeholder: 'Descrição do material', list: datalistId, autocomplete: 'off', value: item.description || '',
        oninput: function () {
          // ao escolher um material já usado, repete a unidade dele
          var known = REQ.knownItems(store.state.requisitions, store.state.deliveries).filter(function (k) { return k.value === desc.value; })[0];
          if (known && known.extra && REQ.UNITS.indexOf(known.extra) >= 0) unit.value = known.extra;
          changed();
        } });
      var qty = h('input', { class: 'input', type: 'text', inputmode: 'decimal', placeholder: 'Qtd.', autocomplete: 'off', value: item.qty === '' || item.qty == null ? '' : REQ.fmtQty(item.qty), oninput: changed, 'aria-label': 'Quantidade' });
      var unit = h('select', { class: 'input input--select', 'aria-label': 'Unidade', onchange: changed }, REQ.UNITS.map(function (u) { return h('option', { value: u, text: u }); }));
      unit.value = String(item.unit || 'UN').toUpperCase();
      if (unit.value !== String(item.unit || 'UN').toUpperCase()) { unit.appendChild(h('option', { value: item.unit, text: item.unit })); unit.value = item.unit; }
      var needBy = opts.withNeedBy ? h('input', { class: 'input', type: 'date', value: item.needBy || '', 'aria-label': 'Data para utilização' }) : null;
      var row = { desc: desc, qty: qty, unit: unit, needBy: needBy };
      var el = h('div', { class: 'item-edit' }, [
        h('div', { class: 'item-edit__top' }, [
          h('span', { class: 'item-edit__num' }),
          h('div', { class: 'grow' }, [desc]),
          h('button', { class: 'item-edit__remove', type: 'button', 'aria-label': 'Remover item', onclick: function () {
            if (rows.length === 1) { desc.value = ''; qty.value = ''; if (needBy) needBy.value = ''; changed(); return; }
            rows.splice(rows.indexOf(row), 1);
            motion.leave(el).then(function () { el.remove(); renumber(); changed(); });
          } }, [icon('close')])
        ]),
        h('div', { class: 'item-edit__fields' + (needBy ? ' has-date' : '') }, [
          h('label', { class: 'field' }, [h('span', { class: 'field__label', text: 'Quantidade' }), qty]),
          h('label', { class: 'field' }, [h('span', { class: 'field__label', text: 'Unidade' }), unit]),
          needBy ? h('label', { class: 'field' }, [h('span', { class: 'field__label', text: 'Para usar em' }), needBy]) : null
        ])
      ]);
      row.el = el;
      rows.push(row);
      rowsBox.appendChild(el);
      renumber();
      if (animate) { motion.stagger([el], 'anim-rise'); setTimeout(function () { desc.focus(); }, 60); }
      return row;
    }

    function renumber() { rows.forEach(function (r, i) { r.el.querySelector('.item-edit__num').textContent = String(i + 1); }); }

    function getItems() {
      return rows.map(function (r) {
        return { description: r.desc.value.trim().replace(/\s+/g, ' '), qty: parseQty(r.qty.value), unit: r.unit.value, needBy: r.needBy ? r.needBy.value : '' };
      }).filter(function (it) { return it.description && it.qty > 0; })
        .map(function (it) { if (!opts.withNeedBy) delete it.needBy; return it; });
    }

    function setItems(list) {
      rows.slice().forEach(function (r) { r.el.remove(); });
      rows = [];
      (list.length ? list : [null]).forEach(function (it) { addRow(it ? Object.assign({}, it) : null, false); });
      motion.stagger(rows.map(function (r) { return r.el; }), 'anim-pop');
      changed();
    }

    (initial && initial.length ? initial : [null]).forEach(function (it) { addRow(it, false); });

    var el = h('div', { class: 'items-editor' }, [
      datalist, rowsBox,
      h('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: function () { addRow(null, true); changed(); } }, [icon('plus'), 'Adicionar item'])
    ]);
    return { el: el, getItems: getItems, setItems: setItems, count: function () { return getItems().length; } };
  }

  App.ui.itemsEditor = itemsEditor;
})(window.App = window.App || {});
