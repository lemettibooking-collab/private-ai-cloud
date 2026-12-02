# PAC-AUTO-PILOT-02C — Independent Security Re-gate

Дата: 2026-12-03 (Europe/Moscow). Независимый reviewer: `/root/supported_security_regate`.

**Вердикт: PASS — ограниченный security re-gate точного кандидата.**

Reviewer не участвовал в реализации или подготовке поддерживаемого окружения. Production code, тесты/assertions, миграции, зависимости, настройки и manifests не изменялись. Свежий attack harness и логи созданы исключительно вне репозитория в `/private/tmp/pac-02c-supported-20261202/review/`.

## Точный объект проверки

- Manifest: `PAC-AUTO-PILOT-02C-SUPPORTED-CANDIDATE-MANIFEST.sha256`, **776 записей**, SHA-256 `4c93e4e0758816f390448a4a90309232b3ddf05e182d3ef261cf2e6a8f9ac07d`.
- Исходный worktree: `/private/tmp/pac-auto-pilot-02c`; испытуемая копия: `/private/tmp/pac-02c-supported-20261202/candidate`.
- Все 776 файлов независимо сверены по SHA-256 до и после review в оригинале и копии: совпали 776/776; drift отсутствует.
- Просмотрены текущие adapter/request/authority/profile/preparation, financial consent, Controller executor, production root, durable financial store/reconciler и GET-only recovery. Исторический PASS не использовался как доказательство этих байтов.

В репозитории есть явные financial G3 test labels, но отдельная спецификация с меткой G2 не найдена. Вердикт относится к перечисленным ниже фактическим ограничениям, включая независимые read/write scopes и financial/root-lock границы; прохождение отсутствующей более широкой G2-спецификации не заявляется.

## Независимые результаты

| Проверка | PASS | FAIL | Skipped |
|---|---:|---:|---:|
| Существующие focused unit: independent context, financial semantics, Owner financial consent | 28 | 0 | 0 |
| Serial PostgreSQL: context scope, provider reconciliation, outcome, Controller/Owner consent e2e | 150 | 0 | 0 |
| Новый внешний behavioral attack harness | 5 | 0 | 0 |

Во всех трёх прогонах exit 0, cancelled 0, TODO 0. Использованы Node 24.22.2, npm 11.8.0 toolchain и очищенное окружение; PostgreSQL только disposable 16.15 UTF8 на 127.0.0.1:55583, synthetic role `pac_supported_test`, helper-managed уникальные базы. Никаких реальных provider/OAuth/executor запросов. Полные 3598 unit и 930 PG результаты подготовителя не суммируются с независимым rerun.

## Проверенные ограничения

1. **Раздельные scopes.** Read context привязан к двум authority digest domains, immutable normalized invocation, canonical request/receipt и текущему profile. Для текущего pilot — восемь baseline-файлов и пять разрешённых write targets. Read-only ссылки, вложенные пути вместо точного write target, injected invocation scopes, secret/system paths, getters и filesystem symlink не расширяют write authority. Сохранились 8192 bytes/file и 32768 bytes aggregate limits. Новый harness дополнительно проверил mutation исходных массивов после создания контракта, подделку branded receipt, валидный положительный write-control и отсутствие исполнения context getter.

2. **Financial evidence.** Provider session limit остаётся best effort; `inFlightOverrunPossible=true`. Внутренний allocation не объявлен invoice cap; actual billing и guaranteed maximum остаются null. Наблюдения расходов до terminal capture сохраняются монотонно и атомарно с аудитом; overrun не clamp/zero, не увеличивает allocation и удерживает unresolved exposure. Свежий harness проверил последовательность 2 → 5 → null → 1: максимум 5 сохраняется, все решения deny/recovery_required, start/provider capability отсутствуют, automatic retry/mutation false, release count 0, IO GET-only. Устаревшее меньшее значение корректно даёт `provider_spend_observation_conflict`.

3. **Separate Owner consent.** Financial residual-risk decision и transmission consent независимы, purpose/request/receipt/Owner/tenant/project/task/attempt/authority/repository/scope/account/model/policy bound. Проверяются точные acknowledgements, DB-clock expiry, immutable decision/journal и paired audit. Principal/project/authority locks сериализуют START и revocation; consume обоих согласий входит в durable START transaction, отдельный pre-POST marker не допускает повтор после lost ACK. Независимый PG rerun прошёл missing/revoked/expired/tampered/cross-binding, concurrent approval/tick, failed-start rollback, lost approval/start/post ACK, post-start pre-POST revocation и stale repository cases. Дополнительный harness подтвердил zero DB/getter work при отсутствии authentication и изменение immutable financial binding при подмене scope/model/authority/request.

4. **Production remains locked.** `createAuthenticatedControllerExecutorRuntime` немедленно отказывает authorizeTransmission/advanceExecution до auth/core/credential/POST; POST binding — constant throw. Ни финансовый decision, ни прежние boolean egress/transmission поля не активируют live execution. Generic `runtimeDispatchAllowed=false` сохранён. GET-only recovery статически не имеет POST/start issuer и создаёт historical store с `authorizeStart=false`. Отдельный динамический recovery suite этим focused reviewer не повторялся.

## Сохранённые неуспешные попытки harness

Первый запуск нового внешнего harness: 4 PASS / 1 FAIL. Это была чрезмерно узкая ожидаемая reason-string в самом review harness: для последнего stale reading 1 после 5 ожидался `provider_budget_overrun`, фактически получен корректный fail-closed `provider_spend_observation_conflict`; максимум 5 и hold не уменьшались. Исправлен только внешний harness: заданы точные expected reason/retained amount для каждого шага и добавлен положительный valid-write контроль. Финальный 5/5 PASS; исходные assertions кандидата не менялись. Initial log сохранён как `attacks-initial-harness.log`. Security finding или production fix по этому случаю не заявляются.

## Остаточные границы

- PASS не устанавливает фактическую максимальную стоимость OpenAI или окончательный счёт. Поздние наблюдения после immutable terminal settlement возвращаются отдельно и не переписывают settled result; освобождение внутреннего allocation не означает known final billing.
- Real profile/account credentials, egress/spend/runtime activation, deployment, публикация, acceptance и live smoke этим review не разрешаются.
- Scope конечен: проверенные сценарии и исходники, а не утверждение об отсутствии всех возможных ошибок. Блокирующих security findings в этом scope не обнаружено.

## Evidence

| Лог | SHA-256 |
|---|---|
| `unit.log` | `c27c8d284361c5b46f36ff08746b643390d747aa286a50eb5181ffabd8f44a93` |
| `pg.log` | `7d6128a80699c66f7fa63ce0c58230544566050ec9c91e3c50e73c9076209e24` |
| `attacks.log` | `e17a0d7e8655905dbfba1d528f82cc1d2bff58c7ad3d9c81e8633b2d1d2f50fa` |

Свежий harness SHA-256: `07db68fbd3eab19209d09df08ccf9c4dfc118b5859da00ce99850908e52a5b08`; остаётся вне репозитория. `manifest-before.json`, `manifest-after.json` и `summary.json` содержат машиночитаемые результаты. Полные команды и длительности находятся в одноимённых `.json`.

**PASS для перечисленных ограничений exact manifest. Runtime activation остаётся запрещённой.**
