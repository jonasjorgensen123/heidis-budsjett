// Varsel på e-post når noen logger inn på Heidis budsjett.
// Kjører som Google Apps Script på kontoen som eier Firebase-prosjektet, hvert 5. minutt.
// Leser bare tidspunktet for siste innlogging per konto, aldri budsjettdata.
// Oppsett: kjør installer() én gang og godkjenn tilgangen.
const PROSJEKT = 'heidis-budsjett';
const BACKUP_UID = 'EOCpvLBu7uW0fqtU8qocRe3UtYC3';
const BACKUP_UKEDAG = 7; // søndag: den ukentlige backupen skal ikke gi varsel

function installer() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'sjekkInnlogginger').forEach((t) => ScriptApp.deleteTrigger(t));
  sjekkInnlogginger(); // første kjøring husker bare hvordan det er nå
  ScriptApp.newTrigger('sjekkInnlogginger').timeBased().everyMinutes(5).create();
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Heidis budsjett: innloggingsvarsel er på',
    'Du får en e-post som denne hver gang noen logger inn på Heidis budsjett.');
}

function hentKontoer() {
  const svar = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/projects/' + PROSJEKT + '/accounts:query', {
    method: 'post', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROSJEKT },
    payload: JSON.stringify({ returnUserInfo: true, limit: 500 }),
  });
  return JSON.parse(svar.getContentText()).userInfo || [];
}

function sjekkInnlogginger() {
  const laas = LockService.getScriptLock();
  if (!laas.tryLock(1000)) return;
  try {
    const lager = PropertiesService.getScriptProperties();
    const lagret = lager.getProperty('sett');
    const kontoer = hentKontoer();
    const sett = {};
    for (const k of kontoer) sett[k.localId] = Number(k.lastLoginAt || 0);
    if (lagret) {
      const meldinger = finnNye(kontoer, JSON.parse(lagret));
      if (meldinger.length) send(meldinger);
    }
    // Lagres etter sending, så et varsel prøves på nytt hvis e-posten feiler
    lager.setProperty('sett', JSON.stringify(sett));
  } finally { laas.releaseLock(); }
}

function finnNye(kontoer, forrige) {
  const ut = [];
  for (const k of kontoer) {
    const naa = Number(k.lastLoginAt || 0);
    const kjent = k.localId in forrige;
    if (kjent && naa <= forrige[k.localId]) continue;
    const backup = k.localId === BACKUP_UID;
    if (kjent && backup && Utilities.formatDate(new Date(naa), 'Europe/Oslo', 'u') === String(BACKUP_UKEDAG)) continue;
    const hvem = backup ? 'backup-kontoen' : (k.email || 'ukjent konto');
    const tid = naa ? Utilities.formatDate(new Date(naa), 'Europe/Oslo', 'dd.MM.yyyy HH:mm') : 'ikke logget inn ennå';
    ut.push((kjent ? 'Innlogging: ' : 'NY KONTO: ') + hvem + ', ' + tid);
  }
  return ut;
}

function send(meldinger) {
  const nyKonto = meldinger.some((m) => m.startsWith('NY KONTO'));
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
    nyKonto ? 'Heidis budsjett: ny konto oppdaget' : 'Heidis budsjett: noen logget inn',
    meldinger.join('\n') + '\n\nVar det Heidi, trenger du ikke gjøre noe.\n'
    + 'Hvis ikke: bytt passordet med «Glemt passord» på innloggingssiden, og sjekk kontoene her:\n'
    + 'https://console.firebase.google.com/project/' + PROSJEKT + '/authentication/users');
}
