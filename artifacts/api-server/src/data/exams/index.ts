import type { Question, SelectedText } from "../types";
import { zavrsni2026 } from "./zavrsni-2026";
import { zavrsni2025 } from "./zavrsni-2025";
import { zavrsni2024 } from "./zavrsni-2024";
import { zavrsni2023 } from "./zavrsni-2023";
import { zavrsni2022 } from "./zavrsni-2022";
import { zavrsni2021 } from "./zavrsni-2021";

/**
 * Тестови са претходних завршних испита (мала матура).
 *
 * Држе се одвојено од збирке зато што им је бодовање другачије: на завршном
 * испиту задатак носи 1 бод, а 0,5 бодова тамо где упутство за прегледање то
 * предвиђа (`halfPoint`), док се задаци за вежбање бодују 0/1. Просек преко
 * једног и другог не значи ништа, па се и покушаји чувају одвојено —
 * `quiz_attempts.exam_key` је NULL за вежбање, а за испит носи кључ теста.
 *
 * У студији су ови тестови форме мерења: истраживач на страни „Студија“ веже
 * форме A, B и C за три од њих. Изворни PDF-ови и упутства иду у
 * `zavrsni_testovi/` и нису у гиту — Завод не дозвољава њихово јавно
 * објављивање без сагласности.
 */
export type ExamTest = {
  /** Стабилан кључ, нпр. „zavrsni-2025-juni“. Уписује се у покушај. */
  key: string;
  year: number;
  label: string;
  /** Рок: „јунски“, „августовски“ и сл. */
  term?: string;
  /** Укупан број поена на тесту — по правилу 20. */
  totalPoints: number;
  /** Трајање у минутима, како је прописано на испиту. */
  durationMinutes?: number;
  note?: string;
  texts: SelectedText[];
  questions: Question[];
};

/**
 * Само званични тестови, преписани из теста и упутства за прегледање Завода:
 * измишљен „пример теста са претходне године“ ученику би деловао као оригинал,
 * а не би то био. Тестови нису за јавни репозиторијум — види CLAUDE.md.
 */
export const exams: ExamTest[] = [zavrsni2026, zavrsni2025, zavrsni2024, zavrsni2023, zavrsni2022, zavrsni2021];

const byKey = new Map(exams.map((e) => [e.key, e]));

export const examByKey = (key: string): ExamTest | undefined => byKey.get(key);

/** Преглед за листу тестова — без задатака, да ништа не цури пре почетка. */
export const examSummaries = () =>
  exams.map((e) => ({
    key: e.key,
    year: e.year,
    label: e.label,
    term: e.term,
    totalPoints: e.totalPoints,
    durationMinutes: e.durationMinutes,
    note: e.note,
    questionCount: e.questions.length,
  }));
