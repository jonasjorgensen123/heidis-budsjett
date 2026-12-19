// Alle beregningene fra Excel-arkene (Regnskap, Regnskap2, Stats2, SIFO, Lån, Sparetips, Statistikk, Oversikt)
import { gruppeAv, erInntekt, UTGIFTSGRUPPER } from './kategorier.js';

/** Beløpet en postering teller med i regnskapet.
 *  Inntekt: inn − ut. Utgift: ut − inn (refusjoner trekkes fra). */
export function belopFor(t) {
  const inn = +t.inn || 0, ut = +t.ut || 0;
  return erInntekt(t.kat) ? inn - ut : ut - inn;
}

/** Regnskap-arket: sum per kategori og måned (index 0–11) + per gruppe + totaler. */
export function regnskap(transaksjoner) {
  const kat = {};      // kode -> [12]
  const gruppe = {};   // gruppekode -> [12]
  const ny = () => new Array(12).fill(0);
  let ukategorisert = ny();
  for (const t of transaksjoner || []) {
    const m = +t.d.slice(5, 7) - 1;
    if (t.kat == null || isNaN(m)) { ukategorisert[m] += (+t.ut || 0) - (+t.inn || 0); continue; }
    const b = belopFor(t);
    (kat[t.kat] ||= ny())[m] += b;
    (gruppe[gruppeAv(t.kat)] ||= ny())[m] += b;
  }
  for (const g of [10, ...UTGIFTSGRUPPER]) gruppe[g] ||= ny();
  const inntekt = gruppe[10];
  const utgifter = ny().map((_, m) => UTGIFTSGRUPPER.reduce((s, g) => s + gruppe[g][m], 0));
  const resultat = inntekt.map((v, m) => v - utgifter[m]);
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  const K = (k) => sum(kat[k] || []);
  const G = (g) => sum(gruppe[g] || []);
  // Antall måneder med registrert inntekt (Excel: COUNTIF(Regnskap!D10:O10;">0"))
  const mndMedData = inntekt.filter((v) => v > 0).length;
  return { kat, gruppe, inntekt, utgifter, resultat, ukategorisert, sum, K, G, mndMedData,
    totInntekt: sum(inntekt), totUtgifter: sum(utgifter), totResultat: sum(resultat) };
}

/** Regnskap2: oppsummerte hovedposter, budsjettmodeller, veldedighet, sparing. */
export function analyse(r) {
  const { K, G } = r;
  const inntekt = r.totInntekt;
  const res = r.totResultat;
  const oktLikviditet = res < 0 ? 0 : res;
  const sparing = res < 0 ? G(110) + res : G(110);
  const spare = sparing + oktLikviditet;
  const sumKoder = (koder) => koder.reduce((s, k) => s + K(k), 0);

  // Balanced money formula (50/30/20) — Warren & Tyagi
  const nodvendig = G(20) + G(30) + G(50) + G(80) + G(100) - sumKoder([26, 27, 36, 104]) + sumKoder([42, 43, 75]);
  const onske = G(40) + G(60) + G(90) + G(70) + sumKoder([26, 27, 36, 104]) - sumKoder([42, 43, 75]);
  const bmTot = nodvendig + onske + spare;
  // The 60 % solution — Richard Jenkins
  const regelmessig = G(20) + G(30) + G(50) + G(70) + G(80) + G(90) - sumKoder([24, 26, 27, 35, 53, 36]) + sumKoder([41, 42, 43, 102]);
  const uregelmessig = G(60) + sumKoder([26, 27, 53, 35, 24]) + G(100) - sumKoder([102, 104]);
  const moro = G(40) - sumKoder([41, 42, 43]) + sumKoder([36, 104]);
  const sTot = regelmessig + uregelmessig + spare + moro;
  const p = (v, t) => (t ? v / t : 0);

  return {
    hovedposter: [
      ['Inntekt', inntekt], ['Økt likviditet', oktLikviditet], ['Hjem', G(20)], ['Daglig liv', G(30)],
      ['Underholdning', G(40)], ['Transport', G(50)], ['Ferie', G(60)], ['Helse', G(70)], ['Barn', G(80)],
      ['Gaver og veldedighet', G(90)], ['Annet', G(100)], ['Sparing', sparing],
    ],
    modell502030: [
      { navn: 'Nødvendig', belop: nodvendig, faktisk: p(nodvendig, bmTot), ideell: 0.5 },
      { navn: 'Ønsker', belop: onske, faktisk: p(onske, bmTot), ideell: 0.3 },
      { navn: 'Sparing', belop: spare, faktisk: p(spare, bmTot), ideell: 0.2 },
    ],
    modell60: [
      { navn: 'Regelmessige utgifter', belop: regelmessig, faktisk: p(regelmessig, sTot), ideell: 0.6 },
      { navn: 'Uregelmessige utgifter', belop: uregelmessig, faktisk: p(uregelmessig, sTot), ideell: 0.1 },
      { navn: 'Sparing', belop: spare, faktisk: p(spare, sTot), ideell: 0.2 },
      { navn: 'Moro', belop: moro, faktisk: p(moro, sTot), ideell: 0.1 },
    ],
    veldedighet: {
      faktisk: p(G(90) - K(98), inntekt),
      tiende: 0.1, obama: 0.059, zakat: 0.025, uhjelp: 0.01,
      skattefradrag: p(24000 * (r.mndMedData / 12), inntekt),
    },
    sparing: [
      ['Økt likviditet', oktLikviditet], ['BSU', K(111)], ['Avdrag bolig', K(112)], ['Avdrag studielån', K(113)],
      ['Avdrag bil', K(114)], ['Fondsparing', K(115)], ['IPA', K(116)], ['Annen sparing', K(119)],
    ],
    oktLikviditet, sparingJustert: sparing,
    // Statistikk: FV(3,35 %/12; 120; −snitt mnd sparing; ; 1)
    framtid10aar: (() => {
      if (!r.mndMedData) return 0;
      const pmt = (oktLikviditet + sparing) / r.mndMedData, rr = 0.0335 / 12, n = 120;
      return pmt * ((Math.pow(1 + rr, n) - 1) / rr) * (1 + rr);
    })(),
  };
}

/** Stats2: topp 10 utgiftsposter (underkategorier, ikke sparing). */
export function topp10(r, kategorier) {
  return kategorier
    .filter((k) => k.kode >= 20 && k.kode < 110)
    .map((k) => ({ ...k, belop: r.K(k.kode) }))
    .filter((k) => k.belop > 0)
    .sort((a, b) => b.belop - a.belop)
    .slice(0, 10);
}

/** SIFO-arket: snitt per måned i regnskapet mot SIFO-budsjettet. */
export const SIFO_POSTER = [
  ['mat', 'Mat og drikke', [31, 36]], ['klaer', 'Klær og sko', [32]], ['helse', 'Helse og hygiene', [75, 76, 74]],
  ['fritid', 'Lek og fritid', [44, 46, 47, 48, 82]], ['reise', 'Reise', [57]], ['spedbarn', 'Spedbarnsutstyr', [83]],
  ['andreDagligvarer', 'Andre dagligvarer', [34]], ['husholdning', 'Husholdningsartikler', [35]], ['mobler', 'Møbler', [26]],
  ['telefon', 'Telefon, mediebruk m.m.', [41, 42, 43]], ['bil', 'Bil (drift og vedlikehold)', [52, 53]], ['barnehage', 'Barnehage', [81]],
];
export function sifo(r, sifoVerdier = {}) {
  const n = r.mndMedData || 1;
  const rader = SIFO_POSTER.map(([id, navn, koder]) => {
    let snitt;
    if (id === 'barnehage') {
      const arr = r.kat[81] || [];
      const mnd = arr.filter((v) => v > 0).length;
      snitt = mnd ? r.K(81) / mnd : 0;
    } else snitt = koder.reduce((s, k) => s + r.K(k), 0) / n;
    const s = +sifoVerdier[id] || 0;
    return { id, navn, sifo: s, snitt, diff: s - snitt };
  });
  const tot = (f) => rader.reduce((s, x) => s + x[f], 0);
  return { rader, totSifo: tot('sifo'), totSnitt: tot('snitt'), totDiff: tot('diff') };
}

/** Oversikt-arket: inntekt før skatt per person. */
export const inntektForSkatt = (p = {}) => (+p.stillingsprosent || 0) * (+p.arslonn || 0) + (+p.lanekassen || 0);
export const inntektForSkatt2 = (p = {}) => (+p.p2stillingsprosent || 0) * (+p.p2arslonn || 0) + (+p.p2lanekassen || 0);

/** Lån-arket: hvor mye kan man låne + egenkapitalandel. */
export function lan(p = {}, l = {}) {
  const innt = inntektForSkatt(p) + inntektForSkatt2(p);
  const pris = +l.boligpris || 0;
  const dok = l.tinglyses ? pris * 0.025 : 0;
  const megler = +l.meglerhonorar || 0;
  const n = (k) => +p[k] || 0;
  const ekEks = pris ? (n('bankkonti') - 40000 + n('boligVerdi') - megler - n('boliglan') - dok) / pris : 0;
  const ekInk = pris ? (n('bsu') + n('p2bsu') + n('bankkonti') - 40000 - megler + n('boligVerdi') - n('boliglan') - dok) / pris : 0;
  return { inntekt: innt, min: innt * 2, maks: innt * 3.5, faktor: innt ? pris / innt : 0, ekEks, ekInk, dokumentavgift: dok };
}

/** Regnskap2 nederst: egenkapitalandel (aktiva vs. gjeld). */
export function formue(p = {}) {
  const n = (k) => +p[k] || 0;
  const gjeld = ['kredittkortgjeld', 'studielan', 'gjeldPrivate', 'p2kredittkortgjeld', 'p2studielan', 'p2gjeldPrivate', 'boliglan', 'bil1Lan', 'bil2Lan']
    .reduce((s, k) => s + n(k), 0);
  const inntektsskapende = ['bsu', 'p2bsu', 'bankkonti', 'fond', 'aksjerMarked', 'aksjerAndre', 'andreAktiva'].reduce((s, k) => s + n(k), 0);
  const utgiftsskapende = ['bil1Verdi', 'boligVerdi', 'hytteBat', 'bil2Verdi'].reduce((s, k) => s + n(k), 0);
  const aktiva = inntektsskapende + utgiftsskapende;
  return { gjeld, inntektsskapende, utgiftsskapende, aktiva, netto: aktiva - gjeld, egenkapitalandel: aktiva ? (aktiva - gjeld) / aktiva : 0 };
}

/** Sparetips-arket. `gjort` = liste med tips-id-er som allerede er gjort (gir 0 i besparelse). */
export function sparetips(r, p = {}, gjort = []) {
  const aar = r.mndMedData ? r.mndMedData / 12 : 0;
  const prAar = (v) => (aar ? v / aar : 0);
  const K = r.K;
  const grupper = [
    ['Dagligvarer', [
      [19, '1 % kjøpeutbytte fra Coop/Trumf på dagligvarer', prAar(K(31)) * 0.01],
      [20, '3 % rabatt på dagligvarer med Trumf Visa', prAar(K(31)) * 0.03],
      [21, '4 % rabatt på bensin/diesel med bensinkort', prAar(K(52)) * 0.04],
      [22, 'Unngå å kjøpe pose når du handler dagligvarer', 4 * 52 - 40],
      [23, 'Begrens handel av dagligvarer til 1 gang i uka', prAar(K(31)) * 0.2],
    ]],
    ['Skattefradrag', [
      [28, 'Ubenyttet BSU-sparing (20 % fradrag på spart beløp)', Math.max(0, (40000 - K(111)) * 0.2)],
      [29, 'Ubenyttet IPA-sparing (28 % fradrag på spart beløp)', Math.max(0, (30000 - K(116)) * 0.28)],
      [30, '«Tapt» skattefradrag for gaver til ikke-godkjente organisasjoner', K(91) < 24000 ? (K(92) + K(93) + K(94) + K(95)) * 0.28 : 0],
      [31, 'Foreldrefradrag', K(81) < 25000 ? K(81) * 0.28 : 25000 * 0.28],
    ]],
    ['Bank og forsikring', [
      [36, 'Bytt bank på boliglånet', (+p.boliglan || 0) * 0.004],
      [37, 'Bytt bank på sparekontoen', (+p.bankkonti || 0) * 0.01],
      [38, 'Refinansier kredittkortgjeld', 0],
      [39, 'Bytt forsikringsselskap', prAar(K(25) + K(54) + K(71) + K(84)) * 0.2],
    ]],
    ['Tele og strøm', [
      [44, 'Bytt teleselskap', prAar(K(42) + K(43)) * 0.3],
      [45, 'Bytt strømleverandør', prAar(K(23)) * 0.3],
      [46, 'Reduser strømforbruket i boligen', prAar(K(23)) * 0.35],
    ]],
    ['Andre sparetips', [
      [51, 'Fyll drivstoff i helgene eller mandag før kl. 11', prAar(K(52)) * 0.1],
      [52, 'Sjekk lufttrykket i dekkene på bilen', prAar(K(52)) * 0.03],
      [53, 'Les aviser på nett og lån bøker på biblioteket', prAar(K(46))],
      [54, 'Én person slutter å røyke', 25000],
      [55, 'Kjøp musikk, film og spill brukt eller på tilbud', prAar(K(47)) * 0.5],
      [56, 'Unngå å spise måltider i kiosk eller kantine', null], // fylles inn under
      [57, 'Et barn slutter med bleier', 3500],
      [58, 'Slutt med tipping, lotto etc.', prAar(K(104))],
    ]],
  ];
  return grupper.map(([navn, tips]) => {
    const rader = tips.map(([id, tekst, v]) => ({ id, tekst, belop: gjort.includes(id) ? 0 : v || 0, gjort: gjort.includes(id) }));
    return { navn, rader, sum: rader.reduce((s, x) => s + x.belop, 0) };
  });
}
/** Tips 56 trenger selve posteringene: «Spise ute» under 150 kr. */
export function kioskSum(transaksjoner, r) {
  const aar = r.mndMedData ? r.mndMedData / 12 : 0;
  const s = (transaksjoner || []).filter((t) => t.kat === 45 && (+t.ut || 0) < 150).reduce((a, t) => a + (+t.ut || 0), 0);
  return aar ? s / aar : 0;
}

/** «Heidis årsutgifter og budsjett»: lønnsberegning og balanse. */
export function lonn(l = {}) {
  const prosentLonn = (+l.totalLonn || 0) * (l.stillingsbrok == null ? 1 : +l.stillingsbrok);
  const mnd = prosentLonn / 12;
  const netto = mnd - (+l.trekkTabell || 0);
  const utbetaltMnd = netto - (+l.trekkPensjon || 0);
  return { prosentLonn, mnd, netto, utbetaltMnd, utbetaltAar: utbetaltMnd * 12 };
}
export function budsjettSum(b = {}) {
  return (b.poster || []).reduce((s, p) => s + (+p.belop || 0), 0);
}

/** Hvor stor del av en kategori som tilhører hver budsjettpost.
 *  Deler flere poster samme kategori, fordeles forbruket etter budsjettbeløpet. */
export function postAndel(b = {}) {
  const delt = {}, antall = {};
  for (const p of b.poster || []) if (p.kat != null) {
    delt[p.kat] = (delt[p.kat] || 0) + (+p.belop || 0);
    antall[p.kat] = (antall[p.kat] || 0) + 1;
  }
  return (p) => (p.kat == null ? 0 : delt[p.kat] ? (+p.belop || 0) / delt[p.kat] : 1 / antall[p.kat]);
}

/** Månedsbudsjett: per budsjettpost for måned m (0–11) — budsjett (1/12 av året), brukt, igjen,
 *  pluss hittil i år. Forbruk i utgiftskategorier som ingen post dekker samles i «utenfor». */
export function maanedsbudsjett(b = {}, r, m) {
  const andel = postAndel(b);
  const dekket = new Set((b.poster || []).filter((p) => p.kat != null).map((p) => p.kat));
  const poster = (b.poster || []).map((p, i) => {
    const prMnd = (+p.belop || 0) / 12;
    const a = andel(p), arr = p.kat == null ? null : r.kat[p.kat] || new Array(12).fill(0);
    const brukt = arr ? arr[m] * a : null;
    const bruktHittil = arr ? arr.slice(0, m + 1).reduce((s, v) => s + v, 0) * a : null;
    return { i, navn: p.navn, kat: p.kat ?? null, budsjett: prMnd, brukt, igjen: brukt == null ? null : prMnd - brukt,
      budsjettHittil: prMnd * (m + 1), bruktHittil };
  });
  const fulgt = poster.filter((p) => p.kat != null);
  const sum = (l, f) => l.reduce((s, p) => s + (p[f] || 0), 0);
  let utenfor = 0;
  for (const [k, arr] of Object.entries(r.kat)) if (+k >= 20 && !dekket.has(+k)) utenfor += arr[m];
  return { poster, budsjett: sum(fulgt, 'budsjett'), brukt: sum(fulgt, 'brukt'), igjen: sum(fulgt, 'budsjett') - sum(fulgt, 'brukt'),
    utenfor, utenKategori: poster.filter((p) => p.kat == null && p.budsjett > 0) };
}
