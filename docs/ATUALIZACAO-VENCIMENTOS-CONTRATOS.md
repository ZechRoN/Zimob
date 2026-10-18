# Vencimentos de contratos

11/10/2026 — Locações → Vencimentos de contratos.

Consulta dos contratos ativos por término de vigência: de hoje até 30 dias
corridos, incluindo ambas as datas, ou término anterior a hoje. O dia é definido
em Fortaleza. Contratos encerrados e rascunhos não entram na fila. Um contrato
que termina hoje recebe a indicação Termina hoje.

Cada cartão mostra código, término, aluguel e acesso ao detalhe. A consulta é
feita no banco com filtro da imobiliária e período, ordenada por término e ID,
com vinte contratos por página. O total corresponde ao filtro inteiro.
Erro ou contagem ausente mostra falha recuperável, sem apresentar carteira zero.
Atualizar vencimentos refaz a consulta. Alterações contratuais invalidam a fila.

A visão acompanha datas; não renova nem encerra contratos, calcula reajuste,
envia alertas externos ou indica inadimplência de aluguel. Renovação formal e
aditivos seguem como funcionalidades futuras. Nenhuma migração nova é exigida.
A migração 011 de checklists já está instalada no banco real.

Teste de janela de trinta dias passou para virada do ano e fevereiro comum e
bissexto. Verificações de tipos, lint e build fazem parte da preparação do ZIP.

Pacote para upload pelo usuário:
release.local/zimob-vencimentos-contratos-20261011.zip

Tipos, lint e build concluídos com sucesso. Aviso anterior de pacote principal acima de 500 kB permanece. Consulta e integração revisadas no código; não houve homologação visual ou criação de dados no banco real nesta entrega.


Complemento — 11/10/2026: cartões agora mostram imóvel, locador e locatário atuais, consultados em lote e restritos à imobiliária. Falha ou ausência de cadastros vinculados exige nova consulta. Tipos, lint e build passaram. Conferência visual fictícia confirmou Termina hoje, nomes, ausência de contratos vencidos e abertura do detalhe. Pacote atualizado: release.local/zimob-vencimentos-participantes-20261011.zip.

