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

  App.sections = { monthOf: monthOf };
  App.meals = meals;
  App.overtime = overtime;
  App.tools = tools;
})(window.App = window.App || {});
