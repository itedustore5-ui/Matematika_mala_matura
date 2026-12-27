// Модел задатака прати Збирку задатака из математике за завршни испит у
// основном образовању и васпитању (ЗВКОВ).
//
// Збирка задатке дели на три нивоа (основни, средњи, напредни), а сваки ниво
// на пет области, увек истим редом. Бројеви задатака иду у једном низу кроз
// целу збирку (основни ниво 1–167, па средњи од 168), па се ниво и област
// изводе из броја задатка и не пишу се на задатак.
//
// Математички запис стоји између два знака „$“ и клијент га црта KaTeX-ом:
// „Реши једначину $2x + 3 = 7$.“ Променљиве и јединице у формули су
// латиничне као у књизи; провера писама гледа само текст ван формуле.

export type LevelKey = "osnovni" | "srednji" | "napredni";

export const LEVELS: { key: LevelKey; label: string }[] = [
  { key: "osnovni", label: "Основни ниво" },
  { key: "srednji", label: "Средњи ниво" },
  { key: "napredni", label: "Напредни ниво" },
];

export type AreaKey = "brojevi" | "algebra" | "geometrija" | "merenje" | "podaci";

export const AREAS: { key: AreaKey; label: string }[] = [
  { key: "brojevi", label: "Бројеви и операције са њима" },
  { key: "algebra", label: "Алгебра и функције" },
  { key: "geometrija", label: "Геометрија" },
  { key: "merenje", label: "Мерење" },
  { key: "podaci", label: "Обрада података" },
];

export type BlockKey = `${LevelKey}-${AreaKey}`;

/** Целина за вежбање: једна област једног нивоа. */
export type Block = {
  key: BlockKey;
  level: LevelKey;
  area: AreaKey;
  from: number;
  to: number;
  /** Стране збирке на којима стоје задаци целине. */
  pages: string;
};

/** Границе се читају из наслова области у збирци. */
export const BLOCKS: Block[] = [
  { key: "osnovni-brojevi", level: "osnovni", area: "brojevi", from: 1, to: 48, pages: "стр. 7–19" },
  { key: "osnovni-algebra", level: "osnovni", area: "algebra", from: 49, to: 80, pages: "стр. 20–26" },
  { key: "osnovni-geometrija", level: "osnovni", area: "geometrija", from: 81, to: 118, pages: "стр. 27–36" },
  { key: "osnovni-merenje", level: "osnovni", area: "merenje", from: 119, to: 142, pages: "стр. 37–42" },
  { key: "osnovni-podaci", level: "osnovni", area: "podaci", from: 143, to: 167, pages: "стр. 43–53" },
  { key: "srednji-brojevi", level: "srednji", area: "brojevi", from: 168, to: 197, pages: "стр. 54–61" },
  { key: "srednji-algebra", level: "srednji", area: "algebra", from: 198, to: 236, pages: "стр. 62–70" },
  { key: "srednji-geometrija", level: "srednji", area: "geometrija", from: 237, to: 279, pages: "стр. 71–80" },
  { key: "srednji-merenje", level: "srednji", area: "merenje", from: 280, to: 296, pages: "стр. 81–85" },
  { key: "srednji-podaci", level: "srednji", area: "podaci", from: 297, to: 321, pages: "стр. 86–94" },
  { key: "napredni-brojevi", level: "napredni", area: "brojevi", from: 322, to: 340, pages: "стр. 95–98" },
  { key: "napredni-algebra", level: "napredni", area: "algebra", from: 341, to: 376, pages: "стр. 99–106" },
  { key: "napredni-geometrija", level: "napredni", area: "geometrija", from: 377, to: 416, pages: "стр. 107–116" },
  { key: "napredni-merenje", level: "napredni", area: "merenje", from: 417, to: 429, pages: "стр. 117–119" },
  { key: "napredni-podaci", level: "napredni", area: "podaci", from: 430, to: 450, pages: "стр. 120–128" },
];

export const levelLabel = (level: LevelKey) => LEVELS.find((l) => l.key === level)!.label;
export const areaLabel = (area: AreaKey) => AREAS.find((a) => a.key === area)!.label;

/** Назив целине какав види ученик: „Основни ниво — Геометрија“. */
export const blockLabel = (block: Block) => `${levelLabel(block.level)} — ${areaLabel(block.area)}`;

export const isBlockKey = (value: unknown): value is BlockKey =>
  BLOCKS.some((b) => b.key === value);

export const blockByKey = (key: BlockKey) => BLOCKS.find((b) => b.key === key)!;

/** Целина којој задатак припада; `null` за задатке ван збирке (тестови). */
export const blockOf = (id: number): BlockKey | null =>
  BLOCKS.find((b) => id >= b.from && id <= b.to)?.key ?? null;

/**
 * Табела уз задатак (протицај и водостај Дунава у 181). Чува се као текст, а
 * не као исечена слика: на телефону се слика табеле смањи до нечитљивости, а
 * табела у HTML-у се прелама и скролује.
 */
export type TableCell = string | { text: string; rowSpan?: number; colSpan?: number };

export type DataTable = {
  caption?: string;
  head: TableCell[];
  rows: TableCell[][];
};

/**
 * Текст задатка се преписује дословно. Подебљано у књизи пише се између две
 * звездице: „Обој **кружиће** испред тачних одговора“ је једини знак да се
 * бира више одговора, а подебљани појмови у реченици („**набирање** /
 * **раседање**“) су они између којих се бира.
 */
type Base = {
  /** Број задатка у збирци — исти онај који ученик види у књизи. */
  id: number;
  /** Кључ текста из теста са завршног испита; задаци из збирке га немају. */
  textKey?: string;
  points: number;
  question: string;
  /** Увод који стоји изнад захтева. */
  passage?: string;
  source?: string;
  /**
   * Назив слике у `public/images/` (карта, график, цртеж). Чува се само
   * назив: путању гради клијент, па премештање фолдера не тражи измену
   * података о задацима.
   */
  image?: string;
  table?: DataTable;
  explanation: string;
  /**
   * Пола бода на тесту са завршног испита, онако како га предвиђа упутство за
   * прегледање: тачно је све осим једне ставке, а та ставка је остављена
   * празна („тачна два одговора и ниједан нетачан – 0,5 бодова“). Стоји само
   * на задацима где упутство то изричито каже; без поља задатак носи 1 или 0.
   * Вежбање из збирке га не користи — тамо се бодује 0/1.
   */
  halfPoint?: boolean;
  /**
   * Пола бода и кад је једна ставка погрешна, а не само празна. Само где
   * упутство то изричито каже („два тачна одговора и један нетачан или
   * неурађен – 0,5 бодова“, тест 2021, задатак 16). Без поља важи строже
   * правило из `halfPoint`.
   */
  halfPointAllowsWrong?: boolean;
  /**
   * „Прикажи поступак.“ На испиту бод носи само тачан резултат уз исправан
   * поступак. Поступак се на серверу не бодује — слободно написан рачун
   * машина не уме поуздано да прегледа — па сервер бодује резултат, а ученик
   * после провере пореди свој поступак са примером исправног (`explanation`)
   * и сам процењује да ли би на испиту добио бод.
   */
  showWork?: boolean;
  /**
   * Услов под којим упутство даје пола бода за део поступка уз нетачан крајњи
   * одговор. Користи га само предлог бодова са слике (`work-photo.ts`);
   * бодовање теста га не примењује, јер поступак не види.
   */
  halfPointWork?: string;
};

/** Обој кружић испред тачног одговора. */
export type SingleQ = Base & {
  type: "single";
  options: string[];
  /**
   * Кад су понуђени одговори слике („обој кружић испод оног који…“), ово су
   * називи слика редом; `options` су тада само натписи испод њих.
   */
  optionImages?: string[];
  correctAnswer: number;
};

/** Обој кружиће испред свих тачних одговора. */
export type MultiQ = Base & {
  type: "multi";
  options: string[];
  optionImages?: string[];
  correctAnswers: number[];
};

/**
 * Напиши / допуни одговор. Свако поље има своју листу прихватљивих облика.
 * Први облик је онај који ученик види као тачан одговор после провере.
 */
export type FillField = {
  label: string;
  /** Текст после поља, као у збирци: „______ динара“, „$x =$ ______ cm“. */
  suffix?: string;
  accepted: string[];
};

export type FillQ = Base & {
  type: "fill";
  fields: FillField[];
  hint?: string;
};

/**
 * Повежи ставке леве и десне колоне, у сваком реду тачно један избор.
 * Збирка га не користи — види `GridQ` — али тип остаје због
 * тестова са претходних испита.
 */
export type MatchQ = Base & {
  type: "match";
  leftItems: string[];
  rightItems: string[];
  /** correctPairs[индекс леве ставке] = индекс десне ставке. */
  correctPairs: number[];
  /** Тачно је када десна колона има ставки више него лева („једна је вишак“). */
  extraRight?: boolean;
};

/** Поређај ставке по траженом редоследу. */
export type OrderQ = Base & {
  type: "order";
  items: string[];
  /** correctOrder[индекс ставке] = позиција (1-базно). */
  correctOrder: number[];
};

/** Тачно / нетачно по тврдњи. */
export type TrueFalseQ = Base & {
  type: "tf";
  statements: string[];
  /** correct[i] = тачна вредност тврдње i. */
  correct: boolean[];
  /** Натписи колона; подразумевано „Тачно“/„Нетачно“. */
  trueLabel?: string;
  falseLabel?: string;
};

/**
 * Табела „обој кружић у одговарајућем пољу“. Ученик боји које год кружиће
 * хоће, као на папиру: у реду их може бити више (глобус и карта у 124) или
 * ниједан (у 187 мала тамна небеска тела немају своју колону).
 *
 * `grid` су СВЕ такве табеле у збирци, и оне у којима сваки ред има тачно
 * један кружић. Да су те друге `match` (у реду се бира само један), ученик би
 * по понашању табеле знао у ком задатку је неки ред празан или двострук — а
 * збирка то не каже.
 *
 * Табела се чува онако како стоји у књизи — редови и колоне се не окрећу.
 * `correctCells[ред]` = колоне чији кружић у том реду треба обојити.
 */
export type GridSpec = {
  rows: string[];
  columns: string[];
  /** Кад су заглавља колона цртежи (картографски знаци, профили терена). */
  columnImages?: string[];
  /** Кад су натписи редова цртежи (шеме изохипси у 180). */
  rowImages?: string[];
  correctCells: number[][];
};

export type GridQ = Base & GridSpec & { type: "grid" };

/**
 * Подвуци / обој кружиће испод тражених речи у датом тексту.
 * У збирци из математике нема таквих задатака; тип остаје због тестова са
 * претходних испита и да бодовање остане исто као код других предмета.
 */
export type PickQ = Base & {
  type: "pick";
  tokens: string[];
  correctTokens: number[];
};

/**
 * Одговор који ученик пише слободно. Сервер га НЕ бодује: погрешно бодовање
 * слободног текста искривило би статистику. После предаје се приказује модел
 * одговора.
 */
export type OpenQ = Base & {
  type: "open";
  /** Оквирни број редова поља за одговор. */
  lines?: number;
  acceptable: string;
  unacceptable?: string;
};

/**
 * Део задатка који збирка дели на „1. … 2. …“ или „А) … Б) …“, а бодује као
 * један задатак.
 *
 * Избор једног одговора стоји или у списку испод захтева, или у самој
 * реченици — „Србија / Шпанија“ са кружићем испод појма (`inline`), како је у
 * збирци. Реченица се тада чува у два дела, пре и после места избора, да се
 * на екрану кружићи нађу испод појмова, а не у засебној листи.
 */
export type ChoicePart = {
  kind: "choice";
  /** Ознака као у збирци: „1.“, „А)“. */
  label?: string;
  /** Захтев дела, или почетак реченице кад избор стоји у њој. */
  text: string;
  /** Наставак реченице после места избора. Само уз `inline`. */
  after?: string;
  inline?: boolean;
  options: string[];
  correctAnswer: number;
};

/** Табела као део задатка (128 А: картографски знаци, па Б избор групе). */
export type GridPart = GridSpec & {
  kind: "grid";
  label?: string;
  text: string;
};

/**
 * Део у који се уписује. У математици је то најчешћи облик: „а) обој кружић
 * испред тачног одговора, б) колико… ______“. Без њега би се такав задатак
 * делио на два броја којих у збирци нема.
 */
export type FillPart = {
  kind: "fill";
  label?: string;
  text: string;
  fields: FillField[];
};

export type Part = ChoicePart | GridPart | FillPart;

/**
 * Задатак од више делова. Поен се добија кад су тачни сви делови — као и код
 * табела тачно/нетачно, где се бодује цела табела. На тесту са завршног
 * испита делови се рачунају делимично (`exam-scoring.ts`).
 *
 * Раније (у апликацији за српски) такав задатак је постајао један `multi` са
 * ставкама „А. …“ и „Б. …“; то не спречава ученика да у истом делу обоји два
 * кружића, а избор у реченици се тако не може ни нацртати.
 */
export type PartsQ = Base & {
  type: "parts";
  parts: Part[];
};

export type Question =
  | SingleQ
  | MultiQ
  | FillQ
  | MatchQ
  | OrderQ
  | TrueFalseQ
  | GridQ
  | PickQ
  | OpenQ
  | PartsQ;

/** Типови које сервер уме да бодује; `open` намерно није међу њима. */
export const SCORED_TYPES = [
  "single",
  "multi",
  "fill",
  "match",
  "order",
  "tf",
  "grid",
  "pick",
  "parts",
] as const;

export const isScored = (q: Question) =>
  (SCORED_TYPES as readonly string[]).includes(q.type);

/** Текст уз тест са завршног испита. */
export type SelectedText = {
  key: string;
  title: string;
  author?: string;
  /** Пасуси; празан низ раздваја строфе. */
  body: string[];
  note?: string;
};

/**
 * Прихватљиви облици кад се тражи више појмова, а редослед није битан.
 *
 * Једно поље уместо по једног за сваки појам: са више поља ученик који исти
 * појам упише двапут добио би поен. Прима сваки редослед, са зарезима или са
 * „и“ пре последњег појма.
 */
export function anyOrder(parts: string[]): string[] {
  const permutations = (list: string[]): string[][] =>
    list.length <= 1
      ? [list]
      : list.flatMap((item, i) =>
          permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [item, ...rest]),
        );

  const out = new Set<string>();
  for (const p of permutations(parts)) {
    out.add(p.join(", "));
    out.add(`${p.slice(0, -1).join(", ")} и ${p[p.length - 1]}`);
  }
  return [...out];
}
