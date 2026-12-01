/* Relatórios mensais em PDF das seções Marmitas, Horas extras e Ferramentas */
(function (App) {
  'use strict';
  var D = App.dates, domain = App.domain;

  function periodLabel(month) { return D.monthLabel(+month.slice(0, 4), +month.slice(5, 7) - 1); }
  function dayLabel(day) { return D.dm(D.parseDay(day)) + ' (' + D.mediumDate(day).split(',')[0].slice(0, 3).toLowerCase() + ')'; }
  function byDayThenTime(a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : a.createdAt < b.createdAt ? -1 : 1; }

  function mealsMonth(state, month) {
    var list = App.meals.inMonth(state.meals, month).sort(byDayThenTime);
    var groups = App.meals.byCompany(list), days = {};
    list.forEach(function (x) { days[x.day] = true; });
    return App.report.table({
      title: 'Relatório de Marmitas', period: periodLabel(month), resp: state.settings.resp,
      summary: [
        { label: 'Marmitas no mês', value: App.meals.total(list), tone: 'dark' },
        { label: 'Empresas', value: groups.length },
        { label: 'Dias com entrega', value: Object.keys(days).length },
        { label: 'Lançamentos', value: list.length }
      ],
      sections: [
        { title: 'Total por empresa', columns: [{ title: 'Empresa', w: 5 }, { title: 'Dias', w: 1.2, align: 'right' }, { title: 'Marmitas', w: 1.6, align: 'right' }],
          rows: groups.map(function (g) { return [{ t: g.label, bold: true }, g.days, { t: String(g.total), bold: true }]; }), empty: 'Nenhuma entrega no mês.' },
        { title: 'Entregas dia a dia', columns: [{ title: 'Dia', w: 1.4 }, { title: 'Empresa', w: 3.2 }, { title: 'Qtd.', w: 0.9, align: 'right' }, { title: 'Observação', w: 3.5 }],
          rows: list.map(function (x) { return [dayLabel(x.day), { t: x.company, bold: true }, String(x.qty), { t: x.notes || '', tone: 'muted' }]; }), empty: 'Nenhuma entrega no mês.' }
      ],
      fileName: 'marmitas-' + month + '.pdf'
    });
  }

  function overtimeMonth(state, month) {
    var ot = App.overtime, list = ot.inMonth(state.overtime, month).sort(byDayThenTime);
    var groups = ot.byPerson(list);
    return App.report.table({
      title: 'Relatório de Horas Extras', period: periodLabel(month), resp: state.settings.resp,
      summary: [
        { label: 'Horas extras no mês', value: ot.format(ot.total(list)), tone: 'dark' },
        { label: 'Pessoas', value: groups.length },
        { label: 'Lançamentos', value: list.length }
      ],
      sections: [
        { title: 'Total por pessoa', columns: [{ title: 'Pessoa', w: 5 }, { title: 'Dias', w: 1.2, align: 'right' }, { title: 'Horas', w: 1.6, align: 'right' }],
          rows: groups.map(function (g) { return [{ t: g.label, bold: true }, g.days, { t: ot.format(g.total), bold: true }]; }), empty: 'Nenhuma hora extra no mês.' },
        { title: 'Lançamentos dia a dia', columns: [{ title: 'Dia', w: 1.3 }, { title: 'Pessoa', w: 3 }, { title: 'Horário', w: 1.6 }, { title: 'Total', w: 1, align: 'right' }, { title: 'Observação', w: 3 }],
          rows: list.map(function (x) {
            return [dayLabel(x.day), { t: x.name + (x.role ? ' (' + x.role + ')' : ''), bold: true }, x.start && x.end ? x.start + '–' + x.end : '—', { t: ot.format(x.minutes), bold: true }, { t: x.notes || '', tone: 'muted' }];
          }), empty: 'Nenhuma hora extra no mês.' }
      ],
      fileName: 'horas-extras-' + month + '.pdf'
    });
  }

  function toolsMonth(state, month) {
    var tools = App.tools, now = new Date();
    var loans = tools.loansInMonth(state.loans, month);
    var open = domain.openMovements(state.loans);
    var late = open.filter(function (l) { return domain.status(l, now) === 'atrasada'; });
    function status(l) {
      var st = domain.status(l, now);
      return { t: domain.STATUS_LABEL[st], bold: true, tone: st === 'atrasada' ? 'late' : st === 'devolvida' ? 'ok' : null };
    }
    function items(l) {
      return l.keys.map(function (id) { return tools.itemLabel(l, id, state.tools) + (l.returned[id] ? ' (dev. ' + D.when(l.returned[id]) + ')' : ''); }).join('; ');
    }
    return App.report.table({
      title: 'Relatório de Ferramentas', period: periodLabel(month), resp: state.settings.resp,
      summary: [
        { label: 'Saídas no mês', value: loans.length, tone: 'dark' },
        { label: 'Ferramentas no catálogo', value: state.tools.length },
        { label: 'Com alguém agora', value: open.reduce(function (a, l) { return a + domain.openKeys(l).length; }, 0) },
        { label: 'Atrasadas agora', value: late.length, tone: late.length ? 'alert' : null }
      ],
      sections: [
        { title: 'Fora do almoxarifado agora', columns: [{ title: 'Pessoa', w: 2.4 }, { title: 'Ferramentas', w: 4.2 }, { title: 'Saiu', w: 1.3 }, { title: 'Prazo', w: 1.3 }, { title: 'Status', w: 1.3 }],
          rows: open.map(function (l) { return [{ t: l.name, bold: true }, items(l), D.when(l.createdAt), l.due ? D.when(l.due) : '—', status(l)]; }), empty: 'Todas as ferramentas estão no almoxarifado.' },
        { title: 'Saídas do mês', columns: [{ title: 'Saída', w: 1.3 }, { title: 'Pessoa', w: 2.3 }, { title: 'Ferramentas', w: 4.4 }, { title: 'Prazo', w: 1.2 }, { title: 'Status', w: 1.3 }],
          rows: loans.map(function (l) { return [D.dm(l.createdAt) + ' ' + D.hm(l.createdAt), { t: l.name, bold: true }, items(l), l.due ? D.hm(l.due) : '—', status(l)]; }), empty: 'Nenhuma saída no mês.' }
      ],
      fileName: 'ferramentas-' + month + '.pdf'
    });
  }

  /** Resumo do dia com os 4 serviços */
  function dayAll(state, day) {
    var events = App.activity.forDay(state, day).slice().reverse();
    var counts = App.activity.countByKind(events);
    var KINDS = App.activity.KINDS;
    var late = App.activity.lateItems(state, new Date());
    return App.report.table({
      title: 'Resumo do Dia', period: D.longDate(day), resp: state.settings.resp,
      summary: [
        { label: 'Movimentações', value: counts.all, tone: 'dark' },
        { label: 'Chaves', value: counts.keys }, { label: 'Ferramentas', value: counts.tools },
        { label: 'Marmitas', value: counts.meals }, { label: 'Horas extras', value: counts.overtime }
      ],
      sections: [
        { title: 'Movimentações do dia', columns: [{ title: 'Hora', w: 0.9 }, { title: 'Serviço', w: 1.5 }, { title: 'Tipo', w: 1.2 }, { title: 'Quem', w: 2.4 }, { title: 'Detalhe', w: 4.5 }],
          rows: events.map(function (e) {
            var type = e.type === 'in' ? { t: 'Devolução', tone: 'ok' } : e.type === 'out' ? (e.kind === 'keys' ? 'Retirada' : 'Saída') : 'Registro';
            return [e.timeKnown ? D.hm(e.at) : '—', KINDS[e.kind].label, type, { t: e.title, bold: true }, e.text];
          }), empty: 'Nenhuma movimentação neste dia.' },
        { title: 'Atrasados no momento da emissão', columns: [{ title: 'Serviço', w: 1.5 }, { title: 'Quem', w: 2.6 }, { title: 'Itens', w: 4.4 }, { title: 'Desde', w: 1.5 }],
          rows: late.map(function (it) { return [KINDS[it.kind].label, { t: it.m.name, bold: true }, { t: it.text, tone: 'late' }, D.when(it.m.createdAt)]; }),
          empty: 'Nada atrasado.' }
      ],
      fileName: 'resumo-do-dia-' + day + '.pdf'
    });
  }

  /** Pedidos de material do mês (requisições) */
  function requisitionsMonth(state, month) {
    var REQ = App.requisitions, list = REQ.inMonth(state.requisitions, month).sort(function (a, b) { return a.number - b.number; });
    var st = list.map(function (r) { return REQ.status(r, state.deliveries); });
    function count(s) { return st.filter(function (x) { return x === s; }).length; }
    return App.report.table({
      title: 'Pedidos de Material', period: periodLabel(month), resp: state.settings.resp,
      summary: [
        { label: 'Requisições no mês', value: list.length, tone: 'dark' },
        { label: 'Aguardando', value: count('pending') }, { label: 'Parciais', value: count('partial') }, { label: 'Recebidas', value: count('received') }
      ],
      sections: [{ title: 'Requisições', columns: [{ title: 'Nº', w: 0.8 }, { title: 'Data', w: 1.1 }, { title: 'Fornecedor / Para', w: 2.4 }, { title: 'Materiais', w: 5 }, { title: 'Status', w: 1.3 }],
        rows: list.map(function (r, i) {
          var s = st[i];
          return [{ t: String(r.number), bold: true }, D.dm(D.parseDay(r.day)), [r.supplier, r.purpose].filter(Boolean).join(' · ') || '—',
            r.items.map(REQ.itemText).join('; '), { t: REQ.STATUS[s], bold: true, tone: s === 'received' ? 'ok' : s === 'pending' ? 'late' : null }];
        }), empty: 'Nenhuma requisição no mês.' }],
      fileName: 'pedidos-de-material-' + month + '.pdf'
    });
  }

  /** Materiais recebidos no mês */
  function deliveriesMonth(state, month) {
    var REQ = App.requisitions, list = App.deliveries.inMonth(state.deliveries, month).sort(byDayThenTime);
    return App.report.table({
      title: 'Materiais Recebidos', period: periodLabel(month), resp: state.settings.resp,
      summary: [
        { label: 'Recebimentos no mês', value: list.length, tone: 'dark' },
        { label: 'Itens recebidos', value: list.reduce(function (a, d) { return a + d.items.length; }, 0) },
        { label: 'Ligados a requisições', value: list.filter(function (d) { return d.requisitionId; }).length }
      ],
      sections: [{ title: 'Recebimentos dia a dia', columns: [{ title: 'Dia', w: 1.2 }, { title: 'Fornecedor', w: 2 }, { title: 'Materiais', w: 4.6 }, { title: 'NF', w: 1 }, { title: 'Req.', w: 0.8 }, { title: 'Recebido por', w: 1.6 }],
        rows: list.map(function (d) {
          var req = d.requisitionId ? state.requisitions.filter(function (r) { return r.id === d.requisitionId; })[0] : null;
          return [dayLabel(d.day), { t: d.supplier || '—', bold: true }, d.items.map(REQ.itemText).join('; '), d.invoice || '—', req ? String(req.number) : '—', d.receivedBy || '—'];
        }), empty: 'Nenhum recebimento no mês.' }],
      fileName: 'materiais-recebidos-' + month + '.pdf'
    });
  }

  /** Diário de obra do mês */
  function diaryMonth(state, month) {
    var list = App.diary.inMonth(state.diary, month), days = {};
    list.forEach(function (x) { days[x.day] = true; });
    return App.report.table({
      title: 'Diário de Obra', period: periodLabel(month), resp: state.settings.resp,
      summary: [
        { label: 'Anotações no mês', value: list.length, tone: 'dark' },
        { label: 'Dias com anotação', value: Object.keys(days).length },
        { label: 'Importantes', value: list.filter(function (x) { return x.important; }).length }
      ],
      sections: [{ title: 'Anotações dia a dia', columns: [{ title: 'Dia', w: 1.2 }, { title: 'Hora', w: 0.8 }, { title: 'Tipo', w: 1.6 }, { title: 'Anotação', w: 7 }],
        rows: list.map(function (x) {
          return [dayLabel(x.day), x.time, { t: x.category + (x.important ? ' (!)' : ''), bold: x.important, tone: x.important ? 'late' : null }, x.text];
        }), empty: 'Nenhuma anotação no mês.' }],
      fileName: 'diario-de-obra-' + month + '.pdf'
    });
  }

  /** Faltas do mês: por funcionário (com as datas) e dia a dia */
  function absencesMonth(state, month) {
    var AB = App.absences, list = AB.inMonth(state.absences, month).sort(function (a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : a.name.localeCompare(b.name, 'pt-BR'); });
    var people = AB.byPerson(list), year = month.slice(0, 4);
    function n(t) { return list.filter(function (x) { return x.type === t; }).length; }
    return App.report.table({
      title: 'Relatório de Faltas', period: periodLabel(month), resp: state.settings.resp,
      summary: [
        { label: 'Faltas no mês', value: list.length, tone: 'dark' },
        { label: 'Funcionários', value: people.length },
        { label: 'Não justificadas', value: n('Falta'), tone: n('Falta') ? 'alert' : null },
        { label: 'Justificadas', value: n('Falta justificada') },
        { label: 'Atestados', value: n('Atestado médico') }
      ],
      sections: [
        { title: 'Faltas por funcionário', columns: [{ title: 'Funcionário', w: 2.6 }, { title: 'No mês', w: 0.9, align: 'right' }, { title: 'No ano', w: 0.9, align: 'right' }, { title: 'Datas', w: 5.2 }],
          rows: people.map(function (p) {
            return [{ t: p.name + (p.role ? ' (' + p.role + ')' : ''), bold: true }, { t: String(p.count), bold: true, tone: 'late' }, String(AB.countInYear(state.absences, p.name, year)),
              p.days.map(function (d) { return D.dm(D.parseDay(d.day)) + (d.type !== 'Falta' ? ' (' + d.type.toLowerCase() + ')' : ''); }).join(', ')];
          }), empty: 'Nenhuma falta no mês.' },
        { title: 'Faltas dia a dia', columns: [{ title: 'Dia', w: 1.3 }, { title: 'Funcionário', w: 3 }, { title: 'Tipo', w: 2 }, { title: 'Observação', w: 4 }],
          rows: list.map(function (x) {
            return [dayLabel(x.day), { t: x.name, bold: true }, { t: x.type, tone: x.type === 'Falta' ? 'late' : null }, { t: x.notes || '', tone: 'muted' }];
          }), empty: 'Nenhuma falta no mês.' }
      ],
      fileName: 'faltas-' + month + '.pdf'
    });
  }

  App.report.dayAll = dayAll;
  App.report.absencesMonth = absencesMonth;
  App.report.diaryMonth = diaryMonth;
  App.report.requisitionsMonth = requisitionsMonth;
  App.report.deliveriesMonth = deliveriesMonth;
  App.report.mealsMonth = mealsMonth;
  App.report.overtimeMonth = overtimeMonth;
  App.report.toolsMonth = toolsMonth;
})(window.App = window.App || {});
