# Checklists da manutenção

11/10/2026 — implementação local. Migração 011 e publicação pendentes.

## Operação

Em Locações, abra o contrato e acompanhe uma ocorrência, ou use Abrir atendimento
na central. Checklist do atendimento permite adicionar tarefas, concluir, desmarcar,
arquivar e restaurar. A barra de progresso considera apenas tarefas ativas.
Concluir registra o nome do usuário e o horário. Desmarcar, arquivar e restaurar
exigem justificativa, preservada no histórico interno do atendimento.

Exemplos: solicitar orçamento, confirmar autorização, agendar prestador, conferir
execução e recibo. Marcar uma tarefa não substitui a aprovação formal do orçamento,
não muda a situação da ocorrência e não cria crédito, cobrança ou pagamento.

Há até 50 tarefas ativas por ocorrência, com paginação. Para corrigir o texto,
arquive a tarefa antiga e adicione a nova. Arquivamento mantém o registro; tarefas
arquivadas podem ser consultadas e restauradas se houver espaço no limite.

Alterações simultâneas verificam a versão da tarefa. Uma edição desatualizada é
rejeitada, a lista recarrega e o atendente deve conferir o estado antes de tentar
novamente. Repetir uma criação com o mesmo identificador e título retorna a tarefa
existente. A criação e o controle de limite usam uma trava por ocorrência.

Permissões: mesmos perfis de Locações, com isolamento por imobiliária. Clientes
não podem escrever diretamente, apagar ou esvaziar a tabela. O servidor determina
a autoria. As mensagens de checklist são internas, sem envio automático.

## Instalação

Requer banco até a migração 010. Conferir antes:

```sql
select to_regclass('public.rental_occurrence_task');
```

Se o resultado for nulo, aplicar o SQL transacional 011. Não repetir 001–010.
O upload do ZIP no cPanel será realizado pelo usuário; extrair na raiz do
subdomínio com .htaccess. O pacote também inclui a central de ocorrências da
entrega anterior. SQL e frontend são separados.

## Verificações

45 testes passaram, incluindo criação repetida, autoria do servidor, conclusão,
desmarcação com motivo, conflito de versões, arquivamento/restauração, limite
de 50 itens e acesso negado entre imobiliárias e perfis. O teste de limite é
sequencial; a serialização por ocorrência foi verificada por revisão do SQL.

Homologação visual fictícia confirmou criar duas tarefas, concluir, desmarcar
com motivo, consultar histórico e progresso de 1 de 2 itens. A revisão corrigiu
recuperação de uma criação cujo título muda após falha. A conferência visual
identificou chaves iguais em componentes que repetiam o histórico; a correção
foi verificada com apenas um histórico após as atualizações.

Não foram criados dados de teste no banco real. Modelos reutilizáveis, atribuição
de cada tarefa a membros da equipe e alertas automáticos ficam para etapas futuras.

Tipos, lint e compilação passaram. O build mantém o aviso anterior de arquivo
JavaScript maior que 500 kB. ZIP conferido com 150 arquivos, index.html e .htaccess:
release.local/zimob-checklists-20261011.zip. SQL transacional separado:
release.local/zimob-checklists-011-20261011.sql. O ZIP usa o Supabase real,
sem endereço ou credenciais de homologação.

Atualização de instalação — 11/10/2026: migração 011 aplicada com sucesso no projeto kfobwttzodrmfuutuxhk. Consulta confirmou tabela e função, RLS habilitada, leitura anônima negada, inserção direta por authenticated negada e execução anônima negada. Não foram criados dados fictícios no banco real.

