import type { Question } from "../types";
import { osnovniBrojevi } from "./osnovni-brojevi";
import { osnovniAlgebra } from "./osnovni-algebra";
import { osnovniGeometrija } from "./osnovni-geometrija";
import { osnovniMerenje } from "./osnovni-merenje";
import { osnovniPodaci } from "./osnovni-podaci";
import { srednjiBrojevi } from "./srednji-brojevi";
import { srednjiAlgebra } from "./srednji-algebra";
import { srednjiGeometrija } from "./srednji-geometrija";
import { srednjiMerenje } from "./srednji-merenje";
import { srednjiPodaci } from "./srednji-podaci";
import { naprednBrojevi } from "./napredni-brojevi";
import { naprednAlgebra } from "./napredni-algebra";
import { naprednGeometrija } from "./napredni-geometrija";
import { naprednMerenje } from "./napredni-merenje";
import { naprednPodaci } from "./napredni-podaci";

// Редослед прати збирку: нивои, па у сваком области истим редом као у књизи.
export const questions: Question[] = [
  ...osnovniBrojevi,
  ...osnovniAlgebra,
  ...osnovniGeometrija,
  ...osnovniMerenje,
  ...osnovniPodaci,
  ...srednjiBrojevi,
  ...srednjiAlgebra,
  ...srednjiGeometrija,
  ...srednjiMerenje,
  ...srednjiPodaci,
  ...naprednBrojevi,
  ...naprednAlgebra,
  ...naprednGeometrija,
  ...naprednMerenje,
  ...naprednPodaci,
];

const range = (from: number, to: number, reason: string) =>
  Object.fromEntries([...Array(to - from + 1)].map((_, i) => [from + i, reason]));

const BLURRED = "страна скена је замућена — текст се не чита поуздано";
const DRAWING = "задатак цртања — у апликацији се не ради";

/**
 * Задаци који су у збирци, а нису унети, са разлогом. Скенови су фотографисани
 * телефоном: неке стране недостају, а неке су толико мутне да се текст не може
 * поуздано прочитати. Задатак се не реконструише из решења кад решење не
 * потврђује сваки број у захтеву — погрешно прочитан број учи погрешно исто
 * колико и погрешан кључ. Кад стигне бољи снимак тих страна, задатак се унесе
 * и избрише одавде.
 */
export const NOT_TRANSCRIBED: Record<number, string> = {
  // Основни ниво
  ...range(24, 26, "страна 13 скена је замућена — текст се не чита"),
  63: "страна 23 — израз у задатку је замућен",
  81: "задатак цртања (дуж, полуправа и права) — у апликацији се не ради, а страна 27 је и замућена",
  ...range(132, 138, "стране 40–41 недостају у скену"),
  146: "задатак се решава означавањем седишта на слици авиона — у апликацији се не ради",
  ...range(166, 167, "страна 53 недостаје у скену"),

  // Средњи ниво
  ...range(171, 176, `${BLURRED} (стр. 55)`),
  ...range(182, 186, `${BLURRED} (стр. 57)`),
  ...range(191, 193, `${BLURRED} (стр. 59)`),
  202: `${BLURRED} (стр. 63)`,
  204: `${BLURRED} (стр. 63)`,
  ...range(211, 213, `${BLURRED} (стр. 65)`),
  228: `${BLURRED} (стр. 69)`,
  230: `${BLURRED} (стр. 69)`,
  246: `${BLURRED} (стр. 73)`,
  ...range(264, 266, `${BLURRED} (стр. 77)`),
  ...range(273, 276, `${BLURRED} (стр. 79)`),
  278: `${DRAWING} (оса симетрије)`,
  280: `${BLURRED} (стр. 81)`,
  283: `${BLURRED} (стр. 81)`,
  ...range(291, 292, `${BLURRED} (стр. 84)`),
  294: `${BLURRED} (стр. 85)`,
  ...range(305, 307, `${BLURRED} (стр. 89)`),
  ...range(314, 317, `${BLURRED} (стр. 93)`),

  // Напредни ниво
  351: `${BLURRED} (стр. 101 — изложиоци у изразу)`,
  ...range(363, 365, `${BLURRED} (стр. 103)`),
  367: "страна 104 је снимљена наопако и замућено — формула у задатку се не чита",
  ...range(377, 380, `${BLURRED} (стр. 107)`),
  ...range(411, 414, `${BLURRED} (стр. 115)`),
  ...range(445, 446, `${BLURRED} (стр. 126)`),
  ...range(447, 448, `${BLURRED} (стр. 127)`),
  449: `${BLURRED} (стр. 128)`,
};

const byId = new Map(questions.map((q) => [q.id, q]));

/**
 * Задатак се тражи по броју, никад по позицији у низу.
 * Позиција се мења при сваком допуњавању збирке, а број задатка је оно што је
 * уписано у већ сачуваним покушајима — тражење по позицији би им променило
 * значење уназад.
 */
export const questionById = (id: number): Question | undefined => byId.get(id);

export type { Question };
