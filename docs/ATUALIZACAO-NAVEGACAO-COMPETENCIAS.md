# Navegação das competências — 11/10/2026

Em Locações → Fechamentos pendentes, os atalhos **Mês anterior**, **Mês seguinte** e **Mês atual** permitem percorrer as competências sem preencher novamente o campo de mês.

Cada troca reinicia a paginação e consulta as pendências do mês escolhido. Mês atual usa a data de Fortaleza. O campo manual permanece disponível. Os atalhos anterior e seguinte são desabilitados quando o campo está inválido ou ultrapassariam janeiro de 1900/dezembro de 2199; Mês atual permite recuperar uma seleção inválida.

O cálculo usa números de competência, sem conversão de data ou fuso. O teste cobre mudança de ano nos dois sentidos, fevereiro, limites e entradas inválidas.

Não é necessária nova migração. A consulta da migração 015 permanece igual. O pacote de publicação inclui as melhorias anteriores e será enviado ao cPanel pelo usuário.
