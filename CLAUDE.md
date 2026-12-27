# CLAUDE.md

Uputstvo za rad na ovom repozitorijumu.

## Šta je ovo

Aplikacija za pripremu **završnog ispita iz matematike** (mala matura).
Sadržaj je prepisan iz *Zbirke zadataka iz matematike za završni ispit u
osnovnom obrazovanju i vaspitanju* (ZVKOV). Skenovi stoje u korenu repoa kao
`Matematika_osnovni_nivo.pdf`, `Matematika_srednji_nivo.pdf` i
`Matematika_napredni_nivo.pdf`; nisu u gitu — vidi `.gitignore`.

Struktura aplikacije prati strukturu zbirke:

```
Osnovni nivo  → zadaci 1–167
Srednji nivo  → zadaci 168–321
Napredni nivo → zadaci 322–450
  svaki nivo: 5 oblasti istim redom — brojevi · algebra · geometrija ·
  merenje · obrada podataka
Testovi sa završnog ispita → zaseban modul (exam_key ≠ NULL)
```

Celina za vežbanje je jedna oblast jednog nivoa (`osnovni-geometrija`…).
Izvodi se iz broja zadatka (`blockOf` u `src/data/types.ts`) i ne piše se na
zadatak. Granice su u `BLOCKS`.

Prioritet je tačnost podataka. Greška u prikazu je neprijatna; netačan tačan
odgovor uči učenika pogrešno pred ispit koji polaže jednom.

## Odakle dolaze tačni odgovori

**Isključivo iz odeljka РЕЗУЛТАТИ na kraju svakog nivoa, nikad iz kružića i
upisa rukom u samom zadatku.** Primerci su delimično popunjeni olovkom.

Skenovi su fotografisani telefonom: neke strane nedostaju, neke su mutne. Kad
je rešenje mutno, odgovor se još i **izračunava iz zadatka** i unosi se samo
kad se račun i oblik rešenja slažu. Kad je mutan sam zadatak, unosi se samo ako
rešenje potvrđuje svaki broj u zahtevu. Inače zadatak ide u `NOT_TRANSCRIBED`
(`src/data/questions/index.ts`) sa razlogom — ne izmišlja se.

Svako takvo prilagođavanje stoji u komentaru iznad zadatka.

Stanje prepisivanja se vidi iz `verify:scoring` — ispisuje broj zadataka po
celini i tipu, listu neunetih sa razlogom, i obara proveru ako neki broj
nedostaje bez razloga.

**Testovi sa završnog ispita** (PDF-ovi u korenu): tačni odgovori i bodovanje
isključivo iz „Упутства за прегледање“. Na svakoj strani testa piše da se ne
sme javno objavljivati bez saglasnosti Zavoda — **ako su testovi u repou, repo
mora biti privatan.**

## Verzija sa studijom

Ovo je verzija **bez istraživačkog dela**. Verzija sa njim (strana „Студија“,
kontrolna i eksperimentalna grupa, T0/T30/T90, izvoz) sačuvana je 2026-12-27 u
`C:\masaze\Matematika_mala_matura_sa_studijom`, bez veze sa GitHub-om. Tabele i
kolone studije u postojećoj bazi nisu brisane, samo ih ovaj kod ne koristi. Zato
migracija `0002` ovde ne postoji.

## Komande

```bash
pnpm install
pnpm run typecheck
pnpm run build          # traži PORT i BASE_PATH u okruženju
```

Iz `artifacts/api-server`, ili sa `pnpm --filter @workspace/api-server run <x>`:

| Komanda | Šta radi |
|---|---|
| `verify:scoring` | proverava sve zadatke: strukturu, bodovanje, svaki prihvatljiv oblik odgovora i da tačan odgovor ne curi ka klijentu |
| `verify:exams` | isto za testove sa prethodnih završnih ispita + zbir poena |
| `verify:tekst` | da nijedan tekst u kodu ne meša ćirilicu i latinicu |
| `probni-prolaz` | ceo tok kroz pokrenut server, kao pravi učenik; briše za sobom |
| `migrate` | primenjuje SQL migracije iz `lib/db/migrations/` |
| `seed` | prvi admin nalog (`ADMIN_INITIAL_PASSWORD`) |
| `reset-password <korisnik>` | promena lozinke (`NEW_PASSWORD`); bez argumenta lista naloge |
| `backup` | sve tabele u lokalni folder |

Pre commit-a uvek:

```bash
pnpm run typecheck
pnpm --filter @workspace/api-server run verify:scoring
pnpm --filter @workspace/api-server run verify:exams
pnpm --filter @workspace/api-server run verify:tekst
```

Skripte čitaju `.env` iz korena repoa (`src/lib/load-env.ts`). **Sam server ne
čita `.env`** — lokalno se pokreće sa `node --env-file=.env`, kao u
`.claude/launch.json` (port 5090).

`DATABASE_SCHEMA` (opciono) stavlja tabele u posebnu šemu, kad aplikacija deli
Supabase projekat sa drugom (besplatan plan daje samo dva projekta). Tabele u
`lib/db/src/schema` nose puno ime šeme, a `migrate` tada radi u jednoj
transakciji sa `SET LOCAL search_path`. Bez promenljive sve je u `public`.

## Struktura

```
artifacts/api-server/     Express 5, Drizzle, HMAC-SHA256 tokeni
  src/data/types.ts         model zadatka, nivoi, oblasti, BLOCKS
  src/data/questions/       zadaci, jedan fajl po nivou i oblasti
                            (osnovni-brojevi.ts … napredni-podaci.ts)
  src/data/exams/           testovi sa završnog ispita
  src/lib/scoring.ts        bodovanje vežbanja + sanitizacija + poređenje upisa
  src/lib/exam-scoring.ts   bodovanje ispita (delimični poeni)
  src/lib/work-photo.ts     postupak sa slike: prepis, obrazloženje, predlog bodova
  src/routes/               auth, quiz, exams, work-photo, admin, health
  scripts/                  verify:*, migrate, seed, backup, probni-prolaz
artifacts/matematika-kviz/ React 19 + Vite + wouter + Tailwind v4 + KaTeX
  src/components/QuestionView.tsx   prikaz svih tipova zadataka i formula
  public/images/            prilozi (isečci iz skena i SVG crteži)
lib/db/                   Drizzle šema + SQL migracije + Supabase CA
docs/DEPLOY.md            Supabase + Render, korak po korak
```

## Model zadatka

`single`, `multi`, `fill`, `match`, `order`, `tf`, `grid`, `pick`, `open`,
`parts`. Matematika najviše koristi `fill`, `single`, `multi`, `tf`, `grid` i
`parts`.

- **Formula** stoji između dva `$` i klijent je crta KaTeX-om:
  `"Реши једначину $2x + 3 = 7$."`. Promenljive i jedinice u formuli su
  latinične kao u knjizi; `verify:scoring` proverava pisma samo van formule.
  Znak dolar se u tekstu zato ne piše kao „$“ nego rečju.
- **`fill`** polje ima `label` (tekst pre), opciono `suffix` (tekst posle, npr.
  „динара.“) i `accepted` — sve prihvatljive oblike; prvi se prikazuje kao
  tačan. Posle provere server šalje i ocenu svakog polja (`fieldMarks`:
  tačno/netačno/prazno, i za polja u delovima), a klijent je samo prikazuje
  kružićem pored polja. Bod ostaje sve-ili-ništa; `verify:scoring` proverava da
  se ocene slažu sa bodom.
- **`parts`** deo može biti `choice`, `grid` ili `fill` — „а) обој кружић,
  б) упиши број“ je najčešći oblik u matematici.
- **`open`** (obrazloži) se ne boduje; učenik se sam oceni prema modelu.
- **`showWork`** = „Прикажи поступак“ (51 zadatak srednjeg i 92 naprednog
  nivoa, zadaci 17–20 u testovima; spisak je iz skena zbirke, jer fraza nije u
  tekstu zadatka). Server boduje rezultat; klijent daje polje za postupak,
  posle provere prikazuje primer ispravnog postupka po koracima (`explanation`,
  redovi razdvojeni `\n`; u testovima zvanični primer iz uputstva) i traži
  samoprocenu. Na ispitu bod nosi samo rezultat uz ispravan postupak.
- **`halfPointAllowsWrong`** — pola boda i uz jednu pogrešnu stavku, samo gde
  uputstvo tako kaže (2021/16). Pola boda koje uputstvo daje za deo postupka
  (npr. 2025/19, 2024/20, 2023/20, 2021/19) aplikacija ne dodeljuje.
- **`grid`** su sve tabele „обој кружић у одговарајућем пољу“, i one u kojima u
  redu nema ničega (kolona koja nema par).
- Zadaci crtanja (konstrukcija, dovrši dijagram) se ne unose, ili se unosi
  samo deo koji se boduje upisom — razlog u komentaru.

### Poređenje upisanog odgovora (`fieldAccepted`)

Isti broj u drugom zapisu je isti odgovor: decimalni zarez i tačka,
razmak u hiljadama („35 035“ = „35035“), „x = 5“ uz polje „$x =$“. Sređen
polinom se poredi po monomima, bez obzira na redosled („-8xy^3“ = „-8y³x“), ali
nesređen oblik se ne priznaje. „pi“ = π, „sqrt“ = √, „>=“ = ≥. Ćirilična slova
koja izgledaju kao latinična (а, е, о, р, с, у, х, к) se u izrazu izjednačavaju,
ali reč otkucana latinicom ne prolazi kao ćirilična. **Razlomak nije broj**:
„3/4“ i „0,75“ se priznaju samo ako su oba u `accepted`.

## Pravila koja se ne krše

**Tačni odgovori ne izlaze sa servera pre nego što učenik odgovori.**
`sanitizeQuestion` gradi odgovor polje po polje (nikad `{...q}`), i za svaki
deo zadatka (`sanitizePart`). `verify:scoring` traži zabranjena polja u celom
stablu. Kad dodaješ polje sa tačnim odgovorom, dopuni `FORBIDDEN_KEYS`.

**Svaka ruta koja vraća tačan odgovor mora imati istu proveru prava**
(`POST /check` kao `/questions` i `/attempts`).

**Server je jedini koji boduje.** Klijent ne računa tačnost ni za prikaz.

**Celina se čita iz zbirke, ne iz tela zahteva.**

**Vežbanje i ispit se ne mešaju** (`exam_key` NULL = vežbanje).

**Test se boduje tačno po uputstvu za pregledanje** — 1 bod, 0,5 samo gde
uputstvo kaže (`halfPoint`).

**Migracije su idempotentne** (`IF NOT EXISTS`). `0003_supabase_rls.sql`
uključuje RLS i oduzima prava ulogama `anon`/`authenticated` — bez toga
Supabase-ov javni REST API izlaže naloge učenika.

**Izmišljeni zadaci i testovi se ne unose.**

**Predlog bodova sa slike nije bod.** Ne upisuje se u pokušaj i ne menja
rezultat. Model prvo prepisuje sliku bez uvida u zadatak, pa tek onda ocenjuje
prepis; bodove iz ocene izvodi server (`suggestPoints`), a pola boda samo gde
uputstvo daje uslov (`halfPointWork`). Slika se ne čuva i ne ide u dnevnik.

**Samo besplatni servisi.** Google Gemini ne dolazi u obzir: njegovi uslovi
zabranjuju aplikacije za mlađe od 18 godina.

## Mobilni prikaz je obavezan

Učenici rešavaju na telefonu. Na 320px: nijedna površina za dodir ispod 44px,
bez horizontalnog skrolovanja, polja za unos 17px ili više (ispod toga iOS
zumira).

## Zamke na koje se već naletelo

- **Skenovi nemaju tekstualni sloj.** Strane se renderuju u sliku (PyMuPDF) i
  čitaju vizuelno; nejasno se seče uvećano.
- **Strane nedostaju ili su mutne** — osnovni 40–41 i 53; srednji 55, 57, 59,
  63, 65, 69, 73, 77, 79, 81, 84, 85, 89, 93; napredni 101, 103, 104 (okrenuta),
  107, 115, 126–128. Spisak po zadatku je u `NOT_TRANSCRIBED`.
- **Isečci iz skena nose olovku učenika.** Gde prag „samo štampa“ ne pomaže,
  crtež je nacrtan ponovo kao SVG (`zadatak-237.svg` …).
- **Kod 398 zbirka uz liniju piše „cm²“**, a slika i rešenje su u metrima.
- **Lokalni build iz Git Basha traži `MSYS_NO_PATHCONV=1`**; iz PowerShella ne.
- **pnpm-workspace mora da sadrži `win32-x64`**, inače se lokalno ništa ne
  pokreće.
- **CSS pravilo van `@layer` pobeđuje svaku Tailwind klasu** — pravila za
  elemente idu u `@layer base`.

## Konvencije

- **Sav tekst u aplikaciji je srpski, ćirilica**, osim onoga što je latinično
  i u knjizi: promenljive, mere (cm, kg, m²), oznake polja (A1, D4).
- **Komentari objašnjavaju *zašto*, ne *šta*.**
- Imena promenljivih i baze su engleska/latinična.
- Poruke commit-a: prvi red šta, telo zašto — na srpskom.

## Šta ne dirati bez razloga

- Brojeve zadataka i granice celina (`BLOCKS`) — upisani su u pokušaje.
- `SESSION_SECRET` — promena odjavljuje sve korisnike.
- Ništa što menja bodovanje pošto učenici počnu da rade.
