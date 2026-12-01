/* Componentes visuais reutilizados pelas telas e folhas */
(function (App) {
  'use strict';
  var h = App.dom.h, icon = App.dom.icon, D = App.dates, domain = App.domain;

  /** Cabeçalho: sobrelinha, título com palavra em destaque (laranja), ação e voltar opcional */
  function header(eyebrow, title, highlight, action, onBack) {
    return h('header', { class: 'app-header' }, [
      h('div', { class: 'app-header__lead' }, [
        onBack ? h('button', { class: 'icon-btn icon-btn--soft app-header__back', type: 'button', 'aria-label': 'Voltar', onclick: onBack }, [icon('chevronLeft')]) : null,
        h('div', { class: 'app-header__text' }, [
          h('div', { class: 'app-header__eyebrow', text: eyebrow }),
          h('h1', { class: 'app-header__title' }, [title + ' ', highlight ? h('em', { text: highlight }) : null])
        ])
      ]),
      action ? h('div', { class: 'app-header__action' }, [action]) : null
    ]);
  }

  // ---------- Calendário do mês (cartão azul) ----------
  var WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  function shiftMonth(month, n) {
    var d = new Date(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1);
    return d.getFullYear() + '-' + D.pad(d.getMonth() + 1);
  }

  /**
   * planner({ month, day, marks: { 'AAAA-MM-DD': true }, onDay(day), onMonth(month), actions: [nós] })
   * Faixa com os dias do mês (até hoje), mês anterior/próximo e botões de ação.
   */
  function planner(o) {
    var today = D.today(), month = o.month, marks = o.marks || {};
    var strip = h('div', { class: 'day-strip no-scrollbar' });
    var first = new Date(+month.slice(0, 4), +month.slice(5, 7) - 1, 1), activeEl = null;
    for (var d = new Date(first); d.getMonth() === first.getMonth(); d.setDate(d.getDate() + 1)) {
      var key = D.dayKey(d);
      if (key > today) break;
      var btn = h('button', {
        class: 'day' + (key === o.day ? ' is-active' : '') + (marks[key] ? ' has-items' : ''), type: 'button',
        'aria-label': D.longDate(key), 'aria-pressed': key === o.day ? 'true' : 'false',
        onclick: (function (k) { return function () { App.ui.vibrate(6); o.onDay(k); }; })(key)
      }, [WEEKDAYS[d.getDay()], h('span', { class: 'day__num', text: String(d.getDate()) }), h('span', { class: 'day__dot' })]);
      if (key === o.day) activeEl = btn;
      strip.appendChild(btn);
    }
    requestAnimationFrame(function () {
      var target = activeEl || strip.lastChild;
      if (target) strip.scrollLeft = target.offsetLeft - strip.clientWidth / 2 + target.offsetWidth / 2;
    });
    var isCurrent = month >= today.slice(0, 7);
    return h('section', { class: 'planner' }, [
      h('div', { class: 'planner__month' }, [
        iconButton('chevronLeft', 'Mês anterior', function () { o.onMonth(shiftMonth(month, -1)); }, 'on-dark'),
        h('span', { class: 'planner__month-label', text: D.monthLabel(+month.slice(0, 4), +month.slice(5, 7) - 1) }),
        h('button', { class: 'icon-btn icon-btn--on-dark', type: 'button', 'aria-label': 'Próximo mês', disabled: isCurrent,
          onclick: function () { o.onMonth(shiftMonth(month, 1)); } }, [icon('chevronRight')])
      ]),
      strip,
      o.actions && o.actions.length ? h('div', { class: 'btn-row' }, o.actions) : null
    ]);
  }

  /** Campo numérico com − e + grandes. onChange(valor) */
  function stepper(value, opts) {
    opts = opts || {};
    var min = opts.min == null ? 0 : opts.min, step = opts.step || 1;
    var input = h('input', { class: 'stepper__value', type: 'number', inputmode: 'numeric', min: String(min), value: String(value), 'aria-label': opts.label || 'Quantidade' });
    function set(v) {
      v = Math.max(min, isNaN(v) ? min : v);
      input.value = String(v);
      if (opts.onChange) opts.onChange(v);
    }
    input.addEventListener('input', function () { if (opts.onChange) opts.onChange(Math.max(min, parseInt(input.value, 10) || 0)); });
    function btn(name, delta, label) {
      return h('button', { class: 'stepper__btn', type: 'button', 'aria-label': label, onclick: function () {
        App.ui.vibrate(6); set((parseInt(input.value, 10) || 0) + delta);
      } }, [icon(name)]);
    }
    var el = h('div', { class: 'stepper' }, [btn('minus', -step, 'Diminuir'), input, btn('plus', step, 'Aumentar')]);
    el.input = input;
    return el;
  }

  /** Ranking com barras proporcionais: [{ label, value, display, sub }] */
  function barList(items, onClick) {
    var max = items.reduce(function (a, x) { return Math.max(a, x.value); }, 0) || 1;
    return h('div', { class: 'card card--flush' }, [h('div', { class: 'bar-list' }, items.map(function (it) {
      var fill = h('span', { class: 'bar-list__fill' });
      requestAnimationFrame(function () { requestAnimationFrame(function () { fill.style.transform = 'scaleX(' + (it.value / max) + ')'; }); });
      return h(onClick ? 'button' : 'div', { class: 'bar-list__row', type: onClick ? 'button' : null, onclick: onClick ? function () { onClick(it); } : null }, [
        h('div', { class: 'bar-list__top' }, [
          h('span', { class: 'bar-list__label', text: it.label }),
          h('strong', { class: 'bar-list__value', text: it.display })
        ]),
        h('span', { class: 'bar-list__track' }, [fill]),
        it.sub ? h('span', { class: 'bar-list__sub', text: it.sub }) : null
      ]);
    }))]);
  }

  /** Sugestões em chips (nomes, empresas, marcas…) */
  function suggestions(values, onPick, current) {
    var box = h('div', { class: 'suggestions' });
    function render(filter) {
      App.dom.clear(box);
      var q = domain.norm(filter || '');
      var list = values.filter(function (v) {
        var label = typeof v === 'string' ? v : v.value, n = domain.norm(label);
        return q ? n.indexOf(q) >= 0 && n !== q : true;
      }).slice(0, 6);
      box.classList.toggle('is-hidden', !list.length);
      list.forEach(function (v) {
        var label = typeof v === 'string' ? v : v.value;
        box.appendChild(chip(label + (v.extra ? ' · ' + v.extra : ''), { small: true, onClick: function () { onPick(v); } }));
      });
    }
    render(current);
    box.update = render;
    return box;
  }

  function iconButton(name, label, onClick, variant) {
    return h('button', { class: 'icon-btn icon-btn--' + (variant || 'soft'), type: 'button', 'aria-label': label, onclick: onClick }, [icon(name)]);
  }

  function stat(value, label, variant, animKey, fromZero) {
    var valueEl = h('span', { class: 'stat__value' });
    if (animKey) App.motion.count(valueEl, animKey, value, fromZero); else valueEl.textContent = String(value);
    return h('div', { class: 'stat' + (variant ? ' stat--' + variant : '') }, [valueEl, h('span', { class: 'stat__label', text: label })]);
  }

  function chip(label, opts) {
    opts = opts || {};
    return h('button', {
      class: 'chip' + (opts.small ? ' chip--sm' : '') + (opts.accent ? ' chip--accent' : '') + (opts.active ? ' is-active' : '') + (opts.extraClass ? ' ' + opts.extraClass : ''),
      type: 'button', 'aria-pressed': opts.active ? 'true' : 'false', onclick: opts.onClick
    }, [opts.dot ? h('span', { class: 'chip__dot' }) : null, label]);
  }

  /**
   * Controle segmentado com indicador que desliza.
   * items: [{ id, label, count?, countLate? }] · onChange(id) é chamado já com a UI atualizada.
   */
  function segmented(items, activeId, onChange, opts) {
    opts = opts || {};
    var indicator = h('span', { class: 'segmented__indicator', 'aria-hidden': 'true' });
    var idx = Math.max(0, items.map(function (i) { return i.id; }).indexOf(activeId));
    var buttons = items.map(function (it, i) {
      return h('button', {
        class: 'segmented__btn' + (i === idx ? ' is-active' : ''), type: 'button', role: 'tab',
        'aria-selected': i === idx ? 'true' : 'false',
        onclick: function () {
          if (i === idx) return;
          idx = i;
          buttons.forEach(function (b, j) { b.classList.toggle('is-active', j === i); b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
          place(true);
          App.ui.vibrate(6);
          onChange(it.id);
        }
      }, [
        h('span', { class: 'segmented__label', text: it.label }),
        it.count != null ? h('span', { class: 'segmented__count' + (it.countLate && it.count ? ' segmented__count--late' : ''), text: String(it.count) }) : null
      ]);
    });
    var el = h('div', { class: 'segmented' + (opts.dark ? ' segmented--dark' : '') + (opts.compact ? ' segmented--compact' : ''), role: 'tablist' }, [indicator].concat(buttons));

    function place(animate) {
      var b = buttons[idx];
      if (!b || !b.offsetWidth) return;
      if (!animate) indicator.style.transition = 'none';
      indicator.style.width = b.offsetWidth + 'px';
      indicator.style.transform = 'translateX(' + b.offsetLeft + 'px)';
      if (!animate) { void indicator.offsetWidth; indicator.style.transition = ''; }
    }
    el.__place = place;
    requestAnimationFrame(function () { place(false); });
    return el;
  }

  function sectionHead(title, right) {
    return h('div', { class: 'section-head' }, [
      h('h2', { class: 'section-head__title', text: title }),
      typeof right === 'string' ? h('span', { class: 'section-head__hint', text: right }) : right || null
    ]);
  }

  function avatar(m, size) {
    var st = domain.status(m);
    var variant = st === 'atrasada' ? ' avatar--late' : st === 'devolvida' ? ' avatar--done' : '';
    return h('span', { class: 'avatar' + variant + (size === 'lg' ? ' avatar--lg' : ''), 'aria-hidden': 'true', text: domain.initials(m.name) });
  }

  /** Texto curto do status: "há 2h15", "desde ontem", "devolvida 11:40" */
  function statusText(m, now) {
    var st = domain.status(m, now);
    if (st === 'devolvida') return 'Devolvida ' + D.when(domain.lastReturnAt(m));
    if (st === 'em_uso') { var t = D.elapsed(m.createdAt, now); return t === 'agora' ? 'Em uso agora' : 'Em uso há ' + t; }
    var days = D.daysBetween(D.dayKey(m.createdAt), D.dayKey(now || new Date()));
    return days === 0 ? 'Atrasada' : days === 1 ? 'Atrasada desde ontem' : 'Atrasada há ' + days + ' dias';
  }

  function statusBadge(m, now) {
    var st = domain.status(m, now);
    var cls = st === 'devolvida' ? 'badge--ok' : st === 'atrasada' ? 'badge--late' : 'badge--use is-pulsing';
    var text = st === 'devolvida' ? 'Devolvida' : st === 'atrasada' ? 'Atrasada' : D.elapsed(m.createdAt, now);
    return h('span', { class: 'badge ' + cls, text: text });
  }

  function keyTags(m, opts) {
    opts = opts || {};
    var late = domain.status(m) === 'atrasada';
    return h('div', { class: 'key-tags' }, m.keys.map(function (k) {
      var cls = 'key-tag' + (m.returned[k] ? ' key-tag--returned' : late ? ' key-tag--late' : '');
      return h('span', { class: cls, text: k, 'aria-label': 'Chave ' + k + (m.returned[k] ? ' devolvida' : '') });
    }));
  }

  /** Cartão "pessoa + chaves" — o principal da tela Início */
  function movementCard(m, opts) {
    var now = opts.now || new Date();
    var st = domain.status(m, now);
    var open = domain.openKeys(m).length;
    var meta = st === 'devolvida'
      ? ['Retirou ', h('strong', { text: D.when(m.createdAt) }), ' · devolveu ', h('strong', { text: D.when(domain.lastReturnAt(m)) })]
      : ['Retirou ', h('strong', { text: D.when(m.createdAt) })].concat(domain.isPartial(m) ? [' · ' + (m.keys.length - open) + '/' + m.keys.length + ' devolvidas'] : []);

    var card = h('article', {
      class: 'mov-card' + (st === 'atrasada' ? ' is-late' : '') + (st === 'devolvida' ? ' is-done' : ''),
      role: 'button', tabindex: '0', 'data-flip': 'mov-' + m.id,
      'aria-label': m.name + ' está com as chaves ' + domain.openKeys(m).join(', ') + '. ' + statusText(m, now),
      onclick: function () { opts.onOpen(m); },
      onkeydown: function (e) { if (e.key === 'Enter') opts.onOpen(m); }
    }, [
      h('div', { class: 'mov-card__head' }, [
        avatar(m),
        h('div', { class: 'mov-card__who' }, [
          h('div', { class: 'mov-card__name', text: m.name }),
          h('div', { class: 'mov-card__role', text: m.role || (m.keys.length + (m.keys.length === 1 ? ' chave' : ' chaves')) })
        ]),
        statusBadge(m, now)
      ]),
      h('div', { class: 'mov-card__label', text: st === 'devolvida' ? 'Chaves devolvidas' : 'Está com ' + (open === 1 ? 'a chave' : 'as chaves') }),
      keyTags(m),
      m.notes ? h('p', { class: 'mov-card__note', text: m.notes }) : null,
      h('div', { class: 'mov-card__foot' }, [
        h('div', { class: 'mov-card__meta' }, [icon('clock'), h('span', null, meta)]),
        st !== 'devolvida' && opts.onReturn ? h('button', {
          class: 'btn btn--accent btn--sm', type: 'button',
          text: open > 1 ? 'Devolver ' + open : 'Devolver',
          onclick: function (e) { e.stopPropagation(); opts.onReturn(m, card); }
        }) : null
      ])
    ]);
    return card;
  }

  /** Linha "chave -> pessoa" (visão por chave) */
  function keyRow(key, m, now, onClick) {
    var st = domain.status(m, now);
    var returnedAt = m.returned[key];
    var side = returnedAt ? ['Devolvida', D.when(returnedAt)]
      : st === 'atrasada' ? ['Atrasada', D.when(m.createdAt)]
      : D.elapsed(m.createdAt, now) === 'agora' ? ['Retirada', 'agora'] : ['Há', D.elapsed(m.createdAt, now)];
    return h('button', {
      class: 'key-row' + (st === 'atrasada' && !returnedAt ? ' is-late' : ''), type: 'button', 'data-flip': 'row-' + key,
      'aria-label': 'Chave ' + key + ' com ' + m.name, onclick: onClick
    }, [
      h('span', { class: 'key-row__num', text: key }),
      h('div', { class: 'key-row__main' }, [
        h('div', { class: 'key-row__name', text: m.name }),
        h('div', { class: 'key-row__sub', text: (m.role ? m.role + ' · ' : '') + 'retirou ' + D.when(m.createdAt) })
      ]),
      h('div', { class: 'key-row__side' }, [side[0], h('strong', { text: side[1] })])
    ]);
  }

  /** Quadradinho de chave. state: free | use | late | selected | busy | returned */
  function keyTile(key, state, caption, onClick) {
    return h('button', {
      class: 'key-tile' + (state && state !== 'free' ? ' is-' + state : ''), type: 'button',
      'data-flip': 'tile-' + key, 'data-flip-state': state || 'free',
      'aria-label': 'Chave ' + key + (caption ? ', ' + caption : ''), onclick: onClick
    }, [
      h('span', { class: 'key-tile__num', text: key }),
      h('span', { class: 'key-tile__who', text: caption || ' ' })
    ]);
  }

  function emptyState(o) {
    return h('div', { class: 'empty' }, [
      h('div', { class: 'empty__icon' }, [icon(o.icon || 'inbox')]),
      h('div', { class: 'empty__title', text: o.title }),
      o.text ? h('p', { class: 'empty__text', text: o.text }) : null,
      o.action ? h('button', { class: 'btn btn--accent btn--sm', text: o.action.label, onclick: o.action.run }) : null
    ]);
  }

  function field(label, control, hint) {
    return h('label', { class: 'field' }, [
      h('span', { class: 'field__label', text: label }),
      control,
      hint ? h('span', { class: 'field__hint', text: hint }) : null
    ]);
  }

  /** Título de etapa numerada: (1) Quem está pegando ............ extra */
  function stepTitle(num, label, extra) {
    return h('div', { class: 'step-title' }, [
      h('span', { class: 'step-title__label' }, [h('span', { class: 'step-title__num', text: String(num) }), label]),
      extra || null
    ]);
  }

  // ---------- Painel / histórico ----------

  /** Abre o detalhe certo de um evento da linha do tempo */
  function openEvent(ev) {
    var r = ev.ref;
    if (r.coll === 'movs') App.sheets.movement(r.id);
    else if (r.coll === 'loans') App.sheets.loanDetail(r.id);
    else if (r.coll === 'meals') App.sheets.meal({ id: r.id });
    else if (r.coll === 'overtime') App.sheets.overtime({ id: r.id });
    else if (r.coll === 'requisitions') App.sheets.requisitionDetail(r.id);
    else if (r.coll === 'deliveries') App.sheets.delivery({ id: r.id });
    else if (r.coll === 'diary') App.sheets.diary({ id: r.id });
    else if (r.coll === 'absences') App.sheets.absence({ id: r.id });
  }

  /** Linha do tempo de movimentações (todos os serviços) */
  function feed(events) {
    var KINDS = App.activity.KINDS;
    return h('div', { class: 'feed' }, events.map(function (ev) {
      var tag = ev.type === 'in' ? 'Devolução' : ev.type === 'out' ? (ev.kind === 'keys' ? 'Retirada' : 'Saída') : ev.kind === 'requisitions' ? 'Pedido de material' : ev.kind === 'deliveries' ? 'Material recebido' : ev.kind === 'diary' ? 'Diário · ' + ev.category : ev.kind === 'absences' ? 'Falta' : KINDS[ev.kind].label;
      return h('button', {
        class: 'feed-item feed-item--' + ev.kind + (ev.type === 'in' ? ' is-in' : ''), type: 'button', 'data-flip': 'ev-' + ev.id,
        onclick: function () { openEvent(ev); }
      }, [
        h('span', { class: 'feed-item__icon' }, [icon(KINDS[ev.kind].icon), ev.type === 'in' ? h('span', { class: 'feed-item__check' }, [icon('check')]) : null]),
        h('div', { class: 'feed-item__main' }, [
          h('div', { class: 'feed-item__top' }, [
            h('span', { class: 'feed-item__tag', text: tag }),
            ev.late && ev.type === 'out' ? h('span', { class: 'badge badge--late', text: 'Atrasada' }) : null
          ]),
          h('div', { class: 'feed-item__title', text: ev.title }),
          h('div', { class: 'feed-item__text', text: ev.text })
        ]),
        h('span', { class: 'feed-item__time', text: ev.timeKnown ? D.hm(ev.at) : '' })
      ]);
    }));
  }

  /** Cartão de serviço do Início (com atalho "+") */
  function serviceTile(o) {
    return h('div', { class: 'service-tile service-tile--' + o.variant + (o.wide ? ' service-tile--wide' : '') }, [
      h('button', { class: 'service-tile__main', type: 'button', onclick: o.onOpen, 'aria-label': 'Abrir ' + o.title }, [
        h('span', { class: 'service-tile__icon' }, [icon(o.icon)]),
        h('span', { class: 'service-tile__title', text: o.title }),
        h('span', { class: 'service-tile__value', text: o.value }),
        h('span', { class: 'service-tile__sub' + (o.alert ? ' is-late' : ''), text: o.alert || o.sub })
      ]),
      h('button', { class: 'service-tile__add', type: 'button', 'aria-label': 'Registrar em ' + o.title, onclick: o.onAdd }, [icon('plus')])
    ]);
  }

  /** Cartão de relatório PDF: título, período, número e botões */
  function reportCard(o) {
    return h('section', { class: 'report-card' }, [
      h('div', { class: 'report-card__head' }, [
        h('span', { class: 'report-card__icon' }, [icon(o.icon)]),
        h('div', { class: 'grow' }, [h('div', { class: 'report-card__title', text: o.title }), h('div', { class: 'report-card__period', text: o.period })]),
        h('div', { class: 'report-card__stat' }, [h('strong', { text: o.stat }), h('small', { text: o.statLabel })])
      ]),
      o.extra || null,
      h('div', { class: 'btn-row' }, [
        h('button', { class: 'btn btn--accent btn--sm', type: 'button', onclick: function () { var r = o.build(); App.platform.saveFile(r.bytes, r.name, 'application/pdf'); } }, [icon('download'), 'Baixar']),
        h('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: function () { var r = o.build(); App.platform.shareFile(r.bytes, r.name, 'application/pdf', o.title); } }, [icon('share'), 'Compartilhar'])
      ])
    ]);
  }

  /** Aviso para exportar backup (dados ficam só no celular). null se o backup é recente. */
  function backupNotice(settings) {
    var last = settings.lastBackupAt;
    var days = last ? D.daysBetween(D.dayKey(last), D.today()) : null;
    if (last && days < 7) return null;
    return h('div', { class: 'notice' }, [
      h('span', { class: 'notice__icon' }, [icon('shield')]),
      h('div', { class: 'notice__text' }, [
        h('strong', { text: 'Faça um backup' }),
        h('span', { text: last ? 'Último há ' + days + ' dias. Os dados ficam só neste celular.' : 'Os dados ficam só neste celular.' })
      ]),
      h('button', { class: 'btn btn--accent btn--sm', type: 'button', text: 'Exportar', onclick: function () { App.actions.exportBackup(); } })
    ]);
  }

  App.ui.c = {
    header: header, iconButton: iconButton, stat: stat, chip: chip, segmented: segmented, sectionHead: sectionHead,
    avatar: avatar, statusText: statusText, statusBadge: statusBadge, keyTags: keyTags, movementCard: movementCard,
    keyRow: keyRow, keyTile: keyTile, emptyState: emptyState, field: field, stepTitle: stepTitle,
    planner: planner, stepper: stepper, barList: barList, suggestions: suggestions,
    feed: feed, openEvent: openEvent, serviceTile: serviceTile, reportCard: reportCard, backupNotice: backupNotice
  };
})(window.App = window.App || {});
