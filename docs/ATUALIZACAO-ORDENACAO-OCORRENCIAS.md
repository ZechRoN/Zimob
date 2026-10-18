# Ordenação da central de ocorrências

A central oferece três opções: próximo retorno, cadastro mais recente e cadastro mais antigo. A escolha vale para toda a consulta, antes da paginação, e para as exportações da página e de todos os resultados.

Próximo retorno mantém as datas mais próximas primeiro, com atendimentos sem data no final. Em datas iguais, prioriza os cadastros mais recentes. As outras duas opções usam a data de criação do atendimento; não representam a última alteração. Todas utilizam o identificador como desempate para manter uma ordem consistente entre páginas.

A troca de ordem volta à primeira página e mantém os filtros. Limpar filtros ou selecionar um indicador restaura a ordem por próximo retorno. A planilha registra a ordenação utilizada. Os indicadores da carteira permanecem independentes da ordenação.

Não exige migração do banco nem altera registros. A conferência das três opções na interface publicada permanece pendente após o upload.

Validação: verificação de tipos, lint e build passaram. ZIP conferido com index.html e .htaccess. Não foram acrescentados testes automatizados para esta alteração de ordenação; a suíte completa não foi repetida.

## Prazo em dias
A central apresenta retorno atrasado há N dias ou retorno em N dias, além da data. Conta dias de calendário, usando a referência de Fortaleza. Concluídos e atendimentos sem retorno mantêm suas identificações. Testes cobrem virada de ano, fevereiro bissexto, retorno hoje e conclusão. Não exige migração. Conferência visual após publicação pendente.

Validação dos prazos: quatro testes de agenda, tipos, lint e build passaram. Pacote conferido. Suíte completa não repetida.
