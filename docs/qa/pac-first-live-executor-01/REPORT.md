# PAC-FIRST-LIVE-EXECUTOR-01 — Local implementation report

**READY FOR RE-GATE.** Local feature branch feature/pac-first-live-executor-01, base1eff63b641ea3ca6da08baadd21eb95526e63670. No provider request, deployment, VPS operation, GitHub push/merge or runtime activation. New code is not yet independently Security gated or Linux-CI verified.

## Результат и минимальный production diff

Добавлен закрытый createAuthenticatedControllerExecutorPilotRuntime: реальный native fetch POST теперь достижим только через существующий Controller/Executor после всех принятых Owner/tenant/task/plan/repository/current-authority, transmission, financial-consent, budget и acknowledged one-shot DB start fences. Общий controller-executor.server.ts root остаётся безусловно заблокированным; его прежние security assertions сохранены. runtimeDispatchAllowed=false остаётся общим состоянием. Нет нового HTTP route, Server Action, общего env-переключателя или автоматически включённого UI. Это explicit trusted-server constructor; текущая deployed application сама не начинает использовать его от наличия исходника.

Три существующих production файла изменены минимально: Controller передаёт optional preparePost IO interlock; durable transport вызывает его после подтверждённого DB correlation/start, но до credential lookup/final Owner+financial rechecks; SSE/GET parsers валидируют/проецируют документированные neutral metadata. Новые production modules: узкий server root, protected one-shot/key helper, общий API metadata projection. Финансовая архитектура, financial-consent implementation, migrations, authorization contracts, canonical request bytes и dependencies не менялись.

Protected pilot manifest связывает полный grant fingerprint (Owner/workspace/project/task/FeaturePlan/repository/provider/model/account/financial scope) и exact canonical request fingerprint, именует Development Agent Status Panel и имеет короткий срок. Он не заменяет approvals. Private file checks: real path, UID, owner-only permissions, regular single-link files, O_NOFOLLOW. Atomic O_EXCL disabled receipt с fsync создаётся до чтения ключа; final existing DB consent checks идут после FS IO. Receipt не удаляется автоматически, в том числе при timeout, lost ACK или credential error. POST дополнительно проверяет exact URL/body hash/abort и допускается один раз.

API key читается только на server из отдельного protected JSON вне Git/браузера/model context, с тем же full grant fingerprint; env fallback и key-bearing request input отсутствуют. No native fetch/SDK automatic retry added. Ambiguity сохраняет exposure. Native pilot root не делает implicit GET follow-ups; используется уже существующий отдельно разрешаемый GET-only recovery root с исходным bound key reader, без reopening POST receipt.

## API contract и пилот

Официальные current docs подтверждают /v1/agents/sessions, agents=v1, inline agent/input, environment none, streaming и spend_control. Новая архитектура/Responses migration не потребовалась. Выявлен и воспроизведён RED дефект совместимости: прежний strict parser отвергал документированные obfuscation и metadata defaults. Узкое исправление сохраняет strict identity/tools/environment/result проверки; неизвестные поля/инструменты, auto_review, nonstandard access programs и async compaction не разрешены. Request fingerprints не изменились, прежние records остаются reconcilable. Полный reference/limitations: API-COMPATIBILITY.md.

PILOT-FEATUREPLAN.json — валидированный **draft**, не существующая approved production запись. Только один новый read-only Status Panel component, exact write allowlist, два SHA-pinned baseline Git blobs в PILOT-CONTEXT.json. Модель не получает shell, tools, DB, filesystem, private credentials или полный checkout. Предложение проходит existing openAIAgentsProposal + adapter.evaluateResult, credential-echo и path validation. Автоматического применения patch, QA execution, acceptance/merge не добавлено.

## Фактическая проверка

| Check | Result |
|---|---|
| Full unit | **3619 passed /0 failed**, skipped/cancelled0 |
| Full PostgreSQL | **939 passed /0 failed**, skipped/cancelled0 |
| Actual authenticated server-wrapper PG cases | **8/8**, included in fullPG |
| Focused unit / current GET recovery | **32/32 +2/2** |
| Lint / typecheck / full production build | exit **0 /0 /0** |
| Source/CI/nonraw diff whitespace | no diagnostics |
| Disposable PG | **0** test DB remaining; cluster stopped/deleted |

Node24.22.2/npm11.8.0/PG16.15 UTF8, clean HOME/environment without production credentials. File concurrency2 is a resource bound; in-test races remain real. Build used one worker via CIRCLE_NODE_TOTAL=2, all pages/TS/build stages retained. One existing lint warning _sequence in unchanged PG test remains. Raw logs/commands/exit codes/digests and truthful earlier helper-typing/dependency-symlink failures are retained in /private/tmp/pac-first-live-executor-01-evidence; TEST-RESULTS.json references final immutable log hashes.

New fake tests execute the actual server wrapper (compiled with replacements only for Next auth/HOME/network), real current domain DB contracts and filesystem protections: missing Owner/transmission/financial/pilot, revoked risk, timeout with no second POST, successful structured result, credential echo/hold, permanent receipt/races/restart, file/link/permission isolation, current SSE and saved GET metadata. Existing full G2/G3/Owner-consent/authority/lock/concurrency suites remain enabled and pass. No assertions/tests were weakened or disabled.

## Препятствия до настоящего E2E

- Independent Security re-gate этого изменения, затем отдельная разрешённая publication/integration/Linux CI. Baseline CI3598/931 не выдаётся за CI нового diff. Published CI branch/worktree сохранены. Frozen historical candidate/publication manifests не переписывались; новая публикация потребует отдельного актуального manifest/workflow inventory review.
- Trusted host/server construction с настоящими existing settings/grant source, DB Owner/workspace/project/task/approved plan/current profile, clean physical Git checkout и выбранным model/account. Новый public UI/CLI authentication path не добавлен. Fixture IDs и caller booleans не подходят.
- Настоящий protected key, подтверждённые Owner account/model permissions, exact pilot manifest, отдельные fresh transmission/financial approvals и новое разрешение на реальный bounded smoke. Эти prerequisites не создавались.
- Existing VPS backup/recovery privilege blocker остаётся вне этого задания; deployment не выполнялся. PostCSS/generated-code QA dependency gate остаётся до исполнения недоверенного предложения. SSE response limits/best-effort billing и unknown outcome требуют честного recovery, не auto retry.

FIRST-REAL-SMOKE.md содержит protected-key setup, один controlled start, явное permanent disabling, GET-only recovery и operator cleanup/revocation. **Остановиться на локальной подготовке; real API smoke не разрешён этим отчётом.**
