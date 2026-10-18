# Contratos sem garantia informada — 11/10/2026

Em Validade das garantias, a visão **Sem garantia informada** identifica contratos ativos sem qualquer revisão cadastrada ou cuja última revisão informa ausência de garantia. Diferencia ausência de cadastro (nenhuma revisão) de declaração registrada (número da revisão).

A busca por código completo permanece disponível. O tipo de garantia é limpo e desabilitado nesta visão, pois todos os resultados representam ausência de garantia. Paginação e contagem são feitas no banco, por imobiliária. O botão Consultar contrato abre o cadastro para conferência e inclusão de uma revisão.

Uma garantia cadastrada sem data de validade pertence à visão Sem validade cadastrada, não à lista de ausência de garantia. Contratos encerrados e rascunhos ficam fora. A consulta não confirma cobertura ou validade jurídica e não altera o contrato.

A migração 018 acrescenta uma consulta com as permissões do usuário e as políticas das tabelas existentes. A consulta anterior permanece igual. O identificador da nova lista identifica o contrato, não um registro de garantia fabricado.

Teste de banco cobre rascunho, ausência de cadastro, garantia incluída, revisão posterior sem garantia, encerramento e isolamento por empresa/perfil. Nenhum dado de cliente é criado para instalar a consulta.

A migração 018 foi aplicada no banco real e conferida com execução sob as permissões do usuário, sem leitura anônima ou atualização pela consulta. Teste de banco afetado, verificação de tipos, análise do código e geração da versão passaram. A seleção da nova visão no navegador deverá ser conferida após publicação.

Pacote para upload pelo usuário: `release.local/zimob-sem-garantia-20261011.zip`, incluindo melhorias anteriores.
