// Finner kvitteringer som er ført dobbelt, eller som ser ut som de kan være det.

/** «AAP- Arbeidsavklaringspenger» og «aap arbeidsavklaringspenger» blir samme nøkkel */
export function kompakt(s) { return (s || '').toLowerCase().replace(/&/g, 'og').replace(/[^0-9a-zæøåäöéü]+/g, ''); }
/** Hvor like to tekster er, fra 0 til 1 */
export function likhet(a, b) {
  const m = a.length, n = b.length, L0 = Math.max(m, n);
  if (!L0 || Math.abs(m - n) > L0 * 0.15) return 0;
  let forrige = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const rad = [i];
    for (let j = 1; j <= n; j++) rad[j] = Math.min(forrige[j] + 1, rad[j - 1] + 1, forrige[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    forrige = rad;
  }
  return 1 - forrige[n] / L0;
}

const MAKS_DAGER = 3; // flere dager ville gitt varsel på faste ukentlige kjøp
const dager = (a, b) => Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 864e5);
const netto = (t) => Math.round(((+t.ut || 0) - (+t.inn || 0)) * 100); // i øre, med fortegn: utgift og inntekt er aldri like
const ord = (s) => String(s ?? '').split(/[\s,.!:;\-–/+]+/).map(kompakt).filter(Boolean);

/** Samme butikk, selv om den er skrevet litt forskjellig: «Kiwi» / «KIWI Moss», «Obs Slitu» / «Coop Obs» */
export function sammeNavn(a, b) {
  const ka = kompakt(String(a ?? '')), kb = kompakt(String(b ?? ''));
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  if (Math.min(ka.length, kb.length) >= 5 && likhet(ka, kb) >= 0.8) return true;
  const oa = ord(a), ob = ord(b);
  // Første ord er som regel butikken: det holder at det finnes i den andre teksten
  if ((oa[0].length >= 3 && ob.includes(oa[0])) || (ob[0].length >= 3 && oa.includes(ob[0]))) return true;
  const [kort, lang] = oa.length <= ob.length ? [oa, ob] : [ob, oa];
  return kort.some((o) => o.length >= 3) && kort.every((o) => lang.includes(o));
}

/** Kvitteringer som ligner på `ny`, de likeste først: { t, dager, sammeNavn, sikker }.
 *  Beløpet må være likt. I tillegg må datoen være lik, eller navnet likt og datoen høyst tre dager unna. */
export function finnDobbelt(ny, transaksjoner) {
  const belop = netto(ny);
  if (!belop) return [];
  const treff = [];
  for (const t of transaksjoner) {
    if (t.id === ny.id || netto(t) !== belop) continue;
    const d = dager(t.d, ny.d);
    if (!(d <= MAKS_DAGER)) continue;
    const navn = sammeNavn(t.tekst, ny.tekst);
    if (d === 0 || navn) treff.push({ t, dager: d, sammeNavn: navn, sikker: d === 0 && navn });
  }
  return treff.sort((a, b) => b.sikker - a.sikker || a.dager - b.dager);
}
