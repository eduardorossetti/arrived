# Arrived? — the Observer pattern

An interactive lesson (~22 minutes) on the **Observer** design pattern, created for the **Software Design Patterns** course (Computing Education · PPGCC Unesp). Students experience three ways to follow the launch of the **Nebula** console (walking through the village to check the store, broadcasting spam to everyone, and using a subscription mechanism), discover the Observer roles using Refactoring.Guru terminology and illustrations, investigate decoupling in a JCR-indexed paper, evaluate solutions, build their own Observer skeleton, and finish by revealing the real `subscribe()` running on the platform itself.

The instructor creates a room at `/`, projects the main screen at `/host/:code`, and runs the lesson from the control panel at `/host/:code/controle` (with **Say:** prompts and phase/timer controls). Students join via QR code at `/s/:code`.

The facilitation script and technical specifications live in `docs/` (local only, excluded from the repository).

## Development

Vite + React 19 + TypeScript, using pnpm; Supabase for Postgres, anonymous Auth, and Realtime. Requires Node 22.12+, Docker, and the Supabase CLI for the local database.

```bash
pnpm install
supabase start
# Configure VITE_SUPABASE_URL (http://127.0.0.1:55421) and VITE_SUPABASE_ANON_KEY in .env.local
# (use .env.example as a reference; do not overwrite an already configured .env.local)
supabase migration up
pnpm run dev
```

## Lesson flow

Opening (course goals + Nebula + QR) → word cloud (**Remember**) → *Arrived?* game in 3 rounds + results + vote (**Understand**) → theory *Why did it work?* → guesses and lesson objective → Station 1: roles in a video channel (**Apply**) → Station 2: research in Eugster et al. (2003), JCR (**Analyze**) → Station 3: polling vs Observer (**Evaluate**) → your Observer skeleton + gallery and platform reveal (**Create**) → final podium → individual (A4) and class reports.

## Verification

```bash
pnpm run lint      # Biome (lint + formatting + imports) and tsc -b
pnpm run format    # applies automatic Biome fixes
pnpm test          # Vitest
pnpm run build     # production build
# With local Supabase running:
supabase migration up
pnpm run smoke     # host + 3 real students against the local database
```

## Teaching with local Supabase (no hosting required)

The app and local Supabase API share the same origin (via Vite proxy) and can be exposed through a Cloudflare tunnel:

```bash
supabase start
supabase migration up
pnpm run smoke
# .env.aula.local: VITE_SUPABASE_URL=same-origin and VITE_SUPABASE_ANON_KEY=<publishable>
pnpm run aula                                         # classroom mode build + preview on port 4173
cloudflared tunnel --url http://localhost:4173        # in another terminal
```

Open the host view via the `trycloudflare.com` URL so the QR code points to it.

Plan B if Cloudflare rejects the tunnel (HTTP 429 rate limit): run `ngrok http 4173` and open the host view using the `…ngrok-free.app` URL shown under *Forwarding*. On the free plan, each person clicks **Visit Site** once on ngrok's warning page.

## Structure

- `src/lib/phases.ts`: 21 phases, 10 steps, 8 timers, and Bloom's taxonomy ruler.
- `src/lib/content.ts`: prompts, answer keys, theory copy, platform reveal, references, and instructor cues (`FALAS`).
- `src/lib/game.ts`: deterministic PRNG, product catalog, rounds 1–3 schedules, pause-aware timing, metrics, game scoring, and round 1 trade-off.
- `src/lib/payload.ts`: defensive parsing and normalization for all payloads.
- `src/lib/encomenda.ts`: scaffold form validation and live Observer skeleton generation.
- `src/lib/report.ts` and `src/lib/cloud.ts`: station answer keys, cumulative lesson scoring, student and class reports, and word cloud.
- `src/lib/room.ts`: anonymous session, Realtime + polling sync, server clock, and room actions.
- `src/lib/vila.ts`: fixed 33×22 Round 1 map, collisions, ledge rule, BFS, and 15×10 camera.
- `src/host/HostView.tsx`, `src/student/StudentView.tsx`, `src/components/`: main projector screen, instructor console, student mobile view, retro Round 1 village map, illustrated cards using Refactoring.Guru artwork, and reports.
- `supabase/migrations/`: lesson database schema (tables, RLS, Realtime, pause-aware clock, `payload_valid` validation, and client-facing error messages).
