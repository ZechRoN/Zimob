# Ocorrências em uma linha do tempo

A equipe consulta as mensagens do portal e os registros internos em uma linha do tempo paginada. Cada entrada informa autor, data e visibilidade. Mensagens da página aparecem em ordem cronológica, com as mais recentes ao final.

O campo único de mensagem permite escolher entre compartilhar com o proprietário ou registrar somente para a equipe. A consulta do proprietário permanece restrita ao fluxo compartilhado; rótulos antigos como “proprietário” no histórico interno não concedem visibilidade.

Alterações do atendimento preservam o comparativo de antes e depois. Anexos compartilhados permanecem na mesma área; orçamentos, tarefas, arquivos privados e créditos permanecem opcionais, disponíveis em áreas recolhidas. Não há aprovação de orçamento nem desconto financeiro implícito por mensagem.

## Implantação

Aplicar `20261030172155_occurrence_unified_timeline.sql` antes do novo frontend. Se as migrações anteriores de 30/10 ainda estiverem pendentes, aplicar primeiro: primeira locação, pagamentos e códigos automáticos.

A nova consulta usa as permissões do usuário e as políticas existentes. Não possui `security definer` e não permite consultas anônimas. O teste de integração confirma que a equipe vê mensagens internas e compartilhadas e que o proprietário é impedido de consultar a linha interna.

A aplicação no Supabase hospedado permanece pendente de conexão administrativa utilizável. O código e a migração foram preparados localmente; não representam alteração já publicada.
