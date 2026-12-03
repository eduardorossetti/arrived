# Chegou? — o padrão Observer

Aula interativa (~22 minutos) sobre o padrão de projeto **Observer**, para a disciplina **Padrões de Projeto de Software** (Educação em Computação · PPGCC Unesp). A turma vive três jeitos de acompanhar o lançamento do console **Nébula** (visitando a loja andando pela vila, enviando spam para todos e mecanismo de assinatura), descobre os papéis do Observer com a terminologia e ilustrações do Refactoring.Guru, pesquisa desacoplamento em artigo com JCR, avalia soluções, constrói o próprio esqueleto Observer e encerra revelando o `subscribe()` real rodando na plataforma.

O professor cria a sala em `/`, projeta o telão `/host/:code` e conduz a aula pelo painel `/host/:code/controle` (com as falas **Diga:** e os controles de fase/timer). Os alunos entram pelo QR em `/s/:code`.

Roteiro de condução e especificação técnica ficam em `docs/` (só local, fora do repositório).

## Desenvolvimento

Vite + React 19 + TypeScript, com pnpm; Supabase para Postgres, Auth anônimo e Realtime. Requer Node 22.12+, Docker e Supabase CLI para o banco local.

```bash
pnpm install
supabase start
# Configure VITE_SUPABASE_URL (http://127.0.0.1:55421) e VITE_SUPABASE_ANON_KEY em .env.local
# (use .env.example como referência; não sobrescreva um .env.local já configurado)
supabase migration up
pnpm run dev
```

## Sequência da aula

Abertura (objetivos da disciplina + Nébula + QR) → nuvem de palavras (**Lembrar**) → jogo *Chegou?* em 3 rodadas + resultados + votação (**Entender**) → teoria *Por que funcionou?* → palpites e objetivo da aula → Estação 1: papéis no canal de vídeos (**Aplicar**) → Estação 2: pesquisa em Eugster et al. (2003), JCR (**Analisar**) → Estação 3: polling vs Observer (**Avaliar**) → seu esqueleto Observer + mural e revelação da plataforma (**Criar**) → pódio final → relatório individual (A4) e da turma.

## Verificação

```bash
pnpm run lint      # Biome (lint + formatação + imports) e tsc -b
pnpm run format    # aplica correções automáticas do Biome
pnpm test          # Vitest
pnpm run build     # build de produção
# Com o Supabase local rodando:
supabase migration up
pnpm run smoke     # professor + 3 alunos reais contra o banco local
```

## Dar a aula com o Supabase local (sem hospedagem)

O app e a API do Supabase local saem pelo mesmo endereço (proxy do Vite) e podem ser expostos por um túnel da Cloudflare:

```bash
supabase start
supabase migration up
pnpm run smoke
# .env.aula.local: VITE_SUPABASE_URL=same-origin e VITE_SUPABASE_ANON_KEY=<publishable>
pnpm run aula                                         # build modo aula + preview na porta 4173
cloudflared tunnel --url http://localhost:4173        # em outro terminal
```

Abra o host pelo endereço `trycloudflare.com` para que o QR aponte para ele.

Plano B, se a Cloudflare recusar o túnel (erro 429 por excesso de pedidos): `ngrok http 4173` e abra o host pelo endereço `…ngrok-free.app` mostrado em *Forwarding*. No plano gratuito, cada pessoa clica uma vez em **Visit Site** na página de aviso do ngrok.

## Organização

- `src/lib/phases.ts`: 21 fases, 10 steps, 8 timers e régua de Bloom.
- `src/lib/content.ts`: enunciados, gabaritos, textos teóricos, revelação, referências e falas do professor (`FALAS`).
- `src/lib/game.ts`: PRNG determinístico, catálogo de produtos, roteiros das rodadas 1–3, cálculo de tempo com pausa, métricas, pontuação do jogo e trade-off da rodada 1.
- `src/lib/payload.ts`: leitura e normalização defensiva de todos os payloads.
- `src/lib/encomenda.ts`: validação do formulário-andaime e geração ao vivo do esqueleto Observer.
- `src/lib/report.ts` e `src/lib/cloud.ts`: gabaritos das estações, pontuação acumulada da aula inteira, relatórios (aluno e turma) e nuvem de palavras.
- `src/lib/room.ts`: sessão anônima, sincronização Realtime + polling, relógio do servidor e ações de sala.
- `src/lib/vila.ts`: mapa fixo 33×22 da Rodada 1, colisões, regra do desnível, BFS e câmera 15×10.
- `src/host/HostView.tsx`, `src/student/StudentView.tsx`, `src/components/`: telão, painel do professor, celular do aluno, mapa retrô da Rodada 1, cartões ilustrados com imagens do Refactoring.Guru e relatórios.
- `supabase/migrations/20261202000000_chegou.sql`: esquema único da aula (tabelas, RLS, Realtime, relógio com pausa e validação `payload_valid`).
