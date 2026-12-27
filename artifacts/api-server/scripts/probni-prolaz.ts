import "../src/lib/load-env";

import { eq } from "drizzle-orm";
import { db, pool, quizAttempts, users } from "@workspace/db";
import { exams } from "../src/data/exams";
import { questions } from "../src/data/questions";
import { BLOCKS, blockOf } from "../src/data/types";

/**
 * Пробни пролаз кроз цео ток, као прави ученик: вежбање, провера, предаја и
 * цео тест, против покренутог сервера.
 *
 *   pnpm --filter @workspace/api-server run probni-prolaz
 *   BASE_URL=http://localhost:5099 pnpm --filter @workspace/api-server run probni-prolaz
 *
 * Пробни налог на крају брише, заједно са свим што је уписао.
 */

const BASE = (process.env.BASE_URL ?? "http://localhost:5000").replace(/\/$/, "");
const ADMIN = process.env.PROBA_ADMIN ?? "admin";
const ADMIN_PASSWORD = process.env.ADMIN_INITIAL_PASSWORD ?? "";
const PROBA_PASSWORD = "probni-prolaz-2026";

const NALOG = "proba.ucenik";
const TEST = exams[0]!;

// Целина и задаци се бирају из збирке, а не уписују руком: руком уписани бројеви
// пренети из географије овде су показивали на погрешне задатке и целине.
const BLOCK = "osnovni-brojevi";
const IZBOR = questions.find((q) => blockOf(q.id) === BLOCK && q.type === "single");
const DRUGA_CELINA = questions.find((q) => blockOf(q.id) !== null && blockOf(q.id) !== BLOCK);

const problems: string[] = [];
const ok = (msg: string) => console.log(`  ✓ ${msg}`);
const bad = (msg: string) => {
  problems.push(msg);
  console.log(`  ✗ ${msg}`);
};

type Res = { status: number; body: any };

async function call(path: string, init: RequestInit = {}, token?: string): Promise<Res> {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

async function login(username: string, password: string) {
  const res = await call("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  if (res.status !== 200) throw new Error(`Пријава ${username}: ${res.status} ${res.body?.message}`);
  return res.body.token as string;
}

async function main() {
  if (!ADMIN_PASSWORD) {
    throw new Error("ADMIN_INITIAL_PASSWORD није постављен у .env");
  }
  if (IZBOR?.type !== "single" || !DRUGA_CELINA) {
    throw new Error(`У целини ${BLOCK} нема задатка „обој кружић“ за проверу.`);
  }

  console.log(`Пробни пролаз против ${BASE}\n`);

  const health = await call("/healthz");
  if (health.status !== 200) throw new Error(`Сервер не одговара на ${BASE}/api/healthz`);

  // Непозната путања мора да врати 404, а не почетну страну са статусом 200 —
  // иначе би и ова провера изнад „пролазила“ звањем непостојеће руте.
  const unknown = await call("/ova-ruta-ne-postoji");
  if (unknown.status !== 404) {
    bad(`непозната /api путања враћа ${unknown.status}, а мора 404`);
  } else ok("непозната /api путања: 404");

  const adminToken = await login(ADMIN, ADMIN_PASSWORD);
  ok("админ пријава");

  // ── Пробни налог ─────────────────────────────────────────────────────────
  // Ако је остао од ранијег пролаза, брише се: лозинка му можда више није та.
  await db.delete(users).where(eq(users.username, NALOG));
  const napravljen = await call(
    "/admin/users",
    {
      method: "POST",
      body: JSON.stringify({ username: NALOG, password: PROBA_PASSWORD, fullName: "Проба Ученик", role: "student" }),
    },
    adminToken,
  );
  if (napravljen.status !== 200) throw new Error(`Пробни налог није направљен: ${napravljen.body?.message}`);
  const token = await login(NALOG, PROBA_PASSWORD);
  ok("налог ученика и пријава");

  // ── Вежбање ──────────────────────────────────────────────────────────────
  const katalog = await call("/catalog", {}, token);
  if (katalog.body?.blocks?.length !== BLOCKS.length) bad("каталог не враћа све целине");
  else ok(`каталог: ${BLOCKS.length} целина`);

  const zadaci = await call(`/questions?block=${BLOCK}`, {}, token);
  if (zadaci.status !== 200) bad(`GET /questions враћа ${zadaci.status}`);
  const pitanja = (Array.isArray(zadaci.body) ? zadaci.body : []) as { id: number; type: string }[];
  ok(`GET /questions: ${pitanja.length} задатака`);

  // Тачан одговор не сме да стигне пре него што ученик одговори. Гледа се
  // цело стабло, не само први ниво: код задатака из више делова тачан одговор
  // би стајао у самом делу (`parts[i].correctAnswer`).
  const leaked = new Set([
    "correctAnswer",
    "correctAnswers",
    "correctPairs",
    "correctTokens",
    "correctOrder",
    "correctCells",
    "correctParts",
    "correct",
    "accepted",
    "explanation",
    "acceptable",
  ]);
  const curi = (value: unknown, nadjeno = new Set<string>()): Set<string> => {
    if (Array.isArray(value)) value.forEach((v) => curi(v, nadjeno));
    else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        if (leaked.has(k)) nadjeno.add(k);
        curi(v, nadjeno);
      }
    }
    return nadjeno;
  };
  const uVezbanju = curi(pitanja);
  if (uVezbanju.size > 0) bad(`задатак носи поља ${[...uVezbanju].join(", ")} пре одговора`);
  else ok("тачни одговори не излазе пре предаје");

  // Провера једног одговора: тачан одговор из збирке мора да прође, промењен
  // не сме. „Обој кружић“ има један тачан кружић, па је сваки други сигурно нетачан.
  const tacan = String(IZBOR.correctAnswer);
  const netacan = String((IZBOR.correctAnswer + 1) % IZBOR.options.length);
  const cOk = await call(
    "/check",
    { method: "POST", body: JSON.stringify({ questionId: IZBOR.id, answer: tacan }) },
    token,
  );
  const cBad = await call(
    "/check",
    { method: "POST", body: JSON.stringify({ questionId: IZBOR.id, answer: netacan }) },
    token,
  );
  if (cOk.body?.correct !== true || cBad.body?.correct !== false) {
    bad(`POST /check не разликује тачан и нетачан одговор на задатак ${IZBOR.id}`);
  } else ok(`POST /check: задатак ${IZBOR.id}, тачан одговор признат, нетачан одбијен`);

  // Одговори из две целине у једној предаји морају бити одбијени — иначе би
  // ученик свој резултат уписао у целину коју није радио.
  const mixed = await call(
    "/attempts",
    {
      method: "POST",
      body: JSON.stringify({
        answers: [
          { questionId: IZBOR.id, answer: tacan },
          { questionId: DRUGA_CELINA.id, answer: "1" },
        ],
      }),
    },
    token,
  );
  if (mixed.status !== 400) bad(`предаја из две целине враћа ${mixed.status}, а мора 400`);
  else ok("предаја из две целине: 400");

  // Изабрани задатак се предаје тачно, још два празна — бодовање кроз цео ток
  // мора да донесе поен и да га припише баш том задатку.
  const izabrani = [IZBOR.id, ...pitanja.map((q) => q.id).filter((id) => id !== IZBOR.id).slice(0, 2)];
  const attempt = await call(
    "/attempts",
    {
      method: "POST",
      body: JSON.stringify({
        answers: izabrani.map((id) => ({
          questionId: id,
          answer: id === IZBOR.id ? tacan : "",
        })),
      }),
    },
    token,
  );
  if (attempt.status !== 200) bad(`POST /attempts: ${attempt.status} ${attempt.body?.message}`);
  else ok(`покушај уписан: ${attempt.body.score}/${attempt.body.total}`);

  const rIzbor = (attempt.body?.results ?? []).find((r: { id: number }) => r.id === IZBOR.id);
  if (!rIzbor?.correct) bad(`тачан одговор на задатак ${IZBOR.id} није бодован у покушају`);
  else ok("тачан одговор бодован и у покушају");

  // ── Провера да су подаци стварно стигли ──────────────────────────────────
  const attemptId = attempt.body?.id as number | undefined;
  if (attemptId) {
    const [red] = await db.select().from(quizAttempts).where(eq(quizAttempts.id, attemptId));
    if (!red) bad("покушај није у бази");
    else {
      if (red.block !== BLOCK) bad(`целина покушаја је „${red.block}“, а очекује се „${BLOCK}“`);
      else ok("сервер је уписао целину из броја задатка");
    }
  }

  // ── Цео тест ─────────────────────────────────────────────────────────────
  const lista = await call("/exams", {}, token);
  if (lista.body?.length !== exams.length) bad(`листа тестова враћа ${lista.body?.length}, а унето је ${exams.length}`);
  else ok(`листа тестова: ${exams.length}`);

  const test = await call(`/exams/${TEST.key}`, {}, token);
  const uTestu = curi(test.body);
  if (test.status !== 200 || uTestu.size > 0) bad(`тест ${TEST.key}: ${test.status}, цури ${[...uTestu].join(", ")}`);
  else ok("тест се отвара без тачних одговора");

  // Тест се може радити више пута, па се предаје два пута.
  for (const put of [1, 2]) {
    const predaja = await call(`/exams/${TEST.key}/attempts`, { method: "POST", body: JSON.stringify({ answers: [] }) }, token);
    if (predaja.status !== 200 || predaja.body?.pointsEarned !== 0 || predaja.body?.pointsTotal !== TEST.totalPoints)
      bad(`предаја теста ${put}. пут: ${predaja.status} ${predaja.body?.message ?? ""}`);
    else ok(`предаја теста ${put}. пут: 0 од ${TEST.totalPoints}`);
  }

  // ── Чишћење ──────────────────────────────────────────────────────────────
  await db.delete(users).where(eq(users.username, NALOG));
  ok("пробни налог обрисан");

  if (problems.length > 0) {
    console.error(`\nНађено ${problems.length} проблема.`);
    process.exitCode = 1;
    return;
  }
  console.log("\nПробни пролаз је прошао.");
}

main()
  .catch((err) => {
    console.error("\nПробни пролаз није успео:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
