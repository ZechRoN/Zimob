# Situação dos contratos pendentes — 11/10/2026

Locações → Fechamentos pendentes permite selecionar **Ativos e encerrados**, **Somente ativos** ou **Somente encerrados**. A seleção combina com competência e busca pelo código completo, reinicia a paginação e filtra a contagem no banco antes da paginação.

A situação é a situação atual do contrato, não sua situação histórica no mês. Um contrato encerrado somente aparece nas competências com vigência. Rascunhos permanecem excluídos. Limpar busca limpa o código e preserva a situação selecionada.

A migração 017 substitui apenas a consulta. Sem situação enviada, mantém o comportamento anterior. Rejeita filtros inválidos e preserva as permissões da imobiliária. Não modifica contratos, valores ou fechamentos.

Teste do banco cobriu seleção ativa/encerrada, combinação com código e rejeição de situação inválida, junto às regras de vigência, aprovação, cancelamento e isolamento.

A migração 017 foi aplicada no banco real e conferida sem bypass das políticas e sem execução anônima. O teste de banco da fila, verificação de tipos, análise do código e geração da versão passaram. A suíte completa de 62 testes havia passado na entrega anterior; nesta entrega foi executado o teste de banco afetado.

O pacote `release.local/zimob-situacao-pendencias-20261011.zip` inclui melhorias anteriores e será publicado pelo usuário no cPanel.
