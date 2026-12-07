# PAC-FIRST-LIVE-EXECUTOR-02 — независимый re-gate

**PASS — в пределах локальной интеграции и подготовки CI.** Реальный provider start, deployment и hosted Linux/Docker verification этим вердиктом не разрешаются. Base: `30ae94d242411fcba28494c5bf12bc76b3bbfefb`. Ревьюер не редактировал candidate, production, тесты или migrations; harness, временные Git fixtures и результаты созданы вне worktree. Итоговый committed manifest/tree проверяется отдельным внешним receipt после добавления evidence и локального коммита, чтобы избежать самоссылки.

## Trusted entry и сохраненные ограничения

Добавлено ровно одно scoped Owner Server Action. Оно получает текущий Auth.js/GitHub session и проверяет фактический DB Owner до чтения protected grant. Browser не задает workspace, Owner, model/account, repository paths, credential, URL или произвольный runtime method. Разрешены только prepare/execute/cleanup для отпечатка server-derived grant. Один process-local frame разделяется между RSC/Action bundles; создание slot синхронно, act сериализован. Attempt закрывается до первого approval await. Restart не реконструирует receipt, permanent used receipt не удаляется cleanup.

Execute требует точного submitted request fingerprint текущего receipt, пяти отдельных financial acknowledgements, transmission и egress. Проверенные значения проходят в прежние consent contracts. Grant не подменяет DB approval: сохраняются текущие Owner/tenant/task/plan/repository/profile/current-authority, financial, transmission, budget и acknowledged durable start fences. Общий `runtimeDispatchAllowed=false` сохранен. Patch, shell, QA, acceptance и merge автоматически не выполняются; attempted не объявляется successful completion.

Повторное сравнение всех **925 baseline файлов** с Git blobs выявило только четыре изменения существующих файлов: Dockerfile и три exact-inventory теста. Все **375 существующих production/dependency файлов** в lib/app/components/db/scripts, package/lock и compose сохранили байты. G2/G3, durable Owner consent и финансовые implementations не менялись. Inventory guards расширены только одним разрешенным page/action path; дополнительно закреплены exact action export/imports/forwarding. ru/en dictionaries сохраняют канонические имена acknowledgements; locale не участвует в авторизации или audit.

## Фактическая проверка

| Проверка | Passed | Failed | Skipped / cancelled | Exit |
|---|---:|---:|---:|---:|
| Полный unit suite автора, raw logs независимо проверены | 3631 | 0 | 0 / 0 | 0 |
| Полный PostgreSQL suite автора: все 71 файла | 952 | 0 | 0 / 0 | 0 |
| Независимые focused unit + все три измененных inventory guards | 53 | 0 | 0 / 0 | 0 |
| Независимый actual Owner-entry PostgreSQL suite | 13 | 0 | 0 / 0 | 0 |
| Независимый DB membership revocation probe | 1 | 0 | 0 / 0 | 0 |
| Lint / typecheck / production build | — | — | — | 0 / 0 / 0 |

Независимые focused запуски являются повторными проверками подмножеств, а не дополнительными уникальными тестами полного suite. Полные suites целиком самим ревьюером повторно не запускались: фактические commands, raw summaries, exit codes и before/after source integrity автора проверены отдельно. Final unit выполнен через npm test; полный PG — Node с `--test-concurrency=2` перед всеми 71 test paths. In-test concurrency и assertions сохранены. Final post-CI-edit lint отдельно завершился exit 0 за 26.37 s.

Использованы Node.js 24.22.2, npm 11.8.0, disposable PostgreSQL 16.15 UTF8. Независимые проверки подтвердили server version 160015 и **0 тестовых баз до и после** 13 + 1 PostgreSQL запусков. В отдельном copied harness после preparation отключена реальная membership в disposable DB при сохраненном валидном session: actual server entry не сделал POST и не прочитал key. Оригинальный owner-revoked case проверяет потерю session; эти два случая не смешиваются. Main cleanup receipt фиксирует max_connections 100, fsync/full_page_writes/synchronous_commit on, stopped status 3 и удаление cluster.

13 actual-entry cases проверяют success, отсутствие Owner/ack, неверный request, DB revision drift, unsafe Git permissions, grant revocation, used receipt, restart, потерю session после preparation, mismatched grant Owner, timeout и одновременные execute. Native transport заменен fake fetch; domain/DB contracts и filesystem checks реальны. При timeout exposure удерживается, новый POST не возникает. Secret echo отсутствует в public view/audit.

Начальные неуспешные попытки не выданы за PASS: неподдерживаемый fake result operation исправлен в новом тесте на предусмотренный validator operation; exact action/page inventory расширен явно; недостаточный disposable max_connections и неправильное положение scheduling option исправлены только в окружении. Production parser/financial assertions ради зеленого вывода не ослаблялись.

## Выявленные и закрытые замечания

Новый grant reader первоначально блокировался на owner-only FIFO: независимый child был остановлен после 2.01 s. После O_NONBLOCK тот же actual reader отверг FIFO за 0.38 s. Внешний actual-reader harness дал 12 / 12 ожидаемых outcomes: valid synthetic shape читается, а missing, unsafe modes, hardlink, symlink, malformed/extra JSON, revoked status, non-OpenAI target, oversize и directory-as-file отвергаются. Synthetic shape не считается DB authority.

В раннем CI варианте postcheck запускал checker из test-owned writable source. Замена его на `process.exit(0)` обходила собственную проверку. Исправление замораживает checker и точный manifest под root-owned 0444 в root-owned 0755 directory вне verification source до запуска npm/tests. Все **3 job freeze steps и 8 invocation sites** используют защищенный absolute checker и `--trusted-manifest` sidecar. Unprivileged jobs дополнительно проверяют отсутствие write permission. Checker использует только Node builtins и target cwd.

Независимый частный Git fixture включил весь текущий corpus: **936 файлов + manifest self**, 13 paths с квадратными скобками, исторические Unicode/NBSP/space/parenthesis filenames. Первые ASCII-only parser варианты действительно отклонили существующие filenames; final generic relative UTF8 grammar сохранила их без переименования и запретила control/backslash/dot/empty path segments.

**16 сценариев дали ожидаемые результаты.** Valid/restored corpus проходит. Protected checker отвергает измененные source/workflow/evidence, missing source/manifest entry, extra staged/untracked file, manifest self tamper и неправильный expected commit. Два намеренно ослабленных контроля воспроизвели обход: mutable checker с exit 0 и protected checker без frozen manifest при настоящей Git replace подмене HEAD tree + переписанном manifest. Исправленная комбинация protected checker + frozen manifest отвергла оба обхода. Fixture удален, candidate не менялся. Это локальное алгоритмическое доказательство; фактическое Linux разделение root/pacverify permissions проверяется запланированными hosted assertions, а не заявляется исполненным на macOS.

Final checker SHA-256: `35a611620d5d5385a63f42c1f448ba4c3870d9af1969ed41f9cf7c2cc9732d96`.
Final workflow SHA-256: `d0e7e4d6dd0c1112b6177fe6f1da1fc537adc5a3739d79d6878b3eba6a786d32`.

## Явные пределы и остаточный риск

Existing Git context reader использует pinned Git objects и проверяет чистый изолированный worker worktree. Новый pinned-object-context case меняет source working file после preparation и доказывает отсутствие поздних неутвержденных bytes в POST. Unsafe Git permissions case проверяет mode .git, а не blanket rejection dirty source checkout. Фактический protected physical repository и approved DB plan для настоящего пилота пока не provisioned этим ревью.

Baseline policy/key readers неизменны и имеют availability debt: async open до regular-file check, без O_NONBLOCK. Оба независимых owner-only FIFO probes оставались в ожидании до принудительной остановки child через 2 s. Transport timer начинается позже, поэтому неправильно provisioned policy/key могут удерживать action/exposure до operator intervention. Это условный риск внутри same-UID protected host configuration; escalation, authorization bypass или extra POST не показаны. Он не блокирует подготовку fake CI, но перед real pilot обязательны проверенные regular/single-link/no-symlink/owner-only файлы; нельзя обещать быстрый отказ для любого unsafe baseline config. Автоматический retry/refund/rearm не добавлен.

Sync grant source читает не более 32 KiB локального protected файла, включая BEGIN/COMMIT current-source checkpoints, сохраняя проверку revocation вместо stale cached authority. Network/await/второе DB connection туда не добавлены. Размер ограничен, абсолютная latency зависшего filesystem — нет; remote/FUSE storage этим доказательством не покрыт.

Новый CI имеет branch-specific push event, read-only repository permissions, full history, exact toolchain, fresh npm ci, clean unprivileged env и restricted egress для unit/PG, disposable PG UTF8 cleanup. Docker runtime check использует network none, UID 1000, read-only root и disposable named volume. Его receipt recreate/EEXIST проверяет OS volume semantics, а не actual helper внутри image; actual helper проверен отдельно. **Docker daemon локально недоступен: hosted Linux и container jobs — PENDING, не PASS.** Dockerfile добавляет git/CA для существующих physical Git checks, без новых application dependencies.

До настоящего запуска остаются hosted Linux/Docker verification, точный committed-tree receipt, фактические DB/grant/approved plan/physical Git/model/account/key/policy и отдельное Owner разрешение на real bounded request. Account/key permissions проверяются оператором, а не выводятся из synthetic IDs. PostCSS/untrusted generated-code QA gate не отменен. Никаких provider calls, publication, deployment, VPS changes, merge или activation ревью не выполняло и не разрешает.
