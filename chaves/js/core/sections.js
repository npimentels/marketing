/* =========================================================
   Regras das seções Marmitas, Horas extras e Ferramentas.
   Funções puras (sem DOM e sem gravação).

   Marmita:    { id, day: 'AAAA-MM-DD', company, qty, notes, createdAt }
   Hora extra: { id, day, name, role, start: 'HH:MM', end: 'HH:MM', minutes, notes, createdAt }
   Ferramenta: { id, name, brand, type, code, notes, createdAt }
   Empréstimo: mesmo modelo da retirada de chaves (domain.js), com
               keys = ids das ferramentas, due = prazo e labels = nomes no momento da saída.
   ========================================================= */
(function (App) {
  'use strict';
  var D = App.dates, domain = App.domain;

  function monthOf(day) { return day.slice(0, 7); }
  function inMonth(list, month) { return list.filter(function (x) { return monthOf(x.day) === month; }); }
  function onDay(list, day) {
    return list.filter(function (x) { return x.day === day; })
      .sort(function (a, b) { return a.createdAt < b.createdAt ? -1 : 1; });
  }

  /** Agrupa por um campo: [{ label, total, days, count }] do maior para o menor */
  function groupBy(list, field, valueOf) {
    var map = {};
    list.forEach(function (x) {
      var label = String(x[field] || '').trim() || '—';
      var key = domain.norm(label);
      var g = map[key] || (map[key] = { label: label, total: 0, days: {}, count: 0 });
      g.total += valueOf(x); g.days[x.day] = true; g.count++;
    });
    return Object.keys(map).map(function (k) {
      var g = map[k];
      return { label: g.label, total: g.total, days: Object.keys(g.days).length, count: g.count };
    }).sort(function (a, b) { return b.total - a.total || a.label.localeCompare(b.label, 'pt-BR'); });
  }

  /** Total por dia do mês: { 'AAAA-MM-DD': total } (para marcar o calendário) */
  function totalsByDay(list, valueOf) {
    var map = {};
    list.forEach(function (x) { map[x.day] = (map[x.day] || 0) + valueOf(x); });
    return map;
  }

  /** Valores já usados num campo (sugestões), mais recentes primeiro */
  function recentValues(list, field, extra) {
    var seen = {}, out = [];
    list.slice().sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; }).forEach(function (x) {
      var v = String(x[field] || '').trim(), k = domain.norm(v);
      if (v && !seen[k]) { seen[k] = true; out.push(extra ? { value: v, extra: x[extra] || '' } : v); }
    });
    return out;
  }

  // ---------- Marmitas ----------
  function qty(x) { return Number(x.qty) || 0; }
  var meals = {
    onDay: onDay,
    inMonth: inMonth,
    total: function (list) { return list.reduce(function (a, x) { return a + qty(x); }, 0); },
    byCompany: function (list) { return groupBy(list, 'company', qty); },
    totalsByDay: function (list) { return totalsByDay(list, qty); },
    companies: function (list) { return recentValues(list, 'company'); }
  };

  // ---------- Horas extras ----------
  function toMinutes(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
    return m ? (+m[1]) * 60 + (+m[2]) : null;
  }
  /** Minutos entre início e fim (vira a meia-noite se o fim for menor) */
  function minutesBetween(start, end) {
    var a = toMinutes(start), b = toMinutes(end);
    if (a == null || b == null) return null;
    var diff = b - a;
    return diff < 0 ? diff + 24 * 60 : diff;
  }
  /** 150 -> "2h30" · 45 -> "45min" · 120 -> "2h" */
  function formatMinutes(min) {
    min = Math.round(min || 0);
    var h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + 'min';
    return h + 'h' + (m ? D.pad(m) : '');
  }
  function mins(x) { return Number(x.minutes) || 0; }
  var overtime = {
    onDay: onDay,
    inMonth: inMonth,
    total: function (list) { return list.reduce(function (a, x) { return a + mins(x); }, 0); },
    byPerson: function (list) { return groupBy(list, 'name', mins); },
    totalsByDay: function (list) { return totalsByDay(list, mins); },
    people: function (list) { return recentValues(list, 'name', 'role'); },
    minutesBetween: minutesBetween,
    format: formatMinutes
  };

  // ---------- Ferramentas ----------
  function toolLabel(t) { return t ? t.name + (t.brand ? ' · ' + t.brand : '') : 'Ferramenta removida'; }
  /** Nome de um item do empréstimo, mesmo que a ferramenta tenha sido excluída depois */
  function itemLabel(loan, id, tools) {
    var t = tools.filter(function (x) { return x.id === id; })[0];
    return t ? toolLabel(t) : (loan.labels && loan.labels[id]) || 'Ferramenta removida';
  }
  function sortIds(ids, tools) {
    var byId = {};
    tools.forEach(function (t) { byId[t.id] = t; });
    return ids.slice().sort(function (a, b) {
      var ta = byId[a], tb = byId[b];
      return (ta ? ta.name : '~').localeCompare(tb ? tb.name : '~', 'pt-BR', { numeric: true });
    });
  }
  /** Situação de uma ferramenta: { state: 'free'|'use'|'late', loan } */
  function toolState(toolId, holders, now) {
    var loan = holders[toolId];
    if (!loan) return { state: 'free', loan: null };
    return { state: domain.status(loan, now) === 'atrasada' ? 'late' : 'use', loan: loan };
  }
  function matchesTool(t, q) {
    q = domain.norm(q);
    return !q || domain.norm([t.name, t.brand, t.type, t.code].join(' ')).indexOf(q) >= 0;
  }
  var tools = {
    label: toolLabel, itemLabel: itemLabel, sortIds: sortIds, toolState: toolState, matches: matchesTool,
    types: function (list) { return recentValues(list, 'type').sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }); },
    brands: function (list) { return recentValues(list, 'brand').sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }); },
    /** Empréstimos feitos no dia (mais antigos primeiro) */
    loansOn: function (loans, day) {
      return loans.filter(function (l) { return D.dayKey(l.createdAt) === day; })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? -1 : 1; });
    },
    loansInMonth: function (loans, month) {
      return loans.filter(function (l) { return D.dayKey(l.createdAt).slice(0, 7) === month; })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? -1 : 1; });
    }
  };

  // ---------- Pedidos de material (requisições) e materiais recebidos ----------
  /*
     Requisição: { id, number, day, supplier, purpose, destination, items: [{ qty, unit, needBy, description }],
                   closed (marcada como recebida à mão), notes, createdAt }
     Recebimento: { id, day, supplier, invoice, receivedBy, requisitionId, completes, items: [{ qty, unit, description }], notes, createdAt }
  */
  var UNITS = ['UN', 'KG', 'PCT', 'CX', 'L', 'M', 'M²', 'M³', 'SC', 'GL', 'LATA', 'ROLO', 'PAR', 'BARRA', 'TUBO', 'G'];
  var REQ_STATUS = { pending: 'Aguardando', partial: 'Parcial', received: 'Recebida' };

  function fmtQty(q) { return String(Math.round(Number(q) * 1000) / 1000).replace('.', ','); }
  function itemText(it) { return fmtQty(it.qty) + ' ' + String(it.unit || '').toUpperCase() + ' ' + it.description; }
  function itemsSummary(items, max) {
    max = max || 2;
    var txt = items.slice(0, max).map(itemText).join(' · ');
    return items.length > max ? txt + ' +' + (items.length - max) : txt;
  }

  var requisitions = {
    UNITS: UNITS, STATUS: REQ_STATUS, fmtQty: fmtQty, itemText: itemText, itemsSummary: itemsSummary,
    /** Próximo número: maior já usado + 1, ou o número inicial dos ajustes */
    nextNumber: function (list, settings) {
      var max = list.reduce(function (a, r) { return Math.max(a, Number(r.number) || 0); }, 0);
      return Math.max(max + 1, Number(settings.reqNext) || 1);
    },
    /** Recebimentos ligados à requisição */
    deliveriesOf: function (req, deliveries) { return deliveries.filter(function (d) { return d.requisitionId === req.id; }); },
    /** 'pending' | 'partial' | 'received' */
    status: function (req, deliveries) {
      var linked = deliveries.filter(function (d) { return d.requisitionId === req.id; });
      if (req.closed || linked.some(function (d) { return d.completes; })) return 'received';
      return linked.length ? 'partial' : 'pending';
    },
    sorted: function (list) { return list.slice().sort(function (a, b) { return (Number(b.number) || 0) - (Number(a.number) || 0); }); },
    inMonth: inMonth,
    matches: function (req, q) {
      q = domain.norm(q);
      if (!q) return true;
      return domain.norm([req.number, req.supplier, req.purpose, req.destination].concat(req.items.map(function (i) { return i.description; })).join(' ')).indexOf(q) >= 0;
    },
    /** Descrições já usadas (sugestões), com a última unidade */
    knownItems: function (reqs, dels) {
      var seen = {}, out = [];
      reqs.concat(dels).slice().sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; }).forEach(function (r) {
        r.items.forEach(function (it) {
          var k = domain.norm(it.description);
          if (k && !seen[k]) { seen[k] = true; out.push({ value: it.description, extra: String(it.unit || '').toUpperCase() }); }
        });
      });
      return out;
    },
    suppliers: function (reqs, dels) { return recentValues(reqs.concat(dels), 'supplier'); },
    purposes: function (reqs) { return recentValues(reqs, 'purpose'); },
    destinations: function (reqs) { return recentValues(reqs, 'destination'); }
  };

  var deliveries = {
    onDay: onDay,
    inMonth: inMonth,
    totalsByDay: function (list) { return totalsByDay(list, function () { return 1; }); },
    receivers: function (list) { return recentValues(list, 'receivedBy'); }
  };

  // ---------- Diário de obra ----------
  /* Anotação: { id, day, time: 'HH:MM', category, text, important, createdAt } */
  var DIARY_CATEGORIES = ['Anotação', 'Serviço executado', 'Ocorrência', 'Visita', 'Clima', 'Segurança', 'Pendência'];
  function byDayTime(a, b) { return a.day === b.day ? (a.time < b.time ? -1 : a.time > b.time ? 1 : 0) : a.day < b.day ? -1 : 1; }
  var diary = {
    CATEGORIES: DIARY_CATEGORIES,
    onDay: function (list, day) { return list.filter(function (x) { return x.day === day; }).sort(byDayTime); },
    inMonth: function (list, month) { return inMonth(list, month).sort(byDayTime); },
    totalsByDay: function (list) { return totalsByDay(list, function () { return 1; }); },
    search: function (list, q) {
      q = domain.norm(q);
      return list.filter(function (x) { return domain.norm(x.category + ' ' + x.text).indexOf(q) >= 0; })
        .sort(function (a, b) { return -byDayTime(a, b); });
    },
    /** Primeira linha (resumo) de uma anotação */
    title: function (x) { var t = String(x.text || '').split('\n')[0].trim(); return t.length > 80 ? t.slice(0, 78) + '…' : t; }
  };

  // ---------- Faltas ----------
  /* Falta: { id, day, name, role, type, notes, createdAt } */
  var ABSENCE_TYPES = ['Falta', 'Falta justificada', 'Atestado médico', 'Meio período'];
  var absences = {
    TYPES: ABSENCE_TYPES,
    onDay: function (list, day) { return list.filter(function (x) { return x.day === day; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); }); },
    inMonth: inMonth,
    totalsByDay: function (list) { return totalsByDay(list, function () { return 1; }); },
    people: function (list, overtime) { return recentValues(list.concat(overtime || []), 'name', 'role'); },
    /** Já existe falta dessa pessoa nesse dia? (ignora o próprio registro na edição) */
    exists: function (list, name, day, exceptId) {
      var n = domain.norm(name);
      return list.some(function (x) { return x.day === day && domain.norm(x.name) === n && x.id !== exceptId; });
    },
    /** Por funcionário: [{ name, role, count, days: [{ day, type }], byType: { tipo: n } }], quem faltou mais primeiro */
    byPerson: function (list) {
      var map = {};
      list.forEach(function (x) {
        var k = domain.norm(x.name);
        var p = map[k] || (map[k] = { name: x.name, role: x.role || '', count: 0, days: [], byType: {} });
        p.count++; p.days.push({ day: x.day, type: x.type }); p.byType[x.type] = (p.byType[x.type] || 0) + 1;
        if (x.role) p.role = x.role;
      });
      return Object.keys(map).map(function (k) {
        map[k].days.sort(function (a, b) { return a.day < b.day ? -1 : 1; });
        return map[k];
      }).sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'); });
    },
    /** Total de faltas da pessoa num ano */
    countInYear: function (list, name, year) {
      var n = domain.norm(name);
      return list.filter(function (x) { return x.day.slice(0, 4) === year && domain.norm(x.name) === n; }).length;
    }
  };

  App.sections = { monthOf: monthOf };
  App.absences = absences;
  App.diary = diary;
  App.requisitions = requisitions;
  App.deliveries = deliveries;
  App.meals = meals;
  App.overtime = overtime;
  App.tools = tools;
})(window.App = window.App || {});
