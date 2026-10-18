# Contas bancárias e documentos privados

Continuação autorizada do plano de locações. Entrega: contas vinculadas a pessoas,
documentos privados vinculados a pessoas ou imóveis, isolamento por imobiliária e auditoria.
Dados bancários são cadastrais; não iniciam pagamentos nem representam validação bancária.

- [x] Testes de isolamento, vínculos, histórico e armazenamento privado.
- [x] Migração com contas, documentos e permissões de armazenamento.
- [x] Interface de contas e documentos, envio, recuperação, download e arquivamento.
- [x] Verificação de tipos, lint, testes, build e documentação de instalação.

Contas não são sobrescritas: correções exigem arquivar e cadastrar outra conta.
Documentos não são sobrescritos: novos envios preservam os anteriores; arquivamento é reversível.
Somente proprietário da imobiliária, administrador, financeiro e Master acessam estes dados.
PDF, JPEG, PNG e WebP até 10 MB. Vídeos e portais ficam para a etapa de ocorrências.
Arquivos não recebem URL pública; downloads usam sessão autenticada.
Envios incompletos podem ser reenviados ou finalizados se o arquivo já chegou ao armazenamento.

## Resultado da verificação

- Testes das tabelas escritos antes da migração: falharam por ausência das novas tabelas; passaram após implementação.
- `npm run typecheck` e `npm run lint`: sucesso.
- `npm test`: 34 testes aprovados. Inclui acesso entre empresas, corretor/financeiro,
  suspensão, integridade de vínculos, imutabilidade, arquivamento e regras do bucket privado.
- `npm run build`: sucesso; permanece o aviso existente de pacote JavaScript acima de 500 kB.
- Navegador Edge com dados simulados: cadastrar/arquivar/reativar conta, upload de pessoa,
  download, falha e reenvio, upload de imóvel, arquivamento/restauração, restrição do corretor
  e ausência de rolagem horizontal no modal em 390 px. Nenhum erro de execução de página.
- Primeiro teste do reenvio aguardava o desaparecimento do rótulo do botão, que muda durante
  o envio. A espera foi corrigida para aguardar a saída do status pendente; o fluxo passou.
- Revisão independente pela skill requesting-code-review: nenhum defeito importante encontrado.
- Banco e armazenamento remotos não foram alterados. A simulação de objetos de armazenamento
  não substitui a homologação do serviço Supabase após aplicar a migração.

Instalação: `docs/ATUALIZACAO-CONTAS-DOCUMENTOS.md`.
Próxima etapa funcional: contratos e prévia mensal, com regras de encargos e proporcionalidade explícitas.
