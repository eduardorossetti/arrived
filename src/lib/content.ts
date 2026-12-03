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
    instrucao:
      'Use as setas ou o direcional para ir até a loja e conferir se o Console Nébula chegou — ele chega em algum momento e pode esgotar!',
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
      devolutiva:
        'Simples de implementar, mas o cliente gasta viagens (consultas) e ainda compra mais tarde do que poderia.',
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
      texto:
        'Viagens inúteis à loja (polling): ir demais desperdiça tempo; ir de menos faz comprar mais tarde ou encontrar o produto esgotado.',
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
    fonteRotulo: 'Fonte (ACM Computing Surveys, JCR)',
    citacao:
      'Eugster, Felber, Guerraoui, Kermarrec (2003). "The Many Faces of Publish/Subscribe". ACM Computing Surveys 35(2): 114–131.',
    pdfUrl: 'https://www.eurecom.edu/publication/1211/download/ce-felbpa-030601.pdf',
    pdfRotulo: 'Abrir o PDF do artigo (versão dos autores)',
    doiUrl: 'https://doi.org/10.1145/857076.857078',
  },
  enunciado: 'Leia a seção 2 do artigo (texto original; use o botão para traduzir, se precisar) e responda.',
  trecho: {
    local: 'Seção 2 — The Basic Interaction Scheme (p. 2–4 da versão dos autores), na íntegra',
    paragrafos: [
      {
        original:
          'The publish/subscribe interaction paradigm provides subscribers with the ability to express their interest in an event or a pattern of events, in order to be notified subsequently of any event, generated by a publisher, that matches their registered interest. In other terms, producers publish information on a software bus (an event manager) and consumers subscribe to the information they want to receive from that bus. This information is typically denote by the term event and the act of delivering it by the term notification.',
        traducao:
          'O paradigma de interação publish/subscribe dá aos assinantes a capacidade de expressar seu interesse em um evento ou em um padrão de eventos, para serem notificados depois de qualquer evento, gerado por um publicador, que corresponda ao interesse registrado. Em outras palavras, produtores publicam informações em um barramento de software (um gerenciador de eventos) e consumidores assinam as informações que querem receber desse barramento. Essa informação costuma ser chamada de evento, e o ato de entregá-la, de notificação.',
      },
      {
        original:
          'The basic system model for publish/subscribe interaction (Figure 1) relies on an event notification service providing storage and management for subscriptions and efficient delivery of events. Such an event service represents a neutral mediator between publishers, acting as producers of events, and subscribers, acting as consumers of events. Subscribers register their interest in events by typically calling a subscribe() operation on the event service, without knowing the effective sources of these events. This subscription information remains stored in the event service and is not forwarded to publishers. The symmetric operation unsubscribe() terminates a subscription.',
        traducao:
          'O modelo básico de um sistema publish/subscribe (Figura 1) se apoia em um serviço de notificação de eventos que armazena e gerencia as assinaturas e entrega os eventos de forma eficiente. Esse serviço de eventos é um mediador neutro entre os publicadores, que atuam como produtores de eventos, e os assinantes, que atuam como consumidores de eventos. Os assinantes registram seu interesse em eventos normalmente chamando uma operação subscribe() no serviço de eventos, sem conhecer as fontes reais desses eventos. Essa informação de assinatura fica guardada no serviço de eventos e não é repassada aos publicadores. A operação simétrica unsubscribe() encerra uma assinatura.',
      },
      {
        original:
          'To generate an event, a publisher typically calls a notify() (or publish()) operation. The event service propagates the event to all relevant subscribers; it can thus be viewed as a proxy for the subscribers. Note that every subscriber will receive an event for every event conforming to its interest (obviously, failures might prevent subscribers from receiving some events). Publishers also often have the ability to advertise the nature of their future events through an advertise() operation. The provided information can be useful for (1) the event service to adjust itself to the expected flows of events, and (2) the subscribers to learn when a new type of information becomes available.',
        traducao:
          'Para gerar um evento, o publicador normalmente chama uma operação notify() (ou publish()). O serviço de eventos propaga o evento para todos os assinantes interessados; por isso, ele pode ser visto como um representante (proxy) dos assinantes. Note que cada assinante receberá todo evento que corresponda ao seu interesse (é claro que falhas podem impedir que alguns eventos cheguem). Os publicadores também costumam poder anunciar a natureza de seus eventos futuros por meio de uma operação advertise(). Essa informação pode ser útil (1) para o serviço de eventos se ajustar aos fluxos de eventos esperados e (2) para os assinantes saberem quando um novo tipo de informação passa a estar disponível.',
      },
      {
        original:
          'The decoupling that the event service provides between publishers and subscribers can be decomposed along the following three dimensions (Figure 2).',
        traducao:
          'O desacoplamento que o serviço de eventos oferece entre publicadores e assinantes pode ser decomposto nas três dimensões a seguir (Figura 2).',
      },
      {
        original:
          '— Space decoupling: the interacting parties do not need to know each other. The publishers publish events through an event service and the subscribers get these events indirectly through the event service. The publishers do not usually hold references to the subscribers, neither do they know how many of these subscribers are participating in the interaction. Similarly, subscribers do not usually hold references to the publishers, neither do they know how many of these publishers are participating in the interaction.',
        traducao:
          '— Desacoplamento de espaço: as partes que interagem não precisam se conhecer. Os publicadores publicam eventos por meio de um serviço de eventos, e os assinantes recebem esses eventos indiretamente, pelo serviço de eventos. Em geral, os publicadores não guardam referências aos assinantes nem sabem quantos assinantes participam da interação. Da mesma forma, os assinantes em geral não guardam referências aos publicadores nem sabem quantos publicadores participam da interação.',
      },
      {
        original:
          '— Time decoupling: the interacting parties do not need to be actively participating in the interaction at the same time. In particular, the publisher might publish some events while the subscriber is disconnected, and conversely, the subscriber might get notified about the occurrence of some event while the original publisher of the event is disconnected.',
        traducao:
          '— Desacoplamento de tempo: as partes que interagem não precisam estar participando ativamente da interação ao mesmo tempo. Em particular, o publicador pode publicar alguns eventos enquanto o assinante está desconectado e, inversamente, o assinante pode ser notificado da ocorrência de um evento enquanto o publicador original desse evento está desconectado.',
      },
      {
        original:
          '— Synchronization decoupling: publishers are not blocked while producing events, and subscribers can get asynchronously notified (through a callback) of the occurrence of an event while performing some concurrent activity. The production and consumption of messages do not happen in the main flow of control of the publishers and subscribers, and do not therefore happen in a synchronous manner.',
        traducao:
          '— Desacoplamento de sincronização: os publicadores não ficam bloqueados enquanto produzem eventos, e os assinantes podem ser notificados de forma assíncrona (por um callback) da ocorrência de um evento enquanto fazem outra atividade. A produção e o consumo de mensagens não acontecem no fluxo principal de controle dos publicadores e assinantes e, portanto, não acontecem de forma síncrona.',
      },
      {
        original:
          'Decoupling the production and consumption of information increases scalability by removing all explicit dependencies between the interacting participants. In fact, removing these dependencies strongly reduces coordination and thus synchronization between the different entities, and makes the resulting communication infrastructure well adapted to distributed environments that are asynchronous by nature, such as mobile environment [Huang and Garcia-Molina 2001].',
        traducao:
          'Desacoplar a produção e o consumo de informação aumenta a escalabilidade, porque remove todas as dependências explícitas entre os participantes. De fato, remover essas dependências reduz muito a coordenação e, portanto, a sincronização entre as entidades, e torna a infraestrutura de comunicação resultante bem adaptada a ambientes distribuídos que são assíncronos por natureza, como os ambientes móveis [Huang e Garcia-Molina 2001].',
      },
      {
        original:
          'Complementary classifications of the interaction models of distributed information systems have been proposed in the literature. Franklin and Zdonik Franklin and Zdonik [1997] classify dissemination-based systems according to their data delivery mechanisms: push vs. pull, aperiodic vs. periodic, and unicast vs. 1-toN. Push-based information systems have been studied extensively [Hauswirth and Jazayeri 1999; Hauswirth 1999]. Similar characterizations are used in software engineering [Sullivan and Notkin 1990; Garlan and Notkin 1991] and coordination models [Papadopoulos and Arbab 1998].',
        traducao:
          'Classificações complementares dos modelos de interação de sistemas de informação distribuídos já foram propostas na literatura. Franklin e Zdonik [1997] classificam sistemas baseados em disseminação de acordo com seus mecanismos de entrega de dados: push vs. pull, aperiódico vs. periódico e unicast vs. 1-para-N. Sistemas de informação baseados em push foram estudados extensivamente [Hauswirth e Jazayeri 1999; Hauswirth 1999]. Caracterizações semelhantes são usadas em engenharia de software [Sullivan e Notkin 1990; Garlan e Notkin 1991] e em modelos de coordenação [Papadopoulos e Arbab 1998].',
      },
    ],
  },
  pergunta: 'Pelas definições da seção 2, quais formas de desacoplamento a assinatura da rodada 3 garantiu na prática?',
  opcoes: [
    { id: 'espaco' as const, nome: 'Espaço' },
    { id: 'tempo' as const, nome: 'Tempo' },
    { id: 'sincronizacao' as const, nome: 'Sincronização' },
    { id: 'desempenho' as const, nome: 'Desempenho' },
    { id: 'seguranca' as const, nome: 'Segurança' },
  ],
  gabarito: ['espaco', 'sincronizacao'] as E2OptionId[],
  explicacao: 'O artigo define três formas de desacoplamento entre quem publica e quem assina:',
  explicacaoItens: [
    {
      garantido: true,
      nome: 'Espaço',
      definicao: 'as partes não precisam se conhecer.',
      rodada3: 'Garantido: a loja só avisou "quem assinou o Nébula", sem saber quem eram vocês nem quantos eram.',
    },
    {
      garantido: true,
      nome: 'Sincronização',
      definicao: 'ninguém fica parado esperando; o aviso chega enquanto você faz outra coisa.',
      rodada3: 'Garantido: vocês não precisaram ficar indo à loja conferir; a carta chegou em casa.',
    },
    {
      garantido: false,
      nome: 'Tempo',
      definicao: 'as partes não precisam estar conectadas ao mesmo tempo; o aviso espera por quem está desconectado.',
      rodada3:
        'Não garantido: a loja só avisou quem estava conectado e inscrito no instante da chegada. Quem entrou ou assinou depois perdeu o aviso, porque ele não ficou guardado.',
    },
  ],
  explicacaoNota: 'Desempenho e segurança não são formas de desacoplamento no artigo.',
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
  e2: (ok: boolean) =>
    ok
      ? 'Reconheceu espaço + sincronização na assinatura da rodada 3 ✔.'
      : 'Pesquisa em Eugster et al. (2003): rodada 3 ✘ (espaço e sincronização, sem tempo).',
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

export type ApoioBloco = {
  titulo: string
  nota: string
  codigo?: string
}

const EXEMPLO_R1: ApoioBloco = {
  titulo: 'Rodada 1 — ficar perguntando',
  nota: 'A tela pergunta o tempo todo se o objeto mudou. Perguntar demais gasta chamada; perguntar de menos deixa a tela velha.',
  codigo: [
    'a cada 2 segundos:',
    '    status = pedido.consultarStatus()',
    '    se status != ultimo:',
    '        ultimo = status',
    '        atualizar a tela',
  ].join('\n'),
}

const EXEMPLO_R2: ApoioBloco = {
  titulo: 'Rodada 2 — avisar todo mundo',
  nota: 'O laço não olha quem pediu aquele aviso. Quem não tem pedido também recebe.',
  codigo: ['para cada cliente em todosOsClientes:', '    cliente.avisar("seu pedido saiu")'].join('\n'),
}

const EXEMPLO_MECANISMO: ApoioBloco = {
  titulo: 'Mecanismo — lista, inscrição e aviso',
  nota: 'Dentro da classe há um array onde ficam os assinantes. Os métodos públicos são subscribe e unsubscribe: subscriber é o objeto que entra nesse array. Quando o estado muda, notify percorre o array e chama update em cada item. Esse update é o aviso chegando. Quem entra no array implementa a mesma interface, com esse update. A publicadora chama o método sem saber se o assinante é uma tela, um e-mail ou um celular, e um assinante novo entra sem alterar a classe dela.',
  codigo: [
    'assinantes = []',
    '',
    'subscribe(assinante):',
    '    assinantes.adicionar(assinante)',
    '',
    'unsubscribe(assinante):',
    '    assinantes.remover(assinante)',
    '',
    'notify():',
    '    para cada assinante em assinantes:',
    '        assinante.update(this)',
  ].join('\n'),
}

const EXEMPLO_R3: ApoioBloco = {
  titulo: 'Rodada 3 — assinar e ser chamado',
  nota: 'Quem se importa entra na lista uma vez. Quando o estado muda, só essa lista é chamada. É o mesmo mecanismo de botao.addEventListener("click", atualizar): você registra o interesse, e o botão te chama. Você não fica num laço perguntando "já clicaram?".',
  codigo: [
    'pedido.subscribe(telaDoCliente)',
    'pedido.subscribe(email)',
    '',
    '# quando o status muda:',
    'para cada assinante em pedido.assinantes:',
    '    assinante.update(pedido)',
  ].join('\n'),
}

/** Cola do professor: exemplos para falar, só no painel. Não vai para o telão. */
export const APOIO_PROFESSOR: Partial<Record<string, ApoioBloco[]>> = {
  r1_resultado: [EXEMPLO_R1],
  r2_resultado: [EXEMPLO_R2],
  r3_resultado: [EXEMPLO_R3],
  diagnostico: [EXEMPLO_MECANISMO, EXEMPLO_R1, EXEMPLO_R2, EXEMPLO_R3],
  e1_resultado: [
    {
      titulo: 'O canal, em código',
      nota: 'O canal é a publicadora. Clicar em Inscrever-se é o subscribe. Publicar o vídeo é o evento, e o update chega no celular de quem se inscreveu.',
      codigo: [
        'canal.subscribe(inscrito)',
        '',
        '# quando um vídeo novo entra:',
        'canal.notify()  # inscrito.update(video)',
      ].join('\n'),
    },
  ],
  e2_resultado: [
    {
      titulo: 'As três formas, ligadas à rodada 3',
      nota: 'Espaço: a loja avisou "quem assinou o Nébula", sem saber quem eram nem quantos eram. Sincronização: a carta chegou em casa; ninguém ficou indo à loja conferir. Tempo não foi garantido: o aviso não ficou guardado para quem estava desconectado. Desempenho e segurança não aparecem no artigo.',
    },
  ],
  e3: [
    {
      titulo: 'Ligar às rodadas',
      nota: 'A proposta A é a rodada 1: o cliente fica num laço perguntando o status. A proposta B é a rodada 3: o cliente assina, e o pedido chama update quando o status muda. Novos assinantes entram sem alterar a classe Pedido.',
    },
  ],
  mural: [
    {
      titulo: 'Revelação — vocês já eram assinantes',
      nota: 'Desde o QR code, o celular de cada aluno assinou o canal da sala uma vez, no subscribe do fim do código. Esse canal é a publicadora, como a loja e o canal de vídeos. Quando você aperta Próxima, a fase muda: esse é o evento. O Supabase chama setRoom em cada celular inscrito. Essa chamada é o update, e a tela troca sem um laço perguntando se a fase já mudou.',
    },
  ],
}

export const FALAS: Record<string, string> = {
  abertura:
    'Estamos na disciplina Padrões de Projeto de Software. Os objetivos dela estão no celular ou na tela: reduzir acoplamento entre componentes e avaliar alternativas quanto à manutenção e extensão. Embaixo, os seis objetivos desta aula, um por nível de Bloom — vamos subir do Lembrar até o Criar, e eu aviso cada vez que mudarmos de nível. Hoje a loja vai lançar o console Nébula, sem hora marcada. Entrem pelo QR code.',
  palavra:
    'Começamos no nível Lembrar da régua de Bloom. Pergunta rápida: como vocês ficam sabendo que uma encomenda chegou? Uma palavra só. Vou dar o play nos 30 segundos. (Na devolutiva: “Olhem a nuvem — tem gente que fica conferindo o rastreio e gente que espera a notificação. Hoje vamos testar qual jeito é melhor.”)',
  r1: 'Entramos em Entender com o jogo "Chegou?". Rodada 1 — Ir à loja: vocês têm 60 segundos para andar pela vila até a loja, usando as setas ou o direcional, e conferir se o Nébula chegou. Se ainda não chegou, vocês voltam para casa; ele chega em algum momento e pode esgotar — se chegar depois que acabar, perdeu. Vou dar o play.',
  r1_resultado:
    'Olhem os números e o dilema de visitar a loja repetidamente: quem visitou muito gastou viagens; quem visitou pouco comprou mais tarde ou encontrou o produto esgotado.',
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
  e2: 'Entramos em Analisar, com pesquisa em artigo publicado em periódico com JCR: Eugster e colegas, ACM Computing Surveys 2003. No celular e no telão está a seção 2 do artigo na íntegra (p. 2–4), no original em inglês, com um botão para traduzir — leiam e respondam. O PDF completo continua disponível se quiserem. Vocês têm 2 minutos: pelas definições da seção 2, quais formas de desacoplamento a assinatura da rodada 3 garantiu na prática?',
  e2_resultado:
    'Olhem a lista na tela. Espaço e sincronização foram garantidos na rodada 3. Tempo não: quem entrou ou assinou depois perdeu o aviso, porque ele não ficou guardado. Desempenho e segurança não são formas de desacoplamento no artigo.',
  e3: 'Chegamos a Avaliar. Queremos avisar o cliente quando o pedido sair para entrega. Proposta A usa laço consultando o status; Proposta B usa Observer. Em 60 segundos, escolham uma e justifiquem.',
  e3_resultado:
    'Proposta B vence: elimina consultas inúteis, segue o princípio aberto/fechado (novos assinantes sem mudar a publicadora Pedido) e cria relações em tempo de execução. O contra clássico do Observer: assinantes são notificados em ordem aleatória.',
  encomenda:
    'Último nível da régua: Criar. Escolham um cenário próprio e preencham publicadora, evento e de 1 a 3 assinantes. O esqueleto de código aparece ao vivo; quando estiver claro, publiquem no mural.',
  mural:
    'Continuamos em Criar com a Feira de Observers. Assinem 1 a 3 Observers dos colegas e disparem o seu evento: só quem assinou recebe. Depois abro um modelo no telão se quiserem comentar — e tenho uma revelação: [Clique em Revelar Observer desta aula] vocês foram assinantes desde a abertura; cada troca de tela chegou porque seu celular chamou subscribe() no canal da sala.',
  podio:
    'Agora sim: hora do pódio final! A pontuação somou as três rodadas do jogo, as três estações e o modelo Observer publicado no mural. Parabéns ao pódio e a toda a turma!',
  relatorio:
    'Passamos pelos seis níveis de Bloom em ordem. Confiram seu relatório individual e podem salvar em PDF. Fecho com a ideia central: vocês foram assinantes desde a abertura — é assim que o Observer avisa sem acoplar.',
}
