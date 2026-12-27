import { useReducer, type ChangeEvent } from "react";
import { api, type WorkLineMark, type WorkPhotoResult } from "@/lib/api";

/**
 * Слика поступка са папира: сервер врати препис, образложење и предлог бодова.
 *
 * Предлог не мења резултат задатка. Зато испод њега и даље стоји сопствена
 * процена, а препис је видљив: ученик одмах види ако је нешто погрешно
 * прочитано, па зна колико предлогу да верује.
 */

type State = { busy?: boolean; error?: string; result?: WorkPhotoResult };

/** Ван компоненте из истог разлога као и белешке поступка: страна вежбања је мења. */
const states = new Map<string, State>();

/** Толико пиксела модел и користи; већа слика само дуже путује са телефона. */
const MAX_EDGE = 1600;

/**
 * Слика се црта у нову, усправну и мању. Тиме из ње нестају и подаци које
 * телефон уписује, пре свега место снимања.
 */
async function toJpeg(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Слика не може да се отвори. Пошаљи JPG или PNG.");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  // Провидан PNG би као JPEG испао црн.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1]!;
}

const MARK_CLASS: Record<WorkLineMark, string> = {
  ok: "border-emerald-500 bg-emerald-500",
  bad: "border-rose-500 bg-rose-500",
  skip: "border-muted-foreground/70",
};
const MARK_TEXT: Record<WorkLineMark, string> = { ok: "тачно", bad: "грешка", skip: "није оцењено" };

const decimal = (n: number) => String(n).replace(".", ",");

export function WorkPhoto({
  stateKey,
  questionId,
  examKey,
  answer,
}: {
  stateKey: string;
  questionId: number;
  examKey?: string;
  answer: string;
}) {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const { busy, error, result } = states.get(stateKey) ?? {};
  const update = (next: State) => {
    states.set(stateKey, next);
    rerender();
  };

  async function send(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Иста слика изабрана поново иначе не би покренула промену.
    event.target.value = "";
    if (!file) return;
    update({ busy: true });
    try {
      const image = await toJpeg(file);
      update({
        result: await api<WorkPhotoResult>("/work-photo", {
          method: "POST",
          body: JSON.stringify({ questionId, examKey, answer, image }),
        }),
      });
    } catch (err) {
      update({ error: (err as Error).message });
    }
  }

  return (
    <div className="space-y-3 border-t border-border/60 pt-3">
      <div>
        <p className="mb-1 text-sm font-medium text-muted-foreground">Преглед поступка са слике</p>
        <p className="mb-2 text-sm text-muted-foreground">
          Слика иде сервису вештачке интелигенције (Groq, САД), који је прочита и
          предложи бодове. Апликација је не чува. На папиру не сме да буде име.
        </p>
        <label
          className={`inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium focus-within:border-primary ${
            busy ? "opacity-60" : "cursor-pointer hover:border-primary/60"
          }`}
        >
          {busy ? "Читам и прегледам…" : result || error ? "Сликај поново" : "Сликај поступак"}
          <input type="file" accept="image/*" disabled={busy} onChange={send} className="sr-only" />
        </label>
      </div>

      <div aria-live="polite" className="space-y-3">
        {busy ? (
          <p className="text-sm text-muted-foreground">Може да потраје до минут.</p>
        ) : null}
        {error ? <p className="text-sm text-rose-400">{error}</p> : null}
        {result?.status === "retake" ? <p className="text-sm text-amber-400">{result.note}</p> : null}

        {result?.status === "reviewed" ? (
          <>
            <div>
              <p className="mb-1 text-sm font-medium text-muted-foreground">Овако је прочитан твој рад</p>
              <ol className="space-y-1">
                {result.lines.map((line, i) => (
                  <li key={i} className="flex items-baseline gap-2">
                    <span
                      aria-hidden
                      className={`relative top-px size-3 shrink-0 rounded-full border-2 ${MARK_CLASS[line.mark]}`}
                    />
                    <span className="min-w-0 break-words">
                      <span className="sr-only">{MARK_TEXT[line.mark]}: </span>
                      {line.text}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            {result.reason ? (
              <div>
                <p className="mb-1 text-sm font-medium text-muted-foreground">Образложење</p>
                <p className="whitespace-pre-line">{result.reason}</p>
              </div>
            ) : null}
            <div className="rounded-md border border-border/60 px-3 py-2">
              <p className="font-semibold">
                {result.points === null
                  ? "Предлог: не може поуздано да се одреди"
                  : `Предлог бодова: ${decimal(result.points)} од ${decimal(result.maxPoints)}`}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Ово је предлог рачунара и може да погреши, и у читању и у оцени. Не
                мења твој резултат. Ако имаш недоумицу, питај наставника.
              </p>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
