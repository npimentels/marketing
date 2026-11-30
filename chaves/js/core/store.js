/* =========================================================
   Estado da aplicação. Toda alteração de dados passa por aqui:
   altera -> grava no aparelho -> avisa as telas (subscribe).

   Coleções: movs (chaves), loans (ferramentas emprestadas),
   meals (marmitas), overtime (horas extras), tools (catálogo).
   Chaves e ferramentas usam o mesmo modelo de "retirada":
   { id, name, role, notes, keys: [...], returned: { item: iso }, late, due?, createdAt, events }
   ========================================================= */
(function (App) {
  'use strict';
  var domain = App.domain, storage = App.storage;

  var state = storage.load();
  var listeners = [];

  function commit() {
    if (!storage.save(state) && App.store.onSaveError) App.store.onSaveError();
    listeners.forEach(function (fn) { fn(state); });
  }

  function nowIso() { return new Date().toISOString(); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function subscribe(fn) { listeners.push(fn); }

  // ---------- Coleções genéricas ----------
  function list(coll) { return state[coll]; }
  function findIn(coll, id) { return state[coll].filter(function (x) { return x.id === id; })[0] || null; }
  function add(coll, data) {
    var item = Object.assign({ id: uid(), createdAt: nowIso() }, data);
    item.updatedAt = item.createdAt;
    state[coll].push(item);
    commit();
    return item;
  }
  function patch(coll, id, data) {
    var item = findIn(coll, id);
    if (!item) return null;
    Object.assign(item, data, { updatedAt: nowIso() });
    commit();
    return item;
  }
  function removeFrom(coll, id) {
    state[coll] = state[coll].filter(function (x) { return x.id !== id; });
    commit();
  }

  // ---------- Retiradas (chaves = 'movs', ferramentas = 'loans') ----------
  function sorter(coll) {
    return coll === 'loans' ? function (ids) { return App.tools.sortIds(ids, state.tools); }
      : function (keys) { return domain.sortKeys(keys, state.settings.floors); };
  }

  /** data: { name, role, notes, keys, due?, labels?, createdAt? } */
  function checkout(data, coll) {
    coll = coll || 'movs';
    var sort = sorter(coll), at = data.createdAt || nowIso();
    var m = {
      id: uid(), name: data.name, role: data.role || '', notes: data.notes || '',
      keys: sort(data.keys), returned: {}, late: false, createdAt: at, updatedAt: at,
      events: [{ type: 'checkout', at: at, keys: sort(data.keys) }]
    };
    if (data.due !== undefined) m.due = data.due;
    if (data.labels) m.labels = data.labels;
    state[coll].push(m);
    commit();
    return m;
  }

  function update(id, data, coll) {
    coll = coll || 'movs';
    var m = findIn(coll, id);
    if (!m) return;
    m.name = data.name; m.role = data.role || ''; m.notes = data.notes || '';
    m.keys = sorter(coll)(data.keys);
    if (data.due !== undefined) m.due = data.due;
    if (data.labels) m.labels = data.labels;
    Object.keys(m.returned).forEach(function (k) { if (m.keys.indexOf(k) < 0) delete m.returned[k]; });
    m.updatedAt = nowIso();
    commit();
  }

  /** Devolve os itens informados (ou todos). Retorna os devolvidos. */
  function returnKeys(id, keys, coll) {
    var m = findIn(coll || 'movs', id);
    if (!m) return [];
    var open = domain.openKeys(m);
    var items = (keys || open).filter(function (k) { return open.indexOf(k) >= 0; });
    if (!items.length) return [];
    var at = nowIso();
    items.forEach(function (k) { m.returned[k] = at; });
    m.events.push({ type: 'return', at: at, keys: items });
    m.updatedAt = at;
    commit();
    return items;
  }

  function setLate(id, late, coll) {
    var m = findIn(coll || 'movs', id);
    if (!m || !!m.late === !!late) return;
    m.late = !!late;
    m.events.push({ type: late ? 'late' : 'unlate', at: nowIso() });
    m.updatedAt = nowIso();
    commit();
  }

  // ---------- Desfazer (fotografa todos os dados, menos os ajustes) ----------
  function snapshot() {
    var snap = {};
    storage.COLLECTIONS.forEach(function (c) { snap[c] = state[c]; });
    return JSON.stringify(snap);
  }
  function restore(snap) {
    var data = JSON.parse(snap);
    storage.COLLECTIONS.forEach(function (c) { state[c] = data[c]; });
    commit();
  }

  // ---------- Ajustes e backup ----------
  function updateSettings(patchData) {
    Object.keys(patchData).forEach(function (k) { state.settings[k] = patchData[k]; });
    commit();
  }
  function replaceAll(newState) { state = newState; commit(); }
  function clearCollection(coll) { state[coll] = []; commit(); }

  App.store = {
    get state() { return state; },
    subscribe: subscribe,
    list: list, findIn: findIn, add: add, patch: patch, removeFrom: removeFrom,
    find: function (id) { return findIn('movs', id); },
    checkout: checkout, update: update, returnKeys: returnKeys, setLate: setLate,
    remove: function (id, coll) { removeFrom(coll || 'movs', id); },
    snapshot: snapshot, restore: restore,
    updateSettings: updateSettings, replaceAll: replaceAll,
    clearMovements: function () { clearCollection('movs'); }, clearCollection: clearCollection,
    onSaveError: null
  };
})(window.App = window.App || {});
