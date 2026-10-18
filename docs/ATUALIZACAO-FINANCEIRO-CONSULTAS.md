# Confiabilidade das consultas financeiras

11/10/2026.

Receitas, despesas e comissões passam a propagar os erros de consulta. Antes,
a resposta sem dados era convertida em lista vazia mesmo quando continha erro,
permitindo mostrar totais zero indevidos. A tela agora distingue carregamento,
ausência de imobiliária selecionada, erro de acesso e erro financeiro.

Em falha de qualquer uma das três consultas, os totais ficam indisponíveis e
Tentar novamente refaz todas elas. Não é exibido saldo parcial como completo.
Nenhum lançamento, recebimento, transferência ou emissão fiscal é criado.

Migração 011 instalada no banco real nesta entrega. Tabela e função confirmadas,
RLS ativa, sem leitura/execução anônima nem inserção direta por authenticated.

Tipos, lint, 50 testes e build passaram. O build mantém o aviso anterior de
arquivo principal acima de 500 kB. Esta correção de interface não exige SQL novo.

Integrações pendentes: habilitação do convênio/API Sicredi, configuração fiscal
por emitente/município/canal, provedor e remetente de e-mail, infraestrutura
segura de execução e homologação. Não há promessa de boleto, pagamento, repasse
ou NFS-e confirmados sem resposta dos serviços correspondentes.

Pacote para upload pelo usuário:
release.local/zimob-financeiro-checklists-20261011.zip

Validação local: erro HTTP 503 simulado em receitas ocultou todos os totais; após recuperar a resposta, Tentar novamente restaurou a tela. Não foram enviados lançamentos fictícios ao banco real.

