# PAC-FIRST-LIVE-EXECUTOR-02 — Integration & Linux CI preparation

**READY FOR RE-GATE — локальная интеграция подготовлена для отдельно разрешённой публикации в Linux CI.** Это не разрешение на real smoke и не утверждение о Linux/Docker/VPS PASS. Base:30ae94d242411fcba28494c5bf12bc76b3bbfefb; отдельная feature/pac-first-live-executor-02. Независимый scoped review: **PASS**, см. INDEPENDENT-REVIEW.md; точный manifest приложен отдельно. Автор не объявляет собственный security gate пройденным.

## Результат

Новая доверенная точка запуска: /workflows/development-execution/pilot, одна Owner Server Action. Каждый вход сначала проверяет настоящую Auth.js/GitHub identity и DB Owner/workspace authority. Protected server grant связывает реальные Project/Task/approved FeaturePlan, Git identity/baseline/read/write scope, model/account и финансовую политику. Браузер передаёт только bounded operation/selection и при Execute — точный request fingerprint, пять отдельных финансовых подтверждений и отдельные transmission/egress consent. Нет поля API key/model/account/project/root/URL, произвольного executor endpoint или env unlock.

Существующий Controller делает один шаг на Prepare-click; не создаёт фиктивных approvals. Финансовое решение и transmission approval сохраняются двумя прежними durable contracts. Один вызов advanceExecution после подтверждений, без автоматического tick/retry/GET. Сохраняются исходные reservation/start/Owner/plan/current-authority/physical-Git fences, validation/audit/usage/reconciliation и permanent O_EXCL+fsync receipt. Process cache только удерживает прежний worker frame; смена grant, restart и повторный клик не восстанавливают одноразовое право. RuntimeDispatchAllowed=false остаётся в каждой публичной проекции и исходном закрытом root. Код модели не применяется и не выполняется.

Из925 baseline файлов921 байтово неизменны. Из существующих production файлов изменён только Dockerfile: runtime /usr/bin/git и CA certificates для уже принятого Git driver. Три UI/action inventory-теста расширены ровно одной разрешённой страницей/action; exact assertions сохранены и дополнены pinning её export/import/forwarding. Новые production файлы — узкий grant reader, Owner binding/orchestration, RSC/action и ru/en dictionary. Controller/Executor/financial consent/DB/auth/migrations/package.json/lockfile не менялись. CHANGED-FILES.txt и BASELINE-INTEGRITY.json дают точный список/хеши. Diff не содержит feature development Status Panel, новой финансовой архитектуры, новых npm dependencies или generated-code QA.

## Проверка

| Проверка | Фактический результат |
|---|---|
| Полный стандартный npm test | **3631 PASS /0 FAIL**, skipped/cancelled0,125файлов |
| Полный PG suite | **952 PASS /0 FAIL**, skipped/cancelled0, все71файл |
| Новые actual Owner entrypoint PG cases | **13/13**, входят в полный PG |
| Focused input/inventory/consent unit | **73/73** |
| npm run lint /typecheck /build | **exit0 /0 /0** |
| Lint warnings | одно прежнее _sequence в неизменённом PG-тесте |
| Production pilot route build trace |1128файлов, отсутствующих0, dev-package paths0 |
| git diff --check | PASS |
| Disposable PG cleanup |0testDB до/после независимой проверки; cluster stopped/deleted |
| Независимый PG review |13/13 entrypoint +1/1 настоящая DB Owner membership revocation |

Node24.22.2/npm11.8.0, disposable PostgreSQL16.15 UTF8, clean HOME/env без production credentials. Локальные зависимости — отдельная физическая APFS COW-копия уже принятого locked install; свежий npm ci обязателен в подготовленном Linux CI. Полный PG выполнен тем же набором tests/pg/*.test.mts прямым Node --test с flag --test-concurrency=2 ПЕРЕД всеми71путями; внутритестовые x10 гонки не ограничены/отключены. Unit — именно npm test, без фильтров. Build — один worker через внешний CIRCLE_NODE_TOTAL=2; production config/команды не ослаблены. WAL disposable-кластера ограничен64MB/checkpoint1min из-за диска; fsync/full_page_writes/synchronous_commit сохранены.

Новые integration tests используют actual server binding и Controller/Owner/FeaturePlan/DB contracts, подменяя только host HOME, Auth session source, pool construction на настоящий disposable test DB и transport. Проверены: один fake POST/settlement/cleanup; отсутствие Owner до config/key reads; missing acknowledgements/wrong request; repository DB drift; небезопасные права физического .git; revoked/mismatched grant; permanent used receipt; restart; потеря Owner session; double-click/replay; timeout с hold и без второго POST. Отдельный pinned-object-context case меняет рабочие байты ПОСЛЕ preparation и доказывает неизменность подготовленного Git-object context. Это не тест отказа при dirty source checkout; исходный Git-object contract сохранён. G2/G3/Owner-consent/authority/lock/recovery suites включены полностью.

Новый bounded grant reader получил O_NONBLOCK после независимого RED FIFO-hang probe; GREEN и malformed/link/permission probes приложены в review. Исторический policy/key helper неизменён: его same-UID FIFO availability debt и обязательная проверка regular files перед provisioning описаны в TRUSTED-ENTRYPOINT.md. Это не разрешение обойти auth/финансы и не путь второго POST.

Все окончательные runtime/test bytes совпадали до/после полных прогонов. После них корректировалась только CI integrity-обвязка: поддержка точных исторических UTF8/space/[] путей и root-owned immutable checker + manifest вне writable test copy. Настоящие full-corpus/negative controls и последующий lint проверены отдельно. Runtime/test bytes после полных прогонов не изменялись. Final logs/exit codes/digests — results/ и TEST-RESULTS.json. Raw logs сохранены lossless gzip без удаления terminal CR/whitespace; LOG-ARCHIVE.json связывает raw и compressed SHA256, decompression побайтово проверена. Whitespace checks не отключены. Полные ранние неуспешные setup/harness прогоны сохранены отдельно в /private/tmp/pac-first-live-executor-02-evidence: sandbox EPERM+3inventory failures, затем3inventory failures, direct-Node missing npm user-agent, первый PG936/952 при слишком низких30connections (19 capacity FATAL) и нагрузке. Assertions не отключались; финальный PASS получен на исправленном test setup, полноценном npm и точных inventory updates. Первые focused probes исправляли только ошибочную synthetic result operation и предположение о dirty working bytes; accepted production behavior не переписан.

## Docker и Linux CI

Local Docker daemon недоступен: image/container/actual volume test **NOT RUN**. Статически проверены dependency closure, USERnode/UID1000, pac_config0700 и постоянный volume, read-only root, сохранение receipt вне image и отсутствие автоматического rearm. Новый branch-specific workflow переиспользует reviewed Ubuntu24.04/Node/npm/full-history/fresh npm ci/clean unprivileged env/egress restriction/PG16UTF8/full suites/build/cleanup pattern. Исторический CI workflow и manifests сохранены. Отдельный Docker job без runtime network проверит imports страницы, /usr/bin/git, права config, synthetic .used0600/O_EXCL после пересоздания контейнера с тем же disposable volume и cleanup. Это packaging/OS persistence test, не paid API или production health test.

Новый полный candidate manifest учитывает все Git files, включая исторические UTF8/NBSP/space/[] имена без переименования; self bytes привязаны к HEAD blob без hash cycle. До выполнения test/install кода все три CI jobs сохраняют checker и точный manifest под root-owned0755/0444 /opt/pac-pilot-guard. Все восемь проверок используют protected absolute checker и сравнивают manifest с immutable copy, прежде чем доверять mutable .git; подмена рабочего checker не отключает итоговые hashes. Старые776/911 manifests — только historical input evidence. Plan/checks: LINUX-CI-PLAN.md. Ни push, ни dispatch, ни rerun не выполнены. Linux CI прежнего baseline не выдаётся за CI нового diff.

## Оставшиеся реальные E2E препятствия

1. Отдельная Owner authorization на точный SHA/ветку для публикации; затем фактический PASS всех Linux/Docker CI jobs с integrity/zero-DB/cleanup evidence.
2. Существующий VPS backup/restore privilege blocker из прежнего задания не закрывался и не перепроверялся здесь. Нужны отдельно разрешённые recovery/deployment действия, сохранение volume и pinned image/rollback.
3. Настоящие approved DB bindings, физический checkout внутри постоянного config volume, host grant, проверенный provider account/model и защищённый server key ещё не provisioning/верифицированы на VPS. Только реальные доменные approvals, никаких fixture IDs/SQL-status shortcuts.
4. Новое отдельное разрешение на ровно один real smoke и его финансовый остаточный риск. См. FIRST-REAL-SMOKE.md. Повторный запуск при unknown/timeout запрещён; только отдельно разрешаемый existing GET-only recovery.
5. Dependency/PostCSS gate для недоверенного generated-code/CSS QA сохранён: прежние10dev findings (8moderate/1high/1critical), scoped production audit0 — историческая triage, не свежий аудит/waiver. Lockfile SHA256 666bfa5bd49db20ce06714a07ee3d7ebf4cb9cadd3e38bff817785360d107988 неизменён. Нужна отдельная narrow remediation или проверенное containment до выполнения generated code.

Результат: локальный candidate **READY для Linux CI publication preparation / READY FOR RE-GATE**; real first-live E2E **BLOCKED** перечисленными prerequisites. Real OpenAI calls0, ключи не создавались, deployment/VPS/network/firewall/VPN изменения0, push/merge0, runtime activation0. Остановиться после локального commit/integrity evidence.
