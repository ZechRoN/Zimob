# Solicitações e conversas no Portal do Proprietário

Continuação autorizada do portal: permitir que o proprietário informe problemas de manutenção e acompanhe a comunicação com a imobiliária. Preservar dados internos, vínculos explícitos e isolamento entre empresas.

1. Testar acesso à conversa, ausência de comentários antigos, abertura apenas em contrato ativo, validação de texto, revogação e repetição segura de envio.
2. Criar migração 021 com mensagens compartilhadas em tabela própria, consulta paginada e envio por RPC. Projetar apenas corpo, origem e data; não expor snapshots ou identidades internas.
3. Abrir solicitações pela conta explicitamente liberada, com categoria e urgência, sem permitir definir custo, aprovação, responsável, empresa ou locador. Usar identificador do cliente para evitar duplicação em reenvio.
4. Adicionar conversa à ocorrência da imobiliária e ao portal. A equipe envia explicitamente nessa área; mensagens antigas com rótulo de público não são publicadas retroativamente.
5. Executar testes, tipos, lint e build. Preparar SQL e ZIP para publicação; o usuário realiza o upload no cPanel. Não liberar contas reais nem enviar mensagens a clientes durante a validação.

Anexos, emails automáticos, orçamentos e aprovação pelo proprietário ficam para etapas seguintes. Abrir solicitação não define responsabilidade ou desconto do reparo.
