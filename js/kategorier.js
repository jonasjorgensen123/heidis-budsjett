// Kategoriene fra Heidis Excel-budsjett (PersonligBudsjett v0.8).
// Kode 10–19 er inntekter, 20–119 er utgifter. Hovedgruppen er tieren (20, 30 …).
export const STANDARD_KATEGORIER = [
  [10, 'Inntekt'], [11, 'Inntekt Person 1'], [12, 'Inntekt Person 2'], [13, 'Barnetrygd / kontantstøtte'],
  [14, 'Renter / avkastning'], [15, 'Skatt til gode / rest'], [16, 'Gaver'], [17, 'Stipend / lån Lånekassen'], [19, 'Annen inntekt'], [19.1, 'Tilbakebetaling fra utlegg'],
  [20, 'Hjem'], [21, 'Renter på huslån'], [22, 'Husleie'], [23, 'Strøm / energi'], [24, 'Reparasjoner og oppussing'],
  [25, 'Forsikring (innbo m.m.)'], [26, 'Møbler / inventar'], [27, 'TV, DVD spiller, Xbox, PS'], [29, 'Annen kostnad hjem'],
  [30, 'Daglig liv'], [31, 'Dagligvarer'], [32, 'Klær og sko'], [34, 'Andre dagligvarer'], [35, 'Husholdningsartikler, hvitevarer'],
  [36, 'Tobakk / alkohol'], [39, 'Annet daglig liv'],
  [40, 'Underholdning / media'], [41, 'Kabel-TV, parabol, Riks-TV, lisens'], [42, 'Internett'], [43, 'Telefoni'],
  [44, 'Kino / teater / konserter, sport'], [45, 'Spise ute'], [46, 'Blader, aviser, bøker'], [47, 'Film, musikk, spill'],
  [48, 'Hobbyer, strikking'], [49, 'Annen kostnad underholdning'],
  [50, 'Transport'], [51, 'Renter på billån'], [52, 'Bensin / diesel'], [53, 'Vedlikehold bil'], [54, 'Bilforsikring'],
  [55, 'Veiavgift, NAF, EU-kontroll'], [56, 'Parkering, bom, ferje'], [57, 'Offentlig transport'], [59, 'Annet transport'],
  [60, 'Ferie'], [61, 'Flybilletter etc.'], [62, 'Hotell, leilighet, hytte'], [63, 'Mat'], [69, 'Annet ferie'],
  [70, 'Helse'], [71, 'Livsforsikring m.m.'], [72, 'Treningsstudio'], [73, 'Sportsutstyr'], [74, 'Medisiner'],
  [75, 'Frisør, tannlege, lege'], [76, 'Kosmetikk'], [79, 'Annet helse'],
  [80, 'Barn'], [81, 'Barnehage, dagmamma'], [82, 'Leker'], [83, 'Barneutstyr (vogn, bilsete)'], [84, 'Forsikring'], [89, 'Annet barn'],
  [90, 'Gaver og veldedighet'], [91, 'Fradragsberettigede gaver'], [92, 'kiva.org'], [93, 'Kjøp av lodd etc.'], [94, 'Kollekt'],
  [95, 'Andre gaver veldedighet'], [98, 'Julegaver'], [99, 'Andre gaver familie og venner'],
  [100, 'Annet'], [101, 'Renter kredittkort'], [102, 'Renter studiegjeld'], [103, 'Bøter, egenandel, tull'],
  [104, 'Lotto, tipping, gambling'], [105, 'Utdanning'], [109, 'Annet'],
  [110, 'Sparing'], [111, 'BSU-sparing'], [112, 'Avdrag boliglån'], [113, 'Avdrag studielån'], [114, 'Avdrag billån'],
  [115, 'Overføring til fondsparing'], [116, 'Individuell pensjonssparing (IPA)'], [119, 'Annen sparing'],
].map(([kode, navn]) => ({ kode, navn }));

export const gruppeAv = (kode) => (kode < 20 ? 10 : Math.floor(kode / 10) * 10);
export const erInntekt = (kode) => kode != null && kode < 20;
export const erHovedgruppe = (kode) => kode === gruppeAv(kode);
export const UTGIFTSGRUPPER = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110];

export const GRUPPEFARGER = {
  10: '#1fa84a', 20: '#2f5fd0', 30: '#e8692e', 40: '#8e44ad', 50: '#0097a7', 60: '#f2b800',
  70: '#d32f2f', 80: '#9ccc3c', 90: '#d81b60', 100: '#607d8b', 110: '#6d4c41',
};
