# Ocorrências e manutenções — primeira entrega

10/10/2026 — implementação local. Instalação no banco e publicação pendentes.

## Operação

Em Locações → Abrir contrato → Ocorrências e manutenções:

1. Abrir ocorrência com título, descrição, tipo, urgência, solicitante e responsável.
2. Informar próximo retorno, prestador, orçamento e responsável pelo custo, quando conhecidos.
3. Usar Acompanhar ocorrência para consultar os dados e registrar mensagens.
4. Atualizar atendimento para alterar a situação e registrar a justificativa.
5. Aprovar orçamento com valor, responsável pelo custo e comentário de autorização.
6. Agendar ou colocar em execução após aprovação. Concluir ou reabrir com comentário.

Situações: aberta, análise, aguardando proprietário, aguardando orçamento, orçamento
aprovado, agendada, execução e concluída. A listagem é paginada, filtra por situação
e destaca retornos vencidos de ocorrências ainda abertas.

Histórico preserva autoria (nome/email disponível no cadastro), horário, destinatário
e dados antes/depois da atualização. Mensagens não podem ser editadas ou apagadas por
clientes. Os destinatários interna/proprietário/inquilino classificam o atendimento;
nenhuma mensagem é enviada e ainda não há portal externo.

A aprovação é registrada por funcionário autorizado: não equivale a assinatura do
proprietário. A justificativa deve registrar de onde veio a autorização. Corrigir
valor ou responsável pelo custo de orçamento aprovado volta a ocorrência para
aguardando orçamento, exige comentário e uma aprovação posterior separada.

Alterações simultâneas são verificadas pelo servidor: se outra pessoa salvou primeiro,
a segunda atualização é rejeitada. Feche o formulário e reabra a ocorrência atualizada
para conferir novamente. As mensagens podem ser acrescentadas sem alterar o orçamento.

## Permissões e limites

Mesmos perfis de Locações: Master, titular, administrador e financeiro. Isolamento por
imobiliária, inclusive nos RPCs. Corretores, anônimos e usuários de outra imobiliária
não acessam ocorrências. Abrir requer contrato ativo ou encerrado; rascunhos bloqueados.
Dados financeiros de aluguel e fechamentos não são alterados pela manutenção.

Próximas entregas do plano aprovado: central global, anexos privados, comprovantes,
crédito de reparo vinculado ao aluguel e saldos de reembolso. Responsável e prestador
são textos nesta primeira entrega; cadastro estruturado e atribuição à equipe virão depois.

## Instalação

O banco desta instalação já possui as migrações 004–008. Aplicar somente
supabase/migrations/202610100009_rental_occurrences.sql em transação, após conferir
que as tabelas rental_occurrence e rental_occurrence_event ainda não existem.
Não repetir as migrações anteriores. O pacote do frontend não executa SQL.

Depois publicar o conteúdo do ZIP de Ocorrências na raiz do subdomínio, incluindo
.htaccess. Verificar abertura, aprovação, mensagens, conclusão, reabertura e isolamento
em ambiente de homologação antes de usar contratos reais.

## Validação

41 testes passaram. Verificação de tipos, lint e build concluídos sem erros. O build
mantém o aviso anterior sobre arquivo JavaScript maior que 500 kB. Pacote gerado:
release.local/zimob-ocorrencias-20261010.zip, com 151 arquivos e sem configuração
do servidor simulado. SQL transacional: release.local/zimob-ocorrencias-009-20261010.sql.

Teste PostgreSQL local cobre bloqueio de rascunho, autoria do servidor, orçamento,
correção que invalida aprovação, edição desatualizada, conclusão/reabertura justificada,
histórico protegido e acesso negado entre imobiliárias e perfis.

Teste visual com API simulada verificou abertura, atualização/aprovação, consulta do
histórico e inclusão de mensagem com nome do autor. Essa simulação verifica a interface;
as regras do servidor foram verificadas separadamente em PGlite.

Revisão independente encontrou reaprovação automática na correção de orçamento. A regra
foi corrigida e o teste passou. Nenhum registro fictício foi gravado no banco real.
