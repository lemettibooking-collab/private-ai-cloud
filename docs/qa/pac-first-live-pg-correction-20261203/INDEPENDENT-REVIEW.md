# Независимый re-gate: PostgreSQL concurrency correction

**Вердикт: PASS** для исправленного тестового контракта, сохранности production implementation и проверенных локальных результатов. Ревьюер не менял candidate, production, тесты, миграции или workflow. Собственные harness и результаты созданы вне репозитория. Закрытие окончательного publication manifest и точного Git tree проверяется отдельным внешним receipt после добавления этого отчета и локального коммита: хешировать публикационный manifest внутри включенного в него отчета нельзя без циклической зависимости.

Кандидат проверен относительно `dd67e067e87f6fd0da06fbd05a861fc21778b568`. SHA-256 исправленного теста: `02b395b3c6a63d68d92b015796e419f1e85a9d9aa70d9d2e81bec44fdf57a085`. Workflow SHA-256: `cc093ab7407d50e545ca21e895e2d3ae02dee25e2542ca32f596d8eeaed882b8`.

Конфликт и минимальность изменения

Независимый запуск двух исправленных сценариев на Node.js 24.22.2 с disposable PostgreSQL 16 UTF8: **2 / 2 PASS**, 0 failed, skipped или cancelled. В save-first запрос Enrollment действительно передан исходному драйверу; реальная ошибка PostgreSQL имеет **SQLSTATE 55P03**. Тест допускает публичный `unavailable` только после строгого сравнения полного массива наблюдений с `['55P03']`. До освобождения конкурирующего save проверяются неизменность graph/task/journal snapshots и количества command, audit, plan, approval и decision. После завершения save выполняется явный Enrollment retry с обязательным `ok/applied`.

В enrollment-first удерживается реально полученный task lock Enrollment. До его освобождения наблюдается `pg_stat_activity.wait_event_type = Lock` именно у backend PID конкурирующего FeaturePlan task-lock запроса; его приобретение еще не завершено. Затем обе операции завершаются успешно, SQLSTATE errors отсутствуют. Финальные graph, task versions/statuses, число journals и revisions проверяются в обоих сценариях. Точные повторы обеих операций требуют replay и неизменного финального снимка. Существующие проверки readiness audit rollback, lost COMMIT reconciliation и измененного fingerprint сохранены.

Две внешние negative-control копии заменяют только записанное наблюдение на `40P01` и `XX000`. Каждая намеренно падает на сравнении с `['55P03']` — exit 1 и один ожидаемый FAIL. Это доказательство строгой отбраковки, а не наблюдение реального deadlock. Исторический GitHub run 46985618622 не логировал SQLSTATE: его нельзя ретроспективно объявить зафиксированным 55P03. Внешний RED probe сохраняет старый unconditional expected-ok assertion и воспроизводит его падение после реального 55P03.

Production Enrollment сохраняет Owner/project SHARE → roadmap guard UPDATE → task UPDATE NOWAIT; FeaturePlan сохраняет task UPDATE перед project SHARE. Соседний трехсторонний lock-cycle regression не изменен. Автоматический production retry, ослабление NOWAIT, authorization или финансовых ограничений не добавлены.

Локальные результаты и охват

Ревьюер отдельно сверил финальные raw logs и metadata автора с тем же SHA-256 теста:

| Проверка | Passed | Failed | Skipped / cancelled | Exit |
|---|---:|---:|---:|---:|
| Focused | 2 | 0 | 0 / 0 | 0 |
| Related PostgreSQL | 38 | 0 | 0 / 0 | 0 |
| Full PostgreSQL | 931 | 0 | 0 / 0 | 0 |
| Full unit | 3598 | 0 | 0 / 0 | 0 |
| Lint / typecheck / production build | — | — | — | 0 / 0 / 0 |

Полный PostgreSQL запуск включает ровно все 69 файлов из неизменного `test:pg` glob; изменено только file scheduling на `--test-concurrency=1`. Внутритестовые конкурентные операции сохранены. Full unit выполнен через `npm test -- --test-concurrency=1`. Причина ограничения ресурсов — реальный ENOSPC при предыдущей параллельной попытке; ее ошибки и raw evidence сохранены отдельно, не выданы за PASS. В финальном disposable cluster ENOSPC не было. Cleanup receipt фиксирует PostgreSQL 16.15 UTF8, 0 оставшихся тестовых баз, успешную остановку и удаление cluster; отсутствие pgdata дополнительно проверено ревьюером. Полные suites повторно самим ревьюером не запускались: независимо выполнены focused и два negative controls, а полный охват подтвержден проверкой фактических raw logs/metadata автора.

Lint содержит одну прежнюю unused-variable warning. Проверка существующего source/CI patch дает `git diff --check` exit 0, новые nonraw source/CI/manifest/report файлы не имеют whitespace diagnostics. Семь дословных raw logs сохраняют terminal trailing spaces/blank EOF; полный staged whitespace check сообщает это форматирование. Это явно отражено в DIFF-CHECK.json, без gitattributes, исключения integrity guards или редактирования raw evidence ради зеленого вывода.

Целостность и security scope

Повторное хеширование всех 855 baseline файлов выявляет ровно три изменения существующих файлов: тест, workflow, активный PUBLICATION manifest. Все 369 production/script файлов, миграции и package/lock сохраняют исходные байты, тем самым сохраняются ранее принятые G2/G3, durable Owner consent и Controller/Executor implementation. `runtimeDispatchAllowed=false` остается в силе.

Исторический supported manifest сохранен с SHA-256 `4c93e4e0758816f390448a4a90309232b3ddf05e182d3ef261cf2e6a8f9ac07d`. Новый corrected manifest SHA-256 `64337e1f5722913ae3521e1dcbb1d0ec8f1e29788e057ddbe9db9f10dbc390ac` содержит те же 776 путей: изменен только хеш теста. Предыдущий publication manifest архивируется отдельно. Итоговое покрытие source + publication + manifest-self подлежит обязательной последующей точной проверке индекса/коммита.

Нормализация workflow только на новое active-manifest имя/хеш и дополнительные допустимые evidence paths дает побайтовое равенство с прежним workflow. Все шесть integrity checkpoints, HEAD binding, exact Git tree coverage, Ubuntu 24.04, Node.js/npm pins, full history, tests/build и cleanup сохранены. Проверка secret patterns в 51 добавленном QA файле обнаружила 0 private-key, API-key, GitHub-token или password-bearing PostgreSQL URL совпадений; вместе с просмотром instrumentation и raw logs это ограниченное доказательство, не универсальная гарантия поиска секретов. Никаких внешних действий новое изменение не вводит.

Независимо сравнены prior/fresh audit signatures: те же 10 dev package records, 8 moderate / 1 high / 1 critical; production-only — 0. Lock SHA-256 `666bfa5bd49db20ce06714a07ee3d7ebf4cb9cadd3e38bff817785360d107988` неизменен. Windows prerequisite ограничивает применимость cross-spawn к этому Linux CI, но не отменяет finding. Root PostCSS exposure при недоверенном generated-code QA остается отдельным pilot gate с узкой remediation либо отдельно согласованным проверенным containment; это ревью не выдает waiver.

Локальная macOS verification не заменяет GitHub-hosted Linux CI. PASS не разрешает push, CI rerun, deployment, provider requests, production DB access, merge или runtime activation. После точного committed-tree receipt допустима только подготовленная локальная корректировка; дальнейшая публикация требует отдельной Owner authorization.
