# AI Handoff

## Entrega para avaliação

Mudanças de banco entram em `supabase/migrations` com data no nome, podem ser repetidas e ganham ensaio em `supabase/rehearsal-*.sql`. `deploy/apply-db.sh` aplica todas, com cópia e ensaio. As entradas do aluno passam por `app/actions/student-entry.ts` e pelas funções de `20270103_experiencia_aluno.sql`. Os painéis leem `lib/data/panels.ts`. Siga o [relatório](docs/progress-reports/STEP_35_ENTREGA_AVALIACAO.md).

## Login com Google

A integração depende da configuração do cliente OAuth no Google Cloud, do provedor no Supabase e da flag de runtime. Consulte [STEP 34](docs/progress-reports/STEP_34_LOGIN_GOOGLE.md). O PR do curso tem operação de banco própria.

## Curso completo

`lib/data/course.ts` e `lib/data/messages.ts` concentram o acesso ao curso e às conversas. Correção, conclusão, certificado e mensagens passam por funções do banco em `supabase/migrations/20261230_curso_completo.sql`. Aplique a migração, com backup, antes de publicar a interface. O pacote do curso tem gabarito e fica fora do Git. Siga o [relatório](docs/progress-reports/STEP_33_CURSO_COMPLETO.md).

## Fluxo pedagógico oficial

`lib/data/coursework.ts` concentra o acesso do navegador às turmas e avaliações. O banco exige matrícula, aplica o prazo da atividade e verifica a versão da resposta quando o professor registra uma devolutiva. As operações de preparação do banco e os testes estão em [STEP 32](docs/progress-reports/STEP_32_AUDITORIA_FLUXO_PEDAGOGICO.md).

## Fluxo oficial de e-mail e inscrições

O SMTP da Hostinger atende os e-mails do site e o Supabase Auth. Use o [roteiro de operação](docs/production-platform/SIGNUP_EMAIL_OPERATIONS.md) para atualizar a fila, os modelos, o SMTP ou a configuração de abertura. O Gmail da coordenação recebe alertas resumidos. As respostas do formulário são lidas no painel autenticado.

## Transparência das inscrições

A página `/cadastro` usa `signupAvailability()` no servidor e é a entrada pública dos botões de participação. Os textos públicos são preliminares e as decisões ainda abertas estão nos [itens de lançamento](docs/progress-reports/STEP_30_PRONTIDAO_SITE_OFICIAL.md).

## Auditoria dos fluxos — 29/11/2026

O [relatório da auditoria](docs/progress-reports/STEP_29_AUDITORIA_FLUXOS.md) reúne evidências de inscrição, aprovação, upload e trilhas com dados sintéticos. O domínio público usa as flags de runtime em [DEPLOY.md](DEPLOY.md). A coordenação consulta arquivos novos em `/app/admin/conteudos`, no mesmo armazenamento privado usado pelos professores.

## Morro de cor e ecotuca.com.br

Veja o [relatório da rodada](docs/progress-reports/STEP_28_REDESIGN_DOMINIO_BANCO.md) e [DEPLOY.md](DEPLOY.md#configurar-ecotucacombr). Para SEO, `lib/seo.ts` centraliza o domínio oficial e os metadados. O release recebe a URL de Auth de `/opt/ecotuca/host.env`. Migrações de banco continuam em operação própria.

## Continuidade do deploy — 26/11/2026

Inicie por [DEPLOY.md](DEPLOY.md). O checkout usa GitHub Actions para verificar PRs e publicar `main` na VPS. Compare o SHA do workflow com `/api/health`. Para o Treyar ou outro agente, o fluxo é branch, commit, PR, validação e integração. Segredos ficam no ambiente GitHub e nas configurações privadas da VPS.

## Redesign e ensaio para VPS — 24/11/2026

- Checkout de trabalho em `codex/production-learning-platform-start`. Valide `git status` antes de publicar, pois o trabalho está no workspace.
- Comece em `DESIGN_SYSTEM.md`, `app/globals.css`, `components/layout/public-shell.tsx` e `components/layout/workspace-shell.tsx`. Os painéis usam a mesma estrutura de navegação e o tema segue sistema ou preferência salva.
- O menu móvel compartilhado vive em `components/layout/navigation-menu.tsx` e `navigation-menu.module.css`. O modal nativo administra foco e fundo inerte. Os shells fornecem os grupos, as ações e a seção ativa.
- Para rodar, use `npm ci`, `npm run dev`, `npm run lint` e `npm run build`. No preview, desative escritas e use um ambiente sem apontar para produção. `NEXT_PUBLIC_ACCESS_CONTROL_MODE=enforce` deve estar presente no build para a VPS.
- Em Supabase, faça o fluxo de [homologação](docs/production-platform/VPS_SUPABASE_REHEARSAL.md). `npm run supabase:prepare-sql` gera apenas schema, RLS e Storage. O ensaio `supabase/rehearsal.sql` usa transação revertida.
- As RPCs `review_signup_application` e `review_pending_profile` aceitam apenas decisão em registros pendentes e registram auditoria. A criação de conta Auth depois do aceite da inscrição ainda é manual. A fila não esconde falha de gravação com fallback.
- Os painéis educacionais ainda usam exemplos em aulas, turmas, atividades, certificados e métricas. O player grava posição real do vídeo e consegue gravar no banco quando aula e usuário tiverem IDs reais. No upload de PDF, o arquivo fica no namespace do usuário e a publicação fica pendente de integração.
- Nenhuma alteração remota nesta rodada. Valide primeiro Auth/SMTP, configuração de contato e termos antes da coleta pública.

## Admin Approvals Application Queue Handoff
- Date: 2026-06-17.
- Active branch: `codex/production-learning-platform-start`.
- New data service: `lib/data/signup-applications.ts`.
- Updated admin data service: `lib/data/admin.ts`.
- Updated UI: `features/admin/approval-queue.tsx`.
- Admin approvals now try to read pending `public.signup_applications` rows and fall back to pending profiles/prepared data when the table, session or RLS is not ready.
- The UI now labels rows as `Cadastro publico` or `Perfil pendente`, shows phone/highlight when available, and uses `Fila preparada` instead of presentation language.
- Approve/reject on `signup_applications` is still prepared-only; real mutation/promotion is intentionally deferred.
- Verification passed: `npm run lint`, `npm run build`.
- Browser QA passed for `/app/admin/aprovacoes` on desktop and mobile with no overflow, broken images, console errors or visible `apresentacao`/`MVP` terms.
- Next recommended slice: server action for admin approval/rejection with audit log and controlled creation of Auth/profile records.

## Signup Server Action Prep Handoff
- Date: 2026-06-17.
- Active branch: `codex/production-learning-platform-start`.
- New server action: `app/actions/signup-application.ts`.
- Updated signup engine: `features/signup/multistep-signup-flow.tsx`.
- Role flows now pass `applicationRole`: student, teacher, guide and tourist.
- New env flag in `.env.example`: `ENABLE_SUPABASE_SIGNUP_WRITES`.
- New SQL contract: `public.signup_applications` in `supabase/schema.sql`.
- New RLS policy: `signup applications admin manage` in `supabase/rls.sql`.
- `supabase/combined-apply.sql` was regenerated with `npm run supabase:prepare-sql`; no SQL was applied.
- Default behavior is safe: without `ENABLE_SUPABASE_SIGNUP_WRITES=true`, the action validates and returns `mode: prepared` without touching Supabase.
- Verification passed: `npm run supabase:prepare-sql`, `npm run lint`, `npm run build`.
- Browser QA passed on mobile `/cadastro/aluno`: required-field error, first-step fill and advance to `Interesse e vinculo`.
- Direct action smoke test returned `ok: true`, `mode: prepared`.
- Next recommended slice: make `/app/admin/aprovacoes` read from `signup_applications` when writes are enabled, then define approval promotion to Auth/profile records.

## Production Auth Gating Handoff
- Date: 2026-06-17.
- Active branch: `codex/production-learning-platform-start`.
- This slice prepares production access control while keeping local preview navigable.
- New files:
  - `lib/auth/runtime.ts`
  - `lib/auth/access-policy.ts`
  - `features/auth/app-access-guard.tsx`
  - `docs/progress-reports/STEP_22_PRODUCTION_AUTH_GATING.md`
- Updated files:
  - `features/auth/auth-provider.tsx`
  - `lib/data/auth.ts`
  - `components/layout/app-shell.tsx`
  - `components/layout/admin-shell.tsx`
  - `.env.example`
- Default preview behavior remains unchanged: demo fallback is enabled unless `NEXT_PUBLIC_DISABLE_AUTH_FALLBACK=true`.
- Production mode should set:
  - `NEXT_PUBLIC_DISABLE_AUTH_FALLBACK=true`
  - `NEXT_PUBLIC_ACCESS_CONTROL_MODE=enforce`
  - `NEXT_PUBLIC_SHOW_DEMO_CONTROLS=false`
- `AppAccessGuard` only blocks when access mode is `enforce`; it denies missing sessions, demo sessions unless explicitly allowed, wrong roles and non-approved statuses.
- No Supabase SQL was applied, no real Auth users were created and no secrets were touched.
- Verification passed: `npm run lint`, `npm run build`.
- Policy smoke test passed with student/admin/pending cases.
- Browser QA passed on `http://127.0.0.1:3020` for `/`, `/app/aluno`, `/app/admin`, `/entrar` and `/sitemap` at desktop and mobile widths; no accidental preview blocking, no overflow, no broken images and no console errors.
- Next recommended slice: implement staging-safe server actions for signup, approval and password reset with reviewed RLS.

## Production Learning Core Routes Handoff
- Date: 2026-06-16.
- Active branch: `codex/production-learning-platform-start`.
- This slice completes the V1 teaching-platform route skeleton after the production funnel start.
- New pages:
  - `app/app/aluno/atividades/page.tsx`
  - `app/app/professor/avaliacoes/page.tsx`
  - `app/app/admin/conteudos/page.tsx`
  - `app/app/admin/relatorios/page.tsx`
- Upgraded pages:
  - `app/app/professor/turmas/page.tsx`
  - `app/app/admin/usuarios/page.tsx`
  - `app/app/admin/configuracoes/page.tsx`
  - `app/sitemap/page.tsx`
- Navigation updates:
  - Student primary nav now includes Atividades and Certificados.
  - Teacher primary nav now includes Avaliacoes.
  - Admin primary nav now includes Conteudos and Relatorios.
  - Mobile bottom nav now points to Atividades instead of tourism routes.
- Data contract additions:
  - `StudentActivity`
  - `TeacherEvaluation`
  - `ContentReviewItem`
  - `AdminReportSnapshot`
  - `AdminReportRow`
- Data lives in `lib/mock-data/ecotuca.ts` for now and is ready to be replaced by Supabase services.
- `lib/navigation/site-map.ts` uses `preview` instead of `demo` as the internal route status.
- No Supabase SQL was applied, no real Auth users were created and no secrets were touched.
- Verification passed: `npm run lint`, `npm run build`.
- Browser QA passed on local production preview for the eight edited/new core routes at desktop and mobile widths; no horizontal overflow, no broken images, no console errors and no visible demo/MVP/presentation terms.
- Next recommended slice: add production route gating/session checks and Supabase-safe server actions for signup/approval/activity submission.

## Production Learning Platform Start Handoff
- Date: 2026-06-16.
- Active branch: `codex/production-learning-platform-start`.
- Goal: start the real teaching platform implementation from the production blueprint, without deleting the old demo routes yet.
- Public shell and navigation now point to the learning funnel, not the demo hub.
- New production-facing routes: `/entrar`, `/recuperar-senha`, `/aguardando-aprovacao`.
- `/login` remains available and is re-exported by `/entrar`.
- Main public copy was cleaned on home, how-it-works, contact, FAQ, terms, privacy, 404 and signup role pages.
- `/cadastro` now prioritizes student and teacher. Guide/tourist routes still exist but are no longer primary V1 entry points.
- Login form no longer pre-fills demo credentials; e-mail/password are required and pending users go to `/aguardando-aprovacao`.
- `AppShell` and `AdminShell` hide `DataSourceBadge` and `DemoSessionPill` unless `NEXT_PUBLIC_SHOW_DEMO_CONTROLS=true`.
- Admin dashboard is now education-first: teaching, users, tracks, certificates, classes, support and impact.
- Dependencies updated: `next@15.5.19`, `react@19.2.7`, `react-dom@19.2.7`, matching Next ESLint config and React types.
- `npm audit fix` removed the high `esbuild` issue. Residual: npm still reports 2 moderate `postcss` issues inside Next; `--force` suggests a breaking downgrade and was not used.
- No Supabase SQL was applied, no real Auth users were created and no secrets were touched.
- Verification passed: `npm run lint`, `npm run build`.
- Browser QA passed on `http://localhost:3020` for production routes in desktop and mobile: no horizontal overflow, no broken images, no console errors and no visible demo signals in tested routes.
- Local production preview is currently running on `http://localhost:3020`.
- Progress report: `docs/progress-reports/STEP_20_PRODUCTION_LEARNING_START.md`.
- Next recommended work: implement real Supabase signup/approval/login on a staging-safe path, then replace mock learning data with UUID-backed tracks, modules, lessons and submissions.

## Prompt 8 Final QA / Presentation Ready
- Date: 2026-06-08.
- Production URL: `https://ecotuca.vercel.app`.
- Validated deployment: `dpl_Fxvu9q6Xbx5RkjDvkMjsuHg8GwQW`.
- Current branch before merge: `design/territory-real-images-premium-ui`.
- No SQL was applied, no real Auth users were created and no secrets were edited.
- Production HTTP QA passed for 14 required routes.
- Local HTTP QA passed for the same 14 required routes on `http://localhost:3020`.
- Browser production QA passed: 56 visual responsive checks, no real horizontal overflow, no visible broken images, no visible missing/empty alt text and no forbidden client-facing terms.
- Browser local QA passed: 28 visual responsive checks on priority routes.
- Interactions passed in production: theme toggle, student login, logout, admin login, player start/resume after reload, route form, route filter, reset demo, demo mobile tabs and admin approvals.
- Brand/PWA QA passed: favicon, PWA icons, manifest and `from-manual` logo assets responded in production; no temporary lockup was detected as primary logo.
- `npm run lint` passed.
- `npm run build` passed, 36 routes.
- Final QA report: `docs/progress-reports/STEP_17_FINAL_PRESENTATION_QA.md`.
- Do not make more UI/code changes before the meeting unless a production-breaking bug appears.
- Merge completed locally: `design/territory-real-images-premium-ui` fast-forwarded into `master`.
- Final local commit on `master`: `e9b39c3 chore: final production QA for ECOTUCA meeting`.
- Push was not executed because no Git remote is configured and no GitHub repository URL was found locally.

## Round 7 Completed Locally / Ready To Deploy
- Active branch: `design/territory-real-images-premium-ui`.
- Checkpoint before the round: `3dd3b40 checkpoint: before deep design territory audit`.
- Do not apply SQL, do not create real Auth users, do not touch service role.
- New media model: `types/media.ts`.
- New image catalog: `lib/mock-data/media-assets.ts`.
- New local image folders: `public/media/territory/*`.
- Main docs: `docs/design/VERCEL_SITE_DEEP_AUDIT.md`, `docs/research/COMPLEXO_ALEMAO_TERRITORY_RESEARCH.md`, `docs/media/*`, `docs/progress-reports/STEP_16_ROUND_7_TERRITORY_PREMIUM_UI.md`.
- Route model now has required fields such as `subtitle`, `longDescription`, `coverAlt`, `mediaAssetIds`, `validationStatus`, `whyItMatters`, `visitorExperience` and `careNotes`.
- If adding Supabase-backed routes later, map/fallback these new fields before passing data to `RouteCard`.
- `npm run lint` passed after final code edits.
- `npm run build` passed after final code edits, generating 36 routes.
- Browser QA passed across 126 route/viewport combinations: 14 required routes x 9 viewports (`320`, `360`, `390`, `414`, `768`, `1024`, `1280`, `1440`, `1920`).
- Browser interactions passed: theme toggle, demo mobile tab switch, route search filter, route interest form, player start/reset, reset demo, login demo and logout.
- Deployment completed: `dpl_Fxvu9q6Xbx5RkjDvkMjsuHg8GwQW`, aliased to `https://ecotuca.vercel.app`.
- Remote HTTP verification passed for all 14 required routes after deployment.

## Current State
Root: `C:\Users\barbo\OneDrive\Área de Trabalho\PROJETOS\ECOTUCA`.

The ECOTUCA MVP runs on `http://localhost:3020/demo`. Port 3000 is occupied by another local project.

## Round 2 Completed
- Demo hub improved with presentation cards, user guidance, 12-step checklist and fullscreen action.
- Demo users improved with copy email/password and local demo session selection.
- App/Admin shells now show current demo profile, role/status and logout.
- Student area improved with journey map, continue card, activities, richer lessons and certificate mock.
- Video progress localStorage key is now `ecotuca:video-progress:{userId}:{lessonId}`.
- Route list now has search and filters.
- Route detail now has gallery and a localStorage interest form with success confirmation.
- Admin dashboard now has more metrics, charts, CSV export and approval queue mock.
- Teacher, guide and tourist areas are stronger for demo.
- Supabase scripts and Bruno setup guide were added.

## Supabase Status
- `.env.local` contains the required Supabase variables.
- `npm run supabase:check` works when run with `NODE_OPTIONS=--use-system-ca`.
- `profiles` table was reachable in the safe check.
- SQL was not applied automatically.
- Auth demo users were not created automatically.
- `SUPABASE_SETUP_FOR_BRUNO.md` explains the safe path.

## Round 3 Completed
- Frontend auth is now hybrid: Supabase Auth first, demo fallback second.
- `features/auth/*` centralizes current user, logout, demo user activation and role guard helpers.
- `components/demo/data-source-badge.tsx` and `/demo/status` expose safe operational status without secrets.
- `EcoVideoPlayer` saves localStorage always and attempts `lesson_progress` only for real UUID IDs.
- `RouteInterestForm` attempts `route_bookings` and falls back to localStorage.
- `/app/turista/reservas` reads real/local/mock bookings.
- `ApprovalQueue` attempts pending profile approval/rejection through Supabase, then simulates locally.
- Teacher content upload attempts `lesson-materials` storage, then uses a demo fallback.
- `scripts/create-demo-users.ts` is idempotent, supports `--dry-run`, and requires explicit confirmation for writes.
- Dry-run was executed successfully; no real Auth users were created.

## Round 4 Presentation Freeze
- No SQL was applied and no real Auth users were created.
- `/demo` now has a "Comece por aqui" card, recommended flow card, mobile/status buttons and a safe local demo reset button.
- Client-facing texts were softened: technical labels such as LocalStorage/mock/fallback were replaced with presentation language outside `/demo/status`.
- New meeting files were created at project root: `ROTEIRO_DE_APRESENTACAO.md`, `CHECKLIST_REUNIAO.md`, `PERGUNTAS_REUNIAO_PRIORITARIAS.md`, `RELATORIO_PENDENCIAS_POS_REUNIAO.md`, `TESTE_FINAL_15_MIN.md`, `PLANO_B_APRESENTACAO.md`, `RESUMO_EXECUTIVO_MVP.md`.
- `MEETING_QUESTIONS.md` was reorganized and `docs/progress-reports/STEP_13_ROUND_4_PRESENTATION_FREEZE.md` tracks the freeze.

## Round 5 Premium Design Attack
- Branch: `design/premium-brand-attack`.
- Do not apply SQL and do not create real Auth users in this round.
- Historical note: Round 5 analyzed the wrong/incomplete PDF for logo extraction and generated temporary palette-faithful lockups.
- `components/brand/official-logo.tsx` is the source of truth for logo rendering and fallback behavior.
- Key UI upgraded: Home, `/demo`, `/demo-mobile`, `/login`, routes, student dashboard, lesson/player, professor, guide, tourist and admin.
- New docs: `docs/brand/BRAND_ASSET_EXTRACTION_REPORT.md`, `docs/brand/LOGO_USAGE_STRATEGY.md`, `docs/design/*`, `docs/progress-reports/STEP_14_ROUND_5_PREMIUM_DESIGN_ATTACK.md`.

## Round 6 Real Logo Extraction
- Correct manual confirmed in `docs/brand/MANUAL DE IDENTIDADE VISUAL - PERIFA ECOTOUR.pdf` and copied to `docs/brand/MANUAL_DE_IDENTIDADE_VISUAL_PERIFA_ECOTOUR.pdf`.
- Real raster logos were extracted from PDF pages 4, 5, 6 and 11 using `scripts/extract-brand-assets.mjs`.
- Preferred assets live in `public/brand/official/from-manual/png/`.
- WebP, source crops and previews live under `public/brand/official/from-manual/`.
- Contact sheet: `docs/brand/extraction/logo-contact-sheet.png`.
- Extraction manifest: `docs/brand/extraction/extracted-assets.json`.
- Temporary Round 5 lockups were moved/rebased to `public/brand/temporary-lockups/` and are fallback only.
- PWA/favicon icons were regenerated from the extracted ECOTUCA symbol.
- `OfficialLogo` now prefers `from-manual` assets and only falls back to temporary lockups if image loading fails.
- Responsive fixes landed in `DemoSessionPill`, `PerifaCard`, `MetricCard` and `AdminDashboard` grids.
- Reset demo data now uses an inline two-click confirmation instead of `window.confirm`.

## Verification
- Round 7 `npm run lint`: passed.
- Round 7 `npm run build`: passed, 36 routes.
- Round 7 browser QA: 126 route/breakpoint combinations passed with no real horizontal overflow, no visible broken images and no visible missing/empty alt text.
- Round 7 browser interactions passed: theme toggle, demo mobile tabs, route filter, route interest form, player start/reset, reset demo, login demo and logout.
- Round 7 Vercel deploy passed and 14 production routes returned HTTP 200.
- `npm run lint`: passed.
- `npm run build`: passed.
- Round 6 browser QA: 84 route/breakpoint combinations passed at 320, 390, 414, 768, 1024 and 1440 with no overflow, no broken images and `from-manual` logos detected.
- Round 6 interactions passed before reset refactor: theme toggle, login demo, logout, route interest form, player start and player reset.
- Reset refactor: build passed and `/demo` serves the new inline flow; the previous native confirm blocked the browser automation surface.
- `NODE_OPTIONS=--use-system-ca npm run supabase:check`: passed.
- `npm run supabase:prepare-sql`: passed without applying SQL.
- `NODE_OPTIONS=--use-system-ca npm run supabase:create-demo-users -- --dry-run`: passed without mutation.
- Versionable secret scan: no matches.
- Browser route checks passed for the main presentation routes and role pages.
- Video resume was visually confirmed after player adjustment.
- Round 4 browser QA passed for `/demo`, `/demo/status`, `/demo-mobile`, `/`, `/login`, `/roteiros`, `/roteiros/serra-da-misericordia`, `/app/aluno`, `/app/aluno/aulas/aula-guia-01`, `/app/professor`, `/app/guia`, `/app/turista`, `/app/admin`, `/app/admin/aprovacoes`.
- Reset local, route interest form, demo-mobile tab switch and mobile 390x844 were verified.

## Important Files
- `app/demo/page.tsx`
- `components/demo/reset-demo-data-button.tsx`
- `components/demo/demo-user-switcher.tsx`
- `components/demo/demo-session-pill.tsx`
- `features/video/eco-video-player.tsx`
- `features/student/student-dashboard.tsx`
- `features/student/student-journey-map.tsx`
- `features/routes/route-browser.tsx`
- `features/routes/route-interest-form.tsx`
- `features/routes/tourist-bookings-list.tsx`
- `features/admin/admin-dashboard.tsx`
- `features/admin/approval-queue.tsx`
- `features/demo/demo-status-panel.tsx`
- `features/teacher/content-upload-demo.tsx`
- `lib/data/*`
- `SUPABASE_SETUP_FOR_BRUNO.md`
- `docs/progress-reports/STEP_12_ROUND_3_SUPABASE_INTEGRATION.md`
- `docs/progress-reports/STEP_13_ROUND_4_PRESENTATION_FREEZE.md`
- `docs/progress-reports/STEP_11_ROUND_2_CONSOLIDATION.md`

## Do Not Forget
- Do not document real tokens.
- Do not expose service role in client components.
- Keep mock fallback even after connecting Supabase.
- Do not treat Round 5 temporary lockups as primary logos.
- Use `public/brand/official/from-manual/png/` for demo unless better official files are provided.
- Production should request SVG/AI/PDF vector assets from the designer.

## Next Prompt
"After the meeting, apply reviewed Supabase SQL only if approved, create real demo Auth users with the safe script, replace official assets/content, seed UUID-backed lessons/routes, and validate real login/progress/bookings while preserving demo fallback."

## Round 8 Handoff
- Current branch: `design/round-8-desktop-cadastro-sitemap`.
- Main new code areas:
  - `features/signup/*`
  - `components/forms/*`
  - `components/content/*`
  - `components/navigation/site-map-section.tsx`
  - `lib/navigation/site-map.ts`
  - new pages under `app/como-funciona`, `app/faq`, `app/contato`, `app/creditos-imagens`, `app/termos`, `app/privacidade`, `app/sitemap`, `app/mapa-do-site`.
- Student and teacher signup are local-only presentation flows. Do not connect them to Supabase without an approved backend plan.
- `AppShell` role context is now important. Pass `roleContext="teacher"`, `"guide"` or `"tourist"` when title inference is not enough.
- QA passed locally after final build: routes, responsive widths, student/teacher signup, clear draft, login, player, route interest, reset demo and role context.
- If `npm run build` appears stuck, stop the running `next start` process first.

## Round 9 Handoff
- Current branch: `design/round-9-fonts-panels-signup-final`.
- Main new code areas:
  - `features/signup/guide-signup-flow.tsx`
  - `features/signup/tourist-signup-flow.tsx`
  - `features/signup/multistep-signup-flow.tsx`
  - `components/navigation/site-map-explorer.tsx`
  - `lib/navigation/site-map.ts`
  - `app/sitemap.ts`
  - `app/globals.css`
- Signup remains local-only. Do not connect to Supabase until backend/RLS/LGPD/approval rules are approved.
- Font files for Troika/Lufga were not found locally. The app uses documented fallbacks and CSS variables for later replacement.
- New signup draft keys: `ecotuca:signup:guide` and `ecotuca:signup:tourist`, in addition to student/teacher.
- `lib/navigation/site-map.ts` now controls route status, audience, visibility and indexing. Update it before changing `/sitemap`, footer routes or `/sitemap.xml`.
- `/sitemap.xml` intentionally excludes demo, internal app routes and technical routes.
- Round 9 docs: `docs/progress-reports/STEP_19_ROUND_9_FONTS_PANELS_FORMS.md`, `docs/design/ROUND_9_SITE_AND_PANEL_AUDIT.md`, `docs/forms/GOOGLE_FORMS_REQUIREMENTS.md`, `docs/forms/GOOGLE_FORMS_APPS_SCRIPT.md`, `docs/brand/FONT_USAGE_AND_LICENSE.md`.
- `npm run lint` passed.
- `npm run build` passed with 45 routes.
- Local browser QA passed at 390px and 1440px for the Round 9 routes/interactions.
- Production deploy passed: `dpl_HNxad6ECVdf1cg9BQpn1ZKHtq1wb`, aliased to `https://ecotuca.vercel.app`.
- Production HTTP and mobile browser gut-check passed for the new signup/sitemap/admin surfaces.

## Production Learning Platform Blueprint Handoff
- Branch: `codex/production-learning-platform-blueprint`.
- New folder: `docs/production-platform/`.
- This blueprint defines the real production app separately from the presentation MVP.
- V1 production focus is teaching only: student, teacher and admin.
- Keep guide/tourist/route marketplace as future expansion unless Bruno explicitly brings them back into V1.
- Start with:
  - `docs/production-platform/PRODUCT_REAL_SCOPE.md`
  - `docs/production-platform/ROUTE_AND_FLOW_MAP.md`
  - `docs/production-platform/UX_UI_BLUEPRINT.md`
  - `docs/production-platform/IMPLEMENTATION_PLAN.md`
- Next implementation should create a production branch and convert the app from demo-first to learning-platform-first.
