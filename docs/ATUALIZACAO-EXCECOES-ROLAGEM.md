# Ajustes por competência e barra de rolagem

09/10/2026 — implementação local, não publicada.

## Aparência

Barra nativa de rolagem com o azul do sistema, trilho discreto, cantos arredondados e
destaque ao passar o mouse. Aplica-se a páginas e janelas, incluindo a rolagem interna.
As áreas de rolagem personalizadas também usam a cor da marca.

A rolagem suave utiliza o comportamento nativo do navegador para navegação programática
e âncoras. Não intercepta a roda do mouse nem modifica os gestos de toque. A preferência
do sistema por movimento reduzido é respeitada. Cor e aparência acompanham o tema claro
ou escuro; navegadores com scrollbar gerenciada pelo sistema podem apresentar diferenças.

## Ajustar um encargo em somente um mês

Em **Locações → Abrir contrato → Encargos → Ajustar competência**:

1. Escolher o mês dentro da vigência do encargo.
2. Selecionar **Não cobrar este encargo** ou **Substituir o valor deste encargo**.
3. Informar justificativa; na substituição, informar o valor final daquele mês.
4. Salvar e conferir a prévia na mesma competência.

O valor substituto não recebe nova proporcionalidade. Exemplo: IPTU de R$ 100 pode ficar
em R$ 45,67 apenas em março. Fevereiro e abril continuam seguindo o encargo original.
Não cobrar mostra item de valor zero na prévia, com a justificativa, preservando a explicação.
**Restaurar regra mensal** desativa o ajuste com confirmação e preserva a auditoria.
Há uma lista paginada de competências com ajustes registrados, inclusive os restaurados.

Somente um registro de ajuste existe por encargo/competência; novas alterações atualizam
esse registro com histórico na auditoria. Justificativa obrigatória, até 1.000 caracteres.
Um encargo arquivado não participa do cálculo, mesmo que tenha ajustes. Mudar a vigência
do encargo pode deixar ajustes registrados fora do período aplicável; a prévia sempre
respeita a vigência atual. Ajustes não estendem o período do contrato.

As prévias continuam recalculáveis e não são cobranças fechadas. Nada é emitido, enviado,
recebido ou transferido. Permissões mantidas: titular, administrador, financeiro e Master,
com isolamento por imobiliária e auditoria das alterações.

## Instalação

Aplicar `supabase/migrations/202610090007_rental_exceptions.sql` uma vez, em transação,
após as migrações anteriores até 006. Depois publicar o frontend, incluindo `.htaccess`.
A mudança da barra é visual; o ajuste por competência depende da migração 007.
O ZIP contém somente o frontend compilado. A migração é aplicada separadamente.

Homologar ajuste, restauração, mês adjacente, mês parcial e bloqueio entre imobiliárias
no ambiente remoto. A verificação local utiliza PGlite e navegador com dados simulados.
