/* =========================================================
   Planilha Excel da requisição, no modelo da empresa
   (js/report/requisition-template.js).

   App.report.requisitionXlsx(req) -> { bytes, name }
   req: { number, day, supplier, purpose, destination, items: [{ qty, unit, needBy, description }] }
   ========================================================= */
(function (App) {
  'use strict';
  var D = App.dates;

  var MIN_ITEM_ROWS = 5;                 // o modelo tem 5 linhas de itens
  var ROW = {                            // estilos de cada célula A..I (índices de styles.xml)
    r1: [17, 18, 18, 19, 23, 18, 18, 18, 24],
    r2: [20, 9, 9, 9, 21, 22, 9, 9, 10],
    r3: [8, 9, 9, 9, 9, 9, 9, 9, 10],
    r4: [1, 1, 2, 11, 9, 9, 9, 9, 10],
    firstItem: [25, 25, 25, 26, 15, 15, 15, 15, 16],
    item: [25, 25, 25, 27, 5, 5, 5, 5, 6],
    dest: [12, 12, 12, 12, 12, 12, 12, 12, 12],
    dest2: [13, 13, 13, 13, 13, 13, 13, 13, 13],
    blank: [7, 7, 7, 7, 7, 7, 7, 7, 7]
  };
  var COLS = 'ABCDEFGHI';
  var MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  }
  function longDay(day) { var d = D.parseDay(day); return d.getDate() + ' de ' + MONTHS[d.getMonth()] + ' de ' + d.getFullYear(); }

  /** Uma linha: values = { 'A': 'texto' | número } */
  function row(r, styles, values, height) {
    var cells = styles.map(function (s, i) {
      var ref = COLS[i] + r, v = values && values[COLS[i]];
      if (v === undefined || v === null || v === '') return '<c r="' + ref + '" s="' + s + '"/>';
      if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '" s="' + s + '"><v>' + v + '</v></c>';
      return '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
    }).join('');
    return '<row r="' + r + '" spans="1:9"' + (height ? ' ht="' + height + '" customHeight="1"' : '') + '>' + cells + '</row>';
  }

  function sheetXml(req, tpl) {
    var items = req.items || [];
    var count = Math.max(MIN_ITEM_ROWS, items.length);
    var rows = [], merges = ['A1:D1', 'E1:I1', 'A2:E2', 'F2:I2', 'A3:I3', 'D4:I4'];

    rows.push(row(1, ROW.r1, { E: 'REQUISIÇÃO Nº ' + req.number + ' DE MATERIAIS' }, 89.25));
    rows.push(row(2, ROW.r2, {
      A: 'INDICAÇÃO DE FORNECEDOR:' + (req.supplier ? ' ' + req.supplier : ''),
      F: 'MATERIAL PARA:' + (req.purpose ? ' ' + req.purpose : '')
    }, 39));
    rows.push(row(3, ROW.r3, { A: 'DATA SOLICITAÇÃO: ' + longDay(req.day) }, 39));
    rows.push(row(4, ROW.r4, { A: 'QTD', B: 'UND', C: 'DATA PARA ULTILIZAÇÃO', D: 'DESCRIÇÃO DO MATERIAL OU SERVIÇO' }, 45.75));
    for (var i = 0; i < count; i++) {
      var r = 5 + i, it = items[i];
      rows.push(row(r, i === 0 ? ROW.firstItem : ROW.item, it ? {
        A: Number(it.qty), B: String(it.unit || '').toUpperCase(), C: it.needBy ? D.dmy(D.parseDay(it.needBy)) : '', D: it.description
      } : null, 36));
      merges.push('D' + r + ':I' + r);
    }
    var dest = 5 + count;
    rows.push(row(dest, ROW.dest, { A: 'OBRA DESTINO: ' + (req.destination || '') }, 20.1));
    rows.push(row(dest + 1, ROW.dest2));
    rows.push(row(dest + 2, ROW.blank, null, 15.75));
    rows.push(row(dest + 3, ROW.blank));
    merges.push('A' + dest + ':I' + (dest + 1), 'A' + (dest + 2) + ':I' + (dest + 3));

    var last = dest + 3;
    return {
      xml: tpl.sheetHead.replace('{{LAST}}', last) + '<sheetData>' + rows.join('') + '</sheetData>' +
        '<mergeCells count="' + merges.length + '">' + merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' +
        tpl.sheetTail,
      printLast: dest + 1
    };
  }

  function requisitionXlsx(req) {
    var T = App.requisitionTemplate, t = T.text;
    var sheetName = ('requisição ' + req.number).replace(/[\\\/\?\*\[\]:']/g, '').slice(0, 31);
    var sheet = sheetXml(req, t);
    var b64 = T.base64['xl/printerSettings/printerSettings1.bin'], bin = atob(b64), printer = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) printer[i] = bin.charCodeAt(i);
    var files = [
      { name: '[Content_Types].xml', data: t['[Content_Types].xml'] },
      { name: '_rels/.rels', data: t['_rels/.rels'] },
      { name: 'docProps/app.xml', data: t['docProps/app.xml'].split('{{SHEET}}').join(esc(sheetName)) },
      { name: 'docProps/core.xml', data: t['docProps/core.xml'] },
      { name: 'xl/workbook.xml', data: t['xl/workbook.xml'].split('{{SHEET}}').join(esc(sheetName)).replace('{{PRINT_LAST}}', sheet.printLast) },
      { name: 'xl/_rels/workbook.xml.rels', data: t['xl/_rels/workbook.xml.rels'] },
      { name: 'xl/styles.xml', data: t['xl/styles.xml'] },
      { name: 'xl/theme/theme1.xml', data: t['xl/theme/theme1.xml'] },
      { name: 'xl/sharedStrings.xml', data: t['xl/sharedStrings.xml'] },
      { name: 'xl/worksheets/sheet1.xml', data: sheet.xml },
      { name: 'xl/worksheets/_rels/sheet1.xml.rels', data: t['xl/worksheets/_rels/sheet1.xml.rels'] },
      { name: 'xl/printerSettings/printerSettings1.bin', data: printer }
    ];
    return { bytes: App.zip(files), name: 'Requisicao-' + req.number + '.xlsx' };
  }

  App.report = App.report || {};
  App.report.requisitionXlsx = requisitionXlsx;
  App.report.XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
})(window.App = window.App || {});
