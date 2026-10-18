# Comparação de fechamento e prévia atual

No detalhe do contrato, cada revisão de fechamento possui a ação **Comparar com prévia atual**. Ela consulta novamente a revisão e o cálculo da mesma competência e mostra valores preservados, prévia atual e diferença para locatário, locador e imobiliária.

Diferença é o valor atual menos o preservado, calculada em centavos. As listas de itens e datas podem ser abertas separadamente. Mudanças de composição são sinalizadas mesmo quando os totais continuam iguais; a ordem dos itens não produz diferença artificial. Vencimento e dias considerados são comparados também. Uma revisão cancelada é identificada com o motivo e permanece como referência histórica.

A comparação é apenas uma consulta. Não cancela, aprova, cobra, altera o fechamento, registra recebimento ou executa repasse. Usa as políticas atuais de acesso, imobiliária e contrato. Como os valores podem mudar após a consulta, o botão Atualizar comparação permite nova conferência. Erro de consulta não é apresentado como diferença zero.

## Validação

Typecheck, lint, testes e build passaram. Os testes cobrem diferenças de centavos e créditos, preservação dos valores de origem, mudanças de itens com totais iguais, alteração de vencimento, ordem dos itens e rejeição de competências distintas ou valores inválidos.

Na homologação local foi conferido um fechamento sem diferenças e um encargo de R$ 100,01 acrescentado à prévia. A tabela mostrou diferença de R$ 100,01 para locatário/locador e zero para administração. A lista identificou o item acrescentado. Uma falha no servidor de dados fictícios também permitiu verificar mensagem de erro e recuperação pelo botão Tentar novamente. Nenhuma escrita financeira ou dado de cliente foi realizado.

Não exige migração nova. Pacote de publicação: `release.local/zimob-comparacao-fechamentos-20261011.zip`, com as melhorias anteriores incluídas. Upload no cPanel pelo usuário.

Reajustes continuam pendentes da definição entre informar novo valor/competência e aplicar índice automaticamente; não foram implementados nesta entrega.
