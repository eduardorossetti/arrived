// Conteúdo pedagógico e falas do professor centralizados aqui.

export const AULA = {
  titulo: 'Chegou?',
  tituloCompleto: 'Chegou? — o padrão Observer',
  disciplina: 'Padrões de Projeto de Software',
  curso: 'Educação em Computação · PPGCC Unesp',
}

export const ABERTURA = {
  disciplina: AULA.disciplina,
  objetivosDisciplina: [
    'Aplicar padrões de projeto para reduzir o acoplamento entre componentes.',
    'Avaliar alternativas de projeto quanto à facilidade de manutenção e extensão.',
  ],
  /** Objetivos de aprendizagem desta aula, um por nível de Bloom (sem nomear o padrão, revelado depois). */
  objetivosBloom: [
    { nivel: 'Lembrar', texto: 'citar como ficamos sabendo que algo chegou.' },
    { nivel: 'Entender', texto: 'explicar o custo de consultar sempre ou de avisar todos.' },
    { nivel: 'Aplicar', texto: 'identificar publicadora, assinantes e evento num sistema.' },
    { nivel: 'Analisar', texto: 'examinar, num artigo científico, os tipos de desacoplamento.' },
    { nivel: 'Avaliar', texto: 'comparar consulta periódica e assinatura, justificando.' },
    { nivel: 'Criar', texto: 'projetar o esqueleto de um sistema de avisos próprio.' },
  ],
  assunto: 'O Nébula chega hoje.',
  relato:
    'Uma loja vai lançar o console Nébula, mas sem hora marcada. Como avisar quem quer comprar no instante em que ele chegar ao estoque?',
  chamada: 'Vamos testar três jeitos na prática e comparar o resultado.',
}

export const PALAVRA = {
  titulo: 'Como você fica sabendo que sua encomenda chegou?',
  ajuda: 'Responda em uma palavra, com até 30 caracteres.',
  devolutiva: 'As palavras crescem conforme aparecem nas respostas da turma.',
}

export type RodadaInfo = {
  id: 'r1' | 'r2' | 'r3'
  nome: string
  instrucao: string
}

export const RODADAS: RodadaInfo[] = [
  {
    id: 'r1',
    nome: 'Rodada 1 — Ir à loja',
    instrucao: 'Use as setas ou o direcional para ir até a loja e conferir se o Console Nébula chegou.',
  },
  {
    id: 'r2',
    nome: 'Rodada 2 — A loja avisa todo mundo',
    instrucao:
      'Agora a loja envia um aviso para todos a cada produto que chega. Fique atento e clique em "Comprar" só no aviso do Console Nébula.',
  },
  {
    id: 'r3',
    nome: 'Rodada 3 — Assinatura',
    instrucao:
      'Escolha na lista qual produto você quer assinar. A loja avisará você só quando o produto assinado chegar — aí é só clicar em "Comprar".',
  },
]

export const VOTO = {
  pergunta: 'Se vocês fossem a loja, qual solução usariam? Por quê?',
  opcoes: [
    {
      id: 1 as const,
      nome: '1. Ir à loja',
      devolutiva: 'Simples de implementar, mas o cliente gasta viagens (consultas) e ainda compra atrasado.',
    },
    {
      id: 2 as const,
      nome: '2. A loja avisa todo mundo',
      devolutiva: 'Ninguém viaja à toa, mas a loja gasta recursos avisando quem não queria — e gera spam.',
    },
    {
      id: 3 as const,
      nome: '3. Assinatura',
      devolutiva: 'Só quem assinou recebe, na hora: sem viagens e sem spam. É o padrão Observer.',
    },
  ],
}

export const DIAGNOSTICO = {
  titulo: 'Por que a assinatura funcionou? — Padrão Observer',
  proposito:
    '“Observer é um padrão de projeto comportamental que permite que você defina um mecanismo de assinatura para notificar múltiplos objetos sobre quaisquer eventos que aconteçam com o objeto que eles estão observando.”',
  rodadas: [
    {
      rodada: 'Rodada 1',
      nome: 'Visitando a loja',
      texto: 'Viagens inúteis à loja (polling): ir demais desperdiça tempo; ir de menos atrasa a compra.',
    },
    {
      rodada: 'Rodada 2',
      nome: 'Enviando spam',
      texto: 'Recursos gastos avisando clientes errados (broadcast): ruído e compras por engano.',
    },
    {
      rodada: 'Rodada 3',
      nome: 'Mecanismo de assinatura (Observer)',
      texto: 'A publicadora guarda a lista de assinantes e notifica só quem assinou o evento.',
    },
  ],
  mecanismo: [
    'Mecanismo de assinatura: a publicadora mantém uma lista de assinantes e métodos públicos para adicionar e remover assinantes (subscribe/unsubscribe, ou addSubscriber/removeSubscriber).',
    'Notificação: no evento, a publicadora percorre a lista e chama o método de notificação de cada assinante — geralmente atualizar (update).',
    'Interface do assinante: todos os assinantes implementam a mesma interface, para a publicadora não depender das classes concretas dos assinantes.',
  ],
  analogia:
    'Analogia — assinaturas de revistas e jornais: em vez de ir à loja todo dia ou receber spam de tudo, você assina só o que interessa e cancela quando quiser.',
  credito: {
    url: 'https://refactoring.guru/pt-br/design-patterns/observer',
  },
  fonteExtra: 'Gamma, Helm, Johnson, Vlissides (1994). Design Patterns: Elements of Reusable Object-Oriented Software.',
}

export const PALPITE = {
  titulo: 'Qual vocês acham que era o objetivo desta aula?',
  ajuda: 'Registre sua hipótese em até 200 caracteres.',
}

export const OBJETIVO = {
  titulo: 'O objetivo desta aula',
  disciplina: ABERTURA.objetivosDisciplina,
  aula: 'Reconhecer e aplicar o padrão Observer para avisar objetos sobre eventos sem acoplá-los a quem avisa.',
}

type E1QuestionId = 'publicadora' | 'assinante' | 'evento' | 'subscribe'

export type E1Option = {
  id: string
  texto: string
  porque?: string
}

export type E1Question = {
  id: E1QuestionId
  rotulo: string
  gabarito: string
  opcoes: E1Option[]
}

export const ESTACAO1 = {
  titulo: 'Estação 1 — Papéis do Observer',
  enunciado: 'Cenário: um canal de vídeos notifica seus inscritos sempre que publica um vídeo novo.',
  perguntas: [
    {
      id: 'publicadora',
      rotulo: 'Quem é a publicadora?',
      gabarito: 'canal',
      opcoes: [
        { id: 'canal', texto: 'O canal de vídeos' },
        {
          id: 'inscritos',
          texto: 'Os inscritos do canal',
          porque: 'Os inscritos não publicam nada: eles recebem os avisos. Quem publica é o canal.',
        },
        {
          id: 'video',
          texto: 'O vídeo publicado',
          porque: 'O vídeo é o que acontece (o evento), não quem avisa. Quem avisa é o canal.',
        },
        {
          id: 'botao',
          texto: 'O botão "Inscrever-se"',
          porque: 'O botão é o jeito de assinar (subscribe), não quem publica.',
        },
      ],
    },
    {
      id: 'assinante',
      rotulo: 'Quem são os assinantes?',
      gabarito: 'inscritos',
      opcoes: [
        {
          id: 'canal',
          texto: 'O canal de vídeos',
          porque: 'O canal é quem avisa (a publicadora); assinantes são quem quer ser avisado: os inscritos.',
        },
        { id: 'inscritos', texto: 'Os inscritos do canal' },
        {
          id: 'video',
          texto: 'O vídeo publicado',
          porque: 'O vídeo é o evento, não um interessado em receber avisos.',
        },
        {
          id: 'plataforma',
          texto: 'A lista de vídeos',
          porque: 'A lista de vídeos é conteúdo do canal, não alguém que recebe notificações.',
        },
      ],
    },
    {
      id: 'evento',
      rotulo: 'Qual é o evento que dispara a notificação?',
      gabarito: 'video_publicado',
      opcoes: [
        {
          id: 'inscrever',
          texto: 'Clicar em "Inscrever-se"',
          porque: 'Clicar em Inscrever-se é o subscribe: acontece antes, só uma vez. O evento é o vídeo novo.',
        },
        { id: 'video_publicado', texto: 'Um vídeo novo ser publicado' },
        {
          id: 'assistir',
          texto: 'Assistir ao vídeo',
          porque: 'Assistir acontece depois do aviso; o que dispara a notificação é a publicação.',
        },
        {
          id: 'criar_canal',
          texto: 'Criar o canal',
          porque: 'Criar o canal acontece uma vez e não gera aviso aos inscritos.',
        },
      ],
    },
    {
      id: 'subscribe',
      rotulo: 'O que corresponde ao subscribe?',
      gabarito: 'botao_inscrever',
      opcoes: [
        {
          id: 'publicar',
          texto: 'Publicar o vídeo',
          porque: 'Publicar é o evento na publicadora; subscribe é o assinante entrar na lista.',
        },
        {
          id: 'notificacao',
          texto: 'Receber o alerta no celular',
          porque: 'Receber o alerta é o update (a notificação chegando), não o subscribe.',
        },
        { id: 'botao_inscrever', texto: 'Clicar em "Inscrever-se"' },
        {
          id: 'desinscrever',
          texto: 'Cancelar a inscrição',
          porque: 'Cancelar a inscrição é o unsubscribe — o contrário.',
        },
      ],
    },
  ] satisfies E1Question[],
  explicacao:
    'O canal é a publicadora; os inscritos são os assinantes; o vídeo publicado é o evento que dispara notify(); e clicar em "Inscrever-se" é o subscribe.',
}

export type E2OptionId = 'espaco' | 'tempo' | 'sincronizacao' | 'desempenho' | 'seguranca'

export const ESTACAO2 = {
  titulo: 'Estação 2 — Pesquisa em artigo (JCR)',
  artigo: {
    citacao:
      'Eugster, Felber, Guerraoui, Kermarrec (2003). "The Many Faces of Publish/Subscribe". ACM Computing Surveys 35(2): 114–131.',
    pdfUrl: 'https://www.eurecom.edu/publication/1211/download/ce-felbpa-030601.pdf',
    pdfRotulo: 'Abrir o PDF do artigo (versão dos autores)',
    doiUrl: 'https://doi.org/10.1145/857076.857078',
  },
  enunciado:
    'Pesquise o artigo acima: veja o resumo e a seção 2 (Basic Interaction Scheme / decoupling). Ele analisa sistemas publish/subscribe segundo três formas de desacoplamento.',
  perguntaDimensoes: '1. Quais são as três formas de desacoplamento descritas no artigo?',
  perguntaRodada3: '2. Quais delas a assinatura da rodada 3 garantiu no jogo?',
  opcoes: [
    { id: 'espaco' as const, nome: 'Espaço' },
    { id: 'tempo' as const, nome: 'Tempo' },
    { id: 'sincronizacao' as const, nome: 'Sincronização' },
    { id: 'desempenho' as const, nome: 'Desempenho' },
    { id: 'seguranca' as const, nome: 'Segurança' },
  ],
  gabarito: {
    dimensoes: ['espaco', 'sincronizacao', 'tempo'] as E2OptionId[],
    rodada3: ['espaco', 'sincronizacao'] as E2OptionId[],
  },
  explicacao:
    'O artigo define espaço, tempo e sincronização. Na rodada 3 houve espaço (a loja não precisa conhecer as classes concretas de quem assinou) e sincronização (o cliente não fica consultando/bloqueado), mas NÃO tempo: quem não estava conectado como assinante no instante da chegada perdeu o aviso.',
}

export const ESTACAO3 = {
  titulo: 'Estação 3 — Avaliar soluções',
  enunciado: 'Cenário: avisar o cliente quando o pedido sair para entrega. Qual proposta você aprovaria?',
  ordens: [
    {
      id: 'A' as const,
      titulo: 'Proposta A',
      codigo: [
        'enquanto pedido.status != "saiu_para_entrega":',
        '    esperar(5 segundos)',
        '    status = pedido.consultarStatus()',
        'avisarCliente("Seu pedido saiu!")',
      ].join('\n'),
    },
    {
      id: 'B' as const,
      titulo: 'Proposta B',
      codigo: [
        'pedido.subscribe(clienteApp)',
        '',
        '# quando o status muda no pedido:',
        'pedido.alterarStatus("saiu_para_entrega")',
        '  → pedido.notify()  # chama assinante.update(pedido)',
      ].join('\n'),
    },
  ],
  pergunta: 'Escolha A ou B e justifique considerando acoplamento, manutenção ou limitações.',
  gabarito: 'B' as const,
  explicacao:
    'Proposta B (Observer): elimina viagens/consultas inúteis e segue o princípio aberto/fechado (novos assinantes sem mudar a publicadora), com relações criadas em tempo de execução. Contra: assinantes são notificados em ordem aleatória.',
}

export const ENCOMENDA = {
  titulo: 'Seu padrão Observer',
  enunciado: 'Escolha um cenário seu e preencha os papéis do Observer. O esqueleto de código aparece ao vivo.',
  limites: {
    cenario: 120,
    publicadora: 60,
    evento: 60,
    assinante: 60,
    maxAssinantes: 3,
  },
  placeholders: {
    cenario: 'Ex.: Alerta quando a passagem aérea cai de preço',
    publicadora: 'Ex.: MonitorDeVoos',
    evento: 'Ex.: preco_baixou',
    assinantes: ['Ex.: AppCelular', 'Ex.: ServicoEmail (opcional)', 'Ex.: PainelAdmin (opcional)'],
  },
}

export const REVELACAO = {
  kicker: 'Revelação · src/lib/room.ts',
  titulo: 'Vocês foram assinantes desde a abertura',
  frase: 'Cada troca de tela chegou porque seu celular assinou o canal da sala.',
  codigo: [
    '// src/lib/room.ts — rodando no seu celular desde a abertura:',
    'supabase',
    // biome-ignore lint/suspicious/noTemplateCurlyInString: trecho literal exibido na revelação
    '  .channel(`room:${code}`)',
    "  .on('postgres_changes', { event: 'UPDATE', table: 'rooms' }, (p) => {",
    '    setRoom(p.new)  // atualizar (update)',
    '  })',
    '  .subscribe()',
  ].join('\n'),
  papeis: [
    { papel: 'Publicadora', valor: 'Canal da sala no Supabase Realtime (tabela rooms)' },
    { papel: 'Assinantes', valor: 'Cada celular conectado e a tela do professor' },
    { papel: 'Evento → update', valor: 'Troca de fase → setRoom(p.new) atualiza a tela' },
  ],
}

export const BLOOM_LEVELS = ['Lembrar', 'Entender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar'] as const

export const RELATORIO = {
  titulo: 'Relatório da aula',
  palavra: (texto: string) => `Como fica sabendo que a encomenda chegou: “${texto}”.`,
  voto: (rodada: number) => {
    const dev = VOTO.opcoes.find((o) => o.id === rodada)?.devolutiva
    if (rodada === 3) {
      return dev
        ? `Escolheu a solução 3 (Assinatura) para a loja ✔ — ${dev}`
        : 'Escolheu a solução 3 (Assinatura) para a loja ✔.'
    }
    return dev
      ? `Escolheu a solução ${rodada} para a loja ✘ — ${dev}`
      : `Escolheu a solução ${rodada} para a loja ✘ — a assinatura evita visitas perdidas e avisos inúteis.`
  },
  e1: (acertos: number, total: number) =>
    acertos === total
      ? `Identificou os ${total}/${total} papéis do Observer no canal de vídeos ✔.`
      : `Acertou ${acertos} de ${total} papéis no canal de vídeos ✘.`,
  e2: (ok: boolean, dimOk: boolean, r3Ok: boolean) =>
    ok
      ? 'Identificou as três dimensões (espaço, tempo, sincronização) e reconheceu espaço + sincronização na rodada 3 ✔.'
      : `Pesquisa em Eugster et al. (2003): ${dimOk ? 'dimensões ✔' : 'dimensões ✘ (espaço, tempo, sincronização)'}; ${r3Ok ? 'rodada 3 ✔' : 'rodada 3 ✘ (espaço e sincronização, sem tempo)'}.`,
  e3: (escolha: string, ok: boolean, justificou: boolean) =>
    `${ok ? `Aprovou a proposta ${escolha} (Observer) ✔` : `Aprovou a proposta ${escolha || '—'} ✘ — correta: B (Observer aplica princípio aberto/fechado, cria relações em tempo de execução e evita consultas inúteis)`}${justificou ? '' : ' (sem justificativa registrada)'}.`,
  encomenda: (cenario: string, qtdAssinantes: number) =>
    `Modelou o Observer para “${cenario}” (${qtdAssinantes} ${qtdAssinantes === 1 ? 'assinante' : 'assinantes'}).`,
  ausente: 'Sem envio registrado.',
  frase: 'Vocês foram assinantes desde a abertura: é assim que o padrão Observer avisa sem acoplar.',
}

export const REFERENCIAS = [
  'Refactoring.Guru — Observer. Disponível em: https://refactoring.guru/pt-br/design-patterns/observer',
  'Gamma, E.; Helm, R.; Johnson, R.; Vlissides, J. (1994). Design Patterns: Elements of Reusable Object-Oriented Software. Addison-Wesley.',
  'Eugster, P. T.; Felber, P. A.; Guerraoui, R.; Kermarrec, A.-M. (2003). The Many Faces of Publish/Subscribe. ACM Computing Surveys, 35(2), 114–131. https://doi.org/10.1145/857076.857078',
  'Ferraz, A. P. C. M.; Belhot, R. V. (2010). Taxonomia de Bloom: revisão teórica e apresentação das adequações do instrumento para definição de objetivos instrucionais. Gestão & Produção, 17(2).',
]

export const FALAS: Record<string, string> = {
  abertura:
    'Estamos na disciplina Padrões de Projeto de Software. Os objetivos dela estão no celular ou na tela: reduzir acoplamento entre componentes e avaliar alternativas quanto à manutenção e extensão. Embaixo, os seis objetivos desta aula, um por nível de Bloom — vamos subir do Lembrar até o Criar, e eu aviso cada vez que mudarmos de nível. Hoje a loja vai lançar o console Nébula, sem hora marcada. Entrem pelo QR code.',
  palavra:
    'Começamos no nível Lembrar da régua de Bloom. Pergunta rápida: como vocês ficam sabendo que uma encomenda chegou? Uma palavra só. Vou dar o play nos 30 segundos. (Na devolutiva: “Olhem a nuvem — tem gente que fica conferindo o rastreio e gente que espera a notificação. Hoje vamos testar qual jeito é melhor.”)',
  r1: 'Entramos em Entender com o jogo "Chegou?". Rodada 1 — Ir à loja: vocês precisam andar pela vila até a loja, usando as setas ou o direcional, para conferir se o Nébula chegou. Se ainda não chegou, vocês voltam para casa; quando chegar, vocês compram. Vou dar o play.',
  r1_resultado:
    'Olhem os números e o dilema de visitar a loja repetidamente: quantas viagens inúteis até o Nébula chegar! Ir toda hora gasta tempo; ir pouco atrasa a compra.',
  r2: 'Continuamos em Entender. Rodada 2 — A loja avisa todo mundo: para evitar viagens inúteis, a loja agora envia spam avisando todas as casas da vila sobre tudo que chega ao estoque. Cuidado: comprem só quando o aviso for do Console Nébula. Valendo!',
  r2_resultado:
    'Nenhuma viagem perdida, mas olhem quantos avisos inúteis todo mundo recebeu — recursos gastos avisando clientes errados, e quem clicou na pressa comprou errado. Comparem com a rodada 1 na tabela.',
  r3: 'Ainda em Entender. Rodada 3 — Assinatura: agora a loja oferece um mecanismo de assinatura na vila. Cada vizinho assinou um produto; escolham no catálogo da loja qual produto vocês querem assinar — já podem marcar agora. Quando eu der o play, a loja envia um único envelope só para quem assinou aquele produto.',
  r3_resultado:
    'Comparem as três rodadas lado a lado! Agora votem no celular: se vocês fossem a loja, qual solução usariam e por quê? Vou comentar algumas justificativas. O placar acumulado da aula toda só sai no pódio final.',
  diagnostico:
    'Por que a rodada 3 funcionou? [Quadro 1] Na rodada 1 vimos o problema de visitar a loja (viagens inúteis); na 2, enviar spam (avisando clientes errados). É a analogia de assinaturas de revistas e jornais. [Clique em Próximo quadro] Na rodada 3 aplicamos o padrão Observer: a publicadora guarda a lista de assinantes com métodos para adicionar e remover (subscribe/unsubscribe) e, no evento, chama atualizar (update) através da interface do assinante, sem depender das classes concretas.',
  palpite:
    'Antes de eu revelar: qual vocês acham que era o objetivo específico desta aula? Escrevam uma frase curta; depois de enviar, os palpites da turma aparecem no celular ou na tela.',
  objetivo:
    'Aqui está o objetivo desta aula junto aos palpites da turma: reconhecer e aplicar o padrão Observer para avisar objetos sobre eventos sem acoplá-los a quem avisa. Quais palpites chegaram perto?',
  e1: 'Subimos para Aplicar. Cenário novo: um canal de vídeos que notifica seus inscritos quando publica vídeo novo. Em 60 segundos, identifiquem no celular quem é a publicadora, quem são os assinantes, qual é o evento e o que corresponde ao subscribe.',
  e1_resultado:
    'Vejam as barras por papel: o canal é a publicadora, os inscritos são os assinantes, o vídeo publicado é o evento e clicar em Inscrever-se é o subscribe.',
  e2: 'Entramos em Analisar, com pesquisa em artigo publicado em periódico com JCR: Eugster e colegas, ACM Computing Surveys 2003. O link do PDF aberto dos autores está no celular — vejam o resumo e a seção 2 (Basic Interaction Scheme / decoupling). Vocês têm 2 minutos para encontrar as três formas de desacoplamento do artigo e marcar quais delas a assinatura da rodada 3 garantiu no nosso jogo.',
  e2_resultado:
    'O artigo define espaço, tempo e sincronização. Na rodada 3 garantimos espaço (a loja não conhece quem assinou) e sincronização (ninguém ficou consultando bloqueado), mas NÃO tempo: quem não estava conectado como assinante no instante da chegada perdeu o aviso.',
  e3: 'Chegamos a Avaliar. Queremos avisar o cliente quando o pedido sair para entrega. Proposta A usa laço consultando o status; Proposta B usa Observer. Em 60 segundos, escolham uma e justifiquem.',
  e3_resultado:
    'Proposta B vence: elimina consultas inúteis, segue o princípio aberto/fechado (novos assinantes sem mudar a publicadora Pedido) e cria relações em tempo de execução. O contra clássico do Observer: assinantes são notificados em ordem aleatória.',
  encomenda:
    'Último nível da régua: Criar. Escolham um cenário próprio e preencham publicadora, evento e de 1 a 3 assinantes. O esqueleto de código aparece ao vivo; quando estiver claro, publiquem no mural.',
  mural:
    'Continuamos em Criar. Vou abrir um ou dois modelos da turma para comentarmos — e depois tenho uma revelação para fazer sobre a própria plataforma desta aula. [Clique em Revelar Observer desta aula]: vocês foram assinantes desde a abertura; cada troca de tela chegou porque seu celular chamou subscribe() no canal da sala.',
  podio:
    'Agora sim: hora do pódio final! A pontuação somou as três rodadas do jogo, as três estações e o modelo Observer publicado no mural. Parabéns ao pódio e a toda a turma!',
  relatorio:
    'Passamos pelos seis níveis de Bloom em ordem. Confiram seu relatório individual e podem salvar em PDF. Fecho com a ideia central: vocês foram assinantes desde a abertura — é assim que o Observer avisa sem acoplar.',
}
