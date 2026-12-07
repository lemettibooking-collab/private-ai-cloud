export const controllerPilotCopy = {
  ru: {
    unavailableExplanation: "Одобрение FeaturePlan не запускает AI. Pilot требует отдельной серверной авторизации и подготовки окружения.",
    title: "Пилот: панель состояния агента разработки", status: "Состояние",
    states: { unavailable: "Недоступно", observed: "Наблюдение", ready: "Подготовлено", attempted: "Попытка выполнена", disabled: "Отключено", released: "Ресурсы освобождены" },
    projectTask: "Проект / Задача", plan: "Утверждённый план", baseline: "Базовая ревизия Git", model: "Модель", exposure: "Резервация PAC (микродоллары)", request: "Отпечаток запроса",
    bounded: "Разрешён только структурированный проект изменений. Автоматическое применение патча, командная оболочка и доступ к рабочей базе данных отсутствуют.",
    prepare: "Подготовить: один шаг контроллера без обращения к модели",
    risks: { internalReservationIsNotInvoiceCap: "Внутренняя резервация PAC не ограничивает счёт провайдера.", sessionLimitIsBestEffort: "Лимит сессии применяется провайдером без гарантии соблюдения.", actualChargesMayExceedSessionLimit: "Фактические списания могут превысить лимит сессии.", guaranteedMaximumChargeNotEstablished: "Гарантированный максимум списания не установлен.", timeoutDoesNotProveTermination: "Таймаут не доказывает прекращение работы провайдера." },
    transmission: "Подтверждаю один платный запрос запуска для указанной задачи.", egress: "Разрешаю передачу утверждённого контекста репозитория в OpenAI.",
    execute: "Подтвердить финансовый риск и выполнить один запуск", attempted: "Попытка выполнена. Это не подтверждение успешного завершения. Повторный запуск заблокирован; при неопределённом исходе требуется отдельное восстановление.",
    cleanup: "Освободить ресурсы, если существующий механизм выполнения разрешает",
  },
  en: {
    unavailableExplanation: "FeaturePlan approval does not start AI. Pilot requires separate server authorization and environment preparation.",
    title: "Development Agent Status Panel — Owner pilot", status: "Status",
    states: { unavailable: "Unavailable", observed: "Observed", ready: "Prepared", attempted: "Attempted", disabled: "Disabled", released: "Released" },
    projectTask: "Project / Task", plan: "Approved plan", baseline: "Git baseline", model: "Model", exposure: "PAC reservation (USD micros)", request: "Request fingerprint",
    bounded: "Only a structured change proposal is permitted. No automatic patch application, shell or production database access.", prepare: "Prepare: one Controller step without a model call",
    risks: { internalReservationIsNotInvoiceCap: "The PAC reservation does not cap the provider invoice.", sessionLimitIsBestEffort: "The provider session limit is best effort.", actualChargesMayExceedSessionLimit: "Actual charges may exceed the session limit.", guaranteedMaximumChargeNotEstablished: "A guaranteed maximum charge has not been established.", timeoutDoesNotProveTermination: "A timeout does not prove provider termination." },
    transmission: "I approve one paid start request for this task.", egress: "I approve sending the authorized repository context to OpenAI.", execute: "Accept financial risk and execute once",
    attempted: "An attempt was made; successful completion is unconfirmed. Another start is blocked. An ambiguous outcome requires separate recovery.", cleanup: "Release resources if the existing runtime permits",
  },
} as const;
