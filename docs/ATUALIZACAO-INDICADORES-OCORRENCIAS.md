# Consulta dos indicadores — 11/10/2026

Os dez indicadores da Central de ocorrências passam de dez consultas separadas para uma chamada ao banco. Os totais são calculados em uma única leitura, com a mesma imobiliária e data de referência. A lista filtrada e os checklists permanecem consultas próprias.

Mantém as regras de em andamento, atrasados, hoje, urgentes, sem retorno, próximos sete dias, aguardando proprietário/orçamento, agendados e em execução. Atendimentos concluídos não entram. Retornos nos próximos sete dias incluem o último dia e excluem hoje.

A migração 019 acrescenta a consulta com execução sob permissões do usuário e validação de imobiliária e data. Não altera dados de clientes. O acesso exige os mesmos perfis das ocorrências. Respostas incompletas ou inválidas produzem erro com nova tentativa, sem mostrar zeros inventados.

O teste do banco afetado confere totais, mudança para aguardando orçamento, exclusão após conclusão, empresa não autorizada e data inválida.

Pacote para upload pelo usuário: `release.local/zimob-indicadores-ocorrencias-20261011.zip`, incluindo melhorias anteriores.

## Validação e publicação

Migração 019 instalada no Supabase real em 11/10/2026. Verificado que a função respeita as permissões do usuário e não permite execução anônima. Teste de ocorrências, verificação de tipos, lint e build passaram. A interface com a nova consulta ainda deve ser conferida após o upload; a suíte completa não foi repetida nesta entrega.

