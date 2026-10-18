# Planejamento de vencimentos — 11/10/2026

A visão Vencimentos de contratos oferece janelas de **30, 60 e 90 dias corridos**, além de contratos ativos com vigência vencida. As janelas incluem hoje e o último dia, combinam com a busca pelo código completo e reiniciam a paginação. Limpar filtros retorna à janela de 30 dias.

Contratos com término futuro mostram quantos dias faltam. Término hoje e vigência vencida mantêm seus próprios avisos. A referência de hoje é atualizada a cada minuto e quando a janela recupera o foco, considerando Fortaleza. A mudança de data gera uma nova consulta com os mesmos filtros.

Não renova nem encerra contratos automaticamente e não indica atraso de aluguel. Não exige atualização do banco.

Testes cobrem janelas atravessando anos e fevereiro, ano bissexto, término hoje, futuro e passado. A seleção na tela publicada deverá ser conferida após o upload.

Os dois testes de calendário, verificação de tipos, análise do código e geração da versão passaram nesta entrega. Não foi repetida a suíte completa nem feita conferência da nova seleção pelo navegador.

Pacote para upload pelo usuário: `release.local/zimob-planejamento-vencimentos-20261011.zip`, incluindo melhorias anteriores.
