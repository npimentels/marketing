#!/usr/bin/env python3
"""
Converte o modelo de requisição (.xlsx) em js/report/requisition-template.js.

O app monta a planilha de cada requisição a partir dessas partes, sem precisar
de internet nem de bibliotecas. Uso:
    python3 templates/gerar-modelo-requisicao.py templates/modelo-requisicao.xlsx

Remove dados pessoais do arquivo original (autor, caminho de pasta) e acrescenta
3 estilos de célula (itens centralizados e descrição com quebra de linha).
"""
import base64, json, re, sys, zipfile, os

src = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'report', 'requisition-template.js')
z = zipfile.ZipFile(src)
read = lambda n: z.read(n).decode('utf-8')

parts = {}
for name in ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/theme/theme1.xml', 'xl/worksheets/_rels/sheet1.xml.rels']:
    parts[name] = read(name)

# metadados sem nomes de pessoas
parts['docProps/core.xml'] = re.sub(r'<dc:creator>.*?</dc:creator>', '<dc:creator>Controle de Almoxarifado</dc:creator>', read('docProps/core.xml'))
parts['docProps/core.xml'] = re.sub(r'<cp:lastModifiedBy>.*?</cp:lastModifiedBy>', '<cp:lastModifiedBy>Controle de Almoxarifado</cp:lastModifiedBy>', parts['docProps/core.xml'])
parts['docProps/core.xml'] = re.sub(r'<cp:lastPrinted>.*?</cp:lastPrinted>', '', parts['docProps/core.xml'])
parts['docProps/app.xml'] = read('docProps/app.xml').replace('requisição 188', '{{SHEET}}')

# workbook: sem caminho de pasta do computador de origem; nome da aba e área de impressão variáveis
wb = re.sub(r'<mc:AlternateContent.*?</mc:AlternateContent>', '', read('xl/workbook.xml'))
wb = wb.replace("name=\"requisição 188\"", 'name="{{SHEET}}"')
wb = re.sub(r"'requisição 188'!\$A\$1:\$I\$\d+", "'{{SHEET}}'!$A$1:$I${{PRINT_LAST}}", wb)
parts['xl/workbook.xml'] = wb

# estilos extras: 25 = item centralizado (borda 13), 26/27 = descrição com quebra de linha (bordas 15/18)
st = read('xl/styles.xml')
extra = ('<xf numFmtId="0" fontId="0" fillId="0" borderId="13" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" /></xf>'
         '<xf numFmtId="0" fontId="0" fillId="0" borderId="15" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1" /></xf>'
         '<xf numFmtId="0" fontId="0" fillId="0" borderId="18" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1" /></xf>')
# fonte 7 = Arial 13 (itens legíveis na impressão, no mesmo estilo dos títulos do modelo)
st = st.replace('<fonts count="7"', '<fonts count="8"').replace('</fonts>', '<font><sz val="13" /><name val="Arial" /><family val="2" /></font></fonts>')
extra = extra.replace('fontId="0"', 'fontId="7" applyFont="1"')
st = st.replace('<cellXfs count="25">', '<cellXfs count="28">').replace('</cellXfs>', extra + '</cellXfs>')
assert '<fonts count="8"' in st
assert 'cellXfs count="28"' in st
parts['xl/styles.xml'] = st
parts['xl/sharedStrings.xml'] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="0" uniqueCount="0"/>'

# planilha: cabeçalho (até <sheetData>) e rodapé (depois de </mergeCells>) ficam iguais
sh = read('xl/worksheets/sheet1.xml')
head = sh[:sh.index('<sheetData>')]
head = re.sub(r'<dimension ref="[^"]+" />', '<dimension ref="A1:I{{LAST}}" />', head)
head = re.sub(r'<selection [^>]*/>', '', head)
tail = sh[sh.index('</mergeCells>') + len('</mergeCells>'):]
parts['sheetHead'] = head
parts['sheetTail'] = tail

binary = {'xl/printerSettings/printerSettings1.bin': base64.b64encode(z.read('xl/printerSettings/printerSettings1.bin')).decode()}

js = ('/* GERADO por templates/gerar-modelo-requisicao.py a partir do modelo de requisição.\n'
      '   Não edite à mão: rode o script de novo se o modelo mudar. */\n'
      '(function (App) {\n  \'use strict\';\n  App.requisitionTemplate = ' + json.dumps({'text': parts, 'base64': binary}, ensure_ascii=False, indent=0) + ';\n'
      '})(window.App = window.App || {});\n')
open(out, 'w', encoding='utf-8').write(js)
print('ok ->', os.path.normpath(out), len(js), 'bytes')
