# Ajustes de cadastros, locações e vitrine

Escopo autorizado pelos dez comentários e pelos erros informados. Execução sem novas rodadas de aprovação, conforme preferência do usuário.

- [x] Identificar a constraint do contrato; validar participantes, datas e valores com mensagens claras.
- [x] Aceitar valores monetários brasileiros em propostas e locações, evitando texto formatado em input number.
- [x] Botões para gerar códigos únicos por tipo de imóvel e para contratos; preservar códigos existentes.
- [x] Consulta automática ao completar CEP, preservando número/complemento e alterações do usuário durante a resposta.
- [x] Fotos públicas até 15 MB, com validação no formulário e limite do bucket compatíveis.
- [x] Administração percentual ou fixa, com escolha antes de preencher; valor fixo proporcional optativo. Preservar contratos e fechamentos anteriores e levar o modo aos aditivos.
- [x] Pipeline Contrato/Finalizado, sem perder estágios intermediários.
- [x] Growth: ocorrências sem resposta e sem tratativa, com definições explícitas, permissões e contagem completa.
- [x] Vitrine: filtros combinados e total com/sem condomínio; header/footer legíveis. Não publicar endereço completo; manter cidade/bairro.
- [x] Testes, revisão, banco real e pacote cumulativo. Upload cPanel pelo usuário.

Frentes independentes delegadas pela skill dispatching-parallel-agents: vitrine; pipeline/Growth. Cadastro, códigos e cálculo integrados pelo agente principal com revisões independentes. Nenhuma liberação de cliente, importação real, alteração financeira de contrato real ou emissão bancária/fiscal durante os testes.


Pedido adicional atendido: upload da logo em Configurações > Vitrine, PNG/WebP/JPEG/JPG até 5 MB, substituição do nome no cabeçalho e destaque, prévia, remoção e retorno ao nome se a imagem falhar. O bucket de logos existente foi preservado.

Banco real kfobwttzodrmfuutuxhk atualizado no editor principal com as três novas migrações em uma transação. Resultado observado: administracao_fixa=true, gerar_codigos=true, alertas_ocorrencias=true, limite_fotos_mb=15 e CHECK ((landlord_id <> tenant_id)) preservada. Não foram alterados contratos de clientes nem emitidos pagamentos.

Entrega do site: release.local/zimob-cadastros-vitrine-logo-20261106.zip. Aplicação no cPanel pelo usuário. Pacote contém index.html, .htaccess e assets, sem código fonte, migrações, arquivos de ambiente ou dados de teste. As funções do banco estão instaladas; a interface requer este upload.

Conferência visual local com componentes reais e dados fictícios: código CT/SO, validação de partes distintas, envio de aluguel R$ 2.000,00 e taxa fixa R$ 180,00, CEP 01001000 com número/complemento preservados, filtros combinados com total de condomínio, navegação móvel e upload/remoção de logo. Capturas em tmp/vitrine-ajustes-logo-20261106.png e tmp/banco-ajustes-logo-20261106.png.

Limites deliberados: endereço completo continua interno; cidade e bairro permanecem públicos para os filtros pedidos. Fotografias até 15 MB; logos até 5 MB. A administração fixa é integral por competência por padrão, com proporcionalidade opcional. Código gerado pode deixar intervalos quando o formulário é cancelado. Uploads de logo não são apagados após resposta de salvamento ambígua para não quebrar uma imagem já salva no servidor.

Validação final após congelar as fontes: npm test 119/119, typecheck e lint sem erros, build concluído. Testes unitários/SQL cobrem administração fixa e revisões, isolamento, CEP concorrente, tamanho de foto, geração de códigos, pipeline, Growth e privacidade pública. A primeira rodada ocorreu enquanto o novo arquivo de logo estava sendo criado; a rodada final completa acima passou. ZIP final conferido: 157 arquivos, index.html e .htaccess presentes; nenhum src/tmp/supabase/.env/SQL.
