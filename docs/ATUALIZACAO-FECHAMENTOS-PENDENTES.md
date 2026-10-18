# Fechamentos pendentes — 11/10/2026

A área de Locações oferece a visão **Fechamentos pendentes**, com seleção de competência, atualização e paginação de 20 contratos. A consulta conta toda a carteira elegível antes de paginar.

## Regras

- Inclui contratos ativos ou encerrados com vigência em pelo menos um dia da competência escolhida.
- Exclui rascunhos e contratos com fechamento aprovado naquele mês.
- Um fechamento cancelado devolve o contrato à fila quando não houver outra revisão aprovada.
- A lista mostra imóvel, locador, locatário e aluguel contratual. O aluguel contratual não representa o total calculado do mês.
- **Conferir competência** abre a prévia e o fechamento do mês escolhido, buscando novamente o contrato da imobiliária selecionada.
- Aprovação e cancelamento atualizam as consultas de pendências. Fechar a conferência também atualiza a fila.

A pendência significa ausência de fechamento aprovado, não inadimplência, ausência de recebimento ou obrigação de repasse. Não há aprovação automática em lote.

## Banco e permissões

A migração `202610110015_pending_closings.sql` foi aplicada no projeto real `kfobwttzodrmfuutuxhk`. A consulta executa com as permissões do usuário, mantém as políticas existentes por imobiliária e exige perfil proprietário, administrador, financeiro ou administrador global. Usuários anônimos não podem executá-la.

Não foram alterados contratos, valores ou fechamentos de clientes na instalação. A migração adiciona somente a consulta.

## Validação

- Verificação de tipos, análise do código, suíte completa de testes e geração da versão passaram.
- Teste de banco cobriu rascunho, ativação, aprovação, cancelamento, encerramento com vigência parcial, competência fora da vigência, parâmetros inválidos e isolamento/permissões.
- Na interface local com dados de teste, outubro aprovado retornou zero pendências; novembro sem fechamento retornou um contrato e abriu a prévia e o fechamento em novembro.
- No banco real, foi confirmada a instalação, execução sem bypass das políticas e ausência de acesso anônimo.

## Publicação

Pacote: `release.local/zimob-fechamentos-pendentes-20261011.zip`. O usuário fará o upload no cPanel. A tela publicada deverá ser conferida após esse upload; o pacote contém também as melhorias anteriores.
