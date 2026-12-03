// Типови прате оно што сервер стварно шаље. Тачни одговори нису део задатка
// него стижу тек у одговору на предају (`AttemptResult.reveal`) — зато их овде
// и нема на `Question`.

/** Целина збирке — једна област једног нивоа, „osnovni-geometrija“… */
export type BlockKey = string;

export type QuestionType =
  | "single"
  | "multi"
  | "fill"
  | "match"
  | "order"
  | "tf"
  | "grid"
  | "pick"
  | "open"
  | "parts";

export type TableCell = string | { text: string; rowSpan?: number; colSpan?: number };

export type DataTable = {
  caption?: string;
  head: TableCell[];
  rows: TableCell[][];
};

/** Део задатка „1. … 2. …“ или „А) … Б) …“, без тачног одговора. */
export type QuestionPart =
  | {
      kind: "choice";
      label?: string;
      text: string;
      /** Наставак реченице после места избора, кад избор стоји у реченици. */
      after?: string;
      inline?: boolean;
      options: string[];
    }
  | {
      kind: "grid";
      label?: string;
      text: string;
      rows: string[];
      columns: string[];
      columnImages?: string[];
      rowImages?: string[];
    }
  | {
      kind: "fill";
      label?: string;
      text: string;
      fields: { label: string; suffix?: string }[];
    };

export type Question = {
  id: number;
  textKey?: string;
  points: number;
  type: QuestionType;
  question: string;
  passage?: string;
  source?: string;
  image?: string;
  table?: DataTable;
  scored: boolean;
  /** „Прикажи поступак“ — бодује се резултат, поступак ученик проверава сам. */
  showWork?: boolean;
  options?: string[];
  /** Кад су понуђени одговори слике; `options` су тада натписи испод њих. */
  optionImages?: string[];
  fields?: { label: string; suffix?: string }[];
  hint?: string;
  leftItems?: string[];
  rightItems?: string[];
  extraRight?: boolean;
  items?: string[];
  statements?: string[];
  trueLabel?: string;
  falseLabel?: string;
  /** Табела „обој кружић у одговарајућем пољу“. */
  rows?: string[];
  columns?: string[];
  columnImages?: string[];
  rowImages?: string[];
  tokens?: string[];
  lines?: number;
  parts?: QuestionPart[];
};

export type Revealed = {
  id: number;
  explanation: string;
  correctAnswer?: number;
  correctAnswers?: number[];
  correctFields?: string[][];
  correctPairs?: number[];
  correctOrder?: number[];
  correct?: boolean[];
  correctCells?: number[][];
  correctTokens?: number[];
  correctParts?: (
    | { correctAnswer: number }
    | { correctCells: number[][] }
    | { correctFields: string[][] }
  )[];
  acceptable?: string;
  unacceptable?: string;
};

/** Ознака поља за упис после провере, са сервера. */
export type FieldMark = "ok" | "bad" | "empty";

/** Ознаке поља задатка: за допуну `fields`, за задатак из делова `parts`. */
export type FieldMarks = { fields?: FieldMark[]; parts?: (FieldMark[] | null)[] };

/** Одговор на проверу једног задатка; `correct` је null за задатке писања. */
export type CheckResult = {
  id: number;
  scored: boolean;
  correct: boolean | null;
  marks: FieldMarks | null;
  reveal: Revealed;
};

export type AttemptResult = {
  id: number;
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  createdAt: string;
  reveal: Revealed[];
  results: { id: number; correct: boolean }[];
};

export type ExamAttemptResult = {
  id: number;
  pointsEarned: number;
  pointsTotal: number;
  percentage: number;
  createdAt: string;
  reveal: Revealed[];
  results: { id: number; points: number; maxPoints: number; marks: FieldMarks | null }[];
};

export type CatalogBlock = {
  key: BlockKey;
  level: string;
  /** Назив области, нпр. „Геометрија“. */
  label: string;
  from: number;
  to: number;
  /** Стране збирке, нпр. „стр. 27–36“. */
  pages: string;
  questionCount: number;
  scoredCount: number;
  bestScore: number | null;
  attemptsCount: number;
};

export type Catalog = {
  /** Контролна грана не вежба; каталог се и тада приказује, али са разлогом. */
  practiceAllowed: boolean;
  practiceReason: string | null;
  levels: { key: string; label: string }[];
  blocks: CatalogBlock[];
};

export type SelectedText = {
  key: string;
  title: string;
  author?: string;
  body: string[];
  note?: string;
};

export type DashboardStats = {
  attemptsCount: number;
  bestScore: number;
  lastScore: number | null;
  solvedCount: number;
  questionCount: number;
  blockScores: {
    key: BlockKey;
    label: string;
    attemptsCount: number;
    bestScore: number | null;
  }[];
};

export type ExamSummary = {
  key: string;
  year: number;
  label: string;
  term?: string;
  totalPoints: number;
  durationMinutes?: number;
  note?: string;
  questionCount: number;
  attemptsCount: number;
  bestPoints: number | null;
  /** Испитаник у студији је тест у текућој фази већ предао. */
  done: boolean;
};

/**
 * Листа тестова: испитаник у студији добија само свој тест из отвореног
 * термина, а `notice` каже зашто види баш то (или ништа).
 */
export type ExamList = {
  notice: string | null;
  exams: ExamSummary[];
};

export type ExamDetail = {
  key: string;
  year: number;
  label: string;
  term?: string;
  totalPoints: number;
  durationMinutes?: number;
  note?: string;
  texts: SelectedText[];
  questions: Question[];
};

export type AuthUser = {
  id: number;
  username: string;
  fullName: string;
  role: "admin" | "student";
  active: boolean;
  neverExpires: boolean;
  quizOnce: boolean;
};

export type ScoreboardEntry = {
  rank: number;
  username: string;
  fullName: string;
  bestScore: number;
  attemptsCount: number;
  lastScore: number | null;
};

/** Лозинка се не враћа ни админу — сервер је чува само као хеш. */
export type AdminUser = AuthUser & { createdAt: string };

export type AdminResult = {
  id: number;
  userId: number;
  username: string;
  fullName: string;
  examKey: string | null;
  block: BlockKey | null;
  score: number;
  total: number;
  percentage: number;
  pointsEarned: number | null;
  pointsTotal: number | null;
  passed: boolean;
  createdAt: string;
};

// Друкчији кључ него у апликацијама за друге предмете: могу да раде на истом
// рачунару (и истом домену у развоју), па би делиле пријаву.
export const TOKEN_KEY = "matematika-matura-token";

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((data as { message?: string })?.message ?? "Дошло је до грешке.");
  }
  return data as T;
}

const LEVEL_LABELS: Record<string, string> = {
  osnovni: "Основни ниво",
  srednji: "Средњи ниво",
  napredni: "Напредни ниво",
};

const AREA_LABELS: Record<string, string> = {
  brojevi: "Бројеви и операције",
  algebra: "Алгебра и функције",
  geometrija: "Геометрија",
  merenje: "Мерење",
  podaci: "Обрада података",
};

/**
 * „osnovni-geometrija“ → „Основни ниво — Геометрија“. Натпис се гради из
 * кључа: стари покушаји носе кључ, а не натпис, па се не држи посебна листа.
 */
export const blockLabel = (key: string) => {
  const [level, area] = key.split("-");
  return `${LEVEL_LABELS[level!] ?? level} — ${AREA_LABELS[area!] ?? area}`;
};

/**
 * Одговор се шаље као стринг, у формату који сервер очекује по типу задатка.
 * Клијент нигде не пореди одговор са тачним — тачан одговор ни не добија док
 * не преда своје решење.
 */
export type AnswerMap = Record<number, string>;

// ── Истраживање ────────────────────────────────────────────────────────────
// Апликација уз улогу алата за учење служи и као инструмент мерења. Ови типови
// прате оно што о студији враћа сервер; клијент ни овде ништа не одлучује.

export type Phase = "T0" | "vezbanje" | "T30" | "T90";
export type MeasurementPhase = "T0" | "T30" | "T90";
export type StudyArm = "eksperimentalna" | "kontrolna";

export type StudySettings = {
  currentPhase: Phase | null;
  examOpen: boolean;
  practiceOpen: boolean;
  forms: { A: string | null; B: string | null; C: string | null };
  updatedAt: string;
  options?: {
    phases: Phase[];
    measurementPhases: MeasurementPhase[];
    forms: ("A" | "B" | "C")[];
    arms: StudyArm[];
    rotationGroups: number[];
    exams: { key: string; label: string }[];
  };
};

export type CompletionRow = {
  id: number;
  fullName: string;
  researchId: string | null;
  classGroup: string | null;
  studyArm: StudyArm | null;
  rotationGroup: number | null;
  consentResearch: boolean;
  practiceCount: number;
  practiceMs: number;
  measurements: Record<
    MeasurementPhase,
    { done: true; percentage: number; at: string } | { done: false; expectedForm: string | null }
  >;
};

export type Completion = {
  currentPhase: Phase | null;
  examOpen: boolean;
  rows: CompletionRow[];
};

export type ResearchAttempt = {
  id: number;
  userId: number;
  fullName: string;
  researchId: string | null;
  examKey: string | null;
  block: BlockKey | null;
  phase: Phase | null;
  form: string | null;
  percentage: number;
  durationMs: number | null;
  invalidatedAt: string | null;
  invalidatedReason: string | null;
  createdAt: string;
};

/**
 * Подаци о уређају колико треба за тумачење (нпр. да ли је рађено на телефону).
 * IP адресу клијент не шаље, а сервер је ни не бележи.
 */
export function clientInfo() {
  return {
    userAgent: navigator.userAgent,
    screen: `${window.screen.width}x${window.screen.height}`,
    mobile: window.matchMedia("(max-width: 767px)").matches,
  };
}
