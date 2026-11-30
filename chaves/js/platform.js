/* Salvar / compartilhar arquivos: usa a ponte nativa do APK (window.AndroidApp)
   quando existe, senão as APIs do navegador. */
(function (App) {
  'use strict';
  var native = window.AndroidApp || null;

  function toBase64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  function download(bytes, name, mime) {
    var url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    var a = App.dom.h('a', { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }

  /** Salva um arquivo (no Android abre o seletor "Salvar em…") */
  function saveFile(bytes, name, mime) {
    if (native) native.saveFile(toBase64(bytes), name, mime);
    else { download(bytes, name, mime); App.ui.toast('Arquivo baixado', { tone: 'ok' }); }
  }

  /** Abre o menu de compartilhamento (WhatsApp, e-mail…) */
  function shareFile(bytes, name, mime, title) {
    if (native) { native.shareFile(toBase64(bytes), name, mime); return; }
    var file = null;
    try { file = new File([bytes], name, { type: mime }); } catch (e) { /* navegador antigo */ }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: title }).catch(function () {});
    } else {
      download(bytes, name, mime);
      App.ui.toast('Compartilhamento indisponível — arquivo baixado');
    }
  }

  function textToBytes(text) { return new TextEncoder().encode(text); }

  /** Pergunta se quer baixar ou compartilhar um PDF. build() -> { bytes, name } */
  function pdfActions(title, build) {
    var h = App.dom.h, icon = App.dom.icon;
    function option(ic, label, text, run) {
      return h('button', { class: 'action-item', type: 'button', onclick: function () { sheet.close(); run(build()); } }, [
        h('span', { class: 'action-item__icon' }, [icon(ic)]),
        h('div', null, [h('div', { class: 'action-item__title', text: label }), h('div', { class: 'action-item__text', text: text })])
      ]);
    }
    var sheet = App.ui.openSheet({ title: title, body: [h('div', { class: 'action-list' }, [
      option('download', 'Baixar PDF', 'Salvar no celular', function (r) { saveFile(r.bytes, r.name, 'application/pdf'); }),
      option('share', 'Compartilhar', 'WhatsApp, e-mail, Drive…', function (r) { shareFile(r.bytes, r.name, 'application/pdf', title); })
    ])] });
  }

  App.platform = { isNative: !!native, saveFile: saveFile, shareFile: shareFile, textToBytes: textToBytes, pdfActions: pdfActions };
})(window.App = window.App || {});
