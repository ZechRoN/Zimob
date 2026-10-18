# Retornos nos próximos sete dias

11/10/2026 — planejamento antecipado dos atendimentos.

A central tem um indicador e uma opção de filtro para os próximos sete dias.
O período exclui hoje e inclui o sétimo dia à frente da referência de Fortaleza.
Por exemplo, em 11/10, considera 12/10 até 18/10. Concluídos não entram.
A tela informa os limites do período selecionado.

O indicador conta toda a carteira da imobiliária, independentemente da página.
Clicar limpa filtros anteriores e abre a primeira página da fila. O filtro manual
pode ser combinado com urgência, responsável, contrato, situação, título e tipo.
A referência se atualiza com a mudança do dia ou retorno do foco à janela.

Testes do calendário cobrem passagem de mês, ano e fevereiro bissexto.
Nenhuma ocorrência é alterada, nem há envio ou efeito financeiro.

Publicação pelo usuário: release.local/zimob-retornos-semana-20261011.zip.
O pacote reúne as melhorias anteriores. Não há migração nova; a 011 permanece
necessária para os checklists e ainda pendente na instalação real.

Homologação visual com dados fictícios confirmou o sétimo dia incluído e o oitavo
excluído, com contador igual à lista. Hoje e atrasados ficaram fora do período.
Nenhum registro fictício foi enviado ao Supabase real.

Validação final: 48 testes, tipos, lint e build passaram. Permanece o aviso anterior
de pacote principal acima de 500 kB. ZIP conferido com index.html e .htaccess,
sem configuração fictícia de homologação.
