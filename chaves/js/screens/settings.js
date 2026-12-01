/* Tela Ajustes — local, andares/apartamentos e backup */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates;
  var store = App.store, domain = App.domain, storage = App.storage, ui = App.ui, c = App.ui.c, platform = App.platform;

  var APP_VERSION = '7.2';

  function numberInput(value, min) {
    return h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: String(min), value: String(value) });
  }

  function render(root, ctx) {
    var settings = store.state.settings;

    // ---------- Local ----------
    var placeInput = h('input', { class: 'input', type: 'text', placeholder: 'Ex.: Residencial Aurora', value: settings.place,
      onchange: function (e) { store.updateSettings({ place: e.target.value.trim() }); ui.toast('Nome salvo', { tone: 'ok' }); } });

    // ---------- Andares ----------
    var fromIn = numberInput(1, 0), toIn = numberInput(settings.floors.length || 16, 0), perIn = numberInput(settings.floors.length ? settings.floors[0].keys.length : 8, 1);
    var floorsText = h('textarea', { class: 'input input--mono', rows: '8', spellcheck: 'false', autocapitalize: 'off' });
    floorsText.value = domain.floorsToText(settings.floors);

    function generate() {
      var from = parseInt(fromIn.value, 10), to = parseInt(toIn.value, 10), per = parseInt(perIn.value, 10);
      if ([from, to, per].some(isNaN) || to < from || per < 1 || per > 99 || to - from > 200) {
        ui.toast('Confira os números de andares e apartamentos', { tone: 'error' });
        return;
      }
      floorsText.value = domain.floorsToText(domain.generateFloors(from, to, per));
      ui.toast('Lista gerada — toque em Salvar lista');
    }

    function saveFloors() {
      var floors = domain.textToFloors(floorsText.value);
      if (!floors.length) { ui.toast('Informe ao menos um andar com chaves', { tone: 'error' }); return; }
      var all = domain.allKeys(floors), seen = {}, dup = all.filter(function (k) { var d = seen[k]; seen[k] = 1; return d; });
      if (dup.length) { ui.toast('Chave repetida: ' + dup[0], { tone: 'error' }); return; }
      store.updateSettings({ floors: floors });
      ui.toast(floors.length + ' andares · ' + all.length + ' chaves salvos', { tone: 'ok' });
    }

    // ---------- Requisições ----------
    var reqDestInput = h('input', { class: 'input', type: 'text', value: settings.reqDestination || '', placeholder: 'Ex.: AMARILIS',
      onchange: function (e) { store.updateSettings({ reqDestination: e.target.value.trim() }); ui.toast('Obra destino salva', { tone: 'ok' }); } });
    var reqNextInput = h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '1', value: String(settings.reqNext || 1),
      onchange: function (e) {
        var n = parseInt(e.target.value, 10);
        if (!n || n < 1) { ui.toast('Número inválido', { tone: 'error' }); return; }
        store.updateSettings({ reqNext: n }); ui.toast('Sequência ajustada', { tone: 'ok' });
      } });

    // ---------- Backup ----------
    function exportBackup() { App.actions.exportBackup(); }
    var fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'is-hidden',
      onchange: function (e) {
        var file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var data;
          try { data = storage.fromBackup(reader.result); }
          catch (err) { ui.toast('Arquivo de backup inválido', { tone: 'error' }); return; }
          ui.confirm({ title: 'Restaurar backup?', text: 'Os dados atuais serão substituídos pelo arquivo: ' + data.movs.length + ' retiradas de chaves, ' + data.meals.length + ' entregas de marmitas, ' + data.overtime.length + ' horas extras, ' + data.tools.length + ' ferramentas, ' + data.requisitions.length + ' requisições, ' + data.deliveries.length + ' recebimentos, ' + data.diary.length + ' anotações do diário e ' + data.absences.length + ' faltas.', confirmLabel: 'Restaurar' })
            .then(function (ok) { if (ok) { store.replaceAll(data); ui.toast('Backup restaurado', { tone: 'ok' }); } });
        };
        reader.readAsText(file);
      } });

    /** Apaga o histórico de uma seção (com confirmação) */
    function clearSection(coll, label) {
      ui.confirm({ title: 'Apagar ' + label + '?', text: 'Todo o histórico de ' + label + ' será apagado deste celular. Faça um backup antes.', confirmLabel: 'Apagar', danger: true })
        .then(function (ok) { if (ok) { store.clearCollection(coll); ui.toast(capitalize(label) + ' apagados(as)', { tone: 'ok' }); } });
    }
    function capitalize(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

    var blocks;
    App.dom.append(root, [
      c.header('Configurações', 'Ajustes do', 'app'),
      h('div', { class: 'stack stack--lg' }, blocks = [
        c.backupNotice(store.state.settings),
        h('section', { class: 'card stack' }, [
          h('div', null, [h('h2', { class: 'card__title', text: 'Aparência' }), h('p', { class: 'card__text', text: 'Automático acompanha o modo escuro do celular.' })]),
          c.segmented([{ id: 'light', label: 'Claro' }, { id: 'dark', label: 'Escuro' }, { id: 'auto', label: 'Automático' }],
            App.theme.preference(), function (id) { App.theme.set(id); })
        ]),
        h('section', { class: 'card stack' }, [
          h('h2', { class: 'card__title', text: 'Local' }),
          c.field('Nome do prédio ou serviço', placeInput, 'Aparece no topo e no relatório.')
        ]),
        h('section', { class: 'card stack' }, [
          h('div', null, [
            h('h2', { class: 'card__title', text: 'Andares e apartamentos' }),
            h('p', { class: 'card__text', text: 'Numeração: andar + apartamento (1º andar: 11 a 18 · 10º: 101 a 108 · 16º: 161 a 168). Gere automaticamente ou edite à mão, uma linha por andar: “1º andar: 11, 12”.' })
          ]),
          h('div', { class: 'grid-3' }, [c.field('1º andar', fromIn), c.field('Último', toIn), c.field('Aptos/andar', perIn)]),
          h('button', { class: 'btn btn--secondary btn--block', type: 'button', text: 'Gerar lista', onclick: generate }),
          c.field('Lista de chaves', floorsText),
          h('button', { class: 'btn btn--accent btn--block', type: 'button', text: 'Salvar lista', onclick: saveFloors })
        ]),
        h('section', { class: 'card stack' }, [
          h('div', null, [
            h('h2', { class: 'card__title', text: 'Requisições (pedidos de material)' }),
            h('p', { class: 'card__text', text: 'Valores usados no Excel. O número segue a sequência sozinho; ajuste aqui se precisar recomeçar.' })
          ]),
          c.field('Obra destino padrão', reqDestInput),
          c.field('Próxima requisição a partir do Nº', reqNextInput, 'Próxima agora: Nº ' + App.requisitions.nextNumber(store.state.requisitions, settings))
        ]),
        h('section', { class: 'card stack' }, [
          h('div', null, [
            h('h2', { class: 'card__title', text: 'Backup' }),
            h('p', { class: 'card__text', text: 'Os dados ficam só neste aparelho. Exporte um backup de vez em quando.' })
          ]),
          h('div', { class: 'btn-row' }, [
            h('button', { class: 'btn btn--outline', type: 'button', onclick: exportBackup }, [icon('download'), 'Exportar']),
            h('button', { class: 'btn btn--outline', type: 'button', onclick: function () { fileInput.click(); } }, [icon('inbox'), 'Importar']),
            fileInput
          ])
        ]),
        h('section', { class: 'card stack' }, [
          h('div', null, [h('h2', { class: 'card__title', text: 'Apagar dados' }), h('p', { class: 'card__text', text: 'Os ajustes, os andares e o catálogo de ferramentas continuam.' })]),
          h('div', { class: 'btn-row btn-row--wrap' }, [
            ['movs', 'retiradas de chaves', 'Chaves'], ['meals', 'entregas de marmitas', 'Marmitas'],
            ['overtime', 'horas extras', 'Horas extras'], ['loans', 'saídas de ferramentas', 'Ferramentas'],
            ['requisitions', 'requisições', 'Pedidos'], ['deliveries', 'recebimentos', 'Recebidos'], ['diary', 'anotações do diário', 'Diário'], ['absences', 'faltas', 'Faltas']
          ].map(function (x) {
            return h('button', { class: 'btn btn--danger btn--sm', type: 'button', onclick: function () { clearSection(x[0], x[1]); } }, [icon('trash'), x[2]]);
          }))
        ]),
        h('p', { class: 'footnote', text: 'Controle de Almoxarifado · versão ' + APP_VERSION })
      ])
    ]);
    if (ctx.mode !== 'update') App.motion.stagger(blocks, 'anim-rise');
  }

  App.screens = App.screens || {};
  App.screens.settings = { render: render };
})(window.App = window.App || {});
