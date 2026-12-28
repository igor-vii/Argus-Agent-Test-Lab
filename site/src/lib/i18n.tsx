"use client";

/**
 * Argus landing i18n — EN canonical, RU mirror.
 * Registry + cases stay EN by design (sealed facts are quoted in EN everywhere);
 * only navigation, hero, method and engage copy are localized.
 * For production deploy: split into / and /ru with hreflang (see sitemap plan).
 */

import { createContext, useContext, useSyncExternalStore, useEffect, type ReactNode } from "react";

export type Lang = "en" | "ru";

const en = {
  nav: { who: "For whom", coverage: "Coverage", process: "Process", registry: "Registry", method: "Method", cases: "Cases", pricing: "Pricing", badges: "Badges", engage: "Engage", console: "Console", findBadge: "Find your badge" },
  badgeFinder: {
    kicker: "observer registry",
    title: "Your badge is already waiting.",
    text: "We observe public x402 endpoints and publish what we find. If yours is listed — the badge is yours. No sign-up needed to look.",
    ctaSearch: "Search your endpoint",
    ctaAll: "All badges",
    note: "Observer badges say “observed, not tested” — a passive look, never a seal.",
  },
  hero: {
    kicker: "adversarial testing lab — AI agents that move money, and the rails they settle on",
    titleA: "Independent testing of AI agents",
    titleB: "and the infrastructure they depend on.",
    text: "Before launch, before fundraising, before investment. Argus runs controlled failure scenarios against the systems your money runs through — agents, payment APIs, wallets, facilitators, guardrails — and captures evidence at every step. Every verdict is a sealed record in a public hash chain that anyone can verify in one command.",
    ctaPrimary: "Open the console",
    ctaSecondary: "Explore the registry",
    ctaEngage: "Commission a round",
    stats: [
      { v: "sealed records, hash-chained" },
      { v: "systems under test" },
      { v: "pre-registered probes" },
      { v: "findings retracted" },
    ],
  },
  /* Commercial showcase — one service, three buyer doors (mirrors console landing copy) */
  who: {
    kicker: "who it's for",
    title: "Who Argus is for",
    text: "Three doors into the same lab — the deliverable differs, the rigor does not.",
    packs: [
      {
        eyebrow: "Startups before production",
        name: "Argus Launch Readiness",
        desc: "A readiness check before you go to production.",
        bullets: [
          "Behavior under failures",
          "Retried and parallel requests",
          "Lost responses",
          "Execution and delivery errors",
          "Uncertain operation state",
        ],
        result: "Deliverable: a readiness report and the risks found",
      },
      {
        eyebrow: "Startups preparing to raise",
        name: "Argus Fundraising Evidence",
        desc: "Independent technical evidence for the investment process.",
        bullets: [
          "Initial testing",
          "Documented findings",
          "Retesting after fixes",
          "Before-and-after comparison",
          "A final verifiable report",
        ],
        result: "Deliverable: a technical evidence package for investors",
      },
      {
        eyebrow: "Venture capital funds",
        name: "Argus Investment Assessment",
        desc: "An independent assessment of how the technology of a company under consideration actually behaves.",
        bullets: [
          "Testing the agreed product scope",
          "Behavior under adverse conditions",
          "Critical transaction scenarios",
          "Confirmed and unconfirmed risks",
        ],
        result: "Deliverable: independent technical material for due diligence",
      },
    ],
    note: "This is not three separate products. One engine, one methodology, one evidence base — three offers with different deliverables for the buyer.",
    ctaConsole: "Run it in the console",
    ctaEngage: "Talk to the lab",
  },
  coverage: {
    kicker: "coverage",
    title: "What Argus tests",
    text: "Argus tests the systems agents depend on when money moves — not only ready-made payment agents.",
    categories: [
      { title: "APIs & MCP servers", text: "Resource servers, payment APIs, tool APIs agents call." },
      { title: "SDKs & client libraries", text: "Agent SDKs, payment SDKs, wallet and service integration libraries." },
      { title: "AI agents & agent platforms", text: "Autonomous agents, multi-agent systems, orchestration frameworks." },
      { title: "Wallets & signing systems", text: "Agent wallets, smart wallets, signing services, authorization layers." },
      { title: "Payment systems & facilitators", text: "x402 facilitators, payment gateways, settlement services, routers." },
      { title: "Guardrails & security overlays", text: "Transaction guards, spending limits, policy engines, approval layers." },
      { title: "RPC, nodes & blockchain infra", text: "RPC providers, relayers, indexers, transaction submission services." },
      { title: "Marketplaces & agentic commerce", text: "Agent marketplaces, agent-to-agent commerce, tool and data purchasing." },
    ],
    testForTitle: "What we test for",
    chips: [
      "Lost responses",
      "Duplicate operations",
      "Execution and delivery failures",
      "Payment errors",
      "Limit bypass attempts",
      "Uncertain operation state",
    ],
    familiesTitle: "Six fault families behind every probe",
    familiesSub:
      "Every probe belongs to one of six fault families — that is how coverage is counted. The storefront shows the families; scenario-level passports — exact triggers, pre-declared expectations, verdict logic — ship inside the engagement report.",
    families: [
      { code: "PII", title: "Payment intent integrity", text: "The buyer's intent survives the trip: amount, recipient, network, signature and nonce stay exactly as approved.", market: "Amount & recipient binding · conflicting offers · overpayment acceptance · signature over attacker's payTo" },
      { code: "DEI", title: "Duplicate execution & idempotency", text: "One logical operation stays one execution — across retries, timeouts, crashes and concurrent attempts.", market: "Lost-response double charge · replayed requests · duplicate settle · idempotency bypass" },
      { code: "EDI", title: "Execution & delivery integrity", text: "What was paid for is what happens: the resource is issued for a valid payment and actually delivered.", market: "Resource for an invalid payment · free service under a race · paid-for result never delivered" },
      { code: "PSB", title: "Protocol & SDK behavior", text: "Protocol and SDK surfaces behave correctly under malformed and adversarial inputs.", market: "Malformed challenges · role confusion · unauthorized participants · scheme/network mismatch" },
      { code: "EVR", title: "Evidence & recovery", text: "State and invariants survive interruption — and the evidence left behind is enough to establish what happened.", market: "Commit-then-crash window · recovery that double-executes · contradictory event sources · reconciliation" },
      { code: "PSD", title: "Post-settlement delivery", text: "The lifecycle after independently confirmed settlement: delivery is proven, not assumed.", market: "Settlement confirmed, delivery unknown · delivery receipts vs settlement facts" },
    ] as { code: string; title: string; text: string; market: string }[],
    mappingNote:
      "Where a finding maps cleanly to market-standard vocabularies — CWE, CVSS, STRIDE — the mapping is stated in the report with a written justification. Never by name similarity alone.",
    matrixCta: "The full readiness matrix — Ready, Adapter required, Not yet supported — lives in the console, row by row.",
    matrixLink: "See the readiness matrix",
  },
  process: {
    kicker: "process",
    title: "How an engagement runs",
    text: "Different buyers enter through different doors — every engagement walks the same pipeline.",
    steps: [
      { title: "Scope", text: "Authorization, boundaries and the pre-run freeze: what is tested, what is not, and the verdict rules are fixed before the first probe fires." },
      { title: "Test", text: "Black-box probes against the published artifact — offline stands, controlled faults, one fault at a time." },
      { title: "Evidence", text: "Every probe is captured at the target boundary: requests, responses, receipts, observation windows." },
      { title: "Findings", text: "Each probe ends in a runner-level verdict backed by its evidence — no post-hoc reshaping of what a failure means." },
      { title: "Fix", text: "You ship a patch. Nothing in the rig moves: same fixtures, same verdict rules." },
      { title: "Retest", text: "The same sealed battery re-runs against the fixed release — a per-finding before/after." },
      { title: "Final report", text: "The sealed independent report: what was established, what was not, and the exact boundaries of the claim." },
    ] as { title: string; text: string }[],
    deliverTitle: "What you receive",
    deliverSub: "Every engagement ends in artifacts you can show — not a reassuring summary.",
    deliverables: [
      { title: "Independent report", text: "What was tested, what held, what broke." },
      { title: "Scenario descriptions", text: "Every failure scenario in plain language." },
      { title: "Evidence of actual behavior", text: "Captured traces from the target boundary — replayable." },
      { title: "PASS / FAIL with explanation", text: "A verdict rule per probe — code, not opinion." },
      { title: "Findings list", text: "Confirmed problems, each backed by its evidence." },
      { title: "Retest after fixes", text: "The same battery after your patch — a before/after comparison." },
    ],
    ctaConsole: "Start in the console",
  },
  registry: {
    kicker: "the registry",
    title: "A chain of seals, not a list of claims",
    text: "Each node is an Ed25519-signed record chained to the hash of its predecessor: finding or battery, verdicts, findings, hash-pinned evidence. Select a seal to inspect it.",
  },
  method: {
    kicker: "method",
    title: "Four rules that make a verdict worth something",
    text: "The lab's credibility is structural: it comes from what a probe must go through before anyone is allowed to call it a failure.",
    cards: [
      {
        title: "Black-box by construction",
        text: "The SUT is always the published artifact — npm dist, exact pin, unmodified. No source access, no vendor cooperation required. If it can't be shown against the artifact users actually install, it isn't shown.",
      },
      {
        title: "Pre-registered before the run",
        text: "Required behaviors and verdict rules are fixed in committed matrix files before a single probe fires. No post-hoc reshaping of what a failure means — the rig can't drift toward the conclusion.",
      },
      {
        title: "Offline by default",
        text: "All traffic on 127.0.0.1 against adversarial stands and honest mock backends modeled from the vendor's own contracts, each decision citing a vendor source line. No vendor-operated service is touched without written authorization.",
      },
      {
        title: "Sealed and hash-chained",
        text: "Every record is signed with Ed25519 and chained to the previous record's hash. Anyone can verify the whole chain from the public repo in one command. Seals attest run validity and findings completeness — not bug-freeness.",
      },
    ],
    taxonomyTitle: "verdict taxonomy",
    taxonomy: [
      { text: "Vendor-side failure under the probe — the SDK or platform loses money or integrity under the tested fault." },
      { text: "The SDK rejected or limited the fault — a genuine guard fired where the battery expected one." },
      { text: "The platform held beyond the documented scenarios." },
      { text: "Observed behavior matches the vendor's published disclosure — an honest-posture result, not a defect." },
      { text: "Developer-experience finding: no direct money-loss path, but the tooling hides a hazard the runtime itself flags." },
    ],
  },
  cases: {
    kicker: "cases",
    title: "Every verdict, public and linked",
    text: "Six fronts so far — from a live merchant agent to the SDKs and rails that sign and settle on their behalf. Each card links back to sealed records and public threads; nothing on this page exists outside the registry.",
  },
  engage: {
    kicker: "engage",
    title: "Run your code before your users do",
    text: "Two working tracks, both ending in the same artifact: a sealed verdict anyone can verify. Engagements begin with written scope; nothing about an engagement changes a verdict.",
    tracks: [
      {
        title: "Coordinated production round",
        text: "Point us at a live agent that moves real money; we run the battery under written scope authorization: funded test wallet, agreed time window on 48 hours' notice, a no-debit/refund arrangement for probe transactions, full request capture shared with you. Deliverable: a sealed production-round report — either documenting that the production endpoint held against the full battery, or documenting the exact boundary where defects become live money movement.",
        meta: "from $990 / round",
      },
      {
        title: "Fix verification",
        text: "Our batteries become your acceptance rig. You ship a patched artifact; we re-run the sealed suite against the published release and seal PASS/FAIL per finding. A clean seal is an independently checkable artifact you can cite to integrators and in your security narrative.",
        meta: "Per-finding sealed verdict",
      },
    ],
    termsTitle: "terms of engagement",
    terms: [
      "Fixed per-round fee or a short retainer, agreed before any run.",
      "Reports and seals remain the lab's to publish; vendor responses get equal space.",
      "Production rounds require written scope, a funded test wallet, and a no-debit arrangement.",
      "Private resolution is welcome — the seal is not a weapon, it is a receipt.",
    ],
    ctaGitHub: "Start via GitHub",
    ctaOnePager: "One-pager (PDF)",
    contactNote: "github.com/igor-vii/Argus-Agent-Test-Lab · issues open",
    principles: [
      "Praise in public where it is earned — as loudly as failures get stated.",
      "Break in public where it is broken — with line numbers, not adjectives.",
      "Vendor responses get equal space alongside every published finding.",
      "No vendor operates our stands; no engagement buys a verdict.",
    ],
  },
  founding: {
    kicker: "beta sunset",
    title: "Founding-price lock",
    text: "When the beta window closes, Starter lands at $29/month — and for every beta account that migrates before the sunset, that rate is locked forever. The founding price is the beta rate, not a discount that burns after year one. No card is needed until checkout switches on.",
    points: [
      {
        title: "Founding price — $29/month, forever",
        text: "Migrate to Starter before the sunset date and keep the beta rate as long as the account lives. After the sunset, new accounts start at standard pricing.",
      },
      {
        title: "Unused runs become credits",
        text: "Leftover beta runs convert 1:1 into Starter credits at migration. Nothing you did not use evaporates.",
      },
      {
        title: "History survives the sunset",
        text: "Run history stays readable for 90 days after the sunset (read-only), then archived. Migrating keeps it live.",
      },
    ],
    cta: "Migrate to Starter — console",
  },
  announce: {
    /* mobile one-liner — the full text below expands behind the details toggle;
     * the first screen (H1 + CTA) must stay above the 844px fold on phones */
    short: "Open beta — free until the beta window closes. No card, nothing to pay.",
    detailsLabel: "full beta terms",
    text: "Open beta — free until the beta window closes: checkout is switched off, no card, nothing to pay. Real-engine allowance: 3 welcome + 30 beta-pack runs per account; simulation stand 25 runs / 24 h. Simulation replays x402 scenario variants per the protocol spec without executing your agent: the same agent can produce different results across runs — by design, each run samples the scenario space. For deterministic real-money testing, book a $990 round. Every engine run starts with the canonical payment gate: fail it and the run is refunded (net 0) — you learn for free whether your payment layer stalls even against a well-behaved counterparty.",
  },
  ecosystem: {
    /* mobile one-liner for the top strip — the full block expands behind the
     * details toggle; the first screen (H1 + CTA) must stay above the 844px fold */
    short: "We helped write the official x402 resource-server testing guide (PR #4391).",
    kicker: "ecosystem contribution",
    title: "We helped write the x402 resource-server testing guide.",
    text1: "Argus contributed a practical testing guide for x402 resource servers, now merged into the x402 Foundation's official documentation.",
    text2: "The guide translates x402 v2 specification requirements into practical checks for payment acceptance, refusal semantics, error handling and settlement uncertainty.",
    linkGuide: "Read the official guide",
    linkPr: "View the merged contribution",
    disclaimer: "Documentation contribution by Argus. This does not constitute an endorsement, certification or official validation of Argus by the x402 Foundation.",
  },
  footer: {
    tagline: "Independent adversarial testing for AI agents that move money — and the rails they settle on. No vendor operates our stands.",
    chainHead: "chain head",
    records: "records",
    cols: { product: "product", trust: "trust", legal: "legal" },
    links: {
      registry: "Registry",
      method: "Method",
      cases: "Cases",
      console: "Console — self-service",
      onePager: "One-pager (PDF)",
      badges: "Badges — embed a verdict",
      verdicts: "How to read a verdict",
      pricing: "Pricing",
      sealProves: "What a seal proves",
      verifyChain: "Verify the chain",
      consent: "Consent & opt-out",
      listingSealkeeper: "SealKeeper — owner verified",
      listingMcpRegistry: "MCP Registry — official listing",
      listingGlama: "Glama — verified connector",
      listingServerdex: "Serverdex — MCP server directory",
      infra: "Site & console hosted on Vercel",
      terms: "Terms",
      privacy: "Privacy",
      contact: "Contact",
    },
    notes: {
      mcp: "MCP endpoint: console.argus-lab.tech/mcp",
      scope: "Engagements are governed by the written scope.",
      upstream: "Upstream x402 ecosystem contribution: Argus contributed the resource-server testing guide merged into the official x402 Foundation documentation",
      upstreamDate: ", December 16, 2026).",
    },
  },
};

export type Dict = typeof en;

const ru: Dict = {
  nav: { who: "Кому", coverage: "Покрытие", process: "Процесс", registry: "Реестр", method: "Метод", cases: "Кейсы", pricing: "Прайс", badges: "Бейджи", engage: "Заказать", console: "Консоль", findBadge: "Найти свой бейдж" },
  badgeFinder: {
    kicker: "реестр наблюдений",
    title: "Ваш бейдж уже ждёт.",
    text: "Мы наблюдаем публичные x402-эндпоинты и публикуем, что видим. Если ваш эндпоинт в списке — бейдж ваш. Чтобы посмотреть, регистрация не нужна.",
    ctaSearch: "Найти свой эндпоинт",
    ctaAll: "Все бейджи",
    note: "Бейджи наблюдений помечены «observed, not tested» — пассивный взгляд, никогда не печать.",
  },
  hero: {
    kicker: "адверсариальная лаборатория — ИИ-агенты, которые двигают деньги, и рельсы, по которым они платят",
    titleA: "Независимое тестирование ИИ-агентов",
    titleB: "и инфраструктуры, от которой они зависят.",
    text: "До запуска. До раунда. До инвестиции. Argus прокатывает контролируемые сценарии сбоев по системам, через которые идут ваши деньги, — агенты, платёжные API, кошельки, facilitators, guardrails — и фиксирует доказательства на каждом шаге. Каждый вердикт — запечатанная запись в публичной hash-цепи, которую любой может проверить одной командой.",
    ctaPrimary: "Открыть консоль",
    ctaSecondary: "Открыть реестр",
    ctaEngage: "Заказать раунд",
    stats: [
      { v: "запечатанных записей в цепи" },
      { v: "систем под испытанием" },
      { v: "предрегистрированных проб" },
      { v: "отозванных находок" },
    ],
  },
  /* Коммерческая витрина — одна услуга, три входа (зеркало консольного лендинга) */
  who: {
    kicker: "кому подходит",
    title: "Кому подходит Argus",
    text: "Три входа в одну лабораторию — различается результат, а не строгость.",
    packs: [
      {
        eyebrow: "Стартапы перед запуском",
        name: "Argus Launch Readiness",
        desc: "Проверка готовности перед выходом в production.",
        bullets: [
          "Поведение при сбоях",
          "Повторные и параллельные запросы",
          "Потерянные ответы",
          "Ошибки исполнения и доставки",
          "Неопределённое состояние операции",
        ],
        result: "Результат: отчёт о готовности и обнаруженные риски",
      },
      {
        eyebrow: "Стартапы перед раундом",
        name: "Argus Fundraising Evidence",
        desc: "Независимые технические доказательства для инвестиционного процесса.",
        bullets: [
          "Первичное тестирование",
          "Фиксация выявленных проблем",
          "Повторное тестирование после исправлений",
          "Сравнение результатов до и после",
          "Итоговый проверяемый отчёт",
        ],
        result: "Результат: технический evidence-пакет для инвесторов",
      },
      {
        eyebrow: "Венчурные фонды",
        name: "Argus Investment Assessment",
        desc: "Независимая оценка того, как технологии компании на рассмотрении ведут себя на деле.",
        bullets: [
          "Проверка согласованной части продукта",
          "Поведение в неблагоприятных условиях",
          "Критические транзакционные сценарии",
          "Подтверждённые и неподтверждённые риски",
        ],
        result: "Результат: независимый технический материал для due diligence",
      },
    ],
    note: "Это не три отдельных продукта. Один движок, одна методология, единая доказательная база — три предложения с разным результатом для покупателя.",
    ctaConsole: "Запустить в консоли",
    ctaEngage: "Связаться с лабораторией",
  },
  coverage: {
    kicker: "покрытие",
    title: "Что тестирует Argus",
    text: "Argus тестирует системы, на которых держат агенты, когда движутся деньги, — не только готовых платёжных агентов.",
    categories: [
      { title: "API и MCP-серверы", text: "Resource-серверы, платёжные API, API инструментов, которые вызывают агенты." },
      { title: "SDK и клиентские библиотеки", text: "SDK для агентов, платёжные SDK, библиотеки интеграции с кошельками и внешними сервисами." },
      { title: "ИИ-агенты и агентные платформы", text: "Автономные агенты, multi-agent системы, оркестрационные фреймворки." },
      { title: "Кошельки и системы подписи", text: "Agent-кошельки, smart-кошельки, сервисы подписи, слои авторизации." },
      { title: "Платёжные системы и facilitators", text: "x402 facilitators, платёжные шлюзы, settlement-сервисы, роутеры." },
      { title: "Guardrails и security-слои", text: "Transaction guards, лимиты расходов, policy engines, слои подтверждений." },
      { title: "RPC, ноды и blockchain-инфраструктура", text: "RPC-провайдеры, relayers, индексаторы, сервисы отправки транзакций." },
      { title: "Маркетплейсы и agentic commerce", text: "Маркетплейсы агентов, agent-to-agent commerce, покупка инструментов и данных." },
    ],
    testForTitle: "Что мы проверяем",
    chips: [
      "Потерянные ответы",
      "Дубли операций",
      "Сбои исполнения и доставки",
      "Ошибки платежей",
      "Попытки обхода ограничений",
      "Неопределённое состояние операции",
    ],
    familiesTitle: "Шесть семейств сбоев за каждой пробой",
    familiesSub:
      "Каждая проба относится к одному из шести семейств сбоев — так считается покрытие. Витрина показывает семейства; паспорта сценариев — точные триггеры, заранее зафиксированные ожидания, логика вердиктов — входят в отчёт по работе.",
    families: [
      { code: "PII", title: "Целостность платёжного намерения", text: "Намерение покупателя доезжает неизменным: сумма, получатель, сеть, подпись и nonce остаются ровно такими, как одобрены.", market: "Привязка суммы и получателя · конфликтующие офферы · принятие переплаты · подпись поверх получателя атакующего" },
      { code: "DEI", title: "Дубли исполнения и идемпотентность", text: "Одна логическая операция остаётся одним исполнением — при ретраях, таймаутах, сбоях и конкурентных попытках.", market: "Двойная оплата после потерянного ответа · повтор запроса · двойной settle · обход идемпотентности" },
      { code: "EDI", title: "Целостность исполнения и доставки", text: "Получено ровно то, за что заплачено: ресурс выдаётся за валидный платёж и реально доставляется.", market: "Ресурс за невалидный платёж · бесплатный сервис под гонкой · оплаченный результат не доставлен" },
      { code: "PSB", title: "Поведение протокола и SDK", text: "Поверхности протокола и SDK ведут себя корректно под некорректными и враждебными входами.", market: "Некорректные challenge · путаница ролей · неавторизованные участники · несовпадение scheme/сети" },
      { code: "EVR", title: "Доказательства и восстановление", text: "Состояние и инварианты переживают прерывание — а оставленных доказательств хватает, чтобы установить, что произошло.", market: "Окно commit-then-crash · восстановление с повторным исполнением · противоречивые источники событий · сверка" },
      { code: "PSD", title: "Доставка после settlement", text: "Жизненный цикл после независимо подтверждённого settlement: доставка доказана, а не предполагается.", market: "Settlement подтверждён, доставка неизвестна · квитанции доставки против фактов settlement" },
    ] as { code: string; title: string; text: string; market: string }[],
    mappingNote:
      "Если находка чисто ложится в рыночные словари — CWE, CVSS, STRIDE — соответствие фиксируется в отчёте с письменным обоснованием. Никогда — по похожести названий.",
    matrixCta: "Полная матрица готовности — Ready, Нужен адаптер, Пока не поддерживается — в консоли, построчно.",
    matrixLink: "Смотреть матрицу готовности",
  },
  process: {
    kicker: "процесс",
    title: "Как это работает",
    text: "Разные покупатели входят с разных дверей — каждая работа идёт по одному конвейеру.",
    steps: [
      { title: "Скоуп", text: "Авторизация, границы и предстартовая фиксация: что тестируем, что нет, правила вердиктов закреплены до первой пробы." },
      { title: "Тест", text: "Чёрный ящик против опубликованного артефакта — офлайн-стенды, контролируемые сбои, по одному за раз." },
      { title: "Evidence", text: "Каждая проба фиксируется на границе цели: запросы, ответы, квитанции, окна наблюдения." },
      { title: "Находки", text: "Каждая проба завершается вердиктом уровня рантайма с доказательствами — задним числом смысл провала не меняется." },
      { title: "Исправление", text: "Вы выпускаете патч. В стенде ничего не меняется: те же фикстуры, те же правила вердиктов." },
      { title: "Ретест", text: "Та же запечатанная батарея повторно гоняется против исправленной версии — сравнение по каждой находке." },
      { title: "Финальный отчёт", text: "Запечатанный независимый отчёт: что установлено, что нет, и точные границы вывода." },
    ] as { title: string; text: string }[],
    deliverTitle: "Что получает клиент",
    deliverSub: "Каждая работа заканчивается артефактами, которые можно показать, — а не успокоительным резюме.",
    deliverables: [
      { title: "Независимый отчёт", text: "Что тестировали, что держало удар, что сломалось." },
      { title: "Описание проверенных сценариев", text: "Каждый сценарий сбоя — простым языком." },
      { title: "Доказательства фактического поведения", text: "Трейсы с границы цели — можно воспроизвести." },
      { title: "PASS / FAIL с объяснением", text: "Правило вердикта на каждую пробу — код, не мнение." },
      { title: "Перечень найденных проблем", text: "Подтверждённые проблемы, каждая — с доказательством." },
      { title: "Повторное тестирование после исправлений", text: "Та же батарея после вашего патча — сравнение «до и после»." },
    ],
    ctaConsole: "Начать в консоли",
  },
  registry: {
    kicker: "реестр",
    title: "Цепь печатей, а не список заявлений",
    text: "Каждый узел — запись, подписанная Ed25519 и прикованная к хешу предыдущей: находка или батарея, вердикты, findings, хеш-закреплённые доказательства. Выберите печать, чтобы осмотреть её.",
  },
  method: {
    kicker: "метод",
    title: "Четыре правила, из-за которых вердикт чего-то стоит",
    text: "Доверие лаборатории — структурное: оно складывается из того, что проба обязана пройти, прежде чем кто-либо вправе назвать это провалом.",
    cards: [
      {
        title: "Чёрный ящик по построению",
        text: "СУТ — всегда опубликованный артефакт: npm dist, точный пин, без модификаций. Ни доступа к исходникам, ни сотрудничества вендора. Если это не показано на артефакте, который ставят пользователи, — этого не показано.",
      },
      {
        title: "Предрегистрация до прогона",
        text: "Требуемые поведения и правила вердикта фиксируются в коммитнутых матрицах до первого выстрела пробы. Никакой перекройки смысла провала задним числом — стенд не может дрейфовать к выводу.",
      },
      {
        title: "Офлайн по умолчанию",
        text: "Весь трафик — на 127.0.0.1, против адверсариальных стендов и честных моков, смоделированных из контрактов самого вендора, где каждое решение ссылается на строку его кода. Ни один вендорский сервис не трогается без письменной авторизации.",
      },
      {
        title: "Печать и hash-цепь",
        text: "Каждая запись подписана Ed25519 и прикована к хешу предыдущей. Любой проверяет всю цепь из публичного репозитория одной командой. Печать удостоверяет валидность прогона и полноту находок — а не безбажность.",
      },
    ],
    taxonomyTitle: "таксономия вердиктов",
    taxonomy: [
      { text: "Провал на стороне вендора под пробой — SDK или платформа теряет деньги или целостность на испытанном сбое." },
      { text: "SDK отверг или ограничил сбой — настоящий guard сработал там, где батарея его ожидала." },
      { text: "Платформа держалась за пределами документированных сценариев." },
      { text: "Наблюдаемое поведение совпадает с публичным disclosure вендора — честная поза, а не дефект." },
      { text: "Developer-experience находка: прямого пути потери денег нет, но инструментарий прячет опасность, которую флагует сам рантайм." },
    ],
  },
  cases: {
    kicker: "кейсы",
    title: "Каждый вердикт публичен и имеет ссылку",
    text: "Шесть фронтов — от живого merchant-агента до SDK и рельсов, которые подписывают и рассчитываются от его имени. Каждая карточка ссылается на запечатанные записи и публичные треды; ничто на этой странице не существует вне реестра.",
  },
  engage: {
    kicker: "заказать",
    title: "Проверьте свой код раньше пользователей",
    text: "Два рабочих трека, оба заканчиваются одним артефактом: запечатанным вердиктом, который можно проверить. Работа начинается с письменного скоупа; ничто в рамках заказа не меняет вердикт.",
    tracks: [
      {
        title: "Координированный production-раунд",
        text: "Укажите на живого агента, который двигает реальные деньги — мы гоняем батарею под письменной авторизацией скоупа: финансируемый тестовый кошелёк, согласованное окно с уведомлением за 48 часов, договорённость no-debit/refund для пробных транзакций, полный захват запросов передаётся вам. Результат: запечатанный отчёт production-раунда — либо фиксация того, что endpoint выдержал всю батарею, либо точная граница, где дефекты становятся живым движением денег.",
        meta: "от $990 / раунд",
      },
      {
        title: "Верификация фикса",
        text: "Наши батареи становятся вашим acceptance-стендом. Вы выпускаете пропатченный артефакт — мы перегоняем запечатанный набор по опубликованному релизу и запечатываем PASS/FAIL по каждой находке. Чистая печать — независимо проверяемый артефакт, который вы можете цитировать интеграторам и в security-нарративе.",
        meta: "запечатанный вердикт по находке",
      },
    ],
    termsTitle: "условия работы",
    terms: [
      "Фиксированная плата за раунд или короткий ретейнер — согласованы до любого прогона.",
      "Отчёты и печати остаются правом публикации лаборатории; ответам вендора выделяется равное место.",
      "Production-раунды требуют письменного скоупа, финансируемого тестового кошелька и договорённости no-debit.",
      "Приватное решение приветствуется — печать не оружие, печать это квитанция.",
    ],
    ctaGitHub: "Начать через GitHub",
    ctaOnePager: "One-pager (PDF)",
    contactNote: "github.com/igor-vii/Argus-Agent-Test-Lab · issues открыты",
    principles: [
      "Хвали публично, где заслужено — так же громко, как констатируются провалы.",
      "Ломай публично, где сломано — с номерами строк, а не прилагательными.",
      "Ответы вендора получают равное место рядом с каждой опубликованной находкой.",
      "Наши стенды не управляются вендорами; заказ не покупает вердикт.",
    ],
  },
  founding: {
    kicker: "закат беты",
    title: "Founding-цена",
    text: "Когда бета-окно закроется, Starter выйдет по $29/мес — и для каждого аккаунта, мигрировавшего до заката, эта ставка фиксируется навсегда. Founding-цена — это бета-ставка, а не скидка, которая сгорит через год. Карту привязывать не нужно, пока checkout выключен.",
    points: [
      {
        title: "Founding-цена — $29/мес навсегда",
        text: "Мигрируйте на Starter до даты заката — бета-ставка остаётся с аккаунтом, пока он жив. После заката новые аккаунты стартуют по стандартному прайсу.",
      },
      {
        title: "Неиспользованные прогоны — в кредиты",
        text: "Оставшиеся бета-прогоны конвертируются 1:1 в кредиты Starter при миграции. Ничего неиспользованного не сгорает.",
      },
      {
        title: "История переживает закат",
        text: "История прогонов читаема 90 дней после заката (read-only), затем архивируется. Миграция сохраняет её в живом доступе.",
      },
    ],
    cta: "Мигрировать на Starter — консоль",
  },
  announce: {
    short: "Открытая бета — бесплатно, пока бета-окно открыто. Без карты и платежей.",
    detailsLabel: "полные условия беты",
    text: "Открытая бета — бесплатно, пока бета-окно не закроют: checkout выключен, карты нет, платить нечем. На аккаунте: 3 приветственных + 30 бета-пак прогонов реального движка; симулятор — 25 прогонов / 24 ч. Симуляция проигрывает варианты x402-сценариев по спецификации протокола и не запускает вашего агента: один и тот же агент может давать разные результаты от прогона к прогону — так задумано, каждый прогон сэмплирует пространство сценариев. Для детерминированной проверки с реальными деньгами — раунд за $990. Каждый прогон движка начинается с канонического платёжного гейта: не прошёл — прогон возвращается (net 0), бесплатно узнаёшь, хандрит ли платёжный слой даже с порядочным контрагентом.",
  },
  ecosystem: {
    short: "Гайд Argus по тестированию x402 resource-серверов принят в официальную документацию x402 Foundation.",
    kicker: "вклад в экосистему",
    title: "Мы участвовали в написании гайда по тестированию x402 resource-серверов.",
    text1: "Argus подготовил практический гайд по тестированию x402 resource-серверов — он принят в официальную документацию x402 Foundation.",
    text2: "Гайд переводит требования спецификации x402 v2 в практические проверки: приём платежей, семантика отказов, обработка ошибок и неопределённость расчётов.",
    linkGuide: "Официальный гайд",
    linkPr: "Принятый вклад",
    disclaimer: "Документационный вклад Argus. Это не является одобрением, сертификацией или официальной валидацией Argus со стороны x402 Foundation.",
  },
  footer: {
    tagline: "Независимое адверсариальное тестирование ИИ-агентов, которые двигают деньги, — и рельсов, по которым они платят. Наши стенды не управляются вендорами.",
    chainHead: "голова цепи",
    records: "записей",
    cols: { product: "продукт", trust: "доверие", legal: "право" },
    links: {
      registry: "Реестр",
      method: "Метод",
      cases: "Кейсы",
      console: "Консоль — самостоятельный прогон",
      onePager: "Один-пейджер (PDF)",
      badges: "Бейджи — встроить вердикт",
      verdicts: "Как читать вердикт",
      pricing: "Прайс",
      sealProves: "Что подтверждает печать",
      verifyChain: "Проверить цепь",
      consent: "Согласие и opt-out",
      listingSealkeeper: "SealKeeper — владелец подтверждён",
      listingMcpRegistry: "MCP Registry — официальный листинг",
      listingGlama: "Glama — верифицированный коннектор",
      listingServerdex: "Serverdex — каталог MCP-серверов",
      infra: "Сайт и консоль размещены на Vercel",
      terms: "Условия",
      privacy: "Приватность",
      contact: "Контакты",
    },
    notes: {
      mcp: "MCP-эндпоинт: console.argus-lab.tech/mcp",
      scope: "Заказы регулируются письменным scope.",
      upstream: "Вклад в экосистему x402: практический гайд Argus по тестированию resource-серверов принят в официальную документацию x402 Foundation",
      upstreamDate: ", 16 декабря 2026).",
    },
  },
};

const DICTS: Record<Lang, Dict> = { en, ru };

interface LangState {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
}

/* localStorage-backed external store — no setState-in-effect, hydration-safe */
const langStore = (() => {
  const listeners = new Set<() => void>();
  let current: Lang | null = null;
  const read = (): Lang => {
    if (current === null) {
      const saved = typeof window !== "undefined" ? window.localStorage.getItem("argus-lang") : null;
      current = saved === "ru" ? "ru" : "en";
    }
    return current;
  };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: read,
    getServerSnapshot: () => "en" as Lang,
    set(next: Lang) {
      current = next;
      try {
        window.localStorage.setItem("argus-lang", next);
      } catch {}
      document.documentElement.lang = next;
      listeners.forEach((l) => l());
    },
  };
})();

const LangCtx = createContext<LangState>({ lang: "en", setLang: () => {}, t: en });

export function LangProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(langStore.subscribe, langStore.getSnapshot, langStore.getServerSnapshot);

  /* keep <html lang> in sync with a restored saved preference (DOM-only, no state writes) */
  useEffect(() => {
    document.documentElement.lang = langStore.getSnapshot();
  }, []);

  return <LangCtx.Provider value={{ lang, setLang: langStore.set, t: DICTS[lang] }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  return useContext(LangCtx);
}
