# Saldos dos recebimentos e repasses

A operação manual distingue registros em aberto, parciais, valor previsto registrado e excedentes a conferir. A soma usa centavos inteiros, incluindo estornos, para impedir resíduos de ponto flutuante nos saldos.

Valores excedentes ficam separados das pendências. Não geram desconto, crédito futuro, novo boleto ou repasse automaticamente. Quando o fechamento prevê crédito ao locatário ou saldo a cobrir pelo locador, a tela informa esse valor separadamente; ele não é apresentado como pagamento excedente inexistente.

O demonstrativo com pagamentos inclui resumo de recebido, repassado, pendências e excedentes, seguido da relação de lançamentos manuais e estornos. Esses registros continuam sendo informações da imobiliária, sem confirmação bancária automática.

Nenhuma migração nova é necessária. As quatro migrações anteriores foram aplicadas no banco real, conforme `BANCO-VALIDADO-20261030.md`. É necessário publicar o novo frontend pelo cPanel.

Testes de domínio cobrem centavos, parcial, excesso, estorno integral, expectativa zero ou negativa e rejeição de valores não finitos ou com fração de centavo.
