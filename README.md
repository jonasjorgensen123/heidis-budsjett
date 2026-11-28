# Heidis budsjett

Enkel budsjett- og regnskapsapp for Heidi, laget for å erstatte Excel-budsjettene (PersonligBudsjett v0.8) fra 2017 og utover.

- **Appen** er statiske filer på GitHub Pages (ingen byggesteg).
- **Data** ligger i Firebase (Firestore) bak innlogging, og synkes mellom PC og mobil. Ingen budsjettdata ligger i dette repoet.
- **Innlogging**: én bruker (e-post + passord). Man forblir innlogget til man trykker «Logg ut».
- **Backup**: hver natt kl. 03 til mappen «Heidis budsjett backup» på skrivebordet til JS Claude (se `backup/`), og manuelt fra Innstillinger.

## Hva er med fra Excel

| Excel-ark | I appen |
|---|---|
| Input | Posteringer (søk, filter, ny/endre/slett, kategoriforslag ut fra tekst) |
| Regnskap | Regnskap: alle kategorier per måned, totalt og snitt, klikk for å se posteringene |
| Oversikt | Formue og lån: personalia, bolig, bil, bank, gjeld, inntekt før skatt |
| Lån | Formue og lån: lånekalkulator (2–3,5 × inntekt, egenkapital med/uten BSU, dokumentavgift) |
| Regnskap2 / Statistikk / Stats2 | Analyse: hvor går pengene, topp 10, 50/30/20, 60 %-løsningen, veldedighet, sparing, 10 års sparing |
| SIFO | Analyse: SIFO-sammenligning |
| Sparetips | Analyse: sparetips med mål |
| Heidis årsutgifter og budsjett.xlsx | Budsjett: poster per år/mnd, lønnsberegning, balanse, faktisk forbruk per post |

Små rettelser i forhold til Excel: refusjoner (INN på en utgiftskategori) trekkes fra, «Offentlig transport» telles ikke dobbelt i 50/30/20, «Lotto» telles ikke dobbelt i 60 %-modellen, sparetipset «Slutt med tipping» viste 0 når det ikke var krysset av, og billån tas med som gjeld.

## Oppsett

1. Lag Firebase-prosjekt, slå på Authentication (e-post/passord) og Firestore.
2. Lim inn web-konfigurasjonen i `js/firebase-config.js`.
3. Legg inn `firestore.rules` (bytt `BACKUP_UID` med UID-en til backup-kontoen).
4. Opprett Heidis bruker og en backup-bruker i Firebase Authentication, og slå av at nye kan registrere seg.
5. Logg inn i appen, og gjenopprett importfilen under Innstillinger.

Uten Firebase-konfigurasjon kjører appen i demo-modus (data kun i nettleseren).
