# Contas bancárias e documentos privados

Data: 09/10/2026. Desenvolvimento local; não aplicado ou publicado em produção.

## O que foi entregue

- Em **Pessoas → Contas**: múltiplas contas por pessoa, banco, agência, conta com dígito, tipo, titular e CPF/CNPJ. Arquivamento e reativação com confirmação. Para corrigir dados bancários, arquivar e cadastrar uma nova conta preserva o histórico.
- Em **Pessoas → Documentos** e **Imóveis → Documentos privados**: título livre, upload de PDF/JPEG/PNG/WebP até 10 MB, listagem paginada, data, tamanho, download autenticado, arquivamento e restauração.
- Cada envio cria um registro independente. Arquivos existentes não são sobrescritos. Não há agrupamento automático de versões nem comparação do conteúdo.
- Envio interrompido permanece identificado como pendente: **Confirmar recebimento** conclui o registro se o arquivo já estiver no armazenamento; **Selecionar para reenvio** permite tentar novamente. O reenvio exige mesmo nome, tamanho e formato, sem afirmar identidade criptográfica do conteúdo. Também é possível arquivar o registro e criar outro envio.
- Cadastro e mudanças de situação entram na auditoria existente, com usuário e antes/depois. Não há exclusão definitiva pelas telas.

## Acesso

Master, titular da imobiliária, administrador e financeiro. Corretor e captador não recebem acesso. As permissões são verificadas no banco e no armazenamento, por imobiliária, inclusive com chamadas diretas à API. Uma imobiliária suspensa perde acesso; Master mantém o acesso administrativo previsto no sistema.

O bucket `rental-documents` é **privado**, separado de `property-photos`. O aplicativo não cria links públicos ou links assinados de compartilhamento. O download usa a sessão do usuário. Arquivar oculta o arquivo na lista padrão, mas preserva o acesso aos perfis autorizados pelo filtro de arquivados.

Documentos e contas não podem mudar de pessoa/imóvel/empresa depois de criados. Pessoas arquivadas não recebem novos vínculos. O cadastro bancário não valida titularidade, CPF/CNPJ em fonte oficial ou dígitos verificadores e não realiza transferências. Não há PIX, conciliação ou aprovação de repasses nesta entrega.

## Instalação

1. Conferir as migrações já aplicadas. Se a entrega anterior ainda não foi instalada, executar primeiro `202610090004_people_properties.sql`, após as migrações anteriores.
2. Executar **uma vez, em transação**, `supabase/migrations/202610090005_bank_documents.sql` pelo processo de migração do projeto.
3. Verificar que o bucket `rental-documents` está privado, com limite de 10 MB e tipos de arquivo previstos. Conferir as políticas existentes no ambiente para que nenhuma política externa à aplicação conceda acesso amplo ao bucket.
4. Publicar o conteúdo do frontend compilado, incluindo `.htaccess` na HostGator. O ZIP contém somente os arquivos de `dist`; as migrações SQL devem ser aplicadas separadamente.
5. Homologar com usuários autorizados e de outra imobiliária: conta, anexo, download, arquivo pendente, arquivamento, bloqueio de corretor e suspensão.

O Supabase administra os arquivos binários: não apagar linhas de `storage.objects` manualmente. Esta entrega não adiciona rotina de remoção definitiva dos arquivos após exclusão de uma empresa; a retenção e limpeza administrativa continuam pendentes. A exclusão da empresa remove os cadastros e, sem eles, as políticas bloqueiam o acesso aos objetos remanescentes.

## Validação e limites

As verificações automatizadas usam PostgreSQL local (PGlite), incluindo as políticas de acesso e uma tabela simulada de objetos. A interface é testada em navegador com respostas simuladas, sem clientes reais. Isso não substitui homologação do serviço remoto de arquivos após a migração.

O histórico é preservado no banco; uma tela dedicada de auditoria, agrupamento de versões, antivírus de uploads, vídeos, importação de dados e acesso por proprietários/locatários ficam para os próximos incrementos. Documentos ainda não se vinculam a contratos, pois o cadastro de contratos será a próxima etapa.
