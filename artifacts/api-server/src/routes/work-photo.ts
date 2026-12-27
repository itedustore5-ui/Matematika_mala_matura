import express, { Router, type IRouter, type Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, quizAttempts } from "@workspace/db";
import { examByKey } from "../data/exams";
import { questionById } from "../data/questions";
import type { Question } from "../data/types";
import { scoreAnswer } from "../lib/scoring";
import { reviewWorkPhoto, workPhotoEnabled, WorkPhotoError } from "../lib/work-photo";
import { requireAuth, type AuthedRequest } from "../middlewares/auth";

const router: IRouter = Router();

/** Клијент смањи слику пре слања; ово је само осигурач (base64 знакова). */
const MAX_IMAGE_CHARS = 3_000_000;

/**
 * Бесплатан план има једну дневну квоту за целу апликацију, па је без овога
 * један ученик може потрошити свима. Бројач је у меморији: рестарт сервера га
 * врати на нулу, што је овде безазлено и не тражи табелу.
 */
const DAILY_LIMIT = 5;
const usedToday = new Map<number, { day: string; count: number }>();
const inProgress = new Set<number>();

const today = () => new Date().toISOString().slice(0, 10);

const usedBy = (userId: number) => {
  const entry = usedToday.get(userId);
  return entry?.day === today() ? entry.count : 0;
};

/**
 * Задатак чији се поступак прегледа. Образложење открива решење, па се задатак
 * из теста прегледа тек пошто је тест предат.
 */
async function findQuestion(
  user: AuthedRequest["user"],
  body: { questionId?: unknown; examKey?: unknown; answer?: unknown },
  res: Response,
): Promise<{ question: Question; typedCorrect: boolean } | null> {
  const deny = (status: number, message: string) => {
    res.status(status).json({ message });
    return null;
  };
  const id = Number(body.questionId);

  if (body.examKey === undefined) {
    const question = questionById(id);
    if (!question?.showWork) return deny(404, "Задатак са поступком није пронађен.");
    const answer = typeof body.answer === "string" ? body.answer : "";
    return { question, typedCorrect: scoreAnswer(question, answer) };
  }

  const exam = examByKey(String(body.examKey));
  const question = exam?.questions.find((q) => q.id === id);
  if (!exam || !question?.showWork) return deny(404, "Задатак са поступком није пронађен.");
  const [attempt] = await db
    .select({ answers: quizAttempts.answers })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, user.id), eq(quizAttempts.examKey, exam.key)))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(1);
  if (!attempt) return deny(403, "Прво предај тест, па пошаљи слику поступка.");

  // Одговор се чита из предатог теста, а не из тела захтева.
  const given = attempt.answers as { questionId: number; answer: string }[];
  const answer = given.find((a) => a.questionId === id)?.answer ?? "";
  return { question, typedCorrect: scoreAnswer(question, answer) };
}

router.post(
  "/work-photo",
  requireAuth,
  // Тек после пријаве: општа граница за JSON је 100 kB, а слика је већа.
  express.json({ limit: "4mb" }),
  async (req, res) => {
    const user = (req as AuthedRequest).user;
    if (!workPhotoEnabled) {
      res.status(503).json({ message: "Преглед слике није укључен." });
      return;
    }

    const body = (req.body ?? {}) as { image?: unknown; questionId?: unknown; examKey?: unknown; answer?: unknown };
    const found = await findQuestion(user, body, res);
    if (!found) return;

    // „/9j/“ су почетна три бајта сваког JPEG-а у base64 запису.
    const image = typeof body.image === "string" ? body.image : "";
    if (!image.startsWith("/9j/") || image.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
      res.status(400).json({ message: "Слика није исправна. Пошаљи JPG или PNG." });
      return;
    }

    if (inProgress.has(user.id)) {
      res.status(429).json({ message: "Претходна слика се још прегледа. Сачекај мало." });
      return;
    }
    if (user.role !== "admin" && usedBy(user.id) >= DAILY_LIMIT) {
      res.status(429).json({ message: `Данас су прегледане твоје слике (${DAILY_LIMIT}). Настави сутра.` });
      return;
    }

    inProgress.add(user.id);
    try {
      const result = await reviewWorkPhoto(found.question, image, found.typedCorrect);
      // Квар сервиса се не броји ученику; прегледана или нечитка слика да.
      usedToday.set(user.id, { day: today(), count: usedBy(user.id) + 1 });
      res.json(result);
    } catch (err) {
      if (err instanceof WorkPhotoError) {
        res.status(err.status).json({ message: err.message });
        return;
      }
      throw err;
    } finally {
      inProgress.delete(user.id);
    }
  },
);

export default router;
