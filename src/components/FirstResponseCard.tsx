import { useMemo, useState } from "react";

type BucketKey = "fast" | "mid" | "slow";
type ViewMode = "distribution" | "sla";

interface Bucket {
  key: BucketKey;
  label: string;
  shortLabel: string;
  value: number;
  cumulative: number;
  dotClass: string;
  insight: string;
}

/* Все значения — строго из исходного репозитория Artem3163/dashboard без изменений */
const BUCKETS: Bucket[] = [
  {
    key: "fast",
    label: "до 15 мин",
    shortLabel: "до 15 мин",
    value: 6,
    cumulative: 6,
    dotClass: "good",
    insight:
      "Только 6 из 100 обращений получают ответ за 15 минут. До предлагаемой цели ≥ 80 % не хватает 74 п.п.",
  },
  {
    key: "mid",
    label: "15 мин – 3 раб. часа",
    shortLabel: "15 мин – 3 ч",
    value: 28,
    cumulative: 34,
    dotClass: "mid",
    insight:
      "28 из 100 ждут от 15 минут до 3 рабочих часов. За 3 рабочих часа нарастающим итогом отвечают 34 %.",
  },
  {
    key: "slow",
    label: "дольше",
    shortLabel: "дольше",
    value: 66,
    cumulative: 100,
    dotClass: "bad",
    insight:
      "66 из 100 обращений ждут дольше 3 рабочих часов. Медиана первого касания — 8 ч 40 мин (в 35 раз дольше ориентира 15 мин).",
  },
];

const AUTO_ONLY_PCT = 65; // Первым отвечает только автоматика
const OTHER_FIRST_PCT = 100 - AUTO_ONLY_PCT; // Точный арифметический остаток (35 %)
const SLA_FAST_TARGET = 80; // Из таблицы «Критерии успеха»
const SLA_AUTO_TARGET = 20; // Из таблицы «Критерии успеха»

export function FirstResponseCard() {
  const [mode, setMode] = useState<ViewMode>("distribution");
  const [selectedBucket, setSelectedBucket] = useState<BucketKey | null>(null);
  const [hoveredBucket, setHoveredBucket] = useState<BucketKey | null>(null);

  const activeBucket = hoveredBucket ?? selectedBucket;

  const cells = useMemo(() => {
    const list: { index: number; bucket: BucketKey }[] = [];
    for (let i = 0; i < 100; i += 1) {
      if (i < 6) list.push({ index: i, bucket: "fast" });
      else if (i < 34) list.push({ index: i, bucket: "mid" });
      else list.push({ index: i, bucket: "slow" });
    }
    return list;
  }, []);

  const selected = activeBucket
    ? BUCKETS.find((b) => b.key === activeBucket) ?? null
    : null;

  const toggleBucket = (key: BucketKey) => {
    setSelectedBucket((prev) => (prev === key ? null : key));
  };

  return (
    <article className="card fr-card">
      <div className="fr-content">
        <div className="fr-head">
          <h3>Через сколько получают первый ответ</h3>
          <div className="fr-seg" role="group" aria-label="Режим отображения">
            <button
              type="button"
              aria-pressed={mode === "distribution"}
              onClick={() => setMode("distribution")}
            >
              100 обращений
            </button>
            <button
              type="button"
              aria-pressed={mode === "sla"}
              onClick={() => {
                setMode("sla");
                setSelectedBucket(null);
                setHoveredBucket(null);
              }}
            >
              К цели SLA
            </button>
          </div>
        </div>

        {mode === "distribution" ? (
          <div className="fr-main">
            <div className="fr-waffle-wrap">
              <div
                className="fr-waffle"
                role="img"
                aria-label="Из 100 обращений: 6 за 15 минут, 28 от 15 минут до 3 рабочих часов, 66 дольше"
                onMouseLeave={() => setHoveredBucket(null)}
              >
                {cells.map((cell) => {
                  const isDim =
                    activeBucket !== null && activeBucket !== cell.bucket;
                  return (
                    <button
                      key={cell.index}
                      type="button"
                      tabIndex={-1}
                      aria-hidden="true"
                      className={`fr-cell ${cell.bucket}${isDim ? " dim" : ""}`}
                      onMouseEnter={() => setHoveredBucket(cell.bucket)}
                      onClick={() => toggleBucket(cell.bucket)}
                    />
                  );
                })}
              </div>
              <p className="fr-waffle-cap">
                1 клетка = 1 из 100 обращений
              </p>
            </div>

            <div className="fr-right">
              <div
                className="split tall"
                role="img"
                aria-label="6 процентов за 15 минут, 28 процентов от 15 минут до 3 рабочих часов, 66 процентов дольше"
              >
                {BUCKETS.map((b) => {
                  const isDim =
                    activeBucket !== null && activeBucket !== b.key;
                  const cls =
                    b.key === "fast"
                      ? "s-fast"
                      : b.key === "mid"
                        ? "s-mid"
                        : "s-slow";
                  return (
                    <span
                      key={b.key}
                      className={`${cls}${isDim ? " dim" : ""}`}
                      style={{ width: `${b.value}%` }}
                      title={`${b.label} — ${b.value} %`}
                      onClick={() => toggleBucket(b.key)}
                    >
                      {b.value >= 15 ? `${b.value} %` : ""}
                    </span>
                  );
                })}
              </div>

              <div
                className="fr-buckets"
                role="list"
                onMouseLeave={() => setHoveredBucket(null)}
              >
                {BUCKETS.map((b) => {
                  const isActive = activeBucket === b.key;
                  const isDim = activeBucket !== null && !isActive;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      role="listitem"
                      aria-pressed={selectedBucket === b.key}
                      className={`fr-bucket${isActive ? " active" : ""}${isDim ? " dim" : ""}`}
                      onClick={() => toggleBucket(b.key)}
                      onMouseEnter={() => setHoveredBucket(b.key)}
                    >
                      <span className="fr-bucket-top">
                        <span className="fr-bucket-label">
                          <i className={`dot ${b.dotClass}`} />
                          {b.label}
                        </span>
                        <span className="fr-bucket-vals">
                          <b>{b.value} %</b>
                          <small>накопл. {b.cumulative} %</small>
                        </span>
                      </span>
                      <span className="fr-mini-track">
                        <span
                          className={`fr-mini-fill ${b.key}`}
                          style={{ width: `${b.value}%` }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="fr-sla" aria-live="polite">
            <div className="fr-sla-item">
              <div className="fr-sla-top">
                <span>Ответ за 15 минут</span>
                <b>6 % · −74 п.п. до цели</b>
              </div>
              <div
                className="fr-sla-bar"
                role="img"
                aria-label="Ответ за 15 минут: сейчас 6 процентов, цель не менее 80 процентов"
              >
                <span className="fr-sla-fill bad" style={{ width: "6%" }} />
                <span
                  className="fr-sla-target"
                  style={{ left: `${SLA_FAST_TARGET}%` }}
                  title={`Предлагаемая цель: ≥ ${SLA_FAST_TARGET} %`}
                />
              </div>
              <div className="fr-sla-meta">
                <span>Сейчас: <strong>6 %</strong> (94 из 100 ждут дольше)</span>
                <span>Цель: <strong>≥ 80 %</strong></span>
              </div>
            </div>

            <div className="fr-sla-item">
              <div className="fr-sla-top">
                <span>Только автоответ сначала</span>
                <b>65 % · +45 п.п. сверх цели</b>
              </div>
              <div
                className="fr-sla-bar"
                role="img"
                aria-label="Только автоответ сначала: сейчас 65 процентов, цель не более 20 процентов"
              >
                <span
                  className="fr-sla-fill bad"
                  style={{ width: `${AUTO_ONLY_PCT}%` }}
                />
                <span
                  className="fr-sla-target"
                  style={{ left: `${SLA_AUTO_TARGET}%` }}
                  title={`Предлагаемая цель: ≤ ${SLA_AUTO_TARGET} %`}
                />
              </div>
              <div className="fr-sla-meta">
                <span>Сейчас: <strong>65 %</strong></span>
                <span>Цель: <strong>≤ 20 %</strong></span>
              </div>
            </div>

            <div className="fr-sla-item">
              <div className="fr-sla-median-row">
                <div>
                  <div className="fr-sla-top" style={{ marginBottom: 2 }}>
                    <span>Медиана первого касания</span>
                  </div>
                  <div className="fr-sla-meta" style={{ marginTop: 0, gap: 10 }}>
                    <span>Сейчас: <strong>8 ч 40 мин</strong></span>
                    <span>Ориентир: <strong>≤ 15 мин</strong></span>
                  </div>
                </div>
                <span className="fr-sla-ratio">×35 дольше</span>
              </div>
            </div>
          </div>
        )}

        <div className="fr-divider">
          <div className="meter-label">
            <span>Первым отвечает только автоматика</span>
            <b>65 %</b>
          </div>
          <div
            className="fr-auto-track"
            role="img"
            aria-label="65 процентов отвечает только автоматика, 35 процентов — остальные обращения. Цель не более 20 процентов"
          >
            <span
              className="fr-auto-seg auto"
              style={{ width: `${AUTO_ONLY_PCT}%` }}
            />
            <span
              className="fr-auto-seg other"
              style={{ width: `${OTHER_FIRST_PCT}%` }}
            />
            <span
              className="fr-auto-target"
              title="Предлагаемая цель: ≤ 20 %"
            />
          </div>
          <div className="fr-auto-legend">
            <span>
              Человек подключается позже или не подключается · цель{" "}
              <strong>≤ 20 %</strong>
            </span>
            <span>
              остаток: <strong>{OTHER_FIRST_PCT} %</strong>
            </span>
          </div>
        </div>
      </div>

      <p className="insight fr-insight" aria-live="polite">
        {selected ? (
          <>
            <b>{selected.label}:</b> {selected.insight}
          </>
        ) : (
          <>
            За 3 рабочих часа нарастающим итогом отвечают <b>34 %</b>, а{" "}
            <b>94 из 100</b> ждут дольше 15 минут при медиане{" "}
            <b>8 ч 40 мин</b> (ориентир 15 мин). В <b>65 %</b> случаев первым
            отвечает только автоматика.
          </>
        )}
      </p>
    </article>
  );
}
