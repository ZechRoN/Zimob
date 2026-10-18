# Consultas confiáveis no detalhe do contrato

Entrega de 11/10/2026: documentos privados, encargos e histórico de fechamentos passam a exigir a contagem exata da consulta. Uma resposta sem contagem apresenta erro e tentativa de recuperação, em vez de assumir total zero. Documentos continuam usando este comportamento nos vínculos de pessoas, imóveis e ocorrências também.

As listas apresentam o total completo dos filtros selecionados. Documentos incluem envios pendentes; o histórico de fechamentos inclui revisões canceladas. A contagem não é limitada à página visível. Se a quantidade diminuir, o estado da página é ajustado à última página válida. Encargos passam a oferecer o botão Tentar novamente, assim como documentos e fechamentos.

Typecheck, lint e build passaram. No navegador local, as três consultas foram exercitadas com uma resposta sem contagem: todas apresentaram erro sem afirmar lista vazia. Após restaurar a resposta fictícia, Tentar novamente recuperou as listas, com um fechamento e zero documentos/encargos confirmado. Nenhum dado real ou lançamento financeiro foi alterado. O ajuste de página foi conferido no código; a redução entre páginas não foi exercitada no navegador nesta entrega.

Não exige atualização de banco. Pacote pronto: `release.local/zimob-consultas-contrato-20261011.zip`. O upload no cPanel será feito pelo usuário. Inclui os incrementos anteriores.
