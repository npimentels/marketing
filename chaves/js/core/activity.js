/* =========================================================
   Linha do tempo unificada dos 4 serviços (Chaves, Ferramentas,
   Marmitas, Horas extras). Função pura: só lê o estado.

   Evento: { id, kind: 'keys'|'tools'|'meals'|'overtime', type: 'out'|'in'|'add',
             at (ISO), timeKnown, title, text, late, ref: { coll, id } }
   ========================================================= */
(function (App) {
  'use strict';
  var D = App.dates, domain = App.domain;

  var KINDS = {
    keys: { label: 'Chaves', icon: 'key' },
    tools: { label: 'Ferramentas', icon: 'tool' },
    meals: { label: 'Marmitas', icon: 'meal' },
    overtime: { label: 'Horas extras', icon: 'timer' },
    requisitions: { label: 'Pedidos', icon: 'clipboard' },
    deliveries: { label: 'Recebidos', icon: 'truck' },
    diary: { label: 'Diário', icon: 'note' },
    absences: { label: 'Faltas', icon: 'userx' }
  };

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /** Dia + 'HH:MM' no horário local -> ISO em UTC (mesmo formato dos outros eventos, para ordenar certo) */
  function localIso(day, hhmm) {
    var d = D.parseDay(day), p = String(hhmm || '12:00').split(':');
    d.setHours(+p[0] || 0, +p[1] || 0, 0, 0);
    return d.toISOString();
  }

  /** Eventos de retirada/devolução (chaves e ferramentas usam o mesmo modelo) */
  function checkoutEvents(list, kind, day, describe, now) {
    var out = [];
    list.forEach(function (m) {
      var late = domain.status(m, now) === 'atrasada';
      if (D.dayKey(m.createdAt) === day) {
        out.push({ id: kind + '-out-' + m.id, kind: kind, type: 'out', at: m.createdAt, timeKnown: true,
          title: m.name, text: describe(m, m.keys, 'out'), late: late, ref: { coll: kind === 'keys' ? 'movs' : 'loans', id: m.id } });
      }
      m.events.forEach(function (e, i) {
        if (e.type !== 'return' || D.dayKey(e.at) !== day) return;
        out.push({ id: kind + '-in-' + m.id + '-' + i, kind: kind, type: 'in', at: e.at, timeKnown: true,
          title: m.name, text: describe(m, e.keys, 'in'), late: false, ref: { coll: kind === 'keys' ? 'movs' : 'loans', id: m.id } });
      });
    });
    return out;
  }

  /** Lançamentos com dia próprio (marmitas e horas extras). Se foram lançados depois, a hora não vale. */
  function dayEntries(list, kind, day, describe) {
    return list.filter(function (x) { return x.day === day; }).map(function (x) {
      var sameDay = D.dayKey(x.createdAt) === day;
      return { id: kind + '-' + x.id, kind: kind, type: 'add', at: sameDay ? x.createdAt : localIso(day, '12:00'), timeKnown: sameDay,
        title: describe(x).title, text: describe(x).text, late: false, ref: { coll: kind, id: x.id } };
    });
  }

  function forDay(state, day, now) {
    now = now || new Date();
    var tools = App.tools;
    var events = []
      .concat(checkoutEvents(state.movs, 'keys', day, function (m, keys, type) {
        return (type === 'out' ? 'Retirou ' : 'Devolveu ') + (keys.length === 1 ? 'a chave ' : 'as chaves ') + keys.join(', ');
      }, now))
      .concat(checkoutEvents(state.loans, 'tools', day, function (m, ids, type) {
        var names = ids.map(function (id) { return tools.itemLabel(m, id, state.tools).split(' · ')[0]; });
        return (type === 'out' ? 'Pegou ' : 'Devolveu ') + names.join(', ');
      }, now))
      .concat(dayEntries(state.meals, 'meals', day, function (x) {
        return { title: x.company, text: plural(x.qty, 'marmita entregue', 'marmitas entregues') + (x.notes ? ' · ' + x.notes : '') };
      }))
      .concat(dayEntries(state.overtime, 'overtime', day, function (x) {
        return { title: x.name, text: App.overtime.format(x.minutes) + ' de hora extra' + (x.start && x.end ? ' · ' + x.start + '–' + x.end : '') };
      }))
      .concat(dayEntries(state.requisitions, 'requisitions', day, function (x) {
        return { title: 'Requisição Nº ' + x.number, text: App.requisitions.itemsSummary(x.items, 2) };
      }))
      .concat(state.diary.filter(function (x) { return x.day === day; }).map(function (x) {
        // anotações têm horário próprio (o que a pessoa informou)
        return { id: 'diary-' + x.id, kind: 'diary', type: 'add', at: localIso(day, x.time), timeKnown: true, category: x.category,
          title: App.diary.title(x), text: x.important ? 'Importante' : '', late: false, ref: { coll: 'diary', id: x.id } };
      }))
      .concat(dayEntries(state.absences, 'absences', day, function (x) {
        return { title: x.name, text: x.type + (x.notes ? ' · ' + x.notes : '') };
      }))
      .concat(dayEntries(state.deliveries, 'deliveries', day, function (x) {
        var req = x.requisitionId ? state.requisitions.filter(function (r) { return r.id === x.requisitionId; })[0] : null;
        return { title: x.supplier || 'Material recebido', text: App.requisitions.itemsSummary(x.items, 2) + (req ? ' · Req. ' + req.number : '') };
      }));
    return events.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  }

  /** Contagem por serviço: { keys: n, tools: n, meals: n, overtime: n, all: n } */
  function countByKind(events) {
    var c = { keys: 0, tools: 0, meals: 0, overtime: 0, requisitions: 0, deliveries: 0, diary: 0, absences: 0, all: events.length };
    events.forEach(function (e) { c[e.kind]++; });
    return c;
  }

  /** Dias do mês com algum movimento (para marcar o calendário) */
  function activeDays(state, month) {
    var marks = {};
    function mark(day) { if (day.slice(0, 7) === month) marks[day] = true; }
    state.movs.concat(state.loans).forEach(function (m) {
      mark(D.dayKey(m.createdAt));
      m.events.forEach(function (e) { if (e.type === 'return') mark(D.dayKey(e.at)); });
    });
    state.meals.concat(state.overtime, state.requisitions, state.deliveries, state.diary, state.absences).forEach(function (x) { mark(x.day); });
    return marks;
  }

  /** Itens atrasados agora (chaves e ferramentas) */
  function lateItems(state, now) {
    var items = [];
    domain.lateMovements(state.movs, now).forEach(function (m) {
      items.push({ kind: 'keys', m: m, text: (domain.openKeys(m).length === 1 ? 'Chave ' : 'Chaves ') + domain.openKeys(m).join(', ') });
    });
    domain.lateMovements(state.loans, now).forEach(function (m) {
      items.push({ kind: 'tools', m: m, text: domain.openKeys(m).map(function (id) { return App.tools.itemLabel(m, id, state.tools).split(' · ')[0]; }).join(', ') });
    });
    return items;
  }

  App.activity = { KINDS: KINDS, forDay: forDay, countByKind: countByKind, activeDays: activeDays, lateItems: lateItems };
})(window.App = window.App || {});
