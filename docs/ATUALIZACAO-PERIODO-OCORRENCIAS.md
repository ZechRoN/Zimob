# Período personalizado de retornos — 11/10/2026

Na Central de ocorrências, selecione **Período personalizado** no prazo do retorno e informe as datas inicial e final. A consulta inclui os dois dias e combina o intervalo com título, responsável, código do contrato, categoria, urgência e situação. Mudanças reiniciam a paginação.

O período considera atendimentos em andamento, com data de retorno definida. Os indicadores gerais continuam representando toda a carteira. Limpar filtros retorna aos atendimentos em andamento.

Datas inexistentes, campos vazios e intervalo invertido exibem uma orientação e impedem a consulta da lista. Os limites são janeiro de 1900 e dezembro de 2199. A validação preserva os dias de calendário, sem conversão para horário local.

Foi corrigida a consulta da lista: contagem indisponível agora produz erro com nova tentativa, em vez de zero ocorrências. As permissões do banco permanecem iguais; não exige migração.

Teste de período cobre ano bissexto, mesmo dia, datas inexistentes, intervalo invertido e limites. A tela publicada deverá ser conferida após o upload.

O teste de período, verificação de tipos, análise do código e geração da versão passaram. Não foi executada novamente a suíte completa nem conferida a nova seleção no navegador nesta entrega.

Pacote para publicação pelo usuário: `release.local/zimob-periodo-ocorrencias-20261011.zip`, incluindo melhorias anteriores.
