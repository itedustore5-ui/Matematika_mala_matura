import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgSchema,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * Шема у бази. Без `DATABASE_SCHEMA` табеле су у `public`, као и до сада.
 *
 * Supabase бесплатно даје само два активна пројекта по налогу, па апликација
 * може да стане у постојећи пројекат друге апликације, у сопствену шему. Све
 * апликације за малу матуру имају исте називе табела, а пун назив
 * („matematika“.„quiz_users“) их раздваја. Пун назив стоји у сваком упиту, па
 * упит не зависи од `search_path` и не може да залута у туђе табеле.
 */
export const DB_SCHEMA = process.env.DATABASE_SCHEMA?.trim() || "public";

if (!/^[a-z_][a-z0-9_]{0,62}$/.test(DB_SCHEMA)) {
  throw new Error("DATABASE_SCHEMA сме да садржи само мала латинична слова, цифре и _, нпр. matematika.");
}

// drizzle не дозвољава pgSchema("public"), па подразумевани случај остаје pgTable.
const table = (DB_SCHEMA === "public" ? pgTable : pgSchema(DB_SCHEMA).table) as typeof pgTable;

export const users = table("quiz_users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  // Лозинка се чува само као хеш. Апликација за српски је чувала и читљиву
  // копију да би је наставник видео; ученици су малолетни, па овде тога нема
  // — наставник лозинку поставља изнова, не чита стару.
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  role: text("role").notNull().default("student"),
  active: boolean("active").notNull().default(true),
  neverExpires: boolean("never_expires").notNull().default(true),
  quizOnce: boolean("quiz_once").notNull().default(false),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const quizAttempts = table("quiz_attempts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),

  /**
   * NULL = вежбање из збирке. Кад стоји кључ теста, покушај је са завршног
   * испита из претходних година. Вежбање и испит се не мешају ни на једном
   * прегледу: бодовање им је различито (0/1 по задатку наспрам делимичних
   * поена), па је просек преко оба бесмислен.
   */
  examKey: text("exam_key"),

  /**
   * Целина збирке („osnovni-geometrija“…) — важи само за вежбање, за испит
   * остаје NULL. Уписује је сервер из броја задатка, никад из тела захтева.
   */
  block: text("block"),

  score: integer("score").notNull(),
  total: integer("total").notNull(),
  percentage: integer("percentage").notNull(),
  passed: boolean("passed").notNull(),

  /** Поени са испита; допуштају половине, па не могу бити integer. */
  pointsEarned: numeric("points_earned", { precision: 6, scale: 2 }),
  pointsTotal: numeric("points_total", { precision: 6, scale: 2 }),

  answers: jsonb("answers").notNull(),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type QuizAttempt = typeof quizAttempts.$inferSelect;
