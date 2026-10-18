# Ajustes por competência e rolagem

Continuação autorizada: exceção de encargo por mês, sem alterar a regra recorrente.
O operador escolhe não cobrar ou substituir o valor final daquele mês, com motivo obrigatório.
Substituição representa o valor final, sem nova proporcionalidade. Remover exceção restaura
a regra mensal. Auditoria registra mudanças; prévias continuam recalculáveis, sem cobrança emitida.

- [x] Testar isolamento, vigência e substituição/remoção de encargo em uma competência.
- [x] Tabela de exceções, permissões e integração ao cálculo existente.
- [x] Interface de ajuste em cada encargo e identificação na prévia.
- [x] Scrollbar azul, arredondada, temas claro/escuro e movimento reduzido.
- [x] Verificação, revisão e pacote de atualização.

## Verificação

- Teste escrito antes da migração falhou por ausência da tabela e passou após implementação.
- Suite completa: 38 testes aprovados, incluindo meses adjacentes, ajuste final sem nova
  proporção, restauração, duplicidade, vigência, imutabilidade, arquivamento e acesso por empresa.
- Typecheck, lint e build aprovados. Mantido aviso pré-existente de bundle acima de 500 kB.
- Navegador Edge com dados simulados: não cobrar, substituir, restaurar, atualização de prévia,
  contratos, tela móvel e bloqueio de corretor. Nenhum erro de execução de página.
- Estilos computados: azul claro #2563EB, azul do tema escuro #60A5FA, espessura 10 px,
  scroll-behavior smooth e auto ao solicitar movimento reduzido. Inspeção visual com
  barras nativas habilitadas no navegador de testes.
- Revisão independente: nenhum defeito importante identificado.
- Pacote `release.local/zimob-excecoes-scroll-20261009.zip`: 151 arquivos, index.html e
  .htaccess presentes, nenhum arquivo de ambiente.
- Migração e publicação remotas não realizadas. Instruções em
  `docs/ATUALIZACAO-EXCECOES-ROLAGEM.md`.
