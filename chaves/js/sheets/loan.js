/* =========================================================
   Ferramentas emprestadas:
   - App.sheets.loan({ id?, presetIds? })  saída (nova ou edição)
   - App.sheets.loanDetail(id)             detalhe, devolução parcial, histórico
   ========================================================= */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, clear = App.dom.clear, D = App.dates;
  var store = App.store, ui = App.ui, c = App.ui.c, tools = App.tools, domain = App.domain;

  /** Linha de ferramenta selecionável */
  function toolRow(t, opts) {
    return h('button', {
      class: 'tool-row' + (opts.selected ? ' is-selected' : '') + (opts.busy ? ' is-busy' : ''), type: 'button',
      'aria-pressed': opts.selected ? 'true' : 'false', onclick: opts.onClick
    }, [
      h('span', { class: 'tool-row__icon', text: (t.type || t.name).charAt(0).toUpperCase() }),
      h('div', { class: 'tool-row__main' }, [
        h('div', { class: 'tool-row__name', text: t.name }),
        h('div', { class: 'tool-row__sub', text: opts.sub || [t.brand, t.type, t.code].filter(Boolean).join(' · ') || 'Sem marca/tipo' })
      ]),
      h('span', { class: 'tool-row__check' }, [icon('check')])
    ]);
  }

  /** Prazo padrão: hoje às 18:00 (ou daqui a 2h, se já passou das 16:00) */
  function defaultDueTime() {
    var now = new Date();
    if (now.getHours() < 16) return '18:00';
    var d = new Date(now.getTime() + 2 * 3600e3);
    return D.hm(d);
  }
  function dueIso(hhmm) {
    if (!hhmm) return null;
    var p = hhmm.split(':'), d = new Date();
    d.setHours(+p[0], +p[1], 0, 0);
    if (d < new Date()) d.setDate(d.getDate() + 1);          // horário já passou: amanhã
    return d.toISOString();
  }

  // ---------- Saída de ferramentas ----------
  function open(opts) {
    opts = opts || {};
    var editing = opts.id ? store.findIn('loans', opts.id) : null;
    var selected = (editing ? editing.keys : opts.presetIds || []).slice();
    var filterType = '', query = '';

    var nameInput = h('input', {
      class: 'input', type: 'text', placeholder: 'Nome completo', autocomplete: 'off', autocapitalize: 'words',
      value: editing ? editing.name : '', oninput: function () { sugg.update(nameInput.value); renderSubmit(); }
    });
    var roleInput = h('input', { class: 'input', type: 'text', placeholder: 'Empresa ou função (opcional)', autocomplete: 'off', value: editing ? editing.role : '' });
    var people = domain.knownPeople(store.state.loans.concat(store.state.movs)).map(function (p) { return { value: p.name, extra: p.role }; });
    var sugg = c.suggestions(people, function (p) {
      nameInput.value = p.value; if (p.extra) roleInput.value = p.extra; sugg.update(p.value); renderSubmit();
    }, editing ? editing.name : '');

    var countEl = h('span', { class: 'step-title__count' });
    var searchInput = h('input', { class: 'input', type: 'search', placeholder: 'Buscar ferramenta, marca ou código', autocomplete: 'off',
      oninput: function () { query = searchInput.value; renderList(); } });
    var typeChips = h('div', { class: 'chips no-scrollbar' });
    var listBox = h('div', { class: 'list-rows' });

    function renderList() {
      var all = store.state.tools, holders = domain.keyHolders(store.state.loans, editing && editing.id);
      var n = selected.length;
      countEl.textContent = n ? n + (n === 1 ? ' selecionada' : ' selecionadas') : '';
      clear(typeChips);
      [''].concat(tools.types(all)).forEach(function (t) {
        typeChips.appendChild(c.chip(t || 'Todas', { small: true, accent: true, active: filterType === t, onClick: function () { filterType = t; renderList(); } }));
      });
      clear(listBox);
      var list = all.filter(function (t) { return (!filterType || t.type === filterType) && tools.matches(t, query); })
        .sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR', { numeric: true }); });
      if (!all.length) {
        listBox.appendChild(c.emptyState({ icon: 'tool', title: 'Nenhuma ferramenta cadastrada', text: 'Cadastre as ferramentas para poder registrar as saídas.' }));
      } else if (!list.length) {
        listBox.appendChild(h('p', { class: 'field__hint', text: 'Nenhuma ferramenta encontrada.' }));
      }
      list.forEach(function (t) {
        var holder = holders[t.id], isSel = selected.indexOf(t.id) >= 0;
        listBox.appendChild(toolRow(t, {
          selected: isSel, busy: !!holder,
          sub: holder ? 'Com ' + holder.name : null,
          onClick: function () {
            if (holder) { ui.toast(t.name + ' está com ' + holder.name, { tone: 'error' }); return; }
            if (isSel) selected.splice(selected.indexOf(t.id), 1); else selected.push(t.id);
            ui.vibrate(6); renderList();
          }
        }));
      });
      renderSubmit();
    }

    var dueInput = h('input', { class: 'input input--time', type: 'time', value: editing ? (editing.due ? D.hm(editing.due) : '') : defaultDueTime(), 'aria-label': 'Devolver até' });
    var noDue = h('input', { type: 'checkbox', checked: editing ? !editing.due : false, onchange: function () { dueInput.disabled = noDue.checked; } });
    dueInput.disabled = noDue.checked;
    var notesInput = h('textarea', { class: 'input', rows: '2', placeholder: 'Ex.: obra no apto 72' });
    notesInput.value = editing ? editing.notes : '';

    var submit = h('button', { class: 'btn btn--accent btn--lg btn--block', type: 'button', onclick: save });
    function renderSubmit() {
      var n = selected.length, name = nameInput.value.trim();
      submit.disabled = !name || !n;
      submit.textContent = editing ? 'Salvar alterações' : !name ? 'Informe quem está pegando' : !n ? 'Selecione as ferramentas'
        : 'Registrar saída de ' + n + (n === 1 ? ' ferramenta' : ' ferramentas');
    }

    function save() {
      var labels = {};
      selected.forEach(function (id) { labels[id] = tools.label(store.findIn('tools', id)); });
      var data = {
        name: nameInput.value.trim().replace(/\s+/g, ' '), role: roleInput.value.trim(), notes: notesInput.value.trim(),
        keys: selected.slice(), labels: labels, due: noDue.checked ? null : dueIso(dueInput.value)
      };
      if (!data.name || !data.keys.length) return;
      if (editing) App.actions.update(editing.id, data, 'loans'); else App.actions.checkoutLoan(data);
      sheet.close();
    }

    var sheet = ui.openSheet({
      title: editing ? 'Editar saída' : 'Saída de ferramentas',
      body: [
        h('section', { class: 'step' }, [c.stepTitle(1, 'Quem está pegando'), nameInput, sugg, roleInput]),
        h('section', { class: 'step' }, [
          c.stepTitle(2, 'Quais ferramentas', countEl), searchInput, typeChips, listBox,
          h('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: function () {
            App.sheets.tool({ onSaved: function (t) { if (t) selected.push(t.id); renderList(); } });
          } }, [icon('plus'), 'Cadastrar nova ferramenta'])
        ]),
        h('section', { class: 'step' }, [
          c.stepTitle(3, 'Devolver até'), dueInput,
          h('label', { class: 'check' }, [noDue, 'Sem horário (vira atrasada só no dia seguinte)'])
        ]),
        h('section', { class: 'step' }, [c.stepTitle(4, 'Observação (opcional)'), notesInput])
      ],
      foot: [submit]
    });
    renderList();
    if (!editing) setTimeout(function () { nameInput.focus(); }, 300);
  }

  // ---------- Detalhe da saída ----------
  function timeline(m) {
    var all = store.state.tools;
    return h('div', { class: 'timeline' }, m.events.slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; }).map(function (e) {
      var title, text = D.when(e.at), dot = '';
      if (e.type === 'checkout') { title = 'Saída'; text = e.keys.length + (e.keys.length === 1 ? ' ferramenta · ' : ' ferramentas · ') + text; }
      else if (e.type === 'return') { title = 'Devolução'; dot = 'ok'; text = e.keys.map(function (id) { return tools.itemLabel(m, id, all); }).join(', ') + ' · ' + text; }
      else if (e.type === 'late') { title = 'Marcada como atrasada'; dot = 'late'; }
      else { title = 'Atraso removido'; dot = 'muted'; }
      return h('div', { class: 'timeline__item' }, [
        h('span', { class: 'timeline__dot' + (dot ? ' timeline__dot--' + dot : '') }),
        h('div', null, [h('div', { class: 'timeline__title', text: title }), h('div', { class: 'timeline__text', text: text })])
      ]);
    }));
  }

  function detail(id) {
    var sheet = null, chosen = null;
    function render() {
      var m = store.findIn('loans', id);
      if (!m) { sheet.close(); return; }
      var open = domain.openKeys(m), st = domain.status(m), all = store.state.tools;
      if (!chosen) chosen = open.slice();
      chosen = chosen.filter(function (k) { return open.indexOf(k) >= 0; });
      var rows = m.keys.map(function (tid) {
        var t = store.findIn('tools', tid) || { name: tools.itemLabel(m, tid, all), brand: '', type: '' };
        if (m.returned[tid]) return toolRow(t, { busy: true, sub: 'Devolvida ' + D.when(m.returned[tid]) });
        var on = chosen.indexOf(tid) >= 0;
        return toolRow(t, { selected: on, onClick: open.length > 1 ? function () {
          if (on) chosen.splice(chosen.indexOf(tid), 1); else chosen.push(tid); render();
        } : null });
      });
      sheet.setBody([
        h('div', { class: 'holder-card' + (st === 'atrasada' ? ' is-late' : '') }, [
          h('div', { class: 'person' }, [c.avatar(m, 'lg'), h('div', { class: 'grow' }, [
            h('div', { class: 'person__name', text: m.name }),
            h('div', { class: 'person__sub', text: m.role || 'Saiu ' + D.when(m.createdAt) })
          ]), c.statusBadge(m)]),
          h('span', { class: 'field__hint', text: c.statusText(m) + ' · saiu ' + D.when(m.createdAt) + (m.due ? ' · devolver até ' + D.when(m.due) : ' · sem horário') })
        ]),
        h('section', { class: 'step' }, [
          h('div', { class: 'step-title' }, [h('span', { class: 'step-title__label', text: 'Ferramentas (' + m.keys.length + ')' }),
            open.length > 1 ? h('span', { class: 'field__hint', text: 'Toque para escolher quais voltaram' }) : null]),
          h('div', { class: 'list-rows' }, rows)
        ]),
        m.notes ? h('section', { class: 'step' }, [h('span', { class: 'step-title__label', text: 'Observação' }), h('p', { class: 'note-box', text: m.notes })]) : null,
        h('section', { class: 'step' }, [h('span', { class: 'step-title__label', text: 'Histórico' }), timeline(m)]),
        h('div', { class: 'btn-row btn-row--wrap' }, [
          h('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: function () { sheet.close(); open_({ id: m.id }); } }, [icon('edit'), 'Editar']),
          st !== 'devolvida' ? h('button', { class: 'btn btn--outline btn--sm', type: 'button', text: m.late ? 'Remover atraso' : 'Marcar atrasada',
            onclick: function () { App.actions.setLate(m, !m.late, 'loans'); render(); } }) : null,
          h('button', { class: 'btn btn--danger btn--sm btn--full', type: 'button', onclick: function () {
            App.actions.remove(m, 'loans').then(function (done) { if (done) sheet.close(); });
          } }, [icon('trash'), 'Excluir'])
        ])
      ]);
      if (!open.length) { sheet.setFoot([]); return; }
      var n = chosen.length;
      sheet.setFoot([h('button', {
        class: 'btn btn--accent btn--lg btn--block', type: 'button', disabled: n === 0,
        text: n === 0 ? 'Selecione o que voltou' : n === open.length ? (n === 1 ? 'Registrar devolução' : 'Devolver todas (' + n + ')') : 'Devolver ' + n + ' de ' + open.length,
        onclick: function () { App.actions.returnKeys(m, chosen.slice(), 'loans'); sheet.close(); }
      })]);
    }
    if (!store.findIn('loans', id)) return;
    sheet = ui.openSheet({ title: 'Saída de ferramentas' });
    render();
  }

  var open_ = open;
  App.sheets = App.sheets || {};
  App.sheets.loan = open;
  App.sheets.loanDetail = detail;
})(window.App = window.App || {});
