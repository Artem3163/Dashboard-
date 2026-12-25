import { useRef, useState } from "react";
import { FirstResponseCard } from "./components/FirstResponseCard";

type PeriodKey = "jun" | "jul" | "aug";
type FunnelKey = "warm" | "hot";
type LoadKey = "day" | "launch" | "peak";

const DATA = {
  periods: {
    jun: { name: "Июнь", warm: 92, hot: 9 },
    jul: { name: "Июль", warm: 127, hot: 14 },
    aug: { name: "Август", warm: 176, hot: 18 },
  },
  order: ["jun", "jul", "aug"] as PeriodKey[],
  launch: { launch: 420, peak: 690 },
  eveningShare: 0.64,
  eveningHours: 4,
  workHours: 48, // полезных часов в день при августовском потоке
  shiftHours: 7, // полезных часов менеджера за смену
  funnel: {
    warm: {
      title: "Из 100 тёплых контактов",
      start: "Тёплые контакты",
      values: [100, 64, 18, 7],
    },
    hot: {
      title: "Из 100 горячих заявок",
      start: "Горячие заявки",
      values: [100, 82, 61, 43],
    },
  },
};

const STAGES = [
  "",
  "Начали диалог",
  "Оформили заказ или внесли деньги",
  "Полностью оплатили за 14 дней",
];

function num(value: number, digits = 0): string {
  return value.toLocaleString("ru-RU", { maximumFractionDigits: digits });
}

function delta(
  current: number,
  previous: number | null,
  previousName: string
): string {
  if (previous === null) return "начало периода наблюдения";
  const change = Math.round((current / previous - 1) * 100);
  const arrow = change > 0 ? "▲ +" : change < 0 ? "▼ " : "";
  return `${arrow}${change} % к ${previousName}`;
}

function hoursFor(period: PeriodKey): number {
  return (DATA.workHours * DATA.periods[period].warm) / DATA.periods.aug.warm;
}

export default function App() {
  const [period, setPeriod] = useState<PeriodKey>("aug");
  const [funnel, setFunnel] = useState<FunnelKey>("warm");
  const [load, setLoad] = useState<LoadKey>("day");
  const [managers, setManagers] = useState<number>(7);
  const [reserve, setReserve] = useState<number>(20);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  /* ===== Поток ===== */
  const currentPeriod = DATA.periods[period];
  const periodIndex = DATA.order.indexOf(period);
  const prevPeriod =
    periodIndex > 0 ? DATA.periods[DATA.order[periodIndex - 1]] : null;
  const prevName = periodIndex === 1 ? "июню" : "июлю";
  const periodHours = hoursFor(period);

  const warmMax = Math.max(...DATA.order.map((k) => DATA.periods[k].warm));
  const hotMax = Math.max(...DATA.order.map((k) => DATA.periods[k].hot));

  /* ===== Воронка ===== */
  const currentFunnel = DATA.funnel[funnel];
  const funnelColor = funnel === "warm" ? "var(--warm)" : "var(--hot)";
  const perDayPaid = (currentPeriod[funnel] * currentFunnel.values[3]) / 100;

  /* ===== Симулятор штата ===== */
  let simHours: number;
  let loadNote: string;
  if (load === "day") {
    simHours = periodHours;
    loadNote = `Обычный день: ${currentPeriod.name.toLowerCase()}, ${currentPeriod.warm} контактов, ${period === "aug" ? "" : "≈ "}${num(simHours)} ч работы.`;
  } else {
    const contacts = DATA.launch[load];
    simHours = (DATA.workHours * contacts) / DATA.periods.aug.warm;
    loadNote = `${contacts} контактов ≈ ${num(simHours)} ч работы. Оценка сверху: трудоёмкость растёт пропорционально контактам.`;
  }

  const perPerson = simHours / managers;
  const util = (perPerson / DATA.shiftHours) * 100;
  const need = Math.ceil(simHours / DATA.shiftHours - 1e-9);
  const base = Math.ceil((need * 7) / 5 - 1e-9);
  const totalWithReserve = Math.ceil((base * (100 + reserve)) / 100);

  let status: "deficit" | "balance" | "reserve";
  let statusLabel: string;
  let explainText: string;
  if (util > 100) {
    status = "deficit";
    statusLabel = "▼ Дефицит";
    explainText = `Не хватает ${need - managers} чел.: без них остаётся ≈ ${num(simHours - managers * DATA.shiftHours, 1)} ч необработанной работы в день.`;
  } else if (util >= 85) {
    status = "balance";
    statusLabel = "● Баланс";
    explainText = `Смена справляется, свободно ≈ ${num(managers * DATA.shiftHours - simHours, 1)} ч на всех.`;
  } else {
    status = "reserve";
    statusLabel = "▲ Резерв";
    explainText = `Свободно ≈ ${num(managers * DATA.shiftHours - simHours, 1)} ч на всех — запас на всплески или избыток людей.`;
  }

  const eveningHours = simHours * DATA.eveningShare;
  const eveningNeed = Math.ceil(eveningHours / DATA.eveningHours - 1e-9);

  const clampManagers = (value: number) =>
    setManagers(Math.min(30, Math.max(3, value)));

  /* ===== Модальное окно ===== */
  const openDialog = () => {
    if (dialogRef.current && typeof dialogRef.current.showModal === "function") {
      dialogRef.current.showModal();
    } else {
      document.getElementById("plan")?.scrollIntoView();
    }
  };

  const closeDialog = () => {
    if (dialogRef.current && typeof dialogRef.current.close === "function") {
      dialogRef.current.close();
    }
  };

  const goToPlan = () => {
    closeDialog();
    document.getElementById("plan")?.scrollIntoView();
  };

  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-in">
          <div className="brand">
            <strong>NovaSkill</strong>
            <span>Отдел продаж · июнь–август 2026</span>
          </div>
          <nav className="nav" aria-label="Разделы">
            <a href="#decision">Решение</a>
            <a href="#flow">Поток</a>
            <a href="#team">Команда</a>
            <a href="#funnel">Воронка</a>
            <a href="#staff">Штат</a>
            <a href="#plan">План</a>
          </nav>
          <div className="seg" role="group" aria-label="Период">
            {DATA.order.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={period === k}
                onClick={() => setPeriod(k)}
              >
                {DATA.periods[k].name}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="wrap">
        {/* 1. Решение */}
        <section id="decision" className="block">
          <div className="card verdict">
            <div className="verdict-main">
              <span className="pill pill-own">Управленческий вывод</span>
              <h1>Переходить на свой отдел продаж — да, но поэтапно</h1>
              <p className="lead">
                Подрядчик не успевает отвечать, а основной поток приходит
                вечером. Своя команда даст контроль над графиком и приоритетами.
                Подрядчика стоит оставить на дни запусков.
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={openDialog}
                >
                  Показать рекомендацию
                </button>
                <a className="btn" href="#staff">
                  Проверить расчёт штата
                </a>
              </div>
            </div>
            <div className="staff-summary" aria-label="Необходимый штат">
              <div>
                <b>7</b>
                <span>
                  менеджеров
                  <br />в смене
                </span>
              </div>
              <div>
                <b>10</b>
                <span>
                  базовый штат
                  <br />
                  5/2
                </span>
              </div>
              <div className="accent">
                <b>12</b>
                <span>
                  штат с резервом
                  <br />
                  20 %
                </span>
              </div>
            </div>
          </div>

          <div className="grid g4">
            <article className="card kpi">
              <h3>Первое касание, медиана</h3>
              <p className="value">8 ч 40 мин</p>
              <p className="ctx bad">▲ в 35 раз дольше ориентира 15 мин</p>
            </article>
            <article className="card kpi">
              <h3>Ответ за 15 минут</h3>
              <p className="value">6 %</p>
              <p className="ctx bad">94 из 100 ждут дольше</p>
            </article>
            <article className="card kpi">
              <h3>Поток с 18:30 до 22:30</h3>
              <p className="value">64 %</p>
              <p className="ctx">за 4 часа из 24</p>
            </article>
            <article className="card kpi">
              <h3>Тёплые контакты, авг. к июню</h3>
              <p className="value">+91 %</p>
              <p className="ctx">с 92 до 176 в день</p>
            </article>
          </div>
        </section>

        {/* 2. Поток */}
        <section id="flow" className="block">
          <div className="head">
            <h2>Поток вырос почти вдвое за два месяца</h2>
            <p>
              Средние значения за день. Переключатель периода — в верхней
              панели.
            </p>
          </div>

          <div className="grid g4" aria-live="polite">
            <article className="card kpi">
              <h3>
                <i className="dot warm" />
                Тёплые контакты в день
              </h3>
              <p className="value">{num(currentPeriod.warm)}</p>
              <p className="ctx">
                {delta(
                  currentPeriod.warm,
                  prevPeriod ? prevPeriod.warm : null,
                  prevName
                )}
              </p>
            </article>
            <article className="card kpi">
              <h3>
                <i className="dot hot" />
                Горячие заявки в день
              </h3>
              <p className="value">{num(currentPeriod.hot)}</p>
              <p className="ctx">
                {delta(
                  currentPeriod.hot,
                  prevPeriod ? prevPeriod.hot : null,
                  prevName
                )}
              </p>
            </article>
            <article className="card kpi">
              <h3>Контактов на 1 горячую</h3>
              <p className="value">
                {num(currentPeriod.warm / currentPeriod.hot, 1)}
              </p>
              <p className="ctx">{currentPeriod.name} 2026</p>
            </article>
            <article className="card kpi">
              <h3>Полезной работы в день</h3>
              <p className="value">
                {period === "aug" ? "" : "≈ "}
                {num(periodHours)} ч
              </p>
              <p className="ctx">
                {period === "aug"
                  ? "из допущения задания · "
                  : "пропорционально потоку · "}
                {Math.ceil(periodHours / DATA.shiftHours - 1e-9)} чел. в смене
              </p>
            </article>
          </div>

          <div className="grid g3">
            <article className="card">
              <h3>
                <i className="dot warm" />
                Новые тёплые контакты в день
              </h3>
              <div className="bars">
                {DATA.order.map((k) => {
                  const p = DATA.periods[k];
                  return (
                    <button
                      key={k}
                      type="button"
                      className="bar"
                      aria-pressed={period === k}
                      aria-label={`${p.name}: ${p.warm} в день`}
                      onClick={() => setPeriod(k)}
                    >
                      <span className="bar-area">
                        <span className="bar-val">{p.warm}</span>
                        <span
                          className="bar-fill"
                          style={{
                            height: `${(p.warm / warmMax) * 82}%`,
                            background: "var(--warm)",
                          }}
                        />
                      </span>
                      <span className="bar-label">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </article>

            <article className="card">
              <h3>
                <i className="dot hot" />
                Горячие заявки в день
              </h3>
              <div className="bars">
                {DATA.order.map((k) => {
                  const p = DATA.periods[k];
                  return (
                    <button
                      key={k}
                      type="button"
                      className="bar"
                      aria-pressed={period === k}
                      aria-label={`${p.name}: ${p.hot} в день`}
                      onClick={() => setPeriod(k)}
                    >
                      <span className="bar-area">
                        <span className="bar-val">{p.hot}</span>
                        <span
                          className="bar-fill"
                          style={{
                            height: `${(p.hot / hotMax) * 82}%`,
                            background: "var(--hot)",
                          }}
                        />
                      </span>
                      <span className="bar-label">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </article>

            <article className="card">
              <h3>Когда приходят контакты</h3>
              <div
                className="split"
                role="img"
                aria-label="64 процента контактов приходят с 18:30 до 22:30, 36 процентов — в остальные 20 часов"
              >
                <span className="s-peak" style={{ width: "64%" }}>
                  64 %
                </span>
                <span className="s-rest" style={{ width: "36%" }}>
                  36 %
                </span>
              </div>
              <ul className="legend">
                <li>
                  <i className="dot warm" />
                  18:30–22:30 (4 часа)
                </li>
                <li>
                  <i className="dot mute" />
                  остальные 20 часов
                </li>
              </ul>
              <p className="insight">
                В час вечернего окна приходит примерно <b>в 9 раз больше</b>{" "}
                контактов, чем в среднем за час остального времени.
              </p>
            </article>
          </div>

          <div className="card launch">
            <h3>Живой запуск — отдельный режим (обычно 2 дня)</h3>
            <div className="grid g3 flat">
              <div>
                <p className="value">420</p>
                <p className="ctx">контактов в день в среднем · ×2,4 к августу</p>
              </div>
              <div>
                <p className="value">690</p>
                <p className="ctx">максимальный пик контактов · ×3,9 к августу</p>
              </div>
              <div>
                <p className="value">86</p>
                <p className="ctx">
                  горячих заявок в пиковый день · ×4,8 к августу
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Команда */}
        <section id="team" className="block">
          <div className="head">
            <h2>Людей достаточно, скорости — нет</h2>
            <p>
              Текущая аутсорсинговая команда. Данные даны за весь период, без
              разбивки по месяцам.
            </p>
          </div>
          <div className="grid g2">
            {/* ИЗМЕНЁННАЯ КАРТОЧКА (заполнена ≥ 75% без изменения данных) */}
            <FirstResponseCard />

            {/* ОРИГИНАЛЬНАЯ СОСЕДНЯЯ КАРТОЧКА — без изменений */}
            <article className="card">
              <h3>Загрузка команды подрядчика</h3>
              <dl className="stats">
                <div>
                  <dt>Менеджеров в штате</dt>
                  <dd>12</dd>
                </div>
                <div>
                  <dt>В среднем в смене</dt>
                  <dd>9,2</dd>
                </div>
                <div>
                  <dt>Попыток звонка на человека в день</dt>
                  <dd>96</dd>
                </div>
                <div>
                  <dt>Сообщений на человека в день</dt>
                  <dd>118</dd>
                </div>
              </dl>
              <div className="meter">
                <div className="meter-label">
                  <span>Зафиксированная активность</span>
                  <b>6,2 из 7 ч</b>
                </div>
                <div className="track">
                  <span className="fill" style={{ width: "88.6%" }} />
                </div>
              </div>
              <div className="meter">
                <div className="meter-label">
                  <span>Из них телефон, включая гудки</span>
                  <b>2,1 ч (128 мин)</b>
                </div>
                <div className="track">
                  <span className="fill" style={{ width: "30.5%" }} />
                </div>
              </div>
              <p className="insight">
                9,2 × 6,2 ч ≈ <b>57 часов активности</b> в день против
                потребности 48 полезных часов. Активность не равна полезной
                работе, но простое добавление людей вряд ли решит задержки:
                нужно менять график и очередь заявок.
              </p>
            </article>
          </div>
        </section>

        {/* 4. Воронка */}
        <section id="funnel" className="block">
          <div className="head head-row">
            <div>
              <h2>Горячая заявка платит в 6 раз чаще</h2>
              <p>
                Конверсия из 100 обращений. Полная оплата — в течение 14 дней.
              </p>
            </div>
            <div className="seg" id="funnelSwitch" role="group" aria-label="Тип воронки">
              <button
                type="button"
                aria-pressed={funnel === "warm"}
                onClick={() => setFunnel("warm")}
              >
                Тёплые контакты
              </button>
              <button
                type="button"
                aria-pressed={funnel === "hot"}
                onClick={() => setFunnel("hot")}
              >
                Горячие заявки
              </button>
            </div>
          </div>
          <div className="grid g-funnel">
            <article className="card">
              <h3>{currentFunnel.title}</h3>
              <div className="funnel" aria-live="polite">
                {currentFunnel.values.map((value, i) => (
                  <div className="f-row" key={i}>
                    <div className="f-name">
                      <span>{i === 0 ? currentFunnel.start : STAGES[i]}</span>
                      <small>
                        {i === 0
                          ? "база расчёта"
                          : `${num((value / currentFunnel.values[i - 1]) * 100)} % от прошлого этапа`}
                      </small>
                    </div>
                    <div className="f-track">
                      <span
                        className="f-fill"
                        style={{
                          width: `${value}%`,
                          background: funnelColor,
                        }}
                      />
                      <span
                        className={`f-num${value > 85 ? " inside" : ""}`}
                        style={{ left: `${value}%` }}
                      >
                        {value}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <article className="card">
              <h3>Полная оплата из 100</h3>
              <div className="compare">
                {(["warm", "hot"] as FunnelKey[]).map((key) => {
                  const paid = DATA.funnel[key].values[3];
                  return (
                    <div
                      key={key}
                      className={`meter${key === funnel ? "" : " dim"}`}
                    >
                      <div className="meter-label">
                        <span>{DATA.funnel[key].start}</span>
                        <b>{paid}</b>
                      </div>
                      <div className="track">
                        <span
                          className="fill"
                          style={{
                            width: `${paid}%`,
                            background: `var(--${key})`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="insight" aria-live="polite">
                {funnel === "warm"
                  ? "Крупнейший спад — между диалогом и заказом: из 64 остаётся 18. "
                  : "До полной оплаты доходят 43 из 100 — в 6,1 раза больше, чем у тёплых. Им нужен приоритет. "}
                {currentPeriod.name}:{" "}
                <b>≈ {num(perDayPaid, 1)} полных оплат в день</b> из этого
                потока, если конверсия неизменна.
              </p>
            </article>
          </div>
        </section>

        {/* 5. Штат */}
        <section id="staff" className="block">
          <div className="head">
            <h2>Расчёт штата и сценарии смены</h2>
            <p>
              Допущения: 48 полезных часов в день при текущем (августовском)
              потоке, 7 полезных часов на менеджера за смену, отдел работает без
              выходных.
            </p>
          </div>

          <ol className="ladder">
            <li className="card">
              <span>Расчётная потребность</span>
              <b>7 в смене</b>
              <small>48 ч ÷ 7 ч = 6,86 → вверх</small>
            </li>
            <li className="card">
              <span>Базовый штат 5/2</span>
              <b>10 человек</b>
              <small>7 × 7 дней ÷ 5 смен = 9,8 → вверх</small>
            </li>
            <li className="card accent">
              <span>С резервом 20 %</span>
              <b>12 человек</b>
              <small>10 × 1,2 — отпуска, болезни, колебания</small>
            </li>
          </ol>
          <p className="hint">
            Если использовать график из допущений задания (6 смен в неделю): 7 ×
            7 ÷ 6 = 8,2 → 9 человек. Для плана взят 5/2. Резерв 20 % — наше
            допущение, он не покрывает дни запусков.
          </p>

          <div className="card sim">
            <div className="sim-controls">
              <h3>Симулятор смены</h3>
              <p className="label">Поток</p>
              <div className="seg wide" role="group" aria-label="Сценарий потока">
                <button
                  type="button"
                  aria-pressed={load === "day"}
                  onClick={() => setLoad("day")}
                >
                  Обычный день
                </button>
                <button
                  type="button"
                  aria-pressed={load === "launch"}
                  onClick={() => setLoad("launch")}
                >
                  Запуск 420
                </button>
                <button
                  type="button"
                  aria-pressed={load === "peak"}
                  onClick={() => setLoad("peak")}
                >
                  Пик 690
                </button>
              </div>
              <label className="label" htmlFor="managers">
                Менеджеров в смене: <output>{managers}</output>
              </label>
              <div className="stepper">
                <button
                  type="button"
                  className="btn step"
                  aria-label="Убрать менеджера"
                  onClick={() => clampManagers(managers - 1)}
                >
                  −
                </button>
                <input
                  type="range"
                  id="managers"
                  min={3}
                  max={30}
                  step={1}
                  value={managers}
                  onChange={(e) => clampManagers(Number(e.target.value))}
                />
                <button
                  type="button"
                  className="btn step"
                  aria-label="Добавить менеджера"
                  onClick={() => clampManagers(managers + 1)}
                >
                  +
                </button>
              </div>
              <label className="label" htmlFor="reserve">
                Резерв штата: <output>{reserve} %</output>
              </label>
              <input
                type="range"
                id="reserve"
                min={10}
                max={30}
                step={5}
                value={reserve}
                onChange={(e) => setReserve(Number(e.target.value))}
              />
              <p className="hint">{loadNote}</p>
            </div>

            <div className="sim-result" aria-live="polite">
              <div className="sim-top">
                <div>
                  <p className="label">Нагрузка на одного менеджера</p>
                  <p className="value big">
                    {num(perPerson, 1)} ч из {DATA.shiftHours}
                  </p>
                </div>
                <span className={`status ${status}`}>{statusLabel}</span>
              </div>
              <div
                className="bullet"
                role="img"
                aria-label={`Загрузка ${num(util)} процентов`}
              >
                <span className="zone z-res" />
                <span className="zone z-bal" />
                <span className="zone z-def" />
                <span
                  className="bullet-bar"
                  style={{ width: `${Math.min((util / 150) * 100, 100)}%` }}
                />
                <span className="bullet-target" />
              </div>
              <div className="bullet-scale">
                <span style={{ left: "0%" }}>0 %</span>
                <span style={{ left: "56.67%" }}>85</span>
                <span style={{ left: "66.67%" }}>100 %</span>
                <span style={{ left: "100%" }}>150 %+</span>
              </div>
              <p className="explain">
                <b>Загрузка {num(util)} %.</b> {explainText}
              </p>
              <dl className="stats three">
                <div>
                  <dt>Нужно в смене</dt>
                  <dd>{need} чел.</dd>
                </div>
                <div>
                  <dt>Штат 5/2 под сценарий</dt>
                  <dd>{base} чел.</dd>
                </div>
                <div>
                  <dt>С резервом</dt>
                  <dd>{totalWithReserve} чел.</dd>
                </div>
              </dl>
              <p className="insight">
                <b>Вечернее окно:</b> ≈ {num(eveningHours)} ч работы за 4 часа.
                Чтобы разобрать всё сразу, нужно {eveningNeed} чел. одновременно
                {managers >= eveningNeed
                  ? " — выбранной смены достаточно, если все на линии."
                  : `, выбрано ${managers}. Горячие заявки — сразу, часть тёплых придётся перенести или добавить людей на вечер.`}
              </p>
            </div>
          </div>
        </section>

        {/* 6. План */}
        <section id="plan" className="block">
          <div className="head">
            <h2>Как переходить: 12 недель с контрольными точками</h2>
            <p>
              Предлагаемый план. Следующий этап начинается только после
              выполнения критериев предыдущего.
            </p>
          </div>
          <ol className="grid g3 phases">
            <li className="card">
              <span className="pill">Недели 1–4</span>
              <h3>Пилот на горячих заявках</h3>
              <p>
                4–5 менеджеров в вечернем окне. Очередь: горячие заявки первыми.
                Подрядчик ведёт остальной поток и служит базой для сравнения.
              </p>
            </li>
            <li className="card">
              <span className="pill">Недели 5–8</span>
              <h3>Расширение до 10 человек</h3>
              <p>
                График 5/2 со сменами, перекрывающими 18:30–22:30. Команда
                забирает вечерние тёплые контакты.
              </p>
            </li>
            <li className="card">
              <span className="pill">Недели 9–12</span>
              <h3>12 человек и гибрид</h3>
              <p>
                Весь обычный поток — у своей команды. Подрядчик подключается на
                дни запусков по отдельной договорённости.
              </p>
            </li>
          </ol>
          <div className="grid g2">
            <article className="card">
              <h3>Критерии успеха (предлагаемые цели)</h3>
              <table>
                <thead>
                  <tr>
                    <th>Метрика</th>
                    <th>Сейчас</th>
                    <th>Цель</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Медиана первого касания</td>
                    <td>8 ч 40 мин</td>
                    <td>
                      <b>≤ 15 мин</b>
                    </td>
                  </tr>
                  <tr>
                    <td>Ответ за 15 минут</td>
                    <td>6 %</td>
                    <td>
                      <b>≥ 80 %</b>
                    </td>
                  </tr>
                  <tr>
                    <td>Только автоответ сначала</td>
                    <td>65 %</td>
                    <td>
                      <b>≤ 20 %</b>
                    </td>
                  </tr>
                  <tr>
                    <td>Полная оплата горячих, из 100</td>
                    <td>43</td>
                    <td>
                      <b>≥ 43</b>
                    </td>
                  </tr>
                </tbody>
              </table>
            </article>
            <article className="card">
              <h3>Что проверить до полного перехода</h3>
              <ul className="checks">
                <li>
                  <b>Экономика.</b> Стоимости подрядчика, найма и зарплат в
                  данных нет — выгода в деньгах не доказана.
                </li>
                <li>
                  <b>Эффект своей команды.</b> Рост конверсии не гарантирован;
                  его должен показать пилот.
                </li>
                <li>
                  <b>Альтернатива.</b> Подрядчику можно поставить тот же SLA и
                  вечерний график и сравнить результат.
                </li>
                <li>
                  <b>Запуски.</b> 420–690 контактов требуют гибкого ресурса, а
                  не постоянного штата.
                </li>
              </ul>
            </article>
          </div>
        </section>
      </main>

      <footer className="wrap footer">
        Данные вымышленные, из тестового задания. Источники по условию: CRM,
        телефония, платформа курса. Оценочные значения помечены знаком «≈».
      </footer>

      <dialog
        ref={dialogRef}
        id="recDialog"
        aria-labelledby="recTitle"
        onClick={(e) => {
          const dialog = dialogRef.current;
          if (!dialog) return;
          const box = dialog.getBoundingClientRect();
          const outside =
            e.target === dialog &&
            (e.clientX < box.left ||
              e.clientX > box.right ||
              e.clientY < box.top ||
              e.clientY > box.bottom);
          if (outside) closeDialog();
        }}
      >
        <div className="dialog-head">
          <span className="pill pill-own">Рекомендация</span>
          <button
            type="button"
            className="btn step"
            aria-label="Закрыть"
            onClick={closeDialog}
          >
            ×
          </button>
        </div>
        <h2 id="recTitle">
          Строить свой отдел, начиная с вечерних горячих заявок
        </h2>
        <p>
          <b>Почему:</b>
        </p>
        <ul className="checks">
          <li>
            Медиана первого касания — 8 ч 40 мин, за 15 минут отвечают лишь 6 %.
          </li>
          <li>64 % контактов приходят с 18:30 до 22:30.</li>
          <li>
            Горячие заявки полностью оплачивают 43 из 100 против 7 из 100 тёплых
            контактов.
          </li>
        </ul>
        <p>
          <b>Как:</b> пилот 4 недели → 10 человек на 5/2 → 12 с резервом.
          Подрядчика сохранить на дни запусков.
        </p>
        <p className="insight">
          Решение о полном переходе — после пилота и сравнения стоимости двух
          вариантов.
        </p>
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={goToPlan}>
            Перейти к плану
          </button>
          <button type="button" className="btn" onClick={closeDialog}>
            Закрыть
          </button>
        </div>
      </dialog>
    </>
  );
}
