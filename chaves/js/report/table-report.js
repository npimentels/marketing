/* =========================================================
   Gerador genérico de relatório em PDF (A4) com o visual do app:
   cabeçalho, quadros de resumo, seções com tabelas e assinatura.

   App.report.table({
     title, period, resp?,
     summary: [{ label, value, tone?: 'dark'|'alert' }],
     sections: [{ title, columns: [{ title, w }], rows: [[cell]], empty? }],
     fileName
   }) -> { bytes, name }
   cell: texto ou { t, bold?, tone?: 'muted'|'late'|'ok' }
   ========================================================= */
(function (App) {
  'use strict';
  var D = App.dates;

  var DARK = [0.09, 0.314, 0.235], GREEN_ACCENT = [0.176, 0.667, 0.408], RED = [0.878, 0.325, 0.239], GREEN = [0.18, 0.604, 0.42];
  var MUTED = 0.4, M = 40, FS = 8.5, LH = 11, PAD = 5;
  var TONES = { muted: MUTED, late: RED, ok: GREEN };

  function table(spec) {
    var pdf = new App.MiniPDF(), now = new Date(), place = App.store.state.settings.place;
    var W = pdf.w - 2 * M, PH = pdf.h, bottom = PH - 50, y = 0;

    function newPage(first) {
      pdf.addPage();
      y = M;
      if (!first) { pdf.text(M, y + 10, spec.title + ' — ' + spec.period, { size: 9, color: MUTED }); y += 26; return; }
      pdf.rect(M, y, W, 4, { fill: DARK });
      pdf.rect(M, y, 60, 4, { fill: GREEN_ACCENT });
      y += 26;
      pdf.text(M, y, spec.title, { size: 18, bold: true, color: DARK });
      y += 18;
      if (place) { pdf.text(M, y, place, { size: 11 }); y += 15; }
      pdf.text(M, y, spec.period, { size: 11, bold: true });
      pdf.text(M + W, y, 'Gerado em ' + D.dmyhm(now), { size: 9, align: 'right', color: MUTED });
      y += 10;
      if (spec.resp) { pdf.text(M, y + 10, 'Responsável: ' + spec.resp, { size: 10 }); y += 14; }
      y += 12;
    }
    function ensure(space) { if (y + space > bottom) newPage(false); }

    function summary() {
      var items = spec.summary || [];
      if (!items.length) return;
      var gap = 8, bw = (W - gap * (items.length - 1)) / items.length, bh = 46;
      items.forEach(function (it, i) {
        var x = M + i * (bw + gap), dark = it.tone === 'dark', alert = it.tone === 'alert';
        if (dark) pdf.rect(x, y, bw, bh, { fill: DARK });
        else pdf.rect(x, y, bw, bh, { stroke: alert ? RED : 0.8, width: 0.8 });
        pdf.text(x + bw / 2, y + 24, String(it.value), { size: 17, bold: true, align: 'center', color: dark ? 1 : alert ? RED : 0, maxWidth: bw - 6 });
        pdf.text(x + bw / 2, y + 38, it.label, { size: 7.5, align: 'center', color: dark ? 1 : 0.3, maxWidth: bw - 6 });
      });
      y += bh + 24;
    }

    function section(sec) {
      ensure(60);
      pdf.text(M, y, sec.title, { size: 11, bold: true });
      y += 10;
      var totalW = sec.columns.reduce(function (a, c) { return a + c.w; }, 0);
      var cols = sec.columns.map(function (c) { return { title: c.title, w: W * c.w / totalW, align: c.align }; });
      function head() {
        pdf.rect(M, y, W, 18, { fill: DARK });
        var x = M;
        cols.forEach(function (c) { pdf.text(c.align === 'right' ? x + c.w - PAD : x + PAD, y + 12, c.title, { size: 8, bold: true, color: 1, align: c.align }); x += c.w; });
        y += 18;
      }
      if (!sec.rows.length) {
        pdf.rect(M, y, W, 24, { stroke: 0.6, width: 0.5 });
        pdf.text(M + W / 2, y + 15, sec.empty || 'Nenhum registro.', { size: 9, align: 'center', color: MUTED });
        y += 24 + 22;
        return;
      }
      head();
      sec.rows.forEach(function (row, idx) {
        var cells = row.map(function (cell, ci) {
          var c = typeof cell === 'object' && cell !== null ? cell : { t: String(cell == null ? '' : cell) };
          return pdf.wrap(c.t, FS, !!c.bold, cols[ci].w - 2 * PAD).map(function (t) { return { t: t, bold: c.bold, tone: c.tone }; });
        });
        var lines = Math.max.apply(null, cells.map(function (c) { return c.length || 1; }));
        var rh = lines * LH + 2 * PAD;
        if (y + rh > bottom) { newPage(false); head(); }
        if (idx % 2 === 1) pdf.rect(M, y, W, rh, { fill: 0.955 });
        var x = M;
        cells.forEach(function (lns, ci) {
          lns.forEach(function (ln, li) {
            var right = cols[ci].align === 'right';
            pdf.text(right ? x + cols[ci].w - PAD : x + PAD, y + PAD + 8 + li * LH, ln.t, {
              size: FS, bold: !!ln.bold, color: ln.tone ? TONES[ln.tone] : 0, align: right ? 'right' : null, maxWidth: cols[ci].w - 2 * PAD
            });
          });
          x += cols[ci].w;
        });
        y += rh;
        pdf.line(M, y, M + W, y, { width: 0.3, color: 0.75 });
      });
      y += 22;
    }

    newPage(true);
    summary();
    (spec.sections || []).forEach(section);

    ensure(70);
    y = Math.max(y + 30, bottom - 40);
    pdf.line(M, y, M + 220, y, { width: 0.6 });
    pdf.text(M, y + 12, spec.resp || 'Responsável', { size: 8.5, color: 0.35 });
    pdf.line(M + W - 220, y, M + W, y, { width: 0.6 });
    pdf.text(M + W - 220, y + 12, 'Assinatura', { size: 8.5, color: 0.35 });

    var total = pdf.pages.length;
    for (var i = 0; i < total; i++) {
      pdf.setPage(i);
      pdf.line(M, PH - 32, M + W, PH - 32, { width: 0.3, color: 0.6 });
      pdf.text(M, PH - 20, 'Controle de Almoxarifado' + (place ? ' — ' + place : ''), { size: 7.5, color: MUTED, maxWidth: W - 80 });
      pdf.text(M + W, PH - 20, 'Página ' + (i + 1) + ' de ' + total, { size: 7.5, color: MUTED, align: 'right' });
    }
    return { bytes: pdf.output({ title: spec.title + ' ' + spec.period }), name: spec.fileName };
  }

  App.report = App.report || {};
  App.report.table = table;
})(window.App = window.App || {});
