# Documentos privados do contrato

Entrega de 11/10/2026. O detalhe de Locações possui a seção Documentos do contrato para contrato assinado, vistoria, aditivos e outros arquivos em PDF, JPEG, PNG ou WebP até 10 MB.

Reutiliza o fluxo existente de documentos privados: título obrigatório, envio pendente, confirmação após o recebimento do arquivo, recuperação de pendências, download autorizado e arquivamento/restauração. Cada novo envio preserva os anteriores. Acesso pelos perfis de administração e financeiro, conforme as políticas existentes. Documentos podem ser adicionados também a contratos encerrados para manter seu arquivo operacional.

Anexar um documento não assina, renova nem altera os termos do contrato; aditivos que mudem valores e vigência ainda dependem da implementação desse fluxo próprio. Não são criados links públicos ou enviados arquivos a clientes automaticamente.

## Banco e validação

A migração `202610110014_contract_documents.sql` foi aplicada ao Supabase real em 11/10/2026. Acrescenta vínculo ao contrato com chave composta por imobiliária e contrato e exige exatamente um vínculo entre pessoa, imóvel, ocorrência e contrato. Preserva as políticas de acesso e os metadados imutáveis existentes.

A conferência no banco real confirmou coluna instalada, vínculo exclusivo, RLS ativo, leitura anônima negada e bucket privado. Nenhum arquivo ou dado de cliente foi criado na validação.

Typecheck, lint, testes e build passaram. O teste PostgreSQL verifica envio vinculado, confirmação somente após recebimento, impedimento de troca de vínculo, arquivo anterior preservado, bloqueio de vínculo cruzado e isolamento de leitura de documentos e arquivos por imobiliária e perfil. Os testes existentes de documentos de pessoas, imóveis e ocorrências continuam passando.

Navegador local: seção, formulário e lista vazia conferidos com dados fictícios, sem erros ou avisos no console. Não foi realizado upload pelo navegador; a persistência foi exercitada no teste PostgreSQL.

## Publicação

Pacote: `release.local/zimob-documentos-contratos-20261011.zip`. O usuário fará o upload no cPanel. A migração 014 já está aplicada; não deve ser executada novamente. Este pacote inclui as melhorias anteriores de parcelas e consultas de garantias/vencimentos.
