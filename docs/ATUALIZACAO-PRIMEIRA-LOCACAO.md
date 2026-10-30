# Primeira competência da locação

O formulário de contrato permite definir taxa de locação de 0 a 100% sobre o aluguel calculado da primeira competência e dispensar a administração nesse mês. A taxa é debitada do locador e creditada à imobiliária. Em mês proporcional, a base é o aluguel proporcional, como informado no formulário.

Os padrões são taxa zero e administração normal, preservando contratos existentes. Termos de contratos ativados continuam imutáveis. Fechamentos aprovados permanecem preservados.

## Implantação

Aplicar `supabase/migrations/20261030162138_rental_first_month_fees.sql` antes de publicar o frontend. A migração preserva o cálculo anterior, incluindo ajustes de competência e créditos de reparo, e aplica a regra adicional apenas na competência inicial.

## Verificação

Teste de integração reproduz três encargos inseridos após uma primeira conferência: total do locatário R$ 1.330,00 e do proprietário R$ 1.270,00 para aluguel de R$ 1.000,00, administração de 6% e encargos de R$ 330,00. Conferência desatualizada é rejeitada pelo banco. Encargos avulsos não passam ao mês seguinte.

O mesmo cenário valida taxa de locação de 100% e dispensa de administração na primeira competência; administração de 6% retorna na competência seguinte.

## Pendências do programa de evolução

- Verificar o banco publicado para comparar o comportamento relatado pelo cliente com o cálculo local validado.
- Implementar recebimentos manuais, demonstrativo de recebimentos e repasses com histórico de estorno.
- Integrar emissão e conciliação bancária quando houver provedor e credenciais configurados.
- Simplificar ocorrências em linha cronológica com anexos e visibilidade por participante.
- Automatizar CEP e códigos de cadastro, preservando identificadores existentes.

Fechamento continua sendo aprovação dos cálculos. Ele não emite boleto nem confirma recebimento bancário.
