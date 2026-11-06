export type TutorialStep = { title: string; body: string; target?: string };
export type TutorialGuide = { id: string; steps: TutorialStep[] };
export const propertyTutorialSteps: TutorialStep[] = [
  {
    title: "Título do imóvel",
    body: "Use um título claro que identifique o imóvel no cadastro e na vitrine.",
    target: "#property-title",
  },
  {
    title: "Descrição",
    body: "Descreva o imóvel, seus diferenciais e as condições relevantes para os interessados.",
    target: "#property-description",
  },
  {
    title: "Endereço",
    body: "Informe o CEP para consultar o endereço e confira número e complemento.",
    target: "#property-zip_code",
  },
  {
    title: "Características",
    body: "Preencha quartos, suítes, banheiros, vagas e áreas conforme as características reais.",
    target: "#property-bedrooms",
  },
  {
    title: "Valores",
    body: "Informe o preço e os valores cadastrais. IPTU e condomínio deste formulário não criam encargos de locação automaticamente.",
    target: "#property-price",
  },
  {
    title: "Fotografias",
    body: "Adicione fotos permitidas dentro do limite apresentado. As fotos existentes são preservadas.",
    target: "#property-photo",
  },
  {
    title: "Salvar cadastro",
    body: "Revise os dados e encerre o guia para salvar. O tutorial não envia nem altera este cadastro.",
    target: '[data-tour-modal="current"] button[type="submit"]',
  },
  { title: "Tudo pronto!", body: "Agora você pode preencher e revisar o cadastro com segurança." },
];
export const shouldAutoStart = (status?: string) => status === undefined;
const pages: Record<string, [string, string, string]> = {
  comissoes: [
    "Comissões",
    "Consulte as comissões registradas e a situação de pagamento.",
    "Confira corretor, percentual e valor antes de registrar ou atualizar um pagamento.",
  ],
  onboarding: [
    "Cadastro da imobiliária",
    "Preencha os dados da empresa para preparar seu espaço de trabalho.",
    "Confira os dados do responsável antes de concluir o cadastro.",
  ],
  dashboard: [
    "Dashboard",
    "Acompanhe os indicadores da imobiliária. Os totais dependem dos registros disponíveis para seu perfil.",
    "Consulte os indicadores e os registros recentes para organizar o próximo atendimento.",
  ],
  leads: [
    "Leads",
    "Cadastre interessados e acompanhe o atendimento. Pesquise os registros antes de criar uma nova pessoa interessada.",
    "Use os filtros e as ações de cada lead para revisar o contato e a negociação.",
  ],
  imoveis: [
    "Imóveis",
    "Cadastre dados, fotos, valores e proprietário. O CEP ajuda a preencher o endereço; confira número e complemento.",
    "Os filtros ajudam a localizar imóveis. Abra o cadastro para revisar detalhes e documentos.",
  ],
  pessoas: [
    "Pessoas",
    "Organize proprietários, locadores, locatários e fiadores. Uma pessoa pode ter mais de um papel.",
    "Pesquise antes de cadastrar. Dados bancários e documentos privados têm acesso restrito.",
  ],
  locacoes: [
    "Locações",
    "Vincule imóvel, locador e locatário. Confira termos e encargos antes de ativar o contrato.",
    "A prévia calcula a competência; o fechamento preserva os valores aprovados. Recebimentos manuais não dão baixa no banco.",
  ],
  pipeline: [
    "Pipeline",
    "Acompanhe a etapa de cada negociação no funil da imobiliária.",
    "Consulte os cartões e atualize sua etapa conforme o andamento real da negociação.",
  ],
  visitas: [
    "Visitas",
    "Organize visitas, responsáveis e horários. Registre o resultado depois do atendimento.",
    "Filtre os agendamentos e registre feedback para que a equipe acompanhe o cliente.",
  ],
  propostas: [
    "Propostas",
    "Registre as condições oferecidas pelo interessado e acompanhe a resposta.",
    "Aceitar proposta não cria receita automaticamente. Confira e registre o financeiro separadamente.",
  ],
  financeiro: [
    "Financeiro",
    "Registre receitas e custos da imobiliária, separados dos valores de terceiros.",
    "Consulte categorias, datas e comissões. O saldo previsto depende dos lançamentos cadastrados.",
  ],
  relatorios: [
    "Relatórios",
    "Consulte o desempenho com base nos registros e no período selecionado.",
    "Confira os filtros antes de interpretar ou exportar os resultados.",
  ],
  equipe: [
    "Equipe",
    "Gerencie integrantes e seus perfis de acesso à imobiliária.",
    "Convites e alterações de papel devem refletir a responsabilidade de cada integrante.",
  ],
  configuracoes: [
    "Configurações",
    "Atualize dados da imobiliária, aparência, vitrine e preferências conforme seu perfil.",
    "Escolha uma aba para configurar cada área. Preferências de envio dependem das integrações disponíveis.",
  ],
  plano: [
    "Plano e licença",
    "Confira o plano, o período de teste e os limites apresentados para sua imobiliária.",
    "Revise as opções e condições antes de solicitar uma mudança. Os valores são os exibidos na tela atual.",
  ],
  painel: [
    "Painel Master",
    "Consulte indicadores administrativos das imobiliárias cadastradas.",
    "Selecione a imobiliária correta antes de revisar dados e acessos.",
  ],
  "lista-imobiliarias": [
    "Imobiliárias",
    "Pesquise e gerencie as imobiliárias cadastradas no Zimob.",
    "Confira a conta selecionada antes de executar ações administrativas.",
  ],
  "nova-imobiliaria": [
    "Nova imobiliária",
    "Informe os dados da empresa e do responsável pelo acesso.",
    "Confira os campos e as condições exibidas antes de salvar.",
  ],
};
const growth: TutorialStep[] = [
  {
    title: "Conheça seu assistente de oportunidades",
    body: "Esta ferramenta analisa os registros do seu sistema e identifica situações que merecem atenção. Ela apresenta sugestões baseadas em regras, mas não envia mensagens automaticamente.",
    target: '[data-tour="page-header"]',
  },
  {
    title: "Leads esquecidos",
    body: "Aqui você identifica leads que estão há mais de 15 dias sem contato e ainda não foram fechados. Utilize essa informação para retomar oportunidades de negociação.",
    target: '[data-tour="growth-forgotten"]',
  },
  {
    title: "Visitas sem follow-up",
    body: "Este indicador mostra visitas concluídas que ainda não possuem feedback registrado, ajudando sua equipe a acompanhar os clientes após as visitas.",
    target: '[data-tour="growth-noFollowup"]',
  },
  {
    title: "Propostas paradas",
    body: "Aqui aparecem propostas que estão em análise há mais de três dias, permitindo identificar negociações que precisam de acompanhamento.",
    target: '[data-tour="growth-stalled"]',
  },
  {
    title: "Imóveis com baixa atividade",
    body: "Identifique imóveis que não recebem visitas ou contatos há 30 dias ou mais e avalie oportunidades para melhorar sua divulgação.",
    target: '[data-tour="growth-lowProps"]',
  },
  {
    title: "Listagens detalhadas",
    body: "Clique nas seções para expandir as informações e consultar os registros relacionados a cada indicador.",
    target: '[data-tour="growth-lists"]',
  },
  {
    title: "Regras",
    body: "O selo informa que as sugestões usam regras sobre os registros. Ele não é um botão e não envia mensagens nem executa ações automaticamente.",
    target: '[data-tour="growth-rules"]',
  },
  {
    title: "Tudo pronto!",
    body: "Tudo pronto! Agora você já conhece os principais indicadores do AI Growth Engine e pode acompanhar suas oportunidades com mais facilidade.",
  },
];
export function tutorialFor(path: string): TutorialGuide | null {
  if (path === "/app/ai-growth") return { id: path, steps: growth };
  if (path === "/proprietario" || path === '/locatario')
    return {
      id: path,
      steps: [
        {
          title: path==='/locatario'?'Portal do locatário':"Portal do proprietário",
          body: "Consulte apenas os contratos liberados para sua conta. Abra os atendimentos para conversar com a imobiliária.",
          target: "h1",
        },
        {
          title: "Contratos, atendimentos e demonstrativos",
          body: "Use estas abas para consultar seus vínculos, abrir atendimentos e acompanhar mensagens e anexos compartilhados. Os demonstrativos dependem de liberação financeira pela imobiliária. Uma mensagem não aprova orçamento nem autoriza desconto.",
          target: '[data-tour="portal-navigation"]',
        },
        { title: "Tudo pronto!", body: "Use Ajuda para rever este guia quando precisar." },
      ],
    };
  if (!/^\/(app|master)\//.test(path)) return null;
  const info = pages[path.split("/").at(-1)!];
  if (!info) return null;
  return {
    id: path,
    steps: [
      { title: info[0], body: info[1], target: '[data-tour="page-header"], main h1' },
      {
        title: "Ferramentas da página",
        body: info[2],
        target: '[data-tour="page-actions"], main input, main button',
      },
      {
        title: "Menu principal",
        body: "Use o menu para navegar entre as áreas liberadas para seu perfil. No celular, abra o menu pelo botão no cabeçalho.",
        target: '[data-tour="sidebar"] a, [data-sidebar="trigger"]',
      },
      ...(path.startsWith("/app/")
        ? [
            {
              title: "Acesso à busca de imóveis",
              body: "Pressione Enter neste campo para abrir a área de imóveis. Use os filtros da página de imóveis para localizar os cadastros.",
              target: '[data-tour="quick-search"]',
            },
            {
              title: "Avisos e preferências",
              body: "Consulte os avisos de atendimentos e as preferências disponíveis para seu perfil. Não há envio automático por e-mail.",
              target: '[data-tour="notifications"] button',
            },
            {
              title: "Aparência",
              body: "Use este controle para alternar o tema visual da interface conforme sua preferência.",
              target: '[data-tour="theme"]',
            },
          ]
        : []),
      {
        title: "Tudo pronto!",
        body: "Você pode rever este guia a qualquer momento em Ajuda / Rever tutorial.",
      },
    ],
  };
}
export function placeTutorial(
  r: { left: number; top: number; right: number; bottom: number } | null,
  vw: number,
  vh: number,
  width: number,
  height: number,
) {
  const gap = 12;
  const clamp = (v: number, max: number) => Math.max(gap, Math.min(v, Math.max(gap, max - gap)));
  if (!r)
    return {
      left: clamp((vw - width) / 2, vw - width),
      top: clamp((vh - height) / 2, vh - height),
    };
  if (vh - r.bottom >= height + gap * 2)
    return { left: clamp(r.left, vw - width), top: r.bottom + gap };
  if (r.top >= height + gap * 2)
    return { left: clamp(r.left, vw - width), top: r.top - height - gap };
  if (vw - r.right >= width + gap * 2)
    return { left: r.right + gap, top: clamp(r.top, vh - height) };
  if (r.left >= width + gap * 2)
    return { left: r.left - width - gap, top: clamp(r.top, vh - height) };
  return { left: clamp((vw - width) / 2, vw - width), top: clamp(vh - height - gap, vh - height) };
}
