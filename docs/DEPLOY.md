# Objava: GitHub + Supabase + Render, sve besplatno

Posle ovoga aplikacija radi na adresi oblika
`https://matematika-mala-matura.onrender.com`, a učenici joj pristupaju sa
telefona, uz nalog koji im napravi admin. Ne plaća se ništa. Ceo postupak traje
oko pola sata.

Redosled je bitan: GitHub, pa baza (Supabase), pa aplikacija (Render), pa prvi
admin nalog.

Aplikacija je na Renderu **jedan** Web Service: isti Node proces služi i API i
stranicu (`artifacts/matematika-kviz/dist/public`). Ne prave se posebni servisi
za front i bek.

---

## Šta je besplatno i gde su granice

| Servis | Plan | Granica koja može da zasmeta |
|---|---|---|
| GitHub | Free | nema; privatni repo je besplatan |
| Supabase | Free | **2 aktivna besplatna projekta po nalogu**, zbir za sve organizacije. Projekat se pauzira posle 7 dana bez aktivnosti. Baza do 500 MB. |
| Render | Free | **750 sati mesečno za sve besplatne servise u radnom prostoru zajedno.** Servis zaspi posle 15 minuta bez posete, a prvo buđenje traje oko minut. |

Da sve ostane besplatno:

- **Na Render ne unosi platnu karticu.** Bez kartice Render ništa ne može da
  naplati. Kad se potroše besplatni sati, servisi samo stanu do prvog u
  sledećem mesecu.
- Na Renderu uvek biraj instancu **Free**. **Ne pravi Render Postgres:**
  besplatna baza se briše 30 dana posle pravljenja, uz još 14 dana za prelazak
  na plaćeni plan.
- Na Supabase-u ostani na planu **Free** i ne uključuj dodatke (IPv4, Compute).
  Free projekat se ne naplaćuje. Kad pređe granicu, Supabase ga ograniči, ali
  ne šalje račun.

Besplatni sati na Renderu se troše samo dok servis radi, a uspavan servis ih ne
troši. Ako imaš više besplatnih aplikacija i sve se mnogo koriste, zbir može da
pređe 750 sati. Stanje se vidi na Render → **Billing** → *Free instance hours*.

---

## Pre početka

Treba ti:

- nalog na GitHub-u (`itedustore5-ui`) i GitHub Desktop, koji je već na ovom računaru,
- nalog na [supabase.com](https://supabase.com),
- nalog na [render.com](https://render.com), najlakše preko **Sign in with GitHub**,
- PowerShell. Komande ispod su pisane za njega.

Napravi tajni ključ za prijave (`SESSION_SECRET`) i sačuvaj ga za korak 3.
U PowerShell-u:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Ključ ne menjaj posle objave: promena odjavljuje sve korisnike.

---

## 1. GitHub: privatni repo

**Repo mora biti PRIVATAN.** U kodu stoje testovi sa završnog ispita
(`src/data/exams/zavrsni-*.ts`), a na svakoj strani testa piše da se ne sme
javno objavljivati bez saglasnosti Zavoda. PDF-ovi zbirke i testova ne idu u
git (`/*.pdf` je u `.gitignore`).

Kod je već pod gitom, sa prvim commit-om na grani `main`.

1. Otvori **GitHub Desktop** → **File** → **Add local repository…**
2. Izaberi folder `C:\masaze\Matematika_mala_matura` → **Add repository**.
3. Gore klikni **Publish repository**.
4. Name: `Matematika_mala_matura`. Ostavi **štikliranim „Keep this code
   private“** → **Publish repository**.
5. Na github.com otvori repo i proveri da pored imena piše **Private**, kao i da
   u spisku fajlova nema nijednog PDF-a.

Isto iz PowerShell-a, ako prvo napraviš prazan privatni repo na github.com
(**New** → *Private*, bez README-a):

```powershell
cd C:\masaze\Matematika_mala_matura
git remote add origin https://github.com/itedustore5-ui/Matematika_mala_matura.git
git push -u origin main
```

---

## 2. Supabase: baza

### 2.1 Novi projekat

1. Supabase → **New project**.
2. **Name:** `matematika-mala-matura`.
3. **Database Password:** klikni **Generate a password**, pa je **odmah sačuvaj**.
   Prikazuje se samo jednom.
4. **Region:** *Central EU (Frankfurt)*.
5. Plan **Free** → **Create new project**. Pravljenje traje minut-dva.

Ako Supabase javi da si iskoristio **2 besplatna projekta**, pređi na
[varijantu B](#varijanta-b-supabase-ne-da-novi-besplatni-projekat).

### 2.2 Adresa baze (connection string)

1. U projektu gore klikni **Connect**.
2. Izaberi **Session pooler**, ne *Direct connection* i ne *Transaction pooler*.
3. Kopiraj adresu. Izgleda ovako:

```
postgresql://postgres.abcdefghijklm:[YOUR-PASSWORD]@aws-0-eu-central-1.pooler.supabase.com:5432/postgres
```

4. `[YOUR-PASSWORD]` zameni lozinkom iz koraka 2.1, bez uglastih zagrada. Ako
   lozinka sadrži `@ : / ? # &`, ti znakovi se moraju zapisati kodom (`@` je
   `%40`). Generisana lozinka ih obično nema.

Zašto Session pooler: Direct connection na Free planu ide samo preko IPv6, a
Render ne garantuje IPv6, pa bi veza pucala na timeout. Session pooler radi
preko IPv4.

TLS se uključuje sam. Supabase-ov root sertifikat je u repou
(`lib/db/certs/supabase-prod-ca-2021.crt`), pa se ništa ne podešava.

### 2.3 Tabele

Tabele pravi sama Render gradnja (`migrate` na kraju Build komande u koraku 3).
Ručno se ništa ne radi. Migracije su idempotentne: svaki deploy ih pušta ponovo
i ništa ne kvari.

### Varijanta B: Supabase ne da novi besplatni projekat

Matematika može da stane u neki tvoj **postojeći** Supabase projekat, na primer
od Geografije, u sopstvenu šemu `matematika`:

- Za `DATABASE_URL` uzmi **Session pooler** adresu tog postojećeg projekta
  (korak 2.2, ali u tom projektu).
- Na Renderu dodaj još jednu promenljivu: `DATABASE_SCHEMA` = `matematika`
  (korak 3.3).
- Isto `DATABASE_SCHEMA` dodaješ i kad praviš admin nalog (korak 4).

Svaki upit nosi puno ime tabele (`matematika.quiz_users`), pa aplikacija ne
vidi i ne dira tabele druge aplikacije u šemi `public`. Provereno je na
lokalnoj bazi: ceo `probni-prolaz` je prošao u šemi `matematika`, a tabele u
`public` nisu ni pročitane ni menjane. Dve aplikacije tada dele 500 MB i zajedno
se pauziraju.

Druga mogućnost: u Supabase-u pauziraj projekat koji više ne koristiš. Pauzirani
projekti se ne računaju u ograničenje od 2.

---

## 3. Render: aplikacija

### 3.1 Novi Web Service

1. Render → **New** → **Web Service**.
2. Izaberi repo `Matematika_mala_matura`.
   - Ako ga nema na spisku: **Configure account** (GitHub) → dozvoli Renderu
     pristup i ovom repou → vrati se.

### 3.2 Podešavanja

| Polje | Vrednost |
|---|---|
| Name | `matematika-mala-matura` (od toga nastaje adresa) |
| Language | **Node** |
| Branch | `main` |
| Region | **Frankfurt (EU Central)**, blizu Supabase-a |
| Root Directory | *(prazno)* |
| Build Command | *(cela linija ispod)* |
| Start Command | `node --enable-source-maps artifacts/api-server/dist/index.mjs` |
| Instance Type | **Free** |

**Build Command**, kopirati celu, u jednom redu:

```
mkdir -p "$HOME/.bin" && corepack enable pnpm --install-directory "$HOME/.bin" && export PATH="$HOME/.bin:$PATH" COREPACK_ENABLE_DOWNLOAD_PROMPT=0 && pnpm install --frozen-lockfile && pnpm run build && pnpm --filter @workspace/api-server run migrate
```

Verzija Node-a se čita iz `.node-version` (24), a pnpm iz `packageManager`
(11.1.3).

> Zašto ne samo `corepack enable`: u Renderovoj slici za Node 24 je `/usr`
> read-only, pa `corepack enable` pada na `EROFS: read-only file system`. Veza
> se zato pravi u `$HOME/.bin`, koji se stavlja ispred `/usr/bin`. Tako je
> objavljena i aplikacija Elektrotehničari_27.
>
> Zašto `enable pnpm`, a ne samo `enable`: bez imena corepack pravi i veze za
> `yarn`. Render čuva `$HOME/.bin` između gradnji, pa kad pređe na noviji Node,
> stare veze pokazuju na obrisanu fasciklu. Vezu za pnpm corepack tada sam
> zameni, a na vezi za yarn gradnja padne.

### 3.3 Environment Variables

Na istoj strani, u delu **Environment Variables** → *Add Environment Variable*:

| Ključ | Vrednost |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `10000` |
| `BASE_PATH` | `/` |
| `DATABASE_URL` | Session pooler adresa iz koraka 2.2, sa lozinkom |
| `SESSION_SECRET` | ključ iz dela „Pre početka“ |
| `DATABASE_SCHEMA` | `matematika`, **samo u varijanti B** |

- `PORT` i `BASE_PATH` trebaju već **pri gradnji**: `vite.config.ts` bez njih
  baca grešku.
- Bez `NODE_ENV=production` server ne servira stranicu, nego radi samo `/api`.
- `ADMIN_INITIAL_PASSWORD` **ne** ide na Render. Admin se pravi sa tvog
  računara (korak 4).

### 3.4 Health check i pokretanje

1. **Advanced** → **Health Check Path**: `/api/healthz`
2. **Create Web Service**.
3. Prva gradnja traje 3–6 minuta. U **Logs** na kraju treba da piše
   `Све миграције су примењене.`, a posle toga da je servis *Live*.
4. Otvori `https://matematika-mala-matura.onrender.com/api/healthz`. Mora
   pisati `{"status":"ok"}`.

---

## 4. Prvi admin nalog

Render Free nema shell, pa se admin pravi sa tvog računara, protiv iste baze.
Otvori **novi** PowerShell prozor:

```powershell
cd C:\masaze\Matematika_mala_matura
$env:DATABASE_URL = Read-Host "Nalepi Session pooler adresu sa lozinkom"
$env:ADMIN_INITIAL_PASSWORD = Read-Host "Nova lozinka za admin, bar 12 znakova"
pnpm --filter @workspace/api-server run seed
```

Samo u varijanti B, pre poslednje linije, dodaj:

```powershell
$env:DATABASE_SCHEMA = "matematika"
```

Mora pisati `Направљен администраторски налог „admin“.` Zatvori prozor, i
adresa i lozinka nestaju sa njim.

- Unos preko `Read-Host` je namerno takav. Lozinka ne ostaje u istoriji
  PowerShell-a. Ako se nešto preskoči, skripta stane, umesto da uzme podatke
  lokalne probne baze iz `.env`.
- Skripta pravi nalog `admin` samo ako ne postoji. Ponovno pokretanje ne menja
  lozinku.

Promena admin lozinke kasnije, isto u novom prozoru:

```powershell
cd C:\masaze\Matematika_mala_matura
$env:DATABASE_URL = Read-Host "Session pooler adresa"
$env:NEW_PASSWORD = Read-Host "Nova lozinka, bar 8 znakova"
pnpm --filter @workspace/api-server run reset-password admin
```

Bez imena naloga na kraju, `reset-password` samo ispiše sve naloge. To pomaže
kad prijava ne prolazi.

---

## 5. Provera i učenici

1. Otvori `https://matematika-mala-matura.onrender.com` i prijavi se kao `admin`.
2. **Админ** → napravi probni nalog učenika → odjavi se → prijavi se njime na
   telefonu → reši nekoliko zadataka i jedan test.
3. Ako sve radi, obriši probni nalog i napravi naloge učenicima.

Adresu daješ učenicima. Bez naloga se ne vidi ništa, pa ni testovi.

---

## 6. Posle objave

- **Izmene u kodu:** commit, pa *Push origin* u GitHub Desktop-u. Render sam
  gradi i objavljuje novu verziju.
- **Posle raspusta:** ako je Supabase pauzirao projekat (7 dana bez
  aktivnosti), prijava javlja grešku. Supabase → projekat → **Restore project**,
  pa sačekaj nekoliko minuta. Podaci ostaju, ali projekat ne ostavljaj
  pauziran mesecima.
- **Prva poseta posle pauze** traje oko minut, dok se Render servis ne probudi.
  To je normalno na Free planu.

---

## 7. Slikanje postupka (opciono, besplatno)

Kod zadataka „Прикажи поступак“ učenik posle provere može da slika papir.
Servis Groq pročita rad, obrazloži ga i **predloži** bodove. Predlog ne menja
rezultat. Bez ključa se dugme ne prikazuje, a sve ostalo radi kao i pre.

1. Na <https://console.groq.com> napravi nalog (vlasnik mora biti punoletan).
   **Ne unosi platnu karticu i ne prelazi na Developer plan:** na besplatnom
   planu nema šta da se naplati. Kad se potroši kvota, učenik dobije poruku da
   pokuša kasnije.
2. **Settings → Data Controls** → uključi **Zero Data Retention**. Groq tada ne
   zadržava ni slike ni tekst.
3. **API Keys → Create API Key**. Ključ se prikazuje samo jednom.
4. Render → servis → **Environment** → dodaj `GROQ_API_KEY` sa tim ključem →
   **Save**. Render sam pokrene novu verziju.
5. Prijavi se kao admin i isprobaj na nekoliko svojih, rukom pisanih rešenja,
   ispravnih i pogrešnih, pre nego što javiš učenicima.

| Promenljiva | Kad treba |
|---|---|
| `GROQ_API_KEY` | uključuje slikanje |
| `GROQ_MODEL` | samo ako Groq ugasi model (podrazumevano `qwen/qwen3.8-27b`) |

**Koliko slika dnevno.** Groq za ovaj model objavljuje 100 zahteva i 200 000
tokena dnevno, a jedna slika troši dva zahteva i oko 6 000 tokena. To je oko 30
slika dnevno **za celu aplikaciju**, najviše jedna do dve u minutu. Tačan broj
za tvoj nalog piše na <https://console.groq.com/settings/limits>. Zato jedan
učenik ima najviše 5 slika dnevno (`DAILY_LIMIT` u `src/routes/work-photo.ts`).

**Učenici su maloletni.** Slike idu na server u SAD. Groq to dozvoljava, ali
odgovornost za saglasnost i zaštitu podataka prebacuje na onoga ko vodi
aplikaciju. Pre uključivanja obavesti roditelje i pribavi saglasnost. Aplikacija
sliku ne čuva, briše iz nje mesto snimanja i upozorava učenika da na papiru ne
bude ime.

Zašto ne Google Gemini: njegovi uslovi zabranjuju aplikacije kojima pristupaju
mlađi od 18 godina, a na besplatnom planu slike koristi za svoje proizvode.

---

## 8. Ako nešto ne radi

| Simptom | Uzrok |
|---|---|
| Build pada na `pnpm: not found` ili `EROFS` | Build komanda nije prepisana cela, u jednom redu |
| Build pada na `ENOENT … realpath '/opt/render/.bin/yarn'` | u Build komandi fali `pnpm` posle `corepack enable`. Prepiši je ponovo iz koraka 3.2 |
| `ERR_PNPM_OUTDATED_LOCKFILE` | `pnpm-lock.yaml` nije commit-ovan posle izmene nekog `package.json` |
| Build pada na `PORT environment variable is required` | nisu postavljeni `PORT` i `BASE_PATH` |
| `/api/healthz` radi, ali prijava vraća 500 | `DATABASE_URL`: pogrešna lozinka, neenkodovan specijalni znak, ili Direct umesto Session pooler. Ili je Supabase pauzirao projekat. |
| Veza ka bazi ide u timeout | Direct connection (IPv6): pređi na Session pooler |
| `self-signed certificate in certificate chain` | fali `lib/db/certs/` u repou. Alternativa: promenljiva `DATABASE_CA_CERT` sa sadržajem sertifikata iz Supabase → Database → SSL |
| `DATABASE_SCHEMA сме да садржи само…` | u varijanti B ime šeme sme imati samo mala latinična slova, cifre i `_` |
| Bela stranica, a `/api` radi | nema `NODE_ENV=production`, ili start komanda nije iz korena repoa |
| Prijava vraća 401 | nalog ne postoji ili lozinka ne odgovara. `reset-password` bez argumenta ispisuje naloge |
| Nema dugmeta „Сликај поступак“ | nije postavljen `GROQ_API_KEY`, ili zadatak nema „Прикажи поступак“ |
| „Преглед слике тренутно не ради“ | pogrešan ključ ili ugašen model. Razlog piše u Render → **Logs** (`Pregled postupka`) |
| Svi servisi na Renderu stali do kraja meseca | potrošeno 750 besplatnih sati u radnom prostoru |

Provera da je RLS uključen, u Supabase → **SQL Editor**:

```sql
SELECT schemaname, tablename, rowsecurity FROM pg_tables
WHERE schemaname IN ('public', 'matematika') ORDER BY schemaname, tablename;
```

Tabele aplikacije (`quiz_users`, `quiz_attempts`) moraju imati
`rowsecurity = true`. Bez toga bi svako sa javnim Supabase ključem mogao kroz
REST API da čita naloge i odgovore učenika.

Ako je baza napravljena pre izbacivanja studije, u spisku su i `attempt_items`
i `study_settings`. Aplikacija ih više ne koristi, ali i kod njih mora pisati
`true`, jer u `attempt_items` stoje odgovori učenika.
