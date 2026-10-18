# Busca por contrato na central de ocorrências

11/10/2026 — continuação da central de atendimentos.

A central permite informar o código completo do contrato, exatamente como
cadastrado, combinando essa busca com prazo, situação, urgência, tipo, título
e responsável. A consulta ao contrato é restrita à imobiliária atual. Um código
inexistente retorna lista vazia; falha na consulta exibe erro, sem ampliar a busca.

O botão Limpar filtros remove todas as buscas, volta à primeira página e mostra
os atendimentos em andamento. Os indicadores continuam considerando toda a
carteira. Clicar em um indicador também limpa a busca por contrato.

Não há alteração de banco nesta entrega. Os checklists incluídos no pacote
continuam dependendo da migração 011, ainda pendente na instalação real.

Publicação: upload pelo usuário no cPanel do pacote
release.local/zimob-filtros-ocorrencias-20261011.zip, extraindo na raiz do
subdomínio. O pacote inclui as melhorias anteriores da central e checklists.

A verificação visual desta continuação ficou limitada: o navegador não conseguiu
carregar a homologação local. Antes do uso, conferir código existente, inexistente,
combinação de filtros e Limpar filtros no sistema publicado.

Checagem de tipos e lint passaram. A suíte completa passou com 47 testes.
Os testes existentes não verificam a interação visual com o novo filtro.
Build concluído; permanece o aviso de pacote principal acima de 500 kB.
ZIP conferido com index.html e .htaccess, sem configuração de homologação.

Atualização na entrega de alertas: homologação visual posterior confirmou busca
por código existente e inexistente, Limpar filtros e limpeza ao clicar no indicador.
