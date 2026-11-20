# Stanje prepisivanja zbirke

Zbirka iz matematike ima **450 zadataka** u tri nivoa. Uneto je **375**; ostali
su na listi `NOT_TRANSCRIBED` (`src/data/questions/index.ts`) sa razlogom.
Tačan broj po celinama i tipovima, i spisak neunetih, ispisuje:

```bash
pnpm --filter @workspace/api-server run verify:scoring
```

| Nivo | Zadaci | Strane zbirke | Rešenja | Uneto |
|---|---|---|---|---|
| Osnovni | 1–167 | 7–53 | 129–138 | 152 |
| Srednji | 168–321 | 54–94 | 139–146 | 112 |
| Napredni | 322–450 | 95–128 | 146–151 | 111 |

## Zašto neki zadaci nisu uneti

Skenovi su fotografisani telefonom. Zadatak se ne unosi kad:

1. **strana nedostaje** — osnovni 40–41 (132–138) i 53 (166–167);
2. **strana je mutna**, a rešenje ne potvrđuje svaki broj u zahtevu —
   pogrešno pročitan broj uči pogrešno isto koliko i pogrešan ključ;
3. **zadatak je crtanje** (konstrukcija, osa simetrije, označavanje na slici).

Kad stigne bolji snimak strane, zadatak se unese i izbriše iz
`NOT_TRANSCRIBED` — `verify:scoring` javlja ako je broj na oba mesta.

## Kako je zadatak prepisan

1. Tekst sa strane skena (renderovane u sliku, čitane vizuelno), doslovno,
   sa formulama u `$…$`.
2. **Tačan odgovor iz odeljka РЕЗУЛТАТИ**, nikad iz kružića i upisa olovkom u
   zadatku. Svaki odgovor je i izračunat; gde je strana rešenja mutna
   (osnovni 137, napredni 149), odgovor se unosi samo kad račun i oblik
   rešenja daju isto.
3. Objašnjenje je kratak postupak, ne samo rezultat.
4. Prilozi su isečeni iz skena (`public/images/zadatak-N.png`). Gde je na
   crtežu olovka učenika, crtež je ponovo nacrtan kao SVG po slici iz zbirke.

## Prilagođavanja

Svako je zapisano u komentaru iznad zadatka. Najčešća:

- **„Повежи линијом“** → tabela sa kružićima (`grid`); red ili kolona bez para
  ostaje prazna, kao u zbirci (npr. 40, 66, 153).
- **Zadatak sa delom crtanja** → unosi se deo koji se boduje upisom
  (85, 299, 441, 443).
- **Mutna strana, a rešenje donosi ceo sadržaj** (tvrdnje, tabelu) → unet iz
  rešenja (64, 66, 82, 214, 215, 281, 282, 293, 295, 296, 366).
- **Ponuđeni odgovor se ne čita** → zadatak postaje upis (268).
- **398**: zbirka uz liniju piše „cm²“, a mere i rešenje su u metrima.
