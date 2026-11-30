/* Folha "Ferramenta" do catálogo: cadastrar, editar, ver situação e histórico */
(function (App) {
  'use strict';
  var h = App.dom.h, D = App.dates;
  var store = App.store, ui = App.ui, c = App.ui.c, tools = App.tools, domain = App.domain;

  var DEFAULT_TYPES = ['Furadeira', 'Parafusadeira', 'Esmerilhadeira', 'Serra', 'Escada', 'Martelo', 'Alicate', 'Chave', 'Trena', 'Nível', 'Extensão elétrica'];
  var DEFAULT_BRANDS = ['Bosch', 'Makita', 'DeWalt', 'Stanley', 'Tramontina', 'Vonder', 'Black+Decker'];

  function merge(used, defaults) {
    var seen = {}, out = [];
    used.concat(defaults).forEach(function (v) { var k = domain.norm(v); if (!seen[k]) { seen[k] = true; out.push(v); } });
    return out;
  }

  /** opts: { id?: editar, onSaved?(tool) } */
  function open(opts) {
    opts = opts || {};
    var editing = opts.id ? store.findIn('tools', opts.id) : null;
    var all = store.state.tools;

    function textInput(placeholder, value, onInput) {
      return h('input', { class: 'input', type: 'text', placeholder: placeholder, autocomplete: 'off', autocapitalize: 'sentences', value: value || '', oninput: onInput });
    }
    var nameInput = textInput('Ex.: Furadeira de impacto', editing && editing.name, function () { renderSubmit(); });
    var typeInput = textInput('Ex.: Furadeira', editing && editing.type, function () { typeSugg.update(typeInput.value); });
    var brandInput = textInput('Ex.: Bosch', editing && editing.brand, function () { brandSugg.update(brandInput.value); });
    var codeInput = textInput('Patrimônio ou número de série (opcional)', editing && editing.code);
    var typeSugg = c.suggestions(merge(tools.types(all), DEFAULT_TYPES), function (v) { typeInput.value = v; typeSugg.update(v); }, editing && editing.type);
    var brandSugg = c.suggestions(merge(tools.brands(all), DEFAULT_BRANDS), function (v) { brandInput.value = v; brandSugg.update(v); }, editing && editing.brand);
    var notesInput = h('textarea', { class: 'input', rows: '2', placeholder: 'Ex.: acompanha maleta e 2 baterias' });
    notesInput.value = editing ? editing.notes || '' : '';

    var submit = h('button', { class: 'btn btn--accent btn--lg btn--block', type: 'button', onclick: save });
    function renderSubmit() {
      submit.disabled = !nameInput.value.trim();
      submit.textContent = editing ? 'Salvar alterações' : nameInput.value.trim() ? 'Cadastrar ferramenta' : 'Informe o nome';
    }

    function save() {
      var data = {
        name: nameInput.value.trim().replace(/\s+/g, ' '), type: typeInput.value.trim(), brand: brandInput.value.trim(),
        code: codeInput.value.trim(), notes: notesInput.value.trim()
      };
      if (!data.name) return;
      var item = App.actions.saveItem('tools', editing && editing.id, data, editing ? 'Ferramenta atualizada' : tools.label(data) + ' cadastrada');
      sheet.close();
      if (opts.onSaved) opts.onSaved(item);
    }

    var body = [
      h('section', { class: 'step' }, [c.stepTitle(1, 'Nome'), nameInput]),
      h('section', { class: 'step' }, [c.stepTitle(2, 'Tipo'), typeInput, typeSugg]),
      h('section', { class: 'step' }, [c.stepTitle(3, 'Marca'), brandInput, brandSugg]),
      h('section', { class: 'step' }, [c.stepTitle(4, 'Identificação'), codeInput, notesInput])
    ];

    if (editing) {
      var holder = domain.keyHolders(store.state.loans)[editing.id];
      var history = store.state.loans.filter(function (l) { return l.keys.indexOf(editing.id) >= 0; })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; }).slice(0, 5);
      body.unshift(holder
        ? h('div', { class: 'holder-card' + (domain.status(holder) === 'atrasada' ? ' is-late' : '') }, [
            h('div', { class: 'person' }, [c.avatar(holder), h('div', { class: 'grow' }, [
              h('div', { class: 'mov-card__name', text: holder.name }),
              h('div', { class: 'person__sub', text: c.statusText(holder).toLowerCase() + (holder.due ? ' · devolver até ' + D.when(holder.due) : '') })
            ]), c.statusBadge(holder)]),
            h('button', { class: 'btn btn--accent btn--sm', type: 'button', text: 'Registrar devolução', onclick: function () {
              App.actions.returnKeys(holder, [editing.id], 'loans'); sheet.close();
            } })
          ])
        : h('div', { class: 'notice' }, [h('span', { class: 'notice__icon' }, [App.dom.icon('check')]),
            h('div', { class: 'notice__text' }, [h('strong', { text: 'Disponível' }), h('span', { text: 'Está no almoxarifado.' })])]));
      if (history.length) body.push(h('section', { class: 'step' }, [
        h('span', { class: 'step-title__label', text: 'Últimas saídas' }),
        h('div', { class: 'list-rows' }, history.map(function (l) {
          var back = l.returned[editing.id];
          return h('div', { class: 'list-row' }, [
            h('span', { class: 'list-row__time', text: D.dm(l.createdAt) }),
            h('div', { class: 'list-row__main' }, [
              h('div', { class: 'list-row__title', text: l.name }),
              h('div', { class: 'list-row__sub', text: 'Saiu ' + D.hm(l.createdAt) + (back ? ' · voltou ' + D.when(back) : ' · ainda com a pessoa') })
            ])
          ]);
        }))
      ]));
      body.push(h('button', { class: 'btn btn--danger btn--block', type: 'button', text: 'Excluir do catálogo', onclick: function () {
        if (holder) { ui.toast('Registre a devolução antes de excluir', { tone: 'error' }); return; }
        App.actions.deleteItem('tools', editing, 'Excluir ferramenta?', tools.label(editing) + '. O histórico de saídas continua guardado.')
          .then(function (done) { if (done) sheet.close(); });
      } }));
    }

    var sheet = ui.openSheet({ title: editing ? tools.label(editing) : 'Nova ferramenta', body: body, foot: [submit] });
    renderSubmit();
    if (!editing) setTimeout(function () { nameInput.focus(); }, 300);
  }

  App.sheets = App.sheets || {};
  App.sheets.tool = open;
})(window.App = window.App || {});
