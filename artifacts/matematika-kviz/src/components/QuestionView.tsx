import { Fragment, useMemo, useReducer, type ReactNode } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import type {
  DataTable,
  FieldMark,
  FieldMarks,
  Question,
  QuestionPart,
  Revealed,
  TableCell,
} from "@/lib/api";
import { WorkPhoto } from "@/components/WorkPhoto";

/**
 * Приказ једног задатка.
 *
 * Изглед намерно прати збирку: одговори стоје иза празних кружића које ученик
 * „боји“, повезивање је табела са кружићима у пољима, а избор у реченици има
 * кружић испод појма. Ученик који вежба из књиге и решава овде треба да види
 * исти задатак, а не да преводи једно у друго.
 *
 * Иста компонента ради и док се решава и у прегледу решења; разлика је у томе
 * што у прегледу стиже `reveal`. Клијент нигде не одлучује шта је тачно —
 * `correct` долази са сервера.
 */

type Props = {
  index: number;
  question: Question;
  answer: string;
  onChange: (value: string) => void;
  reveal?: Revealed;
  correct?: boolean;
  /** Која су поља за упис тачна; стиже са сервера уз проверу. */
  marks?: FieldMarks | null;
  /** Преглед поступка са слике; без њега се дугме не приказује. */
  workPhoto?: { examKey?: string };
  earnedPoints?: number;
  /** Сопствена оцена за задатке писања; null док ученик не одлучи. */
  selfMark?: boolean | null;
  onSelfMark?: (correct: boolean) => void;
};

const parse = (answer: string) =>
  answer
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p !== "")
    .map(Number);

const imageUrl = (name: string) => `${import.meta.env.BASE_URL}images/${name}`;

/**
 * Формула између два „$“. Разломак, степен и корен се на екрану морају
 * видети као у књизи: „3/4“ или „2^3“ у реду текста ученик чита другачије од
 * задатка који ће добити на испиту.
 */
function MathSpan({ tex }: { tex: string }) {
  const html = useMemo(
    () => katex.renderToString(tex, { throwOnError: false, strict: false }),
    [tex],
  );
  return <span className="math" dangerouslySetInnerHTML={{ __html: html }} />;
}

const FORMULA = /^\$[^$]+\$$/;

/**
 * Формула као обичан текст — за места где се HTML не може нацртати (ставка
 * падајуће листе). Покрива оно што се у збирци основног нивоа појављује.
 */
const plainMath = (text: string) =>
  text
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
    .replace(/\^\{?2\}?/g, "²")
    .replace(/\^\{?3\}?/g, "³")
    .replace(/\\cdot/g, "·")
    .replace(/\\(left|right)/g, "")
    .replace(/[$\\{}]/g, "");

/**
 * Подебљано у књизи стоји између две звездице. Подебљање носи значење —
 * „обој **кружиће**“ је једини знак да се бира више одговора — па се не губи.
 *
 * Формуле се издвајају пре звездица: звездица у формули није подебљање, а
 * подебљање сме да обухвати и формулу („**нису** $x$“).
 */
function Rich({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let bold = false;
  text.split(/(\$[^$]+\$)/g).forEach((segment, i) => {
    if (FORMULA.test(segment)) {
      const math = <MathSpan key={i} tex={segment.slice(1, -1)} />;
      nodes.push(bold ? <strong key={i}>{math}</strong> : math);
      return;
    }
    segment.split("**").forEach((part, j) => {
      if (j > 0) bold = !bold;
      if (part === "") return;
      nodes.push(
        bold ? <strong key={`${i}-${j}`}>{part}</strong> : <Fragment key={`${i}-${j}`}>{part}</Fragment>,
      );
    });
  });
  return <>{nodes}</>;
}

/**
 * Код `pick` задатака жетони већ исписују цео текст, па би одломак изнад њих
 * приказао исту реченицу двапут — ученик тражи где је разлика, а разлике нема.
 * Одломак остаје само кад носи нешто чега у жетонима нема (увод, наслов).
 */
function showPassage(question: Question): boolean {
  if (!question.passage) return false;
  if (question.type !== "pick") return true;
  const flat = (s: string) => s.replace(/\s+/g, " ").trim();
  return flat(question.tokens?.join(" ") ?? "") !== flat(question.passage);
}

/**
 * После провере кружић каже четири ствари: тачно обојен, требало га је
 * обојити (зелени обруч), погрешно обојен, или ништа. Без „требало је“
 * ученик у табели не би разликовао свој тачан избор од оног који је
 * пропустио.
 */
type CircleState = "empty" | "filled" | "correct" | "missed" | "wrong";

/** Кружић какав стоји у збирци: празан обод који се боји. */
function Circle({ state, size = 18 }: { state: CircleState; size?: number }) {
  const cls =
    state === "correct"
      ? "border-emerald-500 bg-emerald-500"
      : state === "missed"
        ? "border-emerald-500 bg-emerald-500/20"
        : state === "wrong"
          ? "border-rose-500 bg-rose-500"
          : state === "filled"
            ? "border-foreground bg-foreground"
            : "border-muted-foreground/70";

  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 rounded-full border-2 ${cls}`}
    />
  );
}

/** Стање кружића: пре предаје прати избор, после предаје тачност. */
function circleState(chosen: boolean, isCorrect: boolean, locked: boolean): CircleState {
  if (!locked) return chosen ? "filled" : "empty";
  if (isCorrect) return chosen ? "correct" : "missed";
  if (chosen) return "wrong";
  return "empty";
}

export function QuestionView({
  index,
  question,
  answer,
  onChange,
  reveal,
  correct,
  marks,
  workPhoto,
  earnedPoints,
  selfMark,
  onSelfMark,
}: Props) {
  const locked = reveal !== undefined;
  const selected = useMemo(() => parse(answer), [answer]);

  // Задатке писања сервер не бодује, па исход прати сопствену оцену.
  const outcome = question.scored ? correct : (selfMark ?? undefined);

  return (
    <article className="rounded-xl border border-border bg-card p-4 sm:p-6">
      {/*
        На телефону број и поени иду у први ред, а захтев испод њих преко целе
        ширине: између броја и ознаке поена остало би му једва сто тридесет
        пиксела, па би и кратак захтев заузео пола екрана.
      */}
      <header className="mb-4 flex flex-wrap items-start gap-x-3 gap-y-1">
        <span className="text-lg font-semibold tabular-nums">{index}.</span>
        {question.question || question.hint ? (
          <div className="order-3 w-full sm:order-2 sm:w-auto sm:min-w-0 sm:flex-1">
            <p className="whitespace-pre-line text-[15px] leading-relaxed">
              <Rich text={question.question} />
            </p>
            {question.showWork && !question.question.includes("Прикажи поступак") ? (
              <p className="mt-1 text-[15px] font-medium">Прикажи поступак.</p>
            ) : null}
            {question.hint ? (
              <p className="mt-1 text-sm text-muted-foreground">{question.hint}</p>
            ) : null}
          </div>
        ) : null}
        <span className="order-2 ml-auto shrink-0 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground sm:order-3">
          {earnedPoints !== undefined
            ? `${earnedPoints}/${question.points}`
            : locked && outcome !== undefined
              ? `${outcome ? question.points : 0}/${question.points}`
              : `${question.points} поен${question.points === 1 ? "" : "а"}`}
        </span>
      </header>

      {/*
        Карте и графици се на телефону смање, а натписи на њима су ситни;
        додир отвара слику у пуној величини, где може да се увећа прстима.
      */}
      {question.image ? (
        <a href={imageUrl(question.image)} target="_blank" rel="noreferrer" className="mb-4 block">
          <img
            src={imageUrl(question.image)}
            alt="Прилог уз задатак"
            className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg border border-border bg-white"
          />
          <span className="mt-1 block text-center text-xs text-muted-foreground">
            додирни слику за увећање
          </span>
        </a>
      ) : null}

      {question.table ? <DataTableView table={question.table} /> : null}

      {showPassage(question) ? (
        <blockquote className="mb-4 whitespace-pre-line border-l-2 border-border pl-4 text-[15px] leading-relaxed">
          <Rich text={question.passage!} />
        </blockquote>
      ) : null}

      {question.source ? (
        <p className="mb-4 text-right text-sm italic text-muted-foreground">
          ({question.source})
        </p>
      ) : null}

      {question.showWork ? <WorkArea id={draftKey(question)} locked={locked} /> : null}

      <Body
        question={question}
        answer={answer}
        selected={selected}
        onChange={onChange}
        locked={locked}
        reveal={reveal}
        marks={marks ?? undefined}
      />

      {reveal ? (
        <Reveal
          question={question}
          reveal={reveal}
          correct={correct}
          answer={answer}
          workPhoto={workPhoto}
          selfMark={selfMark}
          onSelfMark={onSelfMark}
        />
      ) : null}
    </article>
  );
}

/**
 * Табела уз задатак, са спојеним ћелијама као у збирци.
 *
 * На телефону табела од три и више колона не стаје у ширину: у математици су
 * то подаци са дугим натписима („510 072 000 km²“, „Минимална температура“).
 * Са бочним скроловањем ученик лако не види последњу колону и решава задатак
 * без податка. Зато се испод 640 пиксела сваки ред табеле приказује као
 * картица „заглавље: вредност“ — исти подаци, без скроловања.
 */
function DataTableView({ table }: { table: DataTable }) {
  const cell = (c: TableCell) =>
    typeof c === "string" ? { text: c, rowSpan: undefined, colSpan: undefined } : c;

  const plain = [table.head, ...table.rows].every((row) =>
    row.every((c) => typeof c === "string"),
  );
  const turnOnPhone = plain && table.head.length > 2;

  return (
    <>
      {turnOnPhone ? <StackedTable table={table} /> : null}
      <div className={`mb-4 overflow-x-auto ${turnOnPhone ? "hidden sm:block" : ""}`}>
        <table className="w-full border-collapse text-sm">
          {table.caption ? (
            <caption className="border border-b-0 border-border px-3 py-2 font-semibold">
              {table.caption}
            </caption>
          ) : null}
          <thead>
            <tr>
              {table.head.map((raw, j) => {
                const c = cell(raw);
                return (
                  <th
                    key={j}
                    rowSpan={c.rowSpan}
                    colSpan={c.colSpan}
                    className="whitespace-pre-line border border-border bg-muted/40 px-2 py-2 font-semibold"
                  >
                    <Rich text={c.text} />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((raw, j) => {
                  const c = cell(raw);
                  return (
                    <td
                      key={j}
                      rowSpan={c.rowSpan}
                      colSpan={c.colSpan}
                      className="whitespace-pre-line border border-border px-2 py-2 text-center tabular-nums"
                    >
                      <Rich text={c.text} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * Иста табела као низ картица — само за телефон. Прва ћелија реда је наслов
 * картице, а остале стоје као „заглавље колоне: вредност“.
 */
function StackedTable({ table }: { table: DataTable }) {
  const head = table.head as string[];
  const rows = table.rows as string[][];
  return (
    <div className="mb-4 space-y-2 text-sm sm:hidden">
      {table.caption ? <p className="font-semibold">{table.caption}</p> : null}
      {rows.map((row, i) => (
        <div key={i} className="rounded-lg border border-border px-3 py-2">
          {row[0] ? (
            <p className="mb-1 font-semibold">
              {head[0] ? (
                <span className="font-normal text-muted-foreground">
                  <Rich text={head[0]} />:{" "}
                </span>
              ) : null}
              <Rich text={row[0]} />
            </p>
          ) : null}
          <dl className="space-y-0.5">
            {head.slice(1).map((label, j) => (
              <div key={j} className="flex flex-wrap justify-between gap-x-3">
                <dt className="text-muted-foreground">
                  <Rich text={label || `колона ${j + 2}`} />
                </dt>
                <dd className="tabular-nums">
                  <Rich text={row[j + 1] ?? ""} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

/** Обојена поља табеле као „ред-колона“, поређана да исти избор увек да исти стринг. */
const cellKey = (row: number, col: number) => `${row}-${col}`;
const byCell = (a: string, b: string) => {
  const [ar, ac] = a.split("-").map(Number);
  const [br, bc] = b.split("-").map(Number);
  return ar! - br! || ac! - bc!;
};
const parseCells = (answer: string) =>
  new Set(
    answer
      .split(",")
      .map((p) => p.trim())
      .filter((p) => /^\d+-\d+$/.test(p)),
  );

/**
 * Табела „обој кружић у одговарајућем пољу“. Боји се било који кружић, као на
 * папиру — у реду их може бити више или ниједан, а табела то не одаје.
 *
 * Цело поље је дугме, не само кружић: кружић од 18 пиксела је на телефону
 * премала мета, а поље табеле је бар 44 пиксела.
 *
 * На телефону табела од четири-пет колона не стане у ширину. Са бочним
 * скроловањем ученик лако не примети последњу колону, па би решавао задатак
 * без једног понуђеног одговора. Зато се испод 640 пиксела исти редови и исте
 * колоне слажу један испод другог: ред, па испод њега кружићи са називима
 * колона. Шта се боји и шта се шаље серверу остаје исто.
 */
function GridTable({
  rows,
  columns,
  columnImages,
  rowImages,
  answer,
  onChange,
  locked,
  correctCells,
}: {
  rows: string[];
  columns: string[];
  columnImages?: string[];
  rowImages?: string[];
  answer: string;
  onChange: (v: string) => void;
  locked: boolean;
  correctCells?: number[][];
}) {
  const chosen = parseCells(answer);
  const expected = new Set(
    (correctCells ?? []).flatMap((cols, row) => cols.map((col) => cellKey(row, col))),
  );

  const toggle = (key: string) => {
    const next = new Set(chosen);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange([...next].sort(byCell).join(","));
  };

  const rowLabel = (r: number) => (
    <>
      {rowImages?.[r] ? (
        <img
          src={imageUrl(rowImages[r]!)}
          alt={rows[r] || `Цртеж ${r + 1}`}
          className="h-16 w-auto max-w-[9rem] bg-white object-contain sm:h-20"
        />
      ) : null}
      {rows[r] ? <Rich text={rows[r]!} /> : null}
    </>
  );

  return (
    <>
      <div className="space-y-2 sm:hidden">
        {rows.map((row, r) => (
          <div key={r} className="rounded-lg border border-border px-3 py-2">
            <div className="mb-1 text-[15px] leading-snug">{rowLabel(r)}</div>
            <div className="flex flex-wrap gap-x-4">
              {columns.map((column, c) => {
                const key = cellKey(r, c);
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={locked}
                    onClick={() => toggle(key)}
                    aria-pressed={chosen.has(key)}
                    aria-label={`${row || `ред ${r + 1}`} — ${column || `колона ${c + 1}`}`}
                    className="flex min-h-11 min-w-11 items-center gap-2 text-left text-sm disabled:cursor-default"
                  >
                    <Circle state={circleState(chosen.has(key), expected.has(key), locked)} />
                    {columnImages?.[c] ? (
                      <img
                        src={imageUrl(columnImages[c]!)}
                        alt={column || `Цртеж ${c + 1}`}
                        className="h-10 w-auto max-w-[6.5rem] bg-white object-contain"
                      />
                    ) : null}
                    {column ? (
                      <span>
                        <Rich text={column} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full border-collapse text-[15px]">
          <thead>
            <tr className="text-sm">
              <th className="border border-border px-2 py-2" />
              {columns.map((column, c) => (
                <th key={c} className="border border-border px-2 py-2 align-bottom font-medium">
                  {columnImages?.[c] ? (
                    <img
                      src={imageUrl(columnImages[c]!)}
                      alt={column || `Цртеж ${c + 1}`}
                      className="mx-auto h-14 w-auto max-w-[7.5rem] bg-white object-contain"
                    />
                  ) : null}
                  {column ? <Rich text={column} /> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                <td className="border border-border px-3 py-2 leading-snug">{rowLabel(r)}</td>
                {columns.map((column, c) => {
                  const key = cellKey(r, c);
                  return (
                    <td key={c} className="border border-border p-0 text-center">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => toggle(key)}
                        aria-pressed={chosen.has(key)}
                        aria-label={`${row || `ред ${r + 1}`} — ${column || `колона ${c + 1}`}`}
                        className="flex min-h-11 w-full min-w-11 items-center justify-center disabled:cursor-default"
                      >
                        <Circle state={circleState(chosen.has(key), expected.has(key), locked)} />
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * Поља за упис, са текстом пре и после као у збирци („Миша је добио ___
 * бомбона.“). Иста су у задатку „допуни“ и у делу задатка.
 *
 * Поља се шаљу спојена усправном цртом, а делови задатка тачка-зарезом; ти
 * знакови се зато у упису замењују зарезом — иначе би ученик који их откуца
 * поцепао свој одговор на погрешна поља.
 */
const MARK_CIRCLE: Record<FieldMark, CircleState> = { ok: "correct", bad: "wrong", empty: "empty" };
const MARK_TEXT: Record<FieldMark, string> = { ok: "тачно", bad: "нетачно", empty: "без одговора" };

/**
 * После провере свако поље добија кружић као у задацима „обој кружић“:
 * зелен тачно, црвен погрешно, празан без одговора. Задатак је тачан тек кад
 * су сва поља тачна, али ученик види шта је од њега већ знао. Ознаке шаље
 * сервер; овде се само боје.
 */
function FillFields({
  fields,
  answer,
  onChange,
  locked,
  marks,
}: {
  fields: { label: string; suffix?: string }[];
  answer: string;
  onChange: (v: string) => void;
  locked: boolean;
  marks?: FieldMark[];
}) {
  const parts = answer.split("|");
  return (
    <div className="space-y-3">
      {fields.map((field, i) => {
        const mark = locked ? marks?.[i] : undefined;
        return (
        <label key={i} className="flex flex-wrap items-baseline gap-2">
          {mark ? (
            <span className="self-center">
              <Circle state={MARK_CIRCLE[mark]} size={16} />
              <span className="sr-only">{MARK_TEXT[mark]}</span>
            </span>
          ) : null}
          {/* Натпис који се завршава знаком („$x =$“, „Одговор:“) или је
              почетак реченице са јединицом после поља не добија двотачку. */}
          {field.label ? (
            <span className="whitespace-pre-line text-[15px]">
              <Rich
                text={
                  /[.:?=$<>]$/.test(field.label) || field.suffix !== undefined
                    ? field.label
                    : `${field.label}:`
                }
              />
            </span>
          ) : null}
          {/* 17 пиксела: испод тога iOS увећа страну при фокусу поља. */}
          <input
            type="text"
            disabled={locked}
            value={parts[i] ?? ""}
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              const next = [...parts];
              while (next.length < fields.length) next.push("");
              next[i] = e.target.value.replace(/[|;]/g, ",");
              onChange(next.every((v) => v.trim() === "") ? "" : next.join("|"));
            }}
            className={`min-h-11 w-32 min-w-[8rem] flex-1 border-0 bg-transparent px-1 py-1 text-[17px] outline-none focus:border-foreground disabled:opacity-70 sm:max-w-xs ${
              mark === "ok"
                ? "border-b-2 border-emerald-500"
                : mark === "bad"
                  ? "border-b-2 border-rose-500"
                  : "border-b border-muted-foreground/60"
            }`}
          />
          {field.suffix ? (
            <span className="whitespace-pre-line text-[15px]">
              <Rich text={field.suffix} />
            </span>
          ) : null}
        </label>
        );
      })}
    </div>
  );
}

/**
 * Један део задатка. Избор у реченици („Србија / Шпанија“) задржава кружић
 * испод појма, као у збирци; остали избори стоје у списку испод захтева.
 */
function PartView({
  part,
  answer,
  onChange,
  locked,
  reveal,
  marks,
}: {
  part: QuestionPart;
  answer: string;
  onChange: (v: string) => void;
  locked: boolean;
  reveal?: { correctAnswer: number } | { correctCells: number[][] } | { correctFields: string[][] };
  marks?: FieldMark[];
}) {
  if (part.kind === "fill") {
    const correctFields = reveal && "correctFields" in reveal ? reveal.correctFields : undefined;
    return (
      <div className="space-y-2">
        <p className="whitespace-pre-line text-[15px] leading-relaxed">
          {part.label ? <span className="mr-1 font-medium">{part.label}</span> : null}
          <Rich text={part.text} />
        </p>
        <FillFields
          fields={part.fields}
          answer={answer}
          onChange={onChange}
          locked={locked}
          marks={marks}
        />
        {correctFields ? (
          <p className="text-sm text-muted-foreground">
            Тачно:{" "}
            {correctFields.map((variants, i) => (
              <Fragment key={i}>
                {i > 0 ? "; " : null}
                <strong className="text-foreground">{variants[0]}</strong>
              </Fragment>
            ))}
          </p>
        ) : null}
      </div>
    );
  }

  if (part.kind === "grid") {
    return (
      <div className="space-y-2">
        <p className="whitespace-pre-line text-[15px] leading-relaxed">
          {part.label ? <span className="mr-1 font-medium">{part.label}</span> : null}
          <Rich text={part.text} />
        </p>
        <GridTable
          rows={part.rows}
          columns={part.columns}
          columnImages={part.columnImages}
          rowImages={part.rowImages}
          answer={answer}
          onChange={onChange}
          locked={locked}
          correctCells={reveal && "correctCells" in reveal ? reveal.correctCells : undefined}
        />
      </div>
    );
  }

  const chosen = /^\d+$/.test(answer) ? Number(answer) : null;
  const correctIndex = reveal && "correctAnswer" in reveal ? reveal.correctAnswer : undefined;
  const state = (i: number) => circleState(chosen === i, correctIndex === i, locked);

  if (part.inline) {
    // Интерпункција одмах после избора („Шпанија.“) иде уз последњи појам,
    // као у књизи; сама би отишла у засебан ред кад се појмови преломе.
    const trailing = part.after?.match(/^[.,;:!?]+/)?.[0] ?? "";
    const rest = (part.after ?? "").slice(trailing.length).trim();
    const last = part.options.length - 1;
    return (
      <p className="text-[15px] leading-relaxed">
        {part.label ? <span className="mr-1 font-medium">{part.label}</span> : null}
        <Rich text={part.text} />{" "}
        {part.options.map((option, i) => (
          <Fragment key={i}>
            {i > 0 ? <span className="mx-1 align-top">/</span> : null}
            <button
              type="button"
              disabled={locked}
              onClick={() => onChange(String(i))}
              aria-pressed={chosen === i}
              className="inline-flex min-h-11 min-w-11 flex-col items-center align-top disabled:cursor-default"
            >
              <span>
                <Rich text={option} />
                {i === last ? trailing : null}
              </span>
              <Circle state={state(i)} size={16} />
            </button>
          </Fragment>
        ))}
        {rest ? (
          <>
            {" "}
            <Rich text={rest} />
          </>
        ) : null}
      </p>
    );
  }

  return (
    <div>
      <p className="mb-1.5 whitespace-pre-line text-[15px] leading-relaxed">
        {part.label ? <span className="mr-1 font-medium">{part.label}</span> : null}
        <Rich text={part.text} />
      </p>
      <ul>
        {part.options.map((option, i) => (
          <li key={i}>
            <button
              type="button"
              disabled={locked}
              onClick={() => onChange(String(i))}
              aria-pressed={chosen === i}
              className="flex min-h-11 w-full items-center gap-3 py-1 text-left text-[15px] leading-relaxed disabled:cursor-default"
            >
              <Circle state={state(i)} />
              <span className="whitespace-pre-line">
                <Rich text={option} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Body({
  question,
  answer,
  selected,
  onChange,
  locked,
  reveal,
  marks,
}: {
  question: Question;
  answer: string;
  selected: number[];
  onChange: (v: string) => void;
  locked: boolean;
  reveal?: Revealed;
  marks?: FieldMarks;
}) {
  switch (question.type) {
    // ── Обој кружић испред тачног одговора ────────────────────────────────
    case "single":
    case "multi": {
      const multi = question.type === "multi";

      const toggle = (i: number, chosen: boolean) => {
        if (multi) {
          const next = chosen
            ? selected.filter((v) => v !== i)
            : [...selected, i].sort((a, b) => a - b);
          onChange(next.join(","));
        } else {
          onChange(String(i));
        }
      };

      // Понуђени одговори су слике — у збирци „обој кружић испод оног који…“.
      // Кружић иде испод слике, као у књизи.
      if (question.optionImages) {
        const images = question.optionImages;
        return (
          <div className="grid grid-cols-2 gap-4">
            {(question.options ?? []).map((label, i) => {
              const chosen = multi ? selected.includes(i) : selected[0] === i;
              const isCorrect = multi
                ? (reveal?.correctAnswers?.includes(i) ?? false)
                : reveal?.correctAnswer === i;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={locked}
                  onClick={() => toggle(i, chosen)}
                  aria-pressed={chosen}
                  className={`flex flex-col items-center gap-2 rounded-lg border p-2 disabled:cursor-default ${
                    chosen && !locked ? "border-foreground" : "border-border"
                  }`}
                >
                  <img
                    src={imageUrl(images[i]!)}
                    alt={label || `Слика ${i + 1}`}
                    className="h-40 w-full rounded bg-white object-contain sm:h-52"
                  />
                  <span className="flex items-center gap-2 text-sm">
                    <Circle state={circleState(chosen, isCorrect, locked)} />
                    <Rich text={label} />
                  </span>
                </button>
              );
            })}
          </div>
        );
      }

      return (
        <ul>
          {(question.options ?? []).map((option, i) => {
            const chosen = multi ? selected.includes(i) : selected[0] === i;
            const isCorrect = multi
              ? (reveal?.correctAnswers?.includes(i) ?? false)
              : reveal?.correctAnswer === i;
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => toggle(i, chosen)}
                  aria-pressed={chosen}
                  className="flex min-h-11 w-full items-center gap-3 py-1 text-left text-[15px] leading-relaxed disabled:cursor-default"
                >
                  <Circle state={circleState(chosen, isCorrect, locked)} />
                  <span className="whitespace-pre-line">
                    <Rich text={option} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      );
    }

    // ── Допуни ────────────────────────────────────────────────────────────
    case "fill":
      return (
        <FillFields
          fields={question.fields ?? []}
          answer={answer}
          onChange={onChange}
          locked={locked}
          marks={marks?.fields}
        />
      );

    // ── Повежи: табела са кружићима, у сваком реду један избор ────────────
    case "match": {
      const right = question.rightItems ?? [];
      const left = question.leftItems ?? [];

      // Табела се црта док год је збирка црта — најшира има шест колона.
      // Преко тога збирка прелази на листу, па и овде.
      if (right.length > 6) {
        return (
          <div className="space-y-2">
            {left.map((item, i) => (
              <div key={i} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <span className="flex-1 whitespace-pre-line text-[15px] leading-relaxed">
                  <Rich text={item} />
                </span>
                <select
                  disabled={locked}
                  value={
                    selected[i] === undefined || Number.isNaN(selected[i]) || selected[i]! < 0
                      ? ""
                      : String(selected[i])
                  }
                  onChange={(e) => {
                    const next = [...selected];
                    while (next.length < left.length) next.push(-1);
                    next[i] = Number(e.target.value);
                    onChange(next.join(","));
                  }}
                  className={`min-h-11 rounded-lg border bg-background px-2 py-1.5 text-[17px] outline-none sm:w-72 ${
                    locked && reveal?.correctPairs
                      ? reveal.correctPairs[i] === selected[i]
                        ? "border-emerald-500"
                        : "border-rose-500"
                      : "border-border focus:border-foreground"
                  }`}
                >
                  <option value="">— изабери —</option>
                  {right.map((option, j) => (
                    <option key={j} value={j}>
                      {plainMath(option)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {question.extraRight ? (
              <p className="text-sm text-muted-foreground">
                Једна ставка из десне колоне је вишак.
              </p>
            ) : null}
          </div>
        );
      }

      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[15px]">
            <thead>
              <tr className="text-sm">
                <th className="border border-border px-2 py-2 text-left font-medium" />
                {right.map((option, j) => (
                  <th key={j} className="border border-border px-2 py-2 font-medium">
                    <Rich text={option} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {left.map((item, i) => (
                <tr key={i}>
                  <td className="border border-border px-2 py-2 leading-snug sm:px-3">
                    <Rich text={item} />
                  </td>
                  {right.map((_, j) => {
                    const chosen = selected[i] === j;
                    const isCorrect = reveal?.correctPairs?.[i] === j;
                    return (
                      <td key={j} className="border border-border p-0 text-center">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => {
                            const next = [...selected];
                            while (next.length < left.length) next.push(-1);
                            next[i] = j;
                            onChange(next.join(","));
                          }}
                          aria-pressed={chosen}
                          aria-label={right[j]}
                          className="flex min-h-11 w-full min-w-11 items-center justify-center disabled:cursor-default"
                        >
                          <Circle state={circleState(chosen, isCorrect, locked)} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {question.extraRight ? (
            <p className="mt-2 text-sm text-muted-foreground">Једна ставка је вишак.</p>
          ) : null}
        </div>
      );
    }

    // ── Обој кружић у одговарајућем пољу ──────────────────────────────────
    case "grid":
      return (
        <GridTable
          rows={question.rows ?? []}
          columns={question.columns ?? []}
          columnImages={question.columnImages}
          rowImages={question.rowImages}
          answer={answer}
          onChange={onChange}
          locked={locked}
          correctCells={reveal?.correctCells}
        />
      );

    // ── Поређај ───────────────────────────────────────────────────────────
    case "order": {
      const items = question.items ?? [];
      return (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              <select
                disabled={locked}
                value={
                  selected[i] === undefined || Number.isNaN(selected[i]) || selected[i]! < 1
                    ? ""
                    : String(selected[i])
                }
                onChange={(e) => {
                  const next = [...selected];
                  while (next.length < items.length) next.push(-1);
                  next[i] = Number(e.target.value);
                  onChange(next.join(","));
                }}
                className={`min-h-11 w-16 rounded-md border bg-background px-2 py-1 text-center text-[17px] outline-none ${
                  locked && reveal?.correctOrder
                    ? reveal.correctOrder[i] === selected[i]
                      ? "border-emerald-500"
                      : "border-rose-500"
                    : "border-muted-foreground/60 focus:border-foreground"
                }`}
              >
                <option value="">—</option>
                {items.map((_, j) => (
                  <option key={j} value={j + 1}>
                    {j + 1}
                  </option>
                ))}
              </select>
              <span className="flex-1 whitespace-pre-line text-[15px] leading-relaxed">
                <Rich text={item} />
              </span>
            </div>
          ))}
        </div>
      );
    }

    // ── Тачно / нетачно ───────────────────────────────────────────────────
    case "tf": {
      const values = answer.split(",").map((v) => v.trim().toUpperCase());
      const trueLabel = question.trueLabel ?? "Тачно";
      const falseLabel = question.falseLabel ?? "Нетачно";
      const statements = question.statements ?? [];
      const choose = (i: number, flag: "T" | "N") => {
        const next = [...values];
        while (next.length < statements.length) next.push("");
        next[i] = flag;
        onChange(next.join(","));
      };
      const stateOf = (i: number, flag: "T" | "N") => {
        const expected = reveal?.correct?.[i];
        const isCorrect = expected !== undefined && (flag === "T") === expected;
        return circleState(values[i] === flag, isCorrect, locked);
      };

      // На телефону две колоне кружића оставе тврдњи мање од стотину пиксела,
      // па дуже речи („Општегеографске“) гурну табелу у страну. Тврдња зато
      // иде у свој ред, а испод ње два кружића са натписом колоне.
      return (
        <>
          <div className="space-y-2 sm:hidden">
            {statements.map((statement, i) => (
              <div key={i} className="rounded-lg border border-border px-3 py-2">
                <p className="text-[15px] leading-snug">
                  <Rich text={statement} />
                </p>
                <div className="flex flex-wrap gap-x-6">
                  {(["T", "N"] as const).map((flag) => (
                    <button
                      key={flag}
                      type="button"
                      disabled={locked}
                      onClick={() => choose(i, flag)}
                      aria-pressed={values[i] === flag}
                      className="flex min-h-11 items-center gap-2 text-sm disabled:cursor-default"
                    >
                      <Circle state={stateOf(i, flag)} />
                      {flag === "T" ? trueLabel : falseLabel}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full border-collapse text-[15px]">
              <thead>
                <tr className="text-sm">
                  <th className="border border-border px-3 py-2 text-left font-medium">Тврдња</th>
                  <th className="w-28 border border-border px-1 py-2 font-medium">{trueLabel}</th>
                  <th className="w-28 border border-border px-1 py-2 font-medium">{falseLabel}</th>
                </tr>
              </thead>
              <tbody>
                {statements.map((statement, i) => (
                  <tr key={i}>
                    <td className="border border-border px-3 py-2 leading-snug">
                      <Rich text={statement} />
                    </td>
                    {(["T", "N"] as const).map((flag) => (
                      <td key={flag} className="border border-border p-0 text-center">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => choose(i, flag)}
                          aria-pressed={values[i] === flag}
                          aria-label={flag === "T" ? trueLabel : falseLabel}
                          className="flex min-h-11 w-full items-center justify-center disabled:cursor-default"
                        >
                          <Circle state={stateOf(i, flag)} />
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      );
    }

    // ── Подвуци / обој кружиће испод речи ─────────────────────────────────
    case "pick": {
      const tokens = question.tokens ?? [];
      // Реченице иду једна испод друге; речи теку у реду, као у књизи.
      const avg = tokens.length
        ? tokens.reduce((sum, t) => sum + t.length, 0) / tokens.length
        : 0;
      const asLines = tokens.some((t) => t.length > 40) || avg > 15;

      return (
        <div>
          <p className="mb-3 text-sm text-muted-foreground">
            Обој кружић испод дела текста који означаваш.
          </p>
          <div className={asLines ? "space-y-2" : "flex flex-wrap items-end gap-x-3 gap-y-3"}>
            {tokens.map((token, i) => {
              const chosen = selected.includes(i);
              const isCorrect = reveal?.correctTokens?.includes(i) ?? false;
              const state = circleState(chosen, isCorrect, locked);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    const next = chosen
                      ? selected.filter((v) => v !== i)
                      : [...selected, i].sort((a, b) => a - b);
                    onChange(next.join(","));
                  }}
                  aria-pressed={chosen}
                  className={`flex min-h-11 ${
                    asLines ? "w-full flex-row items-start gap-3" : "flex-col items-center gap-1"
                  } text-left disabled:cursor-default`}
                >
                  {asLines ? (
                    <span className="mt-[3px]">
                      <Circle state={state} />
                    </span>
                  ) : null}
                  <span
                    className={`text-[15px] leading-relaxed ${
                      chosen ? "underline decoration-2 underline-offset-4" : ""
                    }`}
                  >
                    {token}
                  </span>
                  {asLines ? null : <Circle state={state} size={14} />}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    // ── Задатак из више делова ────────────────────────────────────────────
    case "parts": {
      const parts = question.parts ?? [];
      const given = answer.split(";");
      const setPart = (i: number, value: string) => {
        const next = parts.map((_, j) => (j === i ? value : (given[j] ?? "")));
        // Ни један део без избора значи да ученик још није ништа одговорио.
        onChange(next.every((v) => v === "") ? "" : next.join(";"));
      };
      return (
        <div className="space-y-4">
          {parts.map((part, i) => (
            <PartView
              key={i}
              part={part}
              answer={given[i] ?? ""}
              onChange={(v) => setPart(i, v)}
              locked={locked}
              reveal={reveal?.correctParts?.[i]}
              marks={marks?.parts?.[i] ?? undefined}
            />
          ))}
        </div>
      );
    }

    // ── Слободан одговор ──────────────────────────────────────────────────
    case "open":
      return (
        <textarea
          disabled={locked}
          value={answer}
          onChange={(e) => onChange(e.target.value)}
          rows={question.lines ?? 5}
          placeholder="Овде напиши свој одговор."
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[17px] leading-relaxed outline-none focus:border-foreground disabled:opacity-70"
        />
      );

    default:
      return null;
  }
}

/** Задаци код којих се одговор бира кружићима, па им треба тумач боја. */
const CIRCLE_TYPES = new Set(["single", "multi", "match", "grid", "tf", "pick", "parts"]);

/**
 * Поступак који ученик пише и његова процена, по броју задатка. Чувају се ван
 * компоненте: страна вежбања користи исту компоненту за сваки задатак, па би
 * стање у компоненти прешло на следећи задатак или нестало при враћању.
 * Поступак не иде на сервер — сервер га ионако не бодује.
 */
const workDrafts = new Map<string, string>();
const workMarks = new Map<string, boolean>();

/** Број задатка није довољан: тестови имају бројеве 1–20 као и збирка. */
const draftKey = (q: Question) => `${q.id}:${q.question.slice(0, 60)}`;

/** „Прикажи поступак“: поље за рачун, као празан простор испод задатка у збирци. */
function WorkArea({ id, locked }: { id: string; locked: boolean }) {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const value = workDrafts.get(id) ?? "";
  if (locked && !value) return null;
  return (
    <label className="mb-4 block">
      <span className="mb-1 block text-sm text-muted-foreground">
        Твој поступак (можеш да рачунаш и на папиру)
      </span>
      <textarea
        disabled={locked}
        value={value}
        rows={4}
        spellCheck={false}
        autoCapitalize="off"
        onChange={(e) => {
          workDrafts.set(id, e.target.value);
          rerender();
        }}
        className="block min-h-11 w-full rounded-lg border border-border bg-transparent px-3 py-2 text-[17px] leading-snug outline-none focus:border-foreground disabled:opacity-80"
      />
    </label>
  );
}

/**
 * Пример исправног поступка, корак по корак. Кораци су редови текста, а где их
 * нема — реченице. Тачка у формули ($…$) није крај реченице.
 */
function stepsOf(text: string): string[] {
  if (text.includes("\n"))
    return text
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
  const out: string[] = [];
  let cur = "";
  let inMath = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    cur += ch;
    if (ch === "$") inMath = !inMath;
    const next = text[i + 2] ?? "";
    if (
      !inMath &&
      ch === "." &&
      text[i + 1] === " " &&
      /[А-ЯЂЈЉЊЋЏA-Z$(„]/.test(next) &&
      !/^\d+\.$/.test(cur.trim())
    ) {
      out.push(cur.trim());
      cur = "";
      i++;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/**
 * После провере задатка са поступком. Сервер је проверио само резултат; на
 * испиту бод носи резултат уз исправан поступак, па ученик упореди свој рачун
 * са примером и сам процени. Процена не мења бодовање — служи ученику да зна
 * колико би заиста добио.
 */
function WorkReveal({
  question,
  explanation,
  correct,
  answer,
  workPhoto,
}: {
  question: Question;
  explanation: string;
  correct?: boolean;
  answer: string;
  workPhoto?: { examKey?: string };
}) {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const key = draftKey(question);
  const mine = workDrafts.get(key)?.trim() ?? "";
  const mark = workMarks.get(key);
  const setMark = (value: boolean) => {
    workMarks.set(key, value);
    rerender();
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-sm font-medium text-muted-foreground">Пример исправног поступка</p>
        <ol className="list-decimal space-y-1 pl-5">
          {stepsOf(explanation).map((step, i) => (
            <li key={i}>
              <Rich text={step} />
            </li>
          ))}
        </ol>
      </div>

      {mine ? (
        <div>
          <p className="mb-1 text-sm font-medium text-muted-foreground">Твој поступак</p>
          <p className="whitespace-pre-line rounded-md border border-border/60 px-3 py-2">{mine}</p>
        </div>
      ) : null}

      {workPhoto ? (
        <WorkPhoto
          key={key}
          stateKey={key}
          questionId={question.id}
          examKey={workPhoto.examKey}
          answer={answer}
        />
      ) : null}

      <div className="border-t border-border/60 pt-3">
        <p className="mb-2 text-sm text-muted-foreground">
          На завршном испиту бод носи само тачан резултат уз исправан поступак, а
          овде је проверен само резултат. Упореди свој поступак са примером:
        </p>
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-4">
          <button
            type="button"
            onClick={() => setMark(true)}
            className="flex min-h-11 items-center gap-2 text-left text-sm"
          >
            <Circle state={mark === true ? "correct" : "empty"} />
            Мој поступак је исправан
          </button>
          <button
            type="button"
            onClick={() => setMark(false)}
            className="flex min-h-11 items-center gap-2 text-left text-sm"
          >
            <Circle state={mark === false ? "wrong" : "empty"} />
            Поступак ми недостаје или није исправан
          </button>
        </div>
        {mark === false && correct ? (
          <p className="mt-2 text-sm text-rose-400">
            Резултат је тачан, али без исправног поступка овај задатак на испиту не
            би донео бод.
          </p>
        ) : null}
        {mark === true && correct ? (
          <p className="mt-2 text-sm text-emerald-400">
            Тачан резултат уз исправан поступак — на испиту би то био пун бод.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Reveal({
  question,
  reveal,
  correct,
  answer,
  workPhoto,
  selfMark,
  onSelfMark,
}: {
  question: Question;
  reveal: Revealed;
  correct?: boolean;
  answer: string;
  workPhoto?: { examKey?: string };
  selfMark?: boolean | null;
  onSelfMark?: (correct: boolean) => void;
}) {
  return (
    <div className="mt-5 space-y-3 rounded-lg bg-muted/40 px-4 py-3 text-[15px] leading-relaxed">
      {CIRCLE_TYPES.has(question.type) ? (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Circle state="correct" size={12} /> тачно обојено
          </span>
          <span className="flex items-center gap-1.5">
            <Circle state="missed" size={12} /> требало је обојити
          </span>
          <span className="flex items-center gap-1.5">
            <Circle state="wrong" size={12} /> погрешно обојено
          </span>
        </p>
      ) : null}

      {question.type === "fill" && reveal.correctFields ? (
        <div>
          <p className="mb-1 text-sm font-medium text-muted-foreground">Тачан одговор</p>
          <ul className="list-inside list-disc">
            {reveal.correctFields.map((variants, i) => (
              <li key={i}>
                {question.fields?.[i]?.label ? (
                  <>
                    <Rich text={question.fields[i]!.label} />{" "}
                  </>
                ) : null}
                <strong>{variants[0]}</strong>
                {variants.length > 1 ? (
                  <span className="text-muted-foreground">
                    {" "}
                    (признаје се и: {variants.slice(1).join(", ")})
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {question.type === "open" ? (
        <div className="space-y-2">
          <div>
            <p className="mb-1 text-sm font-medium text-emerald-400">Прихватљив одговор</p>
            <p className="whitespace-pre-line">
              <Rich text={reveal.acceptable ?? ""} />
            </p>
          </div>
          {reveal.unacceptable ? (
            <div>
              <p className="mb-1 text-sm font-medium text-rose-400">Неприхватљив одговор</p>
              <p className="whitespace-pre-line">
                <Rich text={reveal.unacceptable} />
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {question.showWork ? (
        <WorkReveal
          question={question}
          explanation={reveal.explanation}
          correct={correct}
          answer={answer}
          workPhoto={workPhoto}
        />
      ) : (
        <div>
          <p className="mb-1 text-sm font-medium text-muted-foreground">Објашњење</p>
          <p className="whitespace-pre-line">
            <Rich text={reveal.explanation} />
          </p>
        </div>
      )}

      {/*
        Задатке слободног одговора сервер не бодује — не постоји начин да машина
        процени да ли је образложење прихватљиво. Уместо да остану без поена,
        ученик их сам оцењује поредећи свој одговор са моделом изнад.
      */}
      {!question.scored && onSelfMark ? (
        <div className="border-t border-border/60 pt-3">
          <p className="mb-2 text-sm text-muted-foreground">
            Упореди свој одговор са моделом и сам процени:
          </p>
          <div className="flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => onSelfMark(true)}
              className="flex min-h-11 items-center gap-2 text-sm"
            >
              <Circle state={selfMark === true ? "correct" : "empty"} />
              Одговорио сам тачно
            </button>
            <button
              type="button"
              onClick={() => onSelfMark(false)}
              className="flex min-h-11 items-center gap-2 text-sm"
            >
              <Circle state={selfMark === false ? "wrong" : "empty"} />
              Нисам
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
