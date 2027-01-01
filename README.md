# Heidis budsjett

Enkel budsjett- og regnskapsapp for Heidi, laget for å erstatte Excel-budsjettene (PersonligBudsjett v0.8) fra 2017 og utover.

- **Appen** er statiske filer på GitHub Pages (ingen byggesteg).
- **Data** ligger i Firebase (Firestore) bak innlogging, og synkes mellom PC og mobil. Ingen budsjettdata ligger i dette repoet.
- **Innlogging**: én bruker (e-post + passord). Man forblir innlogget til man trykker «Logg ut».
- **Backup**: hver natt kl. 03 til mappen «Heidis budsjett backup» på skrivebordet til JS Claude (se `backup/`), og manuelt fra Innstillinger.
- **Innloggingsvarsel**: et Google Apps Script (se `varsel/`) sender e-post til eieren når noen logger inn eller det dukker opp en ny konto.

## Hva er med fra Excel

| Excel-ark | I appen |
|---|---|
| Input | Kvitteringer (søk, filter, ny/endre/slett, kategoriforslag ut fra tekst) |
| Regnskap | Regnskap: alle kategorier per måned, totalt og snitt, klikk for å se kvitteringene |
| Oversikt | Formue og lån: personalia, bolig, bil, bank, gjeld, inntekt før skatt |
| Lån | Formue og lån: lånekalkulator (2–3,5 × inntekt, egenkapital med/uten BSU, dokumentavgift) |
| Regnskap2 / Stats2 | Analyse: utvikling over år, hvor går pengene, topp 10, 50/30/20, 60 %-løsningen, sparing |
| Heidis årsutgifter og budsjett.xlsx | Budsjett: poster per år/mnd, lønnsberegning, balanse, faktisk forbruk per post |

Små rettelser i forhold til Excel: refusjoner (INN på en utgiftskategori) trekkes fra, «Offentlig transport» telles ikke dobbelt i 50/30/20, «Lotto» telles ikke dobbelt i 60 %-modellen og billån tas med som gjeld.

## Oppsett

1. Lag Firebase-prosjekt, slå på Authentication (e-post/passord) og Firestore.
2. Lim inn web-konfigurasjonen i `js/firebase-config.js`.
3. Legg inn `firestore.rules` (bytt `BACKUP_UID` med UID-en til backup-kontoen).
4. Opprett Heidis bruker og en backup-bruker i Firebase Authentication, og slå av at nye kan registrere seg.
5. Logg inn i appen, og gjenopprett importfilen under Innstillinger.

Uten Firebase-konfigurasjon kjører appen i demo-modus (data kun i nettleseren).

Arkene Sparetips, Statistikk, SIFO og Hjelp er bevisst utelatt (etter ønske).
