# Busca nos fechamentos pendentes — 11/10/2026

Em Locações → Fechamentos pendentes, informe o **código completo do contrato** e clique em **Buscar contrato**. A busca combina código e competência, mantém o código aplicado visível e reinicia a paginação. Limpar busca recupera a carteira pendente do mesmo mês.

A comparação é exata e diferencia letras maiúsculas e minúsculas. Espaços nas extremidades são removidos pela tela. Digitar sem enviar o formulário não altera a consulta. A contagem é calculada no banco depois do filtro e antes da paginação de 20 contratos.

A migração 016 substitui somente a consulta da fila. Clientes antigos, que não enviam código, continuam consultando toda a competência. Não altera valores, contratos nem fechamentos. Preserva execução com permissões do usuário, isolamento da imobiliária e bloqueio anônimo.

O teste de banco cobre código exato, código parcial, diferença de maiúsculas, código inexistente e contagem preservada em página posterior, além das regras anteriores de vigência, aprovação, cancelamento e permissões.

A migração 016 foi aplicada no banco real e sua definição foi conferida, incluindo execução sem bypass das políticas e bloqueio anônimo. Verificação de tipos, análise do código, 62 testes e geração da versão passaram. Nenhum contrato ou fechamento de cliente foi alterado na instalação.

Publicação: o usuário fará o upload do pacote `release.local/zimob-busca-pendencias-20261011.zip`. A tela publicada deverá ser conferida após o upload.
