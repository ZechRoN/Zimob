# Evolução operacional de locações — 30/10/2026

## Entregas locais

- Taxa de locação e dispensa de administração na primeira competência, optativas por contrato em rascunho.
- Atualização da prévia com indicação de carregamento e orientação de competência.
- Recebimentos e repasses manuais por fechamento, com valor, data e referência do comprovante.
- Estornos vinculados ao pagamento original, sem edição ou exclusão de lançamentos.
- Totais de recebimento, repasse e saldo pendente separados dos valores previstos.
- Consulta de CEP no cadastro de imóveis por ViaCEP (https://viacep.com.br/), preservando número/complemento e alterações realizadas enquanto a consulta estava pendente.
- Códigos automáticos para novos imóveis e contratos com código em branco. Códigos existentes permanecem; a sequência é global, possui intervalos e não é numeração fiscal.
- Ocorrências priorizam mensagens e anexos; orçamento e controles internos ficam recolhidos e disponíveis quando necessários.

## Publicação

Aplicar, nesta ordem, antes de publicar o frontend:

1. `20261030162138_rental_first_month_fees.sql`
2. `20261030164908_rental_cash_ledger.sql`
3. `20261030165154_automatic_registry_codes.sql`

As migrações estão preparadas e testadas localmente. A aplicação no projeto hospedado não está confirmada.

## Limites reais

Recebimentos são registros manuais e não dão baixa no banco. Geração de boleto, conciliação automática, envio automático por e-mail e emissão de NFS-e exigem integração e credenciais do prestador correspondente. Não apresentar fechamento como boleto emitido.

O demonstrativo mensal existente continua representando o fechamento aprovado. O botão “Baixar demonstrativo com pagamentos” acrescenta os lançamentos e estornos manuais, incluindo suas referências de comprovante. O arquivo abre no navegador e pode ser impresso em PDF. A simplificação das ocorrências preserva as duas trilhas existentes (mensagens compartilhadas e histórico interno), sem fundir permissões nem divulgar dados internos.

Não houve alteração obrigatória de CPF/CNPJ nos cadastros históricos; essa validação deve considerar o novo CNPJ alfanumérico e regras de completude por operação antes de bloquear dados existentes.
