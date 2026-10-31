# Avisos de assinatura — 31/10/2026

## Entrega

- Modal nos últimos 7 dias de validade, incluindo mensagens para hoje e amanhã.
- Modal após o vencimento, com data e acesso à página do plano. Montado fora do TenantGuard para também aparecer quando o teste expirado já restringe o painel.
- Aviso dispensável uma vez por dia UTC, usuário, imobiliária, tipo e data de validade. Mudança de validade ou transição para expirado produz novo aviso. Armazenamento local ao navegador; se indisponível, a dispensa funciona durante a montagem atual.
- Lembrete no painel e validade na página de plano. O master não recebe modal ao visitar imobiliárias.
- Em Master → Imobiliárias → Ações → Ver detalhes: avaliação/assinatura válida até e Salvar validade. A renovação não muda automaticamente o status; uma conta suspensa precisa também ser reativada pelo master.
- Datas sem horário preservam o dia do calendário em qualquer fuso, corrigindo a apresentação anterior que subtraía um dia no Brasil.

## Regras

A avaliação usa `trial_ate` apenas no status `trial`. A assinatura paga usa o novo campo `subscription_ends_on` apenas no status `active`. Contas ativas sem vencimento definido não recebem aviso: o antigo fim do teste não é reutilizado como vencimento pago. Contas canceladas/suspensas continuam com o aviso de acesso suspenso existente, sem inventar motivo financeiro.

A validade inclui a data final e segue o calendário UTC do controle de acesso existente. Avisos não criam cobrança, pagamento ou suspensão automática. A página de planos informa o atendimento manual. Tutoriais aguardam o fechamento do aviso, sem oferecer guia de formulário nesse modal.

## Banco

Migração `20261031042914_subscription_expiry_notices.sql` aplicada no projeto `kfobwttzodrmfuutuxhk` pelo editor SQL principal, em transação. Verificação: coluna DATE existente e duas proteções administrativas presentes. Nenhuma data de cliente foi preenchida ou presumida.

O campo é protegido na inclusão e alteração, seguindo as permissões master existentes. Teste de integração confirmou atualização pelo master, leitura pelo bootstrap e rejeição de alteração pelo proprietário, além do isolamento entre imobiliárias.

## Validação e publicação

92 testes existentes e novos passaram na execução completa, mais teste adicional de regressão de data e repetição dos limites de vencimento. Typecheck, lint e build de produção validados. Conferência visual do componente real em desktop e celular 390×844, fechamento por botão e Escape.

Pacote cumulativo: `release.local/zimob-avisos-assinatura-20261031.zip`. O usuário realiza o upload e extração no cPanel. Após publicar, preencher a validade das assinaturas pagas no master para ativar os avisos dessas empresas. A validação final com contas reais em produção depende dessa publicação.
