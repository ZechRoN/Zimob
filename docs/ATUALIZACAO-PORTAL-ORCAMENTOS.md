# Portal: orçamentos de manutenção

Atualização posterior: [comprovantes vinculados às propostas — migração 025](ATUALIZACAO-PORTAL-COMPROVANTES.md).

Entrega de 11/10/2026. Compartilhamento e decisão de orçamento dentro da conversa de cada ocorrência. A publicação da interface será feita pelo usuário no cPanel.

A migração 024 foi instalada e conferida no Supabase real. Função presente, RLS habilitada, acesso anônimo e alteração direta bloqueados. Nenhuma proposta de cliente foi criada durante a instalação. Comprovação: `tmp/portal-orcamentos-banco-20261011.png`.

## Como usar

Na imobiliária, abra a ocorrência do contrato e a conversa com o proprietário. Em **Orçamentos de manutenção**, informe serviço, itens incluídos, nome do prestador ou empresa, valor total e validade. Confirme o compartilhamento e envie. A proposta fica visível no portal e gera uma mensagem nos avisos existentes.

No portal, o proprietário abre **Ocorrências → Abrir conversa → Orçamentos de manutenção**, confere os dados e escolhe aceitar ou recusar. O sistema pede comentário e confirmação explícita antes de registrar a decisão. O custo previsto nesta entrega é do proprietário. Orçamentos com outros responsáveis pelo custo continuam no fluxo interno.

Uma proposta pendente pode ser retirada pela equipe, com motivo registrado. Para corrigir serviço ou valor, retire a proposta pendente e publique outra. Existe apenas uma proposta pendente por ocorrência, mas as anteriores continuam consultáveis. Propostas aceitas ou recusadas não podem ser editadas ou retiradas por esse fluxo.

## Histórico e proteção

- Valores armazenados em centavos inteiros, com limite de R$ 0,01 a R$ 9.999.999,99. Digitar sem separador de milhar.
- Publicação exige atendimento não concluído e contrato ativo. Decisão exige contrato ativo, atendimento não concluído e validade até a data atual de Fortaleza, inclusive.
- Reenvio do mesmo identificador e conteúdo não duplica proposta ou mensagem. Decisão repetida pelo mesmo usuário e comentário não duplica o registro.
- Registrar decisão preserva conta responsável, data, comentário e proposta original no banco e na auditoria interna. O portal exibe situação, data e comentário, sem identificadores internos das contas.
- A consulta e cada ação verificam novamente o vínculo explícito do proprietário, empresa ativa e perfil autorizado. Corretores não compartilham orçamentos.
- O locador é guardado no momento da proposta. Os termos de um contrato ativo não podem ser alterados pelo fluxo atual do produto. Mesmo se uma migração administrativa alterar o locador no futuro, o novo locador não consulta nem decide as propostas anteriores; a equipe retira a pendência e compartilha outra para o novo destinatário.
- RLS e revogação de acesso direto à tabela; as operações passam pela função autorizada. Anônimos não têm acesso.

## Relação com o financeiro

Aceitação no portal registra a concordância do proprietário com a proposta. Não realiza pagamentos, não altera automaticamente o custo estimado ou a aprovação interna da ocorrência, não cria encargos, créditos de reparo ou descontos no aluguel. A equipe confere proposta e responsabilidade antes de atualizar o atendimento e usar os fluxos financeiros existentes. Não há conciliação automática entre proposta externa e orçamento interno nesta etapa.

Mensagens genéricas de compartilhamento, decisão e retirada chegam à central de avisos do portal. Valor, prestador e comentário da decisão ficam somente na proposta protegida, sem cópia no texto da conversa. Não há disparo automático de email ou WhatsApp. Fotos e PDFs podem ser compartilhados na área de anexos da mesma conversa, mas ainda não têm vínculo exclusivo com uma versão de orçamento.

## Publicação e piloto

Pacote cumulativo: `release.local/zimob-portal-orcamentos-20261011.zip`, incluindo portal, solicitações, conversas, anexos e avisos. Subir e extrair na raiz do site pelo cPanel, incluindo `.htaccess`.

O SQL de referência da instalação é `release.local/zimob-portal-orcamentos-024-20261011.sql`. Não executá-lo novamente: a migração 024 já está instalada.

Conferir visualmente após o upload com contas de teste controladas pelo operador: compartilhar proposta, conferir sino, consultar como proprietário, recusar uma proposta, compartilhar outra e aceitar. Conferir a retirada de pendência, validade e comentários. Usar apenas valores e prestadores fictícios no piloto.

## Validação

A suíte completa passou com 77 testes. Depois do ajuste final dos avisos genéricos, os três testes de banco do portal passaram novamente, incluindo troca administrativa de locador, proteção dos detalhes na conversa, decisão e isolamento. O teste de valores confirma os centavos e rejeita formatos ambíguos. Tipos, lint e compilação de produção passaram. A revisão visual no site publicado depende do upload deste pacote.

## Próximas etapas

Vincular comprovantes a cada proposta, comparar alternativas, acompanhar execução autorizada e criar uma conferência explícita entre proposta aceita e lançamento financeiro. Demonstrativos e repasses no portal ainda dependem das regras de pagamentos, descontos, estornos e conciliação.
