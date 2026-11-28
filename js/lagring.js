// Lagring: Firebase (innlogging + Firestore med synk mellom enheter), eller demo-modus i nettleseren.
import { firebaseConfig } from './firebase-config.js';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const demoModus = !firebaseConfig.apiKey;

let auth, db, fs, fa, uid, paaInn;
const lyttere = new Set();
let data = { aar: {}, oppsett: null };

function varsle() { for (const f of lyttere) f(data); }
export function paaEndring(f) { lyttere.add(f); return () => lyttere.delete(f); }

// ---------- Innlogging ----------
export async function start(onInnlogget, onUtlogget) {
  paaInn = onInnlogget;
  if (demoModus) {
    if (localStorage.getItem('hb-demo-innlogget')) { lastDemo(); onInnlogget({ email: 'demo' }); }
    else onUtlogget();
    return;
  }
  const [{ initializeApp }, authMod, fsMod] = await Promise.all([
    import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js'),
  ]);
  fa = authMod; fs = fsMod;
  const app = initializeApp(firebaseConfig);
  auth = fa.getAuth(app);
  await fa.setPersistence(auth, fa.browserLocalPersistence); // forblir innlogget til «Logg ut»
  db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  let stopp = null;
  fa.onAuthStateChanged(auth, (bruker) => {
    if (stopp) { stopp(); stopp = null; }
    if (!bruker) { data = { aar: {}, oppsett: null }; onUtlogget(); return; }
    uid = bruker.uid;
    let forste = true;
    const s1 = fs.onSnapshot(fs.collection(db, 'brukere', uid, 'aar'), (snap) => {
      const aar = {};
      snap.forEach((d) => { aar[d.id] = d.data(); });
      data = { ...data, aar };
      if (forste) { forste = false; onInnlogget(bruker); }
      varsle();
    }, (feil) => { console.error(feil); alert('Kunne ikke hente data: ' + feil.message); });
    const s2 = fs.onSnapshot(fs.doc(db, 'brukere', uid, 'meta', 'oppsett'), (d) => {
      data = { ...data, oppsett: d.exists() ? d.data() : null }; varsle();
    });
    stopp = () => { s1(); s2(); };
  });
}

export async function loggInn(epost, passord) {
  if (demoModus) { localStorage.setItem('hb-demo-innlogget', '1'); lastDemo(); paaInn({ email: epost }); return; }
  await fa.signInWithEmailAndPassword(auth, epost, passord);
}
export async function glemtPassord(epost) {
  if (demoModus) return;
  await fa.sendPasswordResetEmail(auth, epost);
}
export async function loggUt() {
  if (demoModus) { localStorage.removeItem('hb-demo-innlogget'); location.reload(); return; }
  await fa.signOut(auth);
}

// ---------- Data ----------
export const hent = () => data;

export async function lagreAar(aar, innhold) {
  data = { ...data, aar: { ...data.aar, [aar]: innhold } };
  if (demoModus) { lagreDemo(); varsle(); return; }
  varsle();
  await fs.setDoc(fs.doc(db, 'brukere', uid, 'aar', String(aar)), innhold);
}
export async function lagreOppsett(oppsett) {
  data = { ...data, oppsett };
  if (demoModus) { lagreDemo(); varsle(); return; }
  varsle();
  await fs.setDoc(fs.doc(db, 'brukere', uid, 'meta', 'oppsett'), oppsett);
}
/** Importer en hel backup-fil (alle år). Overskriver årene som finnes i filen. */
export async function importer(fil) {
  const aar = { ...data.aar, ...fil.aar };
  if (demoModus) { data = { ...data, aar, oppsett: fil.oppsett || data.oppsett }; lagreDemo(); varsle(); return; }
  for (const [a, innhold] of Object.entries(fil.aar)) {
    await fs.setDoc(fs.doc(db, 'brukere', uid, 'aar', String(a)), innhold);
  }
  if (fil.oppsett) await fs.setDoc(fs.doc(db, 'brukere', uid, 'meta', 'oppsett'), fil.oppsett);
}

function lastDemo() {
  try { data = JSON.parse(localStorage.getItem('hb-demo-data')) || { aar: {}, oppsett: null }; }
  catch { data = { aar: {}, oppsett: null }; }
}
function lagreDemo() {
  try { localStorage.setItem('hb-demo-data', JSON.stringify(data)); } catch (e) { console.warn(e); }
}
