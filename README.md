# Localizador de Laudos — V3

![Versão](https://img.shields.io/badge/versão-3-blueviolet) ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black) ![Electron](https://img.shields.io/badge/Electron-47848F?logo=electron&logoColor=white)

Aplicativo desktop para automatizar a localização de documentos PDF por lote e a conferência de pendências em planilhas Excel.

## Motivação

Desenvolvi este projeto por iniciativa própria, a partir de uma dificuldade que identifiquei na minha rotina profissional: localizar documentos em pastas extensas, especialmente quando os nomes dos arquivos apresentam diferenças de formatação. A proposta é reduzir tarefas repetitivas e facilitar o acesso às informações, combinando desenvolvimento de software e automação administrativa.

Esta edição para portfólio utiliza exclusivamente exemplos fictícios e não depende de infraestrutura empresarial.

## Funcionalidades

- Pesquisa individual por lote, com normalização de espaços e pontuação.
- Pesquisa em subpastas e conferência em massa de registros pendentes de uma planilha XLSX.
- Indicadores de arquivos encontrados, múltiplas correspondências e não encontrados.
- Abertura de PDFs, acesso à pasta e cópia do caminho.
- Exportação dos resultados em CSV.
- Interface com temas claro e escuro.

## Como executar

Pré-requisitos: Node.js (preferencialmente uma versão LTS compatível), npm e acesso à internet para instalar as dependências.

```bash
npm ci
npm start
```

## Demonstração

A pasta inicial aponta para `exemplos/documentos`. Na pesquisa individual, digite `DEMO/001` para localizar `DEMO-001.pdf`. Para pesquisa em massa, abra a aba Pendentes da planilha e importe `exemplos/planilha-demo.xlsx`.

Os exemplos foram criados apenas para demonstrar os estados encontrado, múltiplos e não encontrado. Não são laudos válidos.

Para usar seus próprios documentos, informe o caminho de uma pasta acessível. A planilha deve ter uma aba `Solicitações`, cabeçalhos na primeira linha e as colunas `LOTE` e `SITUAÇÃO`. O filtro considera registros com situação `PENDENTE`. As colunas opcionais `NOTA FISCAL` e `FORNECEDOR` (ou `FORNECEDOR OU CHAVE`) complementam o relatório.

## Tecnologias

JavaScript, Node.js, Electron, HTML e CSS. O leitor XLSX utiliza APIs nativas de Node.js; a busca em massa utiliza um processo auxiliar.

## Limitações e privacidade

A correspondência considera o nome do PDF, não seu conteúdo. Um documento encontrado não é necessariamente válido ou aprovado. A pesquisa não altera a planilha original nem envia documentos. Pastas inacessíveis podem afetar os resultados. Os relatórios exportados podem conter caminhos e dados locais: não os publique. Não inclua dados reais, configurações privadas ou documentos de terceiros no repositório.

## Autoria

Millena Kappaun — projeto de desenvolvimento e aprendizado aplicado à automação de processos.
