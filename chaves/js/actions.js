/* Ações do usuário que alteram dados, sempre com retorno visual e "Desfazer" */
(function (App) {
  'use strict';
  var store = App.store, domain = App.domain, ui = App.ui;

  function undoable(snap, message) {
    return { label: 'Desfazer', run: function () { store.restore(snap); ui.toast(message); } };
  }

  /** Devolve chaves (coll 'movs') ou ferramentas (coll 'loans'); todas as abertas se keys não vier */
  function returnKeys(m, keys, coll) {
    var snap = store.snapshot();
    var list = store.returnKeys(m.id, keys, coll);
    if (!list.length) return;
    ui.vibrate();
    var who = domain.firstName(m.name), msg;
    if (coll === 'loans') msg = who + ' devolveu ' + (list.length === 1 ? App.tools.itemLabel(m, list[0], store.state.tools) : list.length + ' ferramentas');
    else msg = list.length === 1 ? who + ' devolveu a chave ' + list[0] : who + ' devolveu ' + list.length + ' chaves';
    ui.toast(msg, { tone: 'ok', action: undoable(snap, 'Devolução desfeita') });
  }

  /** Saída de ferramentas */
  function checkoutLoan(data) {
    var snap = store.snapshot();
    var m = store.checkout(data, 'loans');
    ui.vibrate();
    var n = m.keys.length;
    ui.toast((n === 1 ? '1 ferramenta' : n + ' ferramentas') + ' com ' + domain.firstName(m.name),
      { tone: 'ok', action: undoable(snap, 'Saída desfeita') });
    return m;
  }

  /** Cria (id vazio) ou altera um item de qualquer coleção, com "Desfazer" */
  function saveItem(coll, id, data, message) {
    var snap = store.snapshot();
    var item = id ? store.patch(coll, id, data) : store.add(coll, data);
    ui.vibrate();
    ui.toast(message, { tone: 'ok', action: undoable(snap, id ? 'Alteração desfeita' : 'Registro desfeito') });
    return item;
  }

  /** Exclui com confirmação e "Desfazer". Resolve true se excluiu. */
  function deleteItem(coll, item, title, text) {
    return ui.confirm({ title: title, text: text, confirmLabel: 'Excluir', danger: true }).then(function (ok) {
      if (!ok) return false;
      var snap = store.snapshot();
      store.removeFrom(coll, item.id);
      ui.toast('Excluído', { tone: 'ok', action: undoable(snap, 'Exclusão desfeita') });
      return true;
    });
  }

  function checkout(data) {
    var snap = store.snapshot();
    var m = store.checkout(data);
    ui.vibrate();
    var n = m.keys.length;
    ui.toast((n === 1 ? 'Chave ' + m.keys[0] : n + ' chaves') + ' com ' + domain.firstName(m.name),
      { tone: 'ok', action: undoable(snap, 'Retirada desfeita') });
    return m;
  }

  function update(id, data, coll) {
    store.update(id, data, coll);
    ui.toast('Alterações salvas', { tone: 'ok' });
  }

  function setLate(m, late, coll) {
    store.setLate(m.id, late, coll);
    ui.toast(late ? 'Marcada como atrasada' : 'Atraso removido', { tone: 'ok' });
  }

  function remove(m, coll) {
    var isLoan = coll === 'loans';
    return ui.confirm({
      title: isLoan ? 'Excluir saída de ferramentas?' : 'Excluir retirada?',
      text: m.name + ' · ' + m.keys.length + (isLoan ? (m.keys.length === 1 ? ' ferramenta' : ' ferramentas') : (m.keys.length === 1 ? ' chave' : ' chaves')) + '. Sai do histórico e do relatório.',
      confirmLabel: 'Excluir', danger: true
    }).then(function (ok) {
      if (!ok) return false;
      var snap = store.snapshot();
      store.remove(m.id, coll);
      ui.toast('Retirada excluída', { tone: 'ok', action: undoable(snap, 'Exclusão desfeita') });
      return true;
    });
  }

  /** Exporta todos os dados num arquivo e lembra a data (para o aviso de backup) */
  function exportBackup() {
    var bytes = App.platform.textToBytes(App.storage.toBackup(store.state));
    App.platform.saveFile(bytes, 'backup-chaves-' + App.dates.today() + '.json', 'application/json');
    store.updateSettings({ lastBackupAt: new Date().toISOString() });
  }

  App.actions = {
    exportBackup: exportBackup,
    returnKeys: returnKeys, checkout: checkout, update: update, setLate: setLate, remove: remove,
    checkoutLoan: checkoutLoan, saveItem: saveItem, deleteItem: deleteItem
  };
})(window.App = window.App || {});
