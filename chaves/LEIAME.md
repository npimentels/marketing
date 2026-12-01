# Controle de Almoxarifado

Aplicativo mobile (PWA) para controlar a retirada e a devolução das chaves dos apartamentos.
Funciona offline e pode ser instalado na tela inicial do celular.

## Funções
Barra inferior: **Início · PDF · (+) · Histórico · Ajustes**.

- **Início**: painel do dia — resumo (movimentações de hoje e % de chaves/ferramentas no lugar),
  os **4 serviços** (Chaves, Ferramentas, Marmitas, Horas extras) com números ao vivo e atalho "+",
  o que **precisa de atenção** (atrasos) e a **linha do tempo** das movimentações de hoje.
- **(+)**: escolhe o que registrar — retirada de chaves, saída de ferramentas, entrega de marmitas ou hora extra.
- **PDF**: todos os relatórios — resumo do dia (todos os serviços), chaves do dia e os mensais de
  ferramentas, marmitas e horas extras.
- **Histórico**: tudo o que aconteceu em qualquer dia, com filtro por serviço.
- **Ajustes**: aparência (tema Claro, Escuro ou Automático), prédio, andares, backup/restauração e limpeza por seção.
  O botão de lua/sol no Início alterna o tema rapidamente.

Serviços (abertos pelo Início — 8 no total):
- **Chaves**: quem está com cada chave (por pessoa ou por chave), devolução com "Desfazer" e o quadro por andar.
- **Ferramentas**: saídas com prazo, atrasadas, devolução parcial, catálogo com tipo/marca e histórico.
- **Marmitas**: entregas por dia e empresa, total do mês por empresa.
- **Horas extras**: lançamentos por pessoa (início/fim ou total), total do mês por pessoa.
- **Pedidos de material**: requisições numeradas em sequência (data, itens com quantidade e unidade —
  UN, KG, PCT, L, M³…, data para utilização, fornecedor, "material para" e obra destino). Cada uma gera o
  **Excel no modelo da empresa** (`templates/modelo-requisicao.xlsx`), com histórico, busca e "Duplicar".
- **Materiais recebidos**: o que chegou por dia, quantidade/unidade, fornecedor, nota fiscal e quem recebeu;
  pode ser ligado a uma requisição, que passa a "Parcial" ou "Recebida".
- **Faltas**: falta do funcionário no dia (falta, justificada, atestado médico ou meio período); no mês,
  quantas faltas cada um tem (e no ano), com as datas de cada falta; PDF do mês.
- **Diário de obra**: anotações livres ao longo do dia (texto, tipo — serviço executado, ocorrência, visita,
  clima, segurança, pendência —, horário e destaque de importante), com calendário, busca e PDF do mês.

Numeração padrão: andar + apartamento — 1º andar 11–18 · 10º andar 101–108 · 16º andar 161–168.
Dados antigos na numeração 101/102… são convertidos automaticamente (101 → 11, 702 → 72, 1205 → 125).

Status: **Em uso** (chave fora), **Devolvida**, **Atrasada** (não voltou no mesmo dia ou marcada à mão).

## Organização do código
```
index.html              estrutura (barra inferior e área das telas)
css/fonts.css           fonte Poppins embutida (base64, funciona offline e no APK)
css/tokens.css          variáveis de tema: cores (claro e escuro), fontes, espaçamentos, raios, sombras, animação
css/base.css            reset e utilitários
css/layout.css          tela, cabeçalho, barra inferior e botão +
css/components.css      botões, cartões, segmentado, quadro de chaves, agenda, folhas, diálogos, avisos
css/motion.css          animações (entradas, transições de tela, pulsos)
js/core/                regras e dados (sem DOM): dates, domain, sections (marmitas, horas extras,
                        ferramentas), activity (linha do tempo unificada), storage (+ migrações), store
js/ui/                  dom (helpers/ícones), overlays (folhas arrastáveis, diálogo, toast),
                        motion (cascata, FLIP, contadores, anel), components
js/sheets/              formulários e detalhes: chaves, marmita, hora extra, ferramenta, saída, "+"
js/screens/             início (painel), pdf, histórico, ajustes, chaves, quadro, ferramentas, marmitas, horas extras
js/report/              gerador de PDF, relatório diário de chaves, relatório genérico em tabela e mensais,
                        zip.js + requisition-xlsx.js (Excel da requisição) e requisition-template.js (gerado)
templates/              modelo de requisição (.xlsx, sem dados pessoais) e o script que gera
                        js/report/requisition-template.js (rode-o de novo se o modelo mudar)
js/platform.js          salvar/compartilhar (ponte do APK ou navegador)
js/actions.js           ações com retorno visual e "Desfazer"
js/main.js              navegação, modos de animação e inicialização
fonts/                  arquivos originais da fonte + licença
```
Sem etapa de build: os arquivos são carregados em ordem pelo `index.html` e compartilham o objeto `App`.
As animações usam só `transform`/`opacity` e respeitam a opção "reduzir movimento" do aparelho.

## Como usar no celular
1. Publique a pasta `chaves/` em um endereço HTTPS (ex.: GitHub Pages).
2. Abra o endereço no celular:
   - **iPhone (Safari)**: Compartilhar → *Adicionar à Tela de Início*.
   - **Android (Chrome)**: menu ⋮ → *Instalar app* / *Adicionar à tela inicial*.

Os dados ficam salvos **somente no aparelho**. Use *Ajustes → Exportar* para fazer backup.

## App Android (APK)
O código do app Android fica em `android/`. Ele embute esta pasta e funciona offline.
Para gerar o APK (Ubuntu/Debian):

```bash
sudo apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-17-jdk zip python3-pil
./android/build.sh     # gera android/dist/ControleDeAlmoxarifado.apk
```

A chave de assinatura é criada em `android/keystore/` (fora do git). Para instalar uma
versão nova por cima da antiga sem perder dados, assine sempre com a mesma chave.
