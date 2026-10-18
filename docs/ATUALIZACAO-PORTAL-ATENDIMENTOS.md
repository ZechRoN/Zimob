# Portal do Proprietário — solicitações e conversa

Entrega de 11/10/2026, continuação da migração 020.

## Uso pelo proprietário

Em **Meus contratos**, contratos ativos apresentam **Solicitar manutenção**. O proprietário informa título, descrição, tipo do problema e urgência. Ao enviar, o sistema abre uma ocorrência com solicitante proprietário, situação aberta e responsável inicial “Triagem da imobiliária”. A descrição também aparece como primeira mensagem da conversa compartilhada.

Após o envio, a conversa abre automaticamente. Ela também pode ser acessada por **Ocorrências → Abrir conversa**. As mensagens mostram origem (imobiliária ou proprietário), data de Fortaleza e texto. A lista apresenta as mais recentes primeiro, com 20 mensagens por página e botão para atualizar.

Abertura exige contrato ativo com locador vinculado à conta explicitamente liberada. Contratos encerrados permitem acompanhar a conversa existente, mas não abrir manutenção nova. Imóveis sem contrato ativo não possuem abertura nesta etapa.

## Uso pela equipe

Em **Locações → contrato → ocorrências → Acompanhar ocorrência**, a área **Conversa com o proprietário** permite responder. Tudo enviado ali será consultável pelas contas de proprietário liberadas para o locador daquele contrato. A equipe confere o texto e escolhe explicitamente enviar.

O **Histórico interno do atendimento** permanece separado. Observações e mensagens antigas com rótulo “Proprietário” ou “Inquilino” não são publicadas retroativamente. Esses rótulos continuam sendo classificação interna; a nova área compartilhada é o canal do portal.

Os perfis owner, admin, financeiro e super com permissão para o atendimento podem consultar e responder à conversa. Corretores não recebem essa permissão. Não foi liberada nenhuma conta real nem enviada mensagem de teste a clientes.

## Proteções e limites

- Consulta e escrita são feitas por funções que verificam a conta atual e o vínculo explícito, sem aceitar empresa ou locador enviados pelo navegador como autorização.
- Revogação, arquivamento da pessoa, retirada de seu papel e suspensão ou expiração da empresa bloqueiam novas consultas e envios.
- O proprietário recebe somente texto, origem e data das mensagens; identidades internas, snapshots, dados do inquilino e documentos continuam privados.
- Identificadores de envio evitam duplicação ao reenviar a mesma solicitação ou mensagem após falha de conexão. Mudar o conteúdo inicia outro envio. Fechar e reabrir o formulário também inicia nova solicitação; confira a lista antes de repetir.
- Solicitar manutenção ou responder não define quem paga, não aprova orçamento e não gera crédito ou desconto no aluguel.
- Não há email, WhatsApp, notificações automáticas, anexos ou aprovação pelo proprietário nesta entrega. A equipe consulta a central de ocorrências e o proprietário atualiza o portal.
- Informações já recebidas na tela não são apagadas remotamente quando um acesso é revogado.
- A migração ajusta os vínculos do portal para acompanhar a exclusão autorizada de imobiliária, sem deixar dependências que bloqueiem a limpeza. Não altera quem pode excluir nem os passos de confirmação existentes.

## Banco e publicação

**Atualização posterior em 11/10/2026: migração 021 instalada e conferida no banco real.** O editor voltou a funcionar na entrega dos anexos. Os passos de aplicação manual abaixo são referência da preparação original; não executar novamente. Usar o pacote cumulativo descrito em [Portal — anexos](ATUALIZACAO-PORTAL-ANEXOS.md).

1. Executar `release.local/zimob-portal-atendimentos-021-20261011.sql` no projeto Supabase `kfobwttzodrmfuutuxhk`. O arquivo inclui transação e depende da migração 020, já instalada.
2. Conferir existência de `owner_portal_message`, proteção de acesso habilitada e funções `zimob_owner_request(jsonb)` e `zimob_portal_conversation(jsonb)`. O papel anônimo não deve executar essas funções.
3. Depois do banco atualizado, subir e extrair `release.local/zimob-portal-atendimentos-20261011.zip` na raiz do site. O usuário faz o upload no cPanel. O pacote inclui o portal e as atualizações anteriores.
4. Conferir com uma conta de teste liberada pelo operador: abrir problema em contrato ativo, visualizar na central da equipe, responder na área compartilhada, atualizar portal e revogar o acesso. Não usar clientes reais como teste.

A conferência visual da nova interface ainda deve ocorrer após publicação. A conexão do navegador com o servidor local ficou indisponível na entrega anterior.

## Verificação automatizada

O teste específico de solicitações/conversa passou, cobrindo bloqueio de rascunhos e encerrados, abertura sem aprovação de custo, reenvio, autoria determinada no servidor, exclusão de mensagens antigas, paginação, isolamento das tabelas e revogação. A suíte completa passou com 75 testes. Após acrescentar a correção das dependências de exclusão, os quatro testes relevantes de portal e exclusão passaram novamente. Tipos e lint passaram. O build de produção foi concluído e o ZIP foi conferido: 155 arquivos, incluindo `index.html` e `.htaccess`, sem configuração do servidor de teste local.
