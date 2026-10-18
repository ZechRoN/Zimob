# Histórico de alterações dos atendimentos

O histórico passa a destacar as diferenças entre os valores anteriores e posteriores de cada atualização: título, descrição, tipo, urgência, solicitante, situação, responsável, retorno, prestador, orçamento, responsável pelo custo, nome e data da aprovação e data da conclusão.

Somente os campos alterados aparecem. Valores removidos são apresentados como “Não informado”; orçamento zero permanece R$ 0,00. Datas de aprovação e conclusão são exibidas em Fortaleza. Texto é renderizado pelo React, sem inserir HTML dos cadastros.

Não altera registros históricos, não lança pagamentos ou descontos e não exige migração. Utiliza os registros de antes/depois que já existem no banco. Mensagens sem esses registros continuam apresentadas como mensagens.

Testes cobrem mudanças operacionais, ausência de alterações, remoção de retorno, custo zero, aprovação, conclusão e virada de data entre UTC e Fortaleza. Conferência visual na interface publicada pendente após upload.

Validação: dois testes específicos, tipos, lint e build passaram. ZIP conferido. Suíte completa não repetida.

## Consistência de prazos e recuperação de consulta

A ficha e a lista de atendimentos do contrato passam a usar a mesma referência de Fortaleza da central. A data é atualizada a cada minuto e ao retomar a janela; o prazo mostra dias atrasados ou restantes. Datas do histórico e da aprovação também utilizam Fortaleza.

Consultas da lista e do histórico agora exigem a contagem retornada pelo banco. Se ela não estiver disponível, exibem o erro e permitem tentar novamente, em vez de assumir zero registros. Nenhuma migração adicional é necessária.

A tentativa de conferência da publicação anterior abriu a área Master, sem imobiliária selecionada. A navegação interna de locações e a apresentação desta melhoria precisam ser verificadas numa sessão da imobiliária após o upload.

Validação da ficha: seis testes de prazos e histórico, tipos, lint e build passaram. ZIP conferido com index.html e .htaccess. Suíte completa e interface desta alteração não verificadas nesta entrega.
