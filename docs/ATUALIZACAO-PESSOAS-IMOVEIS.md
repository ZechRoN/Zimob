# Primeiro incremento de locações: pessoas e imóveis

Data: 09/10/2026. Implementação local; migração ainda não aplicada em produção.

## Entrega

- Menu **Pessoas**: cadastro e edição PF/PJ, contatos, observações e múltiplos papéis (proprietário, locador, locatário, fiador, beneficiário e representante).
- CPF/CNPJ opcionais, com formato normalizado e unicidade por imobiliária. O formato do CNPJ admite letras nas primeiras 12 posições; os dois caracteres finais são numéricos. Validação de formato não equivale a consulta ou confirmação de cadastro na Receita.
- Busca por nome, documento, email, telefone e representante; filtro por PF/PJ e situação; paginação. Arquivamento/reativação preservam os vínculos.
- Imóveis: endereço completo, condomínio, código, suítes, vagas, áreas total/útil, valores cadastrais de IPTU/condomínio e preservação das fotos.
- Proprietário vinculado ao cadastro de pessoas e informações internas: inscrição de IPTU, concessionárias/instalações de água e energia, administradora e observações.
- Edição do endereço preserva atributos legados; mudanças comerciais e internas são gravadas na mesma transação. Falha de permissão ou vínculo desfaz a operação.
- Histórico de criação/alteração de pessoas e dados internos registrado em `registry_audit`, com usuário, data e antes/depois. A visualização dedicada desse histórico será um incremento posterior.
- Estados de carregamento, ausência de dados, falta de migração e tentativa de recuperação na interface.

## Permissões

Pessoas e leitura dos dados internos: Master, titular, administrador e financeiro. Edição dos dados internos do imóvel: Master, titular e administrador. Corretor e captador continuam com os dados comerciais do imóvel, sem acesso aos novos documentos pessoais/códigos internos. Financeiro não ganha permissão de editar dados comerciais de imóveis.

As regras são verificadas no banco, inclusive quando uma chamada é feita diretamente à API. Um proprietário de outra imobiliária, arquivado ou sem papel de proprietário não pode ser escolhido para um novo vínculo. Vínculos anteriores de pessoas arquivadas são mantidos.

Os campos legados `owner_name`, `owner_email` e `owner_phone` não são migrados nem removidos automaticamente. Cadastros antigos precisam de revisão para vínculo com pessoa; isso evita deduplicação equivocada. A vitrine continua usando a lista explícita de campos públicos existente e não expõe as novas tabelas.

## Instalação

1. Conferir o histórico de migrações do ambiente e executar **uma vez**, em transação, `supabase/migrations/202610090004_people_properties.sql`, depois das migrações anteriores. Não repetir a migração base.
2. Conferir o sucesso da migração e as permissões antes de publicar o frontend. A nova tela de imóveis usa `zimob_save_property`; publicar o frontend primeiro impediria seu salvamento até a migração estar disponível.
3. Compilar e publicar o frontend pelo processo habitual, incluindo `.htaccess` na HostGator.
4. Testar com uma conta autorizada: cadastrar pessoa, editar imóvel, selecionar proprietário, conferir vitrine e conferir bloqueio de corretor/outra imobiliária.

A migração só cria estruturas, funções, políticas e índices. Nenhum cliente real é importado e não há emissão de boleto, envio de mensagem ou transferência financeira.

## Limites e próximos incrementos

Esta é a primeira parte da etapa 1 do plano geral. Ainda faltam contas bancárias/beneficiários, armazenamento e interface de documentos privados, importação e cadastro de contratos. CPF/CNPJ são verificados quanto ao formato e duplicidade, sem verificação de dígitos de controle ou consulta oficial. A busca de imóveis usa os registros carregados pelo catálogo administrativo existente; a paginação de grandes carteiras será ampliada junto à importação.

O cadastro de IPTU/condomínio não gera cobrança. Vigência, parcelamento e exceções pertencerão ao motor de contratos. Arquivos pessoais não devem ser adicionados ao campo de fotos públicas.

## Validação

Os resultados finais dos testes e da revisão constam no registro do plano `docs/superpowers/plans/2026-10-09-pessoas-imoveis.md`. Os testes de interface utilizam respostas simuladas; não equivalem a homologação do banco remoto.
