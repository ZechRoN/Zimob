# Portal: central de avisos

Pacote mais recente e cumulativo: [orçamentos de manutenção](ATUALIZACAO-PORTAL-ORCAMENTOS.md), incluindo os avisos desta entrega.

A migração 023 foi instalada e conferida no Supabase em 11/10/2026. As funções de consulta e conferência existem, a tabela de leitura tem RLS e o acesso anônimo está bloqueado. Não foram criados atendimentos ou mensagens de clientes para testar produção.

## Comportamento

O sino da imobiliária antes levava às configurações gerais, na aba Imobiliária, e exibia um ponto fixo. Agora abre **Avisos do portal** e mostra a quantidade real de mensagens da outra parte ainda não conferidas. Proprietários têm o mesmo sino no portal.

Uma nova solicitação inclui a primeira mensagem do proprietário e aparece nos avisos da equipe. Cada aviso agrupa mensagens por atendimento, mostrando título, código do contrato, data e quantidade. A conversa e os anexos existentes podem ser abertos no painel. São dez atendimentos por página, com atualização manual e consulta automática a cada minuto enquanto a página está visível.

**Marcar como conferido** é uma ação explícita. Abrir o sino ou a conversa não marca leitura. A conferência é independente por conta e por contexto proprietário/equipe. Só alcança a última mensagem apresentada naquele aviso; uma resposta que chega depois permanece pendente. Conferir novamente uma mensagem antiga não retrocede o registro.

O link **Preferências de notificações** abre diretamente a aba Notificações das configurações para administradores autorizados. Essa aba não controla a lista de mensagens conferidas.

## Acesso e limites

- Proprietários consultam apenas contratos associados à liberação explícita de acesso existente.
- Equipe owner/admin/financeiro ou super consulta a imobiliária selecionada. Corretores não recebem acesso aos atendimentos.
- O painel lista metadados das mensagens compartilhadas; registros internos não são publicados.
- Não há envio automático de email, WhatsApp ou push nesta entrega. Anexos e alterações de status ainda não geram avisos próprios.
- Conferir mensagens não aprova orçamento, concede desconto, realiza repasse ou encerra atendimento.

## Publicação

O usuário deve subir e extrair `release.local/zimob-portal-avisos-20261011.zip` na raiz do site pelo cPanel, incluindo `.htaccess`. O pacote é cumulativo e inclui as entregas anteriores. **Não executar novamente a migração 023**; o SQL em `release.local/zimob-portal-avisos-023-20261011.sql` é referência da atualização instalada.

Após publicação, conferir com contas de teste do operador: proprietário envia solicitação, equipe recebe o aviso, responde, proprietário confere; enviar uma nova resposta e confirmar que aparece novamente. Validar a abertura direta da aba Notificações e o layout em celular. A revisão visual desta versão no site publicado depende desse upload.

## Validação

Os 75 testes passaram. Testes de banco cobrem contagem, conferência explícita, novas mensagens após leitura, impossibilidade de conferir mensagem da própria parte, isolamento entre imobiliárias, bloqueio de corretor e revogação do proprietário. Tipos, lint e compilação de produção passaram. Comprovação do banco: `tmp/portal-avisos-banco-20261011.png`.
