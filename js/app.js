import * as L from './lagring.js';
import * as B from './beregn.js';
import { kompakt, likhet, finnDobbelt } from './dobbelt.js';
import { STANDARD_KATEGORIER, gruppeAv, erInntekt, erHovedgruppe, UTGIFTSGRUPPER, GRUPPEFARGER } from './kategorier.js';

// ---------- Hjelpere ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt0 = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 });
const fmt2 = new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kr = (v) => fmt0.format(Math.round(v || 0)) + ' kr';
const kr2 = (v) => fmt2.format(v || 0) + ' kr';
const n0 = (v) => (Math.round(v || 0) === 0 ? '–' : fmt0.format(Math.round(v)));
const pst = (v) => (isFinite(v) ? (v * 100).toLocaleString('nb-NO', { maximumFractionDigits: 1 }) + ' %' : '–');
const fortegn = (v) => (v < -0.5 ? 'minus' : v > 0.5 ? 'pluss' : '');
const MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const MND3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Des'];
const idag = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD lokal tid
const tolkTall = (s) => { const v = parseFloat(String(s).replace(/\s/g, '').replace(/kr/i, '').replace(',', '.')); return isNaN(v) ? 0 : v; };
const nyId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function toast(t, ms = 2600) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), ms); }

// ---------- Tilstand ----------
const S = { aar: new Date().getFullYear(), mnd: new Date().getMonth(), side: 'oversikt', lukkedeGrupper: new Set(), sok: '', filterKat: '', filterMnd: '' };
const grafer = [];

function kategorier() {
  const o = L.hent().oppsett;
  if (!o?.kategorier?.length) return STANDARD_KATEGORIER;
  // Nye standardkategorier (f.eks. 19.1) kommer med selv om listen er lagret tidligere
  const mangler = STANDARD_KATEGORIER.filter((s) => !o.kategorier.some((k) => k.kode === s.kode));
  return mangler.length ? [...o.kategorier, ...mangler].sort((x, y) => x.kode - y.kode) : o.kategorier;
}
const katNavnRen = (k) => kategorier().find((x) => x.kode === k)?.navn ?? (k == null ? 'Mangler kategori' : 'Kategori ' + k);
const katNavn = (k) => (k == null ? 'Mangler kategori' : `${k} ${katNavnRen(k)}`);
const alleAar = () => {
  const a = new Set(Object.keys(L.hent().aar).map(Number));
  a.add(new Date().getFullYear());
  return [...a].sort((x, y) => x - y);
};
/** Data for et år. Finnes ikke året ennå, lages en mal basert på nærmeste tidligere år. */
function aarData(aar) {
  const d = L.hent().aar[aar];
  if (d) return { transaksjoner: [], profil: {}, lan: {}, ...d };
  const tidligere = alleAar().filter((a) => a < aar && L.hent().aar[a]).pop();
  const f = tidligere ? L.hent().aar[tidligere] : {};
  const kopi = (o) => JSON.parse(JSON.stringify(o ?? {}));
  return { transaksjoner: [], profil: kopi(f.profil), lan: kopi(f.lan), budsjett: f.budsjett ? kopi(f.budsjett) : undefined };
}
async function lagre(aar, endre, stille = true) {
  const d = aarData(aar);
  endre(d);
  S.stilleRender = stille;
  try { await L.lagreAar(aar, d); }
  catch (e) { console.error(e); alert('Kunne ikke lagre: ' + e.message); }
}

// ---------- Navigasjon ----------
const KORT = { oversikt: 'Oversikt', posteringer: 'Kvitteringer', maaned: 'Måned' };
const SIDER = [
  ['oversikt', '🏠', 'Oversikt'], ['posteringer', '🧾', 'Kvitteringer'], ['regnskap', '📅', 'Regnskap'],
  ['maaned', '🗓️', 'Månedsbudsjett'], ['budsjett', '🎯', 'Budsjett'], ['lonnbalanse', '💵', 'Lønn og balanse'], ['analyse', '📊', 'Analyse'], ['formue', '🏦', 'Formue og lån'], ['innstillinger', '⚙️', 'Innstillinger'],
];
function tegnNav() {
  const lenke = ([id, ik, navn]) => `<a href="#${id}" data-side="${id}" class="${S.side === id ? 'aktiv' : ''}"><span class="ik">${ik}</span><span class="lang-navn">${navn}</span><span class="kort-navn">${KORT[id] || navn}</span></a>`;
  const ekstra = SIDER.slice(4);
  $('#nav').innerHTML = SIDER.map(lenke).join('') +
    `<button type="button" class="mer-knapp ${ekstra.some((x) => x[0] === S.side) ? 'aktiv' : ''}" data-mer><span class="ik">☰</span><span>Mer</span></button>` +
    `<div class="mer-liste">${ekstra.map(([id, ik, navn]) => `<a href="#${id}" class="${S.side === id ? 'aktiv' : ''}"><span class="ik">${ik}</span> ${navn}</a>`).join('')}</div>`;
  $('#nav').classList.remove('vis-mer');
  const sel = $('#aarValg');
  sel.innerHTML = alleAar().slice().reverse().map((a) => `<option value="${a}" ${a === S.aar ? 'selected' : ''}>${a}</option>`).join('');
}
function gaaTil() {
  const h = location.hash.slice(1);
  S.side = SIDER.some((s) => s[0] === h) ? h : 'oversikt';
  tegn();
}

// ---------- Tegning ----------
function tegn() {
  S.stilleRender = false;
  tegnNav();
  grafer.splice(0).forEach((g) => g.destroy());
  $('#sidetittel').textContent = SIDER.find((s) => s[0] === S.side)[2];
  const d = aarData(S.aar);
  const r = B.regnskap(d.transaksjoner);
  const side = { oversikt, posteringer, regnskap, maaned, budsjett, lonnbalanse, analyse, formue, innstillinger }[S.side];
  $('#side').innerHTML = side.html(d, r);
  side.etter?.(d, r);
}
const F = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function tema() { try { return localStorage.getItem('hb-tema') || 'blaa'; } catch { return 'blaa'; } }
function settTema(v) { try { localStorage.setItem('hb-tema', v); } catch {} document.documentElement.dataset.tema = v; }
settTema(tema());
// Høyden på topplinjen, så tabelloverskrifter kan stå fast rett under den
{ const t = document.querySelector(".topp"); if (t) new ResizeObserver(() => document.documentElement.style.setProperty("--topp-h", t.offsetHeight + "px")).observe(t); }
function skrift() { try { return localStorage.getItem('hb-skrift') || 'normal'; } catch { return 'normal'; } }
function settSkrift(v) { try { localStorage.setItem('hb-skrift', v); } catch {} document.documentElement.classList.toggle('stor-skrift', v === 'stor'); }
settSkrift(skrift());
function graf(el, cfg) {
  if (!window.Chart) return;
  Chart.defaults.font.family = getComputedStyle(document.documentElement).fontFamily;
  Chart.defaults.color = '#1d2622';
  Chart.defaults.font.size = document.documentElement.classList.contains('stor-skrift') ? 16 : 14;
  grafer.push(new Chart(el, { ...cfg, options: { responsive: true, maintainAspectRatio: false, ...cfg.options } }));
}
const krTick = { callback: (v) => fmt0.format(v) };
const krTooltip = { callbacks: { label: (c) => `${c.dataset.label || c.label}: ${kr(c.raw)}` } };

// ---------- Oversikt ----------
const oversikt = {
  html(d, r) {
    const naa = new Date();
    const m = S.aar === naa.getFullYear() ? naa.getMonth() : 11;
    const fjor = B.regnskap(aarData(S.aar - 1).transaksjoner);
    const fjorUtgHittil = fjor.utgifter.slice(0, m + 1).reduce((a, b) => a + b, 0);
    const utgHittil = r.utgifter.slice(0, m + 1).reduce((a, b) => a + b, 0);
    const bud = d.budsjett ? B.budsjettSum(d.budsjett) : 0;
    const budHittil = bud * (m + 1) / 12;
    const siste = [...d.transaksjoner].sort((a, b) => b.d.localeCompare(a.d)).slice(0, 6);
    const mangler = d.transaksjoner.filter((t) => t.kat == null).length;
    return `
      ${mangler ? `<div class="advarsel">${mangler} kvittering${mangler > 1 ? 'er' : ''} mangler kategori og telles ikke med. <a href="#posteringer" data-filter-mangler>Vis dem</a></div>` : ''}
      ${!d.transaksjoner.length ? `<div class="info">Ingen kvitteringer i ${S.aar} ennå. Trykk «＋ Ny kvittering» for å begynne${alleAar().length > 1 ? ', eller bla til et tidligere år øverst' : ''}.</div>` : ''}
      <div class="grid g4 mb">
        ${nokkel('Inntekter ' + S.aar, kr(r.totInntekt), `${MND[m]}: ${kr(r.inntekt[m])}`)}
        ${nokkel('Utgifter ' + S.aar, kr(r.totUtgifter), `${MND[m]}: ${kr(r.utgifter[m])}`)}
        ${nokkel('Overskudd', `<span class="${fortegn(r.totResultat)}">${kr(r.totResultat)}</span>`, `${MND[m]}: <span class="${fortegn(r.resultat[m])}">${kr(r.resultat[m])}</span>`)}
        ${bud ? nokkel('Budsjett hittil i år', kr(budHittil), `Brukt ${kr(utgHittil)} (${pst(budHittil ? utgHittil / budHittil : 0)})`)
              : nokkel('Utgifter i fjor, samme periode', kr(fjorUtgHittil), fjorUtgHittil ? `Endring: ${pst((utgHittil - fjorUtgHittil) / fjorUtgHittil)}` : '')}
      </div>
      <div class="kort mb"><h3>Måned for måned</h3><div class="graf"><canvas id="gMnd"></canvas></div>
        <p class="demp liten">Røde tall betyr at du har brukt mer enn du har tjent den måneden.</p></div>
      <div class="kort">
        <h3>Siste kvitteringer <span class="fyll"></span><a class="lenke liten" href="#posteringer">Se alle</a></h3>
        ${siste.length ? siste.map(postRad).join('') : '<p class="demp">Ingen kvitteringer ennå.</p>'}
      </div>`;
  },
  etter(d, r) {
    graf($('#gMnd'), {
      type: 'bar',
      data: { labels: MND3, datasets: [
        { label: 'Inntekter', data: r.inntekt, backgroundColor: F('--graf-inn'), borderRadius: 4 },
        { label: 'Utgifter', data: r.utgifter, backgroundColor: F('--graf-ut'), borderRadius: 4 },
        { type: 'line', label: 'Overskudd', data: r.resultat, borderColor: F('--pluss'), backgroundColor: F('--pluss'), tension: .3, pointRadius: 3,
          segment: { borderColor: (c) => (c.p1.parsed.y < 0 ? F('--minus') : F('--pluss')) } },
      ] },
      options: { scales: { y: { ticks: krTick } }, plugins: { tooltip: krTooltip } },
    });
  },
};
function nokkel(etikett, verdi, under = '') {
  return `<div class="kort nokkel"><div class="etikett">${etikett}</div><div class="verdi">${verdi}</div><div class="under">${under}</div></div>`;
}
function hvorGrafen(el, r) {
  const g = UTGIFTSGRUPPER.map((k) => ({ k, v: r.G(k) })).filter((x) => x.v > 0);
  graf(el, {
    type: 'doughnut',
    data: { labels: g.map((x) => katNavn(x.k)), datasets: [{ data: g.map((x) => x.v), backgroundColor: g.map((x) => GRUPPEFARGER[x.k]), borderWidth: 2 }] },
    options: { cutout: '58%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: (c) => `${c.label}: ${kr(c.raw)} (${pst(c.raw / r.totUtgifter)})` } } } },
  });
}
function postRad(t) {
  const inn = erInntekt(t.kat) || (!t.ut && t.inn);
  const b = B.belopFor(t);
  const d = new Date(t.d + 'T12:00');
  return `<div class="post" data-post="${esc(t.id)}" data-aar="${t.d.slice(0, 4)}">
    <div class="dato">${d.getDate()}. ${MND3[d.getMonth()].toLowerCase()}</div>
    <div style="min-width:0"><div class="tekst">${esc(t.tekst) || '<span class="demp">(uten tekst)</span>'}</div>
      <div class="kat"><span class="prikk" style="background:${GRUPPEFARGER[gruppeAv(t.kat ?? 100)]}"></span>${esc(katNavn(t.kat))}
      ${t.kat == null ? '<span class="merkelapp">mangler kategori</span>' : ''}</div>
      ${t.ref || t.notat ? `<div class="notat"><b>Notat:</b> ${esc([t.ref, t.notat].filter(Boolean).join(' · '))}</div>` : ''}</div>
    <div class="tall ${inn ? 'pluss' : ''}">${inn ? '+' : '−'} ${kr2(Math.abs(t.kat == null ? (t.ut || t.inn || 0) : b))}</div>
  </div>`;
}

// ---------- Kvitteringer ----------
const posteringer = {
  html(d) {
    const kat = kategorier();
    const sok = S.sok.toLowerCase();
    let liste = d.transaksjoner.filter((t) =>
      (!sok || (t.tekst || '').toLowerCase().includes(sok) || katNavn(t.kat).toLowerCase().includes(sok) || String(t.kat) === sok || String(t.ut || t.inn).includes(sok)) &&
      (!S.filterKat || (S.filterKat === 'mangler' ? t.kat == null : (S.filterKat.startsWith('g') ? gruppeAv(t.kat) === +S.filterKat.slice(1) && t.kat != null : t.kat === +S.filterKat))) &&
      (!S.filterMnd || +t.d.slice(5, 7) === +S.filterMnd));
    liste.sort((a, b) => b.d.localeCompare(a.d));
    const perMnd = {};
    for (const t of liste) (perMnd[t.d.slice(5, 7)] ||= []).push(t);
    const sumUt = liste.reduce((s, t) => s + (erInntekt(t.kat) ? 0 : B.belopFor(t)), 0);
    const sumInn = liste.reduce((s, t) => s + (erInntekt(t.kat) ? B.belopFor(t) : 0), 0);
    return `<div class="kort">
      <div class="verktoy">
        <label>Søk <input id="sok" type="search" placeholder="Butikk, kategori eller beløp" value="${esc(S.sok)}"></label>
        <label>Kategori <select id="filterKat"><option value="">Alle</option><option value="mangler" ${S.filterKat === 'mangler' ? 'selected' : ''}>Mangler kategori</option>${katValg(kat, S.filterKat, true)}</select></label>
        <label>Måned <select id="filterMnd"><option value="">Hele året</option>${MND.map((m, i) => `<option value="${i + 1}" ${+S.filterMnd === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      </div>
      <p class="demp liten">${liste.length} kvitteringer · inntekter <b class="pluss">${kr(sumInn)}</b> · utgifter <b>${kr(sumUt)}</b></p>
      ${Object.keys(perMnd).sort().reverse().map((m) => {
        const ut = perMnd[m].reduce((s, t) => s + (erInntekt(t.kat) ? 0 : B.belopFor(t)), 0);
        return `<div class="mnd-tittel"><h4>${MND[+m - 1]}</h4><span class="demp liten">Utgifter ${kr(ut)}</span></div>${perMnd[m].map(postRad).join('')}`;
      }).join('') || '<p class="demp">Ingen kvitteringer passer søket.</p>'}
    </div>`;
  },
  etter() {
    const sok = $('#sok');
    sok.addEventListener('input', () => { S.sok = sok.value; const pos = sok.selectionStart; tegn(); const n = $('#sok'); n.focus(); n.setSelectionRange(pos, pos); });
    $('#filterKat').onchange = (e) => { S.filterKat = e.target.value; tegn(); };
    $('#filterMnd').onchange = (e) => { S.filterMnd = e.target.value; tegn(); };
  },
};
function katValg(kat, valgt, medGrupper = false) {
  const grupper = [10, ...UTGIFTSGRUPPER];
  return grupper.map((g) => {
    const under = kat.filter((k) => gruppeAv(k.kode) === g);
    const hoved = under.find((k) => k.kode === g);
    return `<optgroup label="${g} ${esc(hoved?.navn || '')}">
      ${medGrupper ? `<option value="g${g}" ${valgt === 'g' + g ? 'selected' : ''}>Hele «${g} ${esc(hoved?.navn)}»</option>` : ''}
      ${under.map((k) => `<option value="${k.kode}" ${String(valgt) === String(k.kode) ? 'selected' : ''}>${k.kode} ${esc(k.navn)}${k.kode === g ? ' (generelt)' : ''}</option>`).join('')}
    </optgroup>`;
  }).join('');
}

// ---------- Regnskap ----------
const regnskap = {
  html(d, r) {
    const kat = kategorier();
    const n = r.mndMedData || 12;
    const celle = (v, k, m, kls = '') => `<td class="tall ${kls} ${fortegn(v) === 'minus' && kls.includes('res') ? 'minus' : ''} ${k != null ? 'klikk' : ''}" ${k != null ? `data-k="${k}" data-m="${m}"` : ''}>${n0(v)}</td>`;
    const rad = (navn, arr, k, kls = '', trKls = '', farge = '') => `<tr class="${trKls}" ${trKls.includes('gruppe') ? `data-gruppe="${k}"` : ''}>
      <td>${trKls.includes('gruppe') ? `<span class="pil">▸</span> ` : ''}${farge ? `<span class="prikk" style="background:${farge}"></span> ` : ''}${esc(navn)}</td>
      ${arr.map((v, m) => celle(v, k, m, kls)).join('')}
      ${celle(arr.reduce((a, b) => a + b, 0), k, -1, kls + ' sumkol')}<td class="tall demp">${n0(arr.reduce((a, b) => a + b, 0) / n)}</td></tr>`;
    const gruppeRader = (g) => {
      const apen = !S.lukkedeGrupper.has(g);
      const under = kat.filter((k) => gruppeAv(k.kode) === g);
      return rad(katNavn(g), r.gruppe[g], 'g' + g, '', 'gruppe' + (apen ? ' apen' : ''), GRUPPEFARGER[g]) +
        (apen ? under.map((k) => rad(k.kode === g ? katNavn(g) + ' (generelt)' : katNavn(k.kode), r.kat[k.kode] || new Array(12).fill(0), k.kode, '', 'under', GRUPPEFARGER[g])).join('') : '');
    };
    const alleGrupper = [10, ...UTGIFTSGRUPPER];
    const alleApne = alleGrupper.every((g) => !S.lukkedeGrupper.has(g));
    return `<div class="info">Klikk på en hovedpost for å lukke eller åpne underpostene, og på et tall for å se kvitteringene bak det. «Snitt» er per måned med registrert inntekt (${r.mndMedData} mnd).</div>
    <div class="knapper" style="margin:0 0 .8rem"><button class="knapp liten" id="apneLukkAlle">${alleApne ? '▴ Lukk alle underposter' : '▾ Åpne alle underposter'}</button></div>
    <div class="kort"><div class="tabell-wrap regnskap-wrap"><table class="regnskap">
      <thead><tr><th></th>${MND3.map((m) => `<th class="tall">${m}</th>`).join('')}<th class="tall">Totalt</th><th class="tall">Snitt</th></tr></thead>
      <tbody>
        ${rad('Inntekter', r.inntekt, null, '', 'topplinje')}
        ${rad('Utgifter (inkl. sparing)', r.utgifter, null, '', 'topplinje')}
        ${rad('Overskudd / underskudd', r.resultat, null, 'res', 'topplinje sum')}
        <tr><td colspan="15" style="border:0;height:.6rem"></td></tr>
        ${gruppeRader(10)}
        <tr><td colspan="15" style="border:0;height:.6rem"></td></tr>
        ${UTGIFTSGRUPPER.map(gruppeRader).join('')}
        ${r.ukategorisert.some((v) => v) ? rad('Mangler kategori (telles ikke med)', r.ukategorisert, null, '', 'under') : ''}
      </tbody></table></div></div>`;
  },
  etter(d) {
    $$('tr.gruppe').forEach((tr) => tr.querySelector('td').addEventListener('click', () => {
      const g = +tr.dataset.gruppe.slice(1);
      S.lukkedeGrupper.has(g) ? S.lukkedeGrupper.delete(g) : S.lukkedeGrupper.add(g); tegn();
    }));
    $('#apneLukkAlle').addEventListener('click', () => {
      const alle = [10, ...UTGIFTSGRUPPER];
      if (alle.every((g) => !S.lukkedeGrupper.has(g))) alle.forEach((g) => S.lukkedeGrupper.add(g));
      else S.lukkedeGrupper.clear();
      tegn();
    });
    $$('td.klikk').forEach((td) => td.addEventListener('click', () => {
      const k = td.dataset.k, m = +td.dataset.m;
      const passer = (t) => (k.startsWith('g') ? t.kat != null && gruppeAv(t.kat) === +k.slice(1) : t.kat === +k) && (m < 0 || +t.d.slice(5, 7) === m + 1);
      const liste = d.transaksjoner.filter(passer).sort((a, b) => a.d.localeCompare(b.d));
      visListe(`${katNavn(k.startsWith('g') ? +k.slice(1) : +k)} · ${m < 0 ? 'hele ' + S.aar : MND[m] + ' ' + S.aar}`, liste);
    }));
  },
};
function visListe(tittel, liste) {
  $('#listeTittel').textContent = tittel;
  const sum = liste.reduce((s, t) => s + B.belopFor(t), 0);
  $('#listeInnhold').innerHTML = (liste.map(postRad).join('') || '<p class="demp">Ingen kvitteringer.</p>') +
    `<p class="tall"><b>Sum: ${kr2(sum)}</b></p>`;
  $('#dlgListe').showModal();
}

// ---------- Månedsbudsjett ----------
// Budsjettet per måned er 1/12 av årsbudsjettet for hver post. Forbruket hentes rett fra kvitteringene,
// så siden er alltid oppdatert: den tegnes på nytt hver gang en kvittering lagres, endres eller slettes.
const maaned = {
  html(d, r) {
    if (!d.budsjett) return budsjett.html(d, r);
    const m = S.mnd;
    const mb = B.maanedsbudsjett(d.budsjett, r, m);
    const naa = new Date();
    const erNaa = S.aar === naa.getFullYear() && m === naa.getMonth();
    const synlige = mb.poster.filter((p) => p.kat != null && (p.budsjett > 0 || p.brukt));
    const rad = (p) => {
      const over = p.igjen < -0.5;
      const andel = p.budsjett ? p.brukt / p.budsjett : p.brukt > 0 ? 1 : 0;
      return `<div class="mb-post" data-k="${p.kat}" role="button" tabindex="0" title="Se kvitteringene">
        <div class="mb-topp">
          <span class="mb-navn"><span class="prikk" style="background:${GRUPPEFARGER[gruppeAv(p.kat)]}"></span> ${esc(p.navn)}</span>
          <span class="mb-igjen ${over ? 'minus' : ''}">${over ? 'Over med ' + kr(-p.igjen) : 'Igjen ' + kr(p.igjen)}</span>
        </div>
        <div class="linje mb-linje ${over ? 'over' : ''}"><span style="width:${Math.min(100, Math.max(0, andel * 100))}%"></span></div>
        <div class="mb-detalj">Brukt <b>${kr(p.brukt)}</b> av ${kr(p.budsjett)}
          <span class="mb-hittil">· Hittil i år: ${kr(p.bruktHittil)} av ${kr(p.budsjettHittil)}</span></div>
      </div>`;
    };
    return `
      <div class="mb-velger">
        <button class="knapp" id="mndForrige" aria-label="Forrige måned">‹<span class="mb-tekst"> Forrige</span></button>
        <h3 class="mb-tittel">${MND[m][0].toUpperCase() + MND[m].slice(1)} ${S.aar}${erNaa ? ' <span class="mb-naa">denne måneden</span>' : ''}</h3>
        <button class="knapp" id="mndNeste" aria-label="Neste måned"><span class="mb-tekst">Neste </span>›</button>
      </div>
      ${!erNaa ? '<div class="knapper" style="margin:-.4rem 0 1rem;justify-content:center"><button class="knapp liten" id="mndIdag">Gå til denne måneden</button></div>' : ''}
      <div class="grid g3 mb mb-sum">
        ${nokkel('Budsjett denne måneden', kr(mb.budsjett))}
        ${nokkel('Brukt', kr(mb.brukt))}
        ${nokkel(mb.igjen < -0.5 ? 'Over budsjett' : 'Igjen å bruke', `<span class="${mb.igjen < -0.5 ? 'minus' : 'pluss'}">${kr(Math.abs(mb.igjen))}</span>`)}
      </div>
      <div class="kort">
        <h3>Budsjettposter</h3>
        <p class="demp liten">Trykk på en post for å se kvitteringene. Tallene oppdateres med en gang du legger inn en kvittering.</p>
        ${synlige.map(rad).join('') || '<p>Ingen budsjettposter er koblet til en kategori ennå. Det gjør du på siden «Budsjett».</p>'}
      </div>
      ${mb.utenfor > 0.5 ? `<div class="kort mb-post" data-k="utenfor" role="button" tabindex="0">
        <div class="mb-topp"><span class="mb-navn">Annet forbruk (ikke i budsjettet)</span><span class="mb-igjen">${kr(mb.utenfor)}</span></div>
        <div class="mb-detalj">Kvitteringer i kategorier som ingen budsjettpost er koblet til. Trykk for å se dem.</div></div>` : ''}
      ${mb.utenKategori.length ? `<p class="demp liten">Ikke med her fordi de mangler kategori på «Budsjett»-siden: ${mb.utenKategori.map((p) => esc(p.navn)).join(', ')}.</p>` : ''}`;
  },
  etter(d) {
    const flytt = (steg) => {
      let m = S.mnd + steg, a = S.aar;
      if (m < 0) { m = 11; a--; } else if (m > 11) { m = 0; a++; }
      S.mnd = m; S.aar = a; tegn();
    };
    $('#mndForrige')?.addEventListener('click', () => flytt(-1));
    $('#mndNeste')?.addEventListener('click', () => flytt(1));
    $('#mndIdag')?.addEventListener('click', () => { const n = new Date(); S.aar = n.getFullYear(); S.mnd = n.getMonth(); tegn(); });
    if (!d.budsjett) return;
    const dekket = new Set(d.budsjett.poster.filter((p) => p.kat != null).map((p) => p.kat));
    $$('.mb-post').forEach((el) => {
      const vis = () => {
        const k = el.dataset.k;
        const passer = (t) => +t.d.slice(5, 7) === S.mnd + 1 && (k === 'utenfor' ? t.kat >= 20 && !dekket.has(t.kat) : t.kat === +k);
        const liste = d.transaksjoner.filter(passer).sort((a, b) => a.d.localeCompare(b.d));
        visListe(`${k === 'utenfor' ? 'Annet forbruk' : katNavn(+k)} · ${MND[S.mnd]} ${S.aar}`, liste);
      };
      el.addEventListener('click', vis);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vis(); } });
    });
  },
};

// ---------- Budsjett ----------
const budsjett = {
  html(d, r) {
    const b = d.budsjett;
    if (!b) {
      const forrige = alleAar().filter((a) => a < S.aar && L.hent().aar[a]?.budsjett).pop();
      return `<div class="kort"><h3>Ingen budsjett for ${S.aar} ennå</h3>
        <p>Her setter du opp hva du regner med å bruke i året, og ser hvordan det går underveis.</p>
        ${forrige ? `<button class="knapp hoved" data-handling="kopierBudsjett" data-fra="${forrige}">Kopier budsjettet fra ${forrige}</button> ` : ''}
        <button class="knapp" data-handling="nyttBudsjett">Start med tomt budsjett</button></div>`;
    }
    const naa = new Date();
    const mndGatt = S.aar < naa.getFullYear() ? 12 : S.aar > naa.getFullYear() ? 0 : naa.getMonth() + 1;
    const l = B.lonn(b.lonn);
    const sum = B.budsjettSum(b);
    const kat = kategorier();
    // Faktisk per budsjettpost: kategorier som deles mellom flere poster fordeles etter budsjettbeløp
    const andel = B.postAndel(b);
    const faktisk = (p) => (p.kat == null ? null : r.K(p.kat) * andel(p));
    return `
      <div class="grid g3 mb">
        ${nokkel('Budsjetterte utgifter', kr(sum), `${kr(sum / 12)} i måneden`)}
        ${nokkel('Utbetalt lønn', kr(l.utbetaltAar), `${kr(l.utbetaltMnd)} i måneden`)}
        ${nokkel('Balanse (lønn − budsjett)', `<span class="${fortegn(l.utbetaltAar - sum)}">${kr(l.utbetaltAar - sum)}</span>`, `${kr((l.utbetaltAar - sum) / 12)} i måneden`)}
      </div>
      <div class="kort">
        <h3>Budsjettposter <span class="fyll"></span><button class="knapp liten" data-handling="nyPost">＋ Legg til post</button></h3>
        <p class="demp liten">Koble en post til en kategori for å se hva du faktisk har brukt. ${mndGatt ? `Forventet hittil i år er ${mndGatt} av 12 måneder.` : ''}</p>
        <div class="tabell-wrap"><table class="budsjett-tabell">
          <thead><tr><th title="Flytt">Flytt</th><th>Post</th><th class="tall">Per år</th><th class="tall">Per mnd</th><th class="tall">Brukt ${S.aar}</th><th style="width:70px"></th><th>Kategori</th><th></th></tr></thead>
          <tbody>${b.poster.map((p, i) => {
            const f = faktisk(p);
            const forventet = (+p.belop || 0) * mndGatt / 12;
            const andel = p.belop ? (f || 0) / p.belop : 0;
            return `<tr data-i="${i}" class="flyttbar">
              <td class="flytt"><span class="grep" draggable="true" title="Hold inne og dra for å flytte">⠿</span></td>
              <td><input data-felt="navn" value="${esc(p.navn)}" style="width:190px"></td>
              <td><input class="tall" data-felt="belop" inputmode="decimal" value="${fmt2.format(+p.belop || 0)}" style="width:115px"></td>
              <td class="tall">${n0((+p.belop || 0) / 12)}</td>
              <td class="tall ${f != null && f > forventet * 1.05 && f > 0 ? 'minus' : ''}">${f == null ? '<span class="demp">–</span>' : n0(f)}</td>
              <td>${f == null ? '' : `<div class="linje ${andel > 1 ? 'over' : ''}" title="${pst(andel)} av årsbudsjettet"><span style="width:${Math.min(100, andel * 100)}%"></span></div>`}</td>
              <td><select data-felt="kat" style="width:205px"><option value="">(ingen)</option>${katValg(kat.filter((k) => !erInntekt(k.kode)), p.kat ?? '')}</select></td>
              <td><button class="ikonknapp" data-handling="slettPost" data-i="${i}" title="Fjern post">🗑</button></td></tr>`;
          }).join('')}
          <tr class="sum"><td></td><td>Sum</td><td class="tall">${n0(sum)}</td><td class="tall">${n0(sum / 12)}</td>
            <td class="tall">${n0(b.poster.reduce((s, p) => s + (faktisk(p) || 0), 0))}</td><td></td><td></td><td></td></tr>
          </tbody></table></div>
        <label style="margin-top:1rem">Notat <textarea data-bfelt="notat" rows="2">${esc(b.notat || '')}</textarea></label>
      </div>
      </div>`;
  },
  etter() {
    const lagreB = (endre) => lagre(S.aar, (d) => endre(d.budsjett));
    // Dra og slipp for å endre rekkefølgen på budsjettpostene
    let fra = null;
    $$('tr.flyttbar .grep').forEach((g) => {
      g.addEventListener('dragstart', (e) => { fra = +g.closest('tr').dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(fra)); g.closest('tr').classList.add('drar'); });
      g.addEventListener('dragend', () => { $$('tr.flyttbar').forEach((t) => t.classList.remove('drar', 'over')); });
    });
    $$('tr.flyttbar').forEach((tr) => {
      tr.addEventListener('dragover', (e) => { if (fra == null) return; e.preventDefault(); $$('tr.flyttbar').forEach((t) => t.classList.toggle('over', t === tr)); });
      tr.addEventListener('drop', async (e) => {
        e.preventDefault(); const til = +tr.dataset.i; const f = fra; fra = null;
        if (f == null || f === til) return;
        await lagreB((b) => { const [p] = b.poster.splice(f, 1); b.poster.splice(til, 0, p); });
        tegn();
      });
    });
    // Samme med fingeren på telefon/nettbrett
    $$('tr.flyttbar .grep').forEach((g) => {
      let mal = null;
      g.addEventListener('touchstart', (e) => { fra = +g.closest('tr').dataset.i; g.closest('tr').classList.add('drar'); e.preventDefault(); }, { passive: false });
      g.addEventListener('touchmove', (e) => {
        e.preventDefault(); const t = e.touches[0];
        mal = document.elementFromPoint(t.clientX, t.clientY)?.closest('tr.flyttbar') || mal;
        $$('tr.flyttbar').forEach((r) => r.classList.toggle('over', r === mal));
      }, { passive: false });
      g.addEventListener('touchend', async () => {
        $$('tr.flyttbar').forEach((r) => r.classList.remove('drar', 'over'));
        const f = fra, til = mal ? +mal.dataset.i : f; fra = null; mal = null;
        if (f == null || f === til) return;
        await lagreB((b) => { const [p] = b.poster.splice(f, 1); b.poster.splice(til, 0, p); });
        tegn();
      });
    });
    $$('[data-i] [data-felt]').forEach((el) => el.addEventListener('change', async () => {
      const i = +el.closest('[data-i]').dataset.i, f = el.dataset.felt;
      await lagreB((b) => { b.poster[i][f] = f === 'belop' ? tolkTall(el.value) : f === 'kat' ? (el.value === '' ? null : +el.value) : el.value; });
      tegn();
    }));
    $$('[data-bfelt]').forEach((el) => el.addEventListener('change', async () => {
      const sti = el.dataset.bfelt.split('.');
      await lagreB((b) => {
        let o = b; for (const s of sti.slice(0, -1)) o = o[s] ||= {};
        o[sti.at(-1)] = el.type === 'text' || el.tagName === 'TEXTAREA' ? el.value : tolkTall(el.value);
      });
      tegn();
    }));
  },
};
// ---------- Lønn og balanse ----------
const lonnbalanse = {
  html(d, r) {
    const b = d.budsjett;
    if (!b) return budsjett.html(d, r);
    const l = B.lonn(b.lonn);
    const sum = B.budsjettSum(b);
    return `
      <div class="grid g3 mb">
        ${nokkel('Budsjetterte utgifter', kr(sum), `${kr(sum / 12)} i måneden`)}
        ${nokkel('Utbetalt lønn', kr(l.utbetaltAar), `${kr(l.utbetaltMnd)} i måneden`)}
        ${nokkel('Balanse (lønn − budsjett)', `<span class="${fortegn(l.utbetaltAar - sum)}">${kr(l.utbetaltAar - sum)}</span>`, `${kr((l.utbetaltAar - sum) / 12)} i måneden`)}
      </div>
      <div class="grid g2">
        <div class="kort"><h3>Lønnsberegning</h3>
          <div class="felt">
            ${bfelt('Arbeidsgiver', 'lonn.navn', b.lonn?.navn, 'text')}
            ${bfelt('Total årslønn (100 %)', 'lonn.totalLonn', b.lonn?.totalLonn)}
            ${bfelt('Stillingsbrøk (1 = 100 %)', 'lonn.stillingsbrok', b.lonn?.stillingsbrok)}
            ${bfelt('Skattetrekk per mnd (tabell ' + esc(b.lonn?.tabell || '') + ')', 'lonn.trekkTabell', b.lonn?.trekkTabell)}
            ${bfelt('Skattetabell', 'lonn.tabell', b.lonn?.tabell, 'text')}
            ${bfelt('Trekk fagforening og pensjon per mnd', 'lonn.trekkPensjon', b.lonn?.trekkPensjon)}
          </div>
          <div class="resultatliste">
            <span>Lønn etter stillingsbrøk</span><span class="tall">${kr(l.prosentLonn)}</span>
            <span>Månedslønn brutto</span><span class="tall">${kr(l.mnd)}</span>
            <span>Nettolønn (etter skatt)</span><span class="tall">${kr(l.netto)}</span>
            <span><b>Utbetalt per måned</b></span><span class="tall stor">${kr(l.utbetaltMnd)}</span>
            <span><b>Utbetalt per år etter skatt</b></span><span class="tall stor">${kr(l.utbetaltAar)}</span>
          </div>
          ${b.lonn?.notat ? `<p class="demp liten">Notat: ${esc(b.lonn.notat)}</p>` : ''}
        </div>
        <div class="kort"><h3>Balanse</h3>
          <div class="tabell-wrap"><table><thead><tr><th></th><th class="tall">Beregnet</th><th class="tall">Anslag</th><th class="tall">Faktisk ${S.aar}</th></tr></thead>
          <tbody>
            <tr><td>Inntekter</td><td class="tall">${n0(l.utbetaltAar)}</td><td class="tall"><input class="tall" data-bfelt="anslagInntekt" inputmode="decimal" value="${fmt0.format(+b.anslagInntekt || 0)}" style="width:110px;margin:0;margin-left:auto"></td><td class="tall">${n0(r.totInntekt)}</td></tr>
            <tr><td>Utgifter</td><td class="tall">${n0(sum)}</td><td class="tall"><input class="tall" data-bfelt="anslagUtgifter" inputmode="decimal" value="${fmt0.format(+b.anslagUtgifter || 0)}" style="width:110px;margin:0;margin-left:auto"></td><td class="tall">${n0(r.totUtgifter)}</td></tr>
            <tr class="sum"><td>Balanse</td><td class="tall ${fortegn(l.utbetaltAar - sum)}">${n0(l.utbetaltAar - sum)}</td>
              <td class="tall ${fortegn((+b.anslagInntekt || 0) - (+b.anslagUtgifter || 0))}">${n0((+b.anslagInntekt || 0) - (+b.anslagUtgifter || 0))}</td>
              <td class="tall ${fortegn(r.totResultat)}">${n0(r.totResultat)}</td></tr>
          </tbody></table></div>
          <p class="demp liten">«Faktisk» er alt som er registrert under Kvitteringer i ${S.aar}, inkludert sparing.</p>
        </div>
      </div>`;
  },
  etter() {
    const lagreB = (endre) => lagre(S.aar, (d) => endre(d.budsjett));
    $$('[data-bfelt]').forEach((el) => el.addEventListener('change', async () => {
      const sti = el.dataset.bfelt.split('.');
      await lagreB((b) => {
        let o = b; for (const s of sti.slice(0, -1)) o = o[s] ||= {};
        o[sti.at(-1)] = el.type === 'text' || el.tagName === 'TEXTAREA' ? el.value : tolkTall(el.value);
      });
      tegn();
    }));
  },
};
function bfelt(navn, sti, verdi, type = 'tall') {
  return `<label>${navn}<input data-bfelt="${sti}" ${type === 'text' ? 'type="text"' : 'class="tall" inputmode="decimal"'} value="${esc(type === 'text' ? verdi ?? '' : verdi == null ? '' : String(verdi).replace('.', ','))}"></label>`;
}

// ---------- Analyse ----------
const analyse = {
  html(d, r) {
    const a = B.analyse(r);
    const t10 = B.topp10(r, kategorier());
    const modell = (tittel, rader, id) => `<div class="kort"><h3>${tittel}</h3><div class="graf lav"><canvas id="${id}"></canvas></div>
      <table><thead><tr><th></th><th class="tall">Beløp</th><th class="tall">Faktisk</th><th class="tall">Ideelt</th></tr></thead><tbody>
      ${rader.map((x) => `<tr><td>${x.navn}</td><td class="tall">${n0(x.belop)}</td><td class="tall">${pst(x.faktisk)}</td><td class="tall">${pst(x.ideell)}</td></tr>`).join('')}</tbody></table></div>`;
    return `
      ${!r.mndMedData ? '<div class="advarsel">Det er ingen inntekter registrert i dette året ennå, så mange av tallene under blir 0.</div>' : ''}
      <div class="kort"><h3>Utvikling over alle år</h3><div class="graf"><canvas id="gAar"></canvas></div></div>
      <div class="grid g2 mb">
        <div class="kort"><h3>Hvor går pengene?</h3><div class="graf lav"><canvas id="gHvor2"></canvas></div>
          <table><tbody>${a.hovedposter.map(([n, v]) => `<tr><td>${n}</td><td class="tall">${n0(v)}</td><td class="tall demp">${pst(r.totInntekt ? v / r.totInntekt : 0)}</td></tr>`).join('')}</tbody></table></div>
        <div class="kort"><h3>De 10 største utgiftene</h3><div class="graf"><canvas id="gTopp"></canvas></div>
          <p class="demp liten">Sparing er ikke tatt med.</p></div>
      </div>
      <h3>Budsjettmodeller</h3>
      <p class="demp">To kjente tommelfingerregler for hvordan inntekten bør fordeles, sammenlignet med hvordan du faktisk bruker pengene.</p>
      <div class="grid g2 mb">${modell('50/30/20 (Warren og Tyagi)', a.modell502030, 'gM1')}${modell('60 %-løsningen (Richard Jenkins)', a.modell60, 'gM2')}</div>
      <div class="kort"><h3>Sparing</h3>
          <table><tbody>${a.sparing.map(([n, v]) => `<tr><td>${n}</td><td class="tall">${n0(v)}</td></tr>`).join('')}
            <tr class="sum"><td>Sum sparing</td><td class="tall">${n0(a.oktLikviditet + a.sparingJustert)}</td></tr></tbody></table>
          <p class="demp liten">«Økt likviditet» er overskuddet som ble stående på konto.</p>
      </div>`;
  },
  etter(d, r) {
    const a = B.analyse(r);
    const aar = alleAar().filter((x) => L.hent().aar[x]);
    const ra = aar.map((x) => B.regnskap(L.hent().aar[x].transaksjoner));
    graf($('#gAar'), {
      type: 'bar',
      data: { labels: aar, datasets: [
        { label: 'Inntekter', data: ra.map((x) => x.totInntekt), backgroundColor: F('--graf-inn'), borderRadius: 4 },
        { label: 'Utgifter', data: ra.map((x) => x.totUtgifter), backgroundColor: F('--graf-ut'), borderRadius: 4 },
        { type: 'line', label: 'Overskudd', data: ra.map((x) => x.totResultat), borderColor: F('--pluss'), backgroundColor: F('--pluss'), tension: .3 },
      ] },
      options: { scales: { y: { ticks: krTick } }, plugins: { tooltip: krTooltip },
        onClick: (_, el) => { if (el[0]) { S.aar = aar[el[0].index]; location.hash = 'oversikt'; tegn(); } } },
    });
    hvorGrafen($('#gHvor2'), r);
    const t10 = B.topp10(r, kategorier());
    graf($('#gTopp'), {
      type: 'bar', data: { labels: t10.map((x) => (x.kode != null ? x.kode + ' ' : '') + x.navn), datasets: [{ label: 'Utgift', data: t10.map((x) => x.belop), backgroundColor: t10.map((x) => GRUPPEFARGER[gruppeAv(x.kode)]), borderRadius: 4 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: krTooltip }, scales: { x: { ticks: krTick } } },
    });
    const mg = (id, rader) => graf($('#' + id), {
      type: 'bar', data: { labels: rader.map((x) => x.navn), datasets: [
        { label: 'Faktisk', data: rader.map((x) => x.faktisk * 100), backgroundColor: '#5b8def', borderRadius: 4 },
        { label: 'Ideelt', data: rader.map((x) => x.ideell * 100), backgroundColor: F('--graf-inn'), borderRadius: 4 }] },
      options: { scales: { y: { ticks: { callback: (v) => v + ' %' } } }, plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${c.raw.toFixed(1)} %` } } } },
    });
    mg('gM1', a.modell502030); mg('gM2', a.modell60);
  },
};

// ---------- Formue og lån ----------
const PROFILFELT = [
  ['Deg', [['navn', 'Navn', 't'], ['alder', 'Alder'], ['arbeidsgiver', 'Arbeidsgiver', 't'], ['stilling', 'Stilling', 't'], ['stillingsprosent', 'Stillingsprosent (1 = 100 %)'], ['arslonn', 'Årslønn (100 %)'], ['lanekassen', 'Stipend/lån Lånekassen']]],
  ['Bolig', [['boligAdresse', 'Adresse', 't'], ['boligType', 'Boligtype', 't'], ['boligKjopt', 'Kjøpt', 't'], ['boligKjopesum', 'Kjøpesum'], ['boligVerdi', 'Salgsverdi (nøkternt)'], ['boliglan', 'Restgjeld boliglån']]],
  ['Bil', [['bil1Type', 'Biltype', 't'], ['bil1Arsmodell', 'Årsmodell'], ['bil1Kjopesum', 'Kjøpesum'], ['bil1Verdi', 'Antatt salgsverdi'], ['bil1Lan', 'Restgjeld billån'],
           ['bil2Type', 'Bil 2: type', 't'], ['bil2Verdi', 'Bil 2: salgsverdi'], ['bil2Lan', 'Bil 2: restgjeld']]],
  ['Penger og eiendeler', [['bankkonti', 'Saldo alle bankkontoer'], ['bsu', 'Innskutt BSU'], ['fond', 'Fondssparing'], ['aksjerMarked', 'Børsnoterte aksjer'], ['aksjerAndre', 'Andre aksjer'], ['hytteBat', 'Hytte, båt etc.'], ['andreAktiva', 'Andre eiendeler']]],
  ['Gjeld', [['kredittkortgjeld', 'Forfalt kredittkortgjeld'], ['studielan', 'Restgjeld studielån'], ['gjeldPrivate', 'Gjeld til private']]],
  ['Husstand', [['barnehage', 'Antall barn i barnehage'], ['sfo', 'Antall barn i SFO']]],
  ['Person 2 (valgfritt)', [['p2navn', 'Navn', 't'], ['p2alder', 'Alder'], ['p2arbeidsgiver', 'Arbeidsgiver', 't'], ['p2stilling', 'Stilling', 't'], ['p2stillingsprosent', 'Stillingsprosent'], ['p2arslonn', 'Årslønn'], ['p2lanekassen', 'Lånekassen'],
    ['p2bsu', 'BSU'], ['p2kredittkortgjeld', 'Kredittkortgjeld'], ['p2studielan', 'Studielån'], ['p2gjeldPrivate', 'Gjeld til private']]],
];
const formue = {
  html(d) {
    const p = d.profil || {};
    const f = B.formue(p);
    const l = B.lan(p, d.lan);
    const felt = ([k, navn, t]) => `<label>${navn}<input data-profil="${k}" data-type="${t || 'n'}" ${t ? '' : 'class="tall" inputmode="decimal"'} value="${esc(t ? p[k] ?? '' : p[k] == null ? '' : fmt2.format(+p[k]).replace(/,00$/, ''))}"></label>`;
    return `<div class="info">Tallene her er et øyeblikksbilde for ${S.aar}. Oppdater dem gjerne en gang i året. Et nytt år starter med fjorårets tall.</div>
      <div class="grid g4 mb">
        ${nokkel('Eiendeler', kr(f.aktiva))}${nokkel('Gjeld', kr(f.gjeld))}
        ${nokkel('Nettoformue', `<span class="${fortegn(f.netto)}">${kr(f.netto)}</span>`)}${nokkel('Egenkapitalandel', pst(f.egenkapitalandel))}
      </div>
      <div class="grid g2 mb">
        <div class="kort"><h3>Eiendeler og gjeld</h3><div class="graf lav"><canvas id="gFormue"></canvas></div>
          <p class="demp liten"><b>Inntektsskapende</b> formue (bank, BSU, fond, aksjer) gir avkastning. <b>Utgiftsskapende</b> formue (bolig, bil, hytte, båt) koster penger å ha.</p></div>
        <div class="kort"><h3>Hvor mye kan du låne?</h3>
          <p>Med inntekt før skatt på <b>${kr(l.inntekt)}</b> kan banken trolig tilby lån mellom <b>${kr(l.min)}</b> og <b>${kr(l.maks)}</b> (2 til 3,5 ganger inntekten).</p>
          <div class="felt">
            <label>Hva koster boligen du ønsker deg? <input class="tall" data-lan="boligpris" inputmode="decimal" value="${fmt0.format(+d.lan?.boligpris || 0)}"></label>
            <label>Meglerhonorar ved salg av nåværende bolig <input class="tall" data-lan="meglerhonorar" inputmode="decimal" value="${fmt0.format(+d.lan?.meglerhonorar || 0)}"></label>
            <label style="display:flex;align-items:center;color:inherit"><input type="checkbox" data-lan="tinglyses" ${d.lan?.tinglyses ? 'checked' : ''}>Må tinglyses (dokumentavgift 2,5 %)</label>
          </div>
          <div class="resultatliste">
            <span>Boligpris i forhold til årsinntekt</span><span class="tall">${l.faktor.toLocaleString('nb-NO', { maximumFractionDigits: 2 })} ganger</span>
            <span>Dokumentavgift</span><span class="tall">${kr(l.dokumentavgift)}</span>
            <span>Egenkapital uten BSU</span><span class="tall">${pst(l.ekEks)}</span>
            <span>Egenkapital med BSU</span><span class="tall stor">${pst(l.ekInk)}</span>
          </div>
          <details class="mer" style="margin-top:1rem"><summary>Hva vektlegger banken?</summary>
            <p class="liten"><b>Positivt:</b> fast jobb og stigende inntekt, ingen betalingsanmerkninger, egenkapital (10–20 % er bra), avdrag betalt i tide, evne til å spare (særlig BSU), dokumentert orden i økonomien og lavt forbruk, ingen bil eller barn, kausjonister eller foreldre som kan bidra.</p>
            <p class="liten"><b>Negativt:</b> betalingsanmerkninger, fare for arbeidsledighet, kredittkortgjeld, høyt forbruk, overtrukket konto, høy fellesgjeld, personlig næringsdrivende. Banken regner også med at du skal tåle en renteøkning på minst 3 prosentpoeng.</p>
            <p class="demp liten">Kalkulatoren trekker fra 40 000 kr som buffer på bankkonto, slik Excel-arket gjorde.</p>
          </details>
        </div>
      </div>
      ${PROFILFELT.map(([tittel, felter], i) => `<details class="kort" ${i < 5 ? 'open' : ''}><summary><h3 style="display:inline">${tittel}</h3></summary><div class="felt" style="margin-top:.8rem">${felter.map(felt).join('')}</div>
        ${tittel === 'Deg' ? `<p class="demp">Inntekt før skatt: <b>${kr(B.inntektForSkatt(p))}</b></p>` : ''}
        ${tittel === 'Husstand' ? `<p class="demp liten">Barn: ${(p.barn || []).map((b) => esc(b.navn) + (b.alder ? ` (${b.alder} år)` : '')).join(', ') || 'ingen registrert'}</p>` : ''}</details>`).join('')}`;
  },
  etter(d) {
    const f = B.formue(d.profil);
    graf($('#gFormue'), {
      type: 'bar', data: { labels: ['Inntektsskapende', 'Utgiftsskapende', 'Gjeld'], datasets: [{ data: [f.inntektsskapende, f.utgiftsskapende, f.gjeld], backgroundColor: [F('--graf-inn'), '#5b8def', '#e57373'], borderRadius: 6 }] },
      options: { plugins: { legend: { display: false }, tooltip: krTooltip }, scales: { y: { ticks: krTick } } },
    });
    $$('[data-profil]').forEach((el) => el.addEventListener('change', async () => {
      await lagre(S.aar, (dd) => { dd.profil = { ...dd.profil, [el.dataset.profil]: el.dataset.type === 't' ? el.value : tolkTall(el.value) }; }); tegn();
    }));
    $$('[data-lan]').forEach((el) => el.addEventListener('change', async () => {
      await lagre(S.aar, (dd) => { dd.lan = { ...dd.lan, [el.dataset.lan]: el.type === 'checkbox' ? el.checked : tolkTall(el.value) }; }); tegn();
    }));
  },
};

// ---------- Innstillinger ----------
const notatVisning = (rest) => (rest ? `→ notat: «${esc(rest)}»` : '');
function valgtRyddNavn(gi) {
  const valg = $(`input[name=rg${gi}]:checked`)?.value;
  return valg === 'egen' ? $(`[data-egen="${gi}"]`).value.trim() : S.ryddGrupper[gi].varianter[+valg].tekst;
}
// Vis hva som havner i notatet med navnet som er valgt nå
function oppdaterRyddNotat(gi) {
  const gr = S.ryddGrupper[gi]; if (gr.type !== 'butikk') return;
  const til = valgtRyddNavn(gi);
  $$(`[data-rest="${gi}"]`).forEach((el, vi) => { el.innerHTML = notatVisning(restForNavn(gr, gr.varianter[vi], til)); });
}
function ryddKort() {
  const butikker = finnButikkGrupper();
  const dekket = new Map(); butikker.forEach((g2, i) => g2.varianter.forEach((x) => dekket.set(x.tekst, i)));
  const skriv = finnLikeTekster().filter((v) => new Set(v.map((x) => dekket.get(x.tekst) ?? x.tekst)).size > 1)
    .map((v) => ({ type: 'skriv', navn: v, varianter: v }));
  S.ryddGrupper = [...butikker, ...skriv];
  const g = S.ryddGrupper;
  const endret = Object.values(L.hent().aar).some((d) => (d.transaksjoner || []).some((t) => t.tekstOpprinnelig != null));
  return `<div class="kort" id="rydd"><h3>Rydd i forslag under «Hva?»</h3>
    <p>Her er tekster som ser ut til å være samme butikk eller det samme, skrevet litt forskjellig. For hver gruppe: velg riktig navn (eller skriv et nytt), og trykk «Slå sammen». Alle kvitteringene får da samme navn, og det blir bare ett forslag i lista. Det som stod etter butikknavnet (f.eks. sted eller vare) flyttes til notatet. Beløp, datoer og kategorier endres ikke.</p>
    <p class="demp liten">Ta bort haken på en tekst som ikke hører med. Trykk «Ikke like» hvis gruppen ikke er det samme, så vises den ikke igjen.</p>
    ${g.length ? `<details ${S.ryddApen ? 'open' : ''} id="ryddDetaljer"><summary class="knapp">Vis ${g.length} grupper</summary>
      ${g.map((gr, gi) => `<div class="rydd-gruppe">
        <div class="rydd-tittel">${gr.type === 'butikk' ? `Samme butikk: <b>${esc(gr.navn[0].tekst)}</b>` : 'Samme tekst, skrevet forskjellig'}</div>
        ${gr.varianter.map((x, vi) => `<div class="rydd-rad">
          <label class="rydd-navn"><input type="radio" name="rg${gi}" value="${vi}" ${vi === 0 ? 'checked' : ''}> <span>${esc(x.tekst)} <span class="demp">(${x.antall} stk)</span><span class="rydd-rest" data-rest="${gi}">${notatVisning(x.rest)}</span></span></label>
          <label class="rydd-med"><input type="checkbox" data-med="${gi}" value="${vi}" checked> Ta med</label></div>`).join('')}
        <div class="rydd-rad"><label class="rydd-navn"><input type="radio" name="rg${gi}" value="egen"> Eget navn: <input class="rydd-egen" data-egen="${gi}" placeholder="Skriv riktig navn" autocomplete="off"></label></div>
        <div class="knapper"><button class="knapp hoved" data-handling="slaaSammen" data-g="${gi}">Slå sammen</button><button class="knapp" data-handling="ikkeLike" data-g="${gi}">Ikke like</button></div>
      </div>`).join('')}
    </details>` : '<p><b>Ingen like tekster funnet.</b></p>'}
    ${endret ? '<p class="demp liten" style="margin-top:1rem">Den gamle skrivemåten er tatt vare på. <button class="lenke" data-handling="angreRydd">Angre alle sammenslåinger</button></p>' : ''}
  </div>`;
}
const innstillinger = {
  html() {
    const kat = kategorier();
    const antall = Object.values(L.hent().aar).reduce((s, d) => s + (d.transaksjoner?.length || 0), 0);
    return `
      <div class="kort"><h3>Sikkerhetskopi</h3>
        <p>Alle data (${Object.keys(L.hent().aar).length} år, ${fmt0.format(antall)} kvitteringer) lagres trygt i skyen og synkes mellom PC og mobil.</p>
        <div class="knapper">
          <button class="knapp hoved" data-handling="lastNed">⬇ Last ned backup (JSON)</button>
          <button class="knapp" data-handling="excel">⬇ Eksporter til Excel</button>
          <label class="knapp" style="margin:0;color:inherit">⬆ Gjenopprett fra backup-fil<input type="file" id="importFil" accept=".json,application/json" hidden></label>
        </div>
        <p class="demp liten">Gjenoppretting overskriver årene som finnes i filen.</p>
      </div>
      ${(() => { try { return ryddKort(); } catch (e) { console.error(e); return '<div class="kort"><h3>Rydd i forslag</h3><p>Kunne ikke vise forslagene akkurat nå.</p></div>'; } })()}
      <div class="kort"><h3>Farger</h3>
        <p class="demp liten">Velg fargene som er lettest å lese på din skjerm.</p>
        <div class="knapper">
          ${[['blaa', 'Blå'], ['svart', 'Svart/hvit (høy kontrast)'], ['gronn', 'Grønn']].map(([v, n]) => `<button class="knapp ${tema() === v ? 'hoved' : ''}" data-handling="tema" data-tema="${v}">${n}</button>`).join('')}
        </div>
      </div>
      <div class="kort"><h3>Skriftstørrelse</h3>
        <div class="knapper">
          <button class="knapp ${skrift() === 'normal' ? 'hoved' : ''}" data-handling="skrift" data-str="normal">Normal skrift</button>
          <button class="knapp ${skrift() === 'stor' ? 'hoved' : ''}" data-handling="skrift" data-str="stor" style="font-size:1.15em">Større skrift</button>
        </div>
      </div>
      <div class="kort"><h3>Kategorier</h3>
        <p class="demp liten">Du kan gi kategoriene nye navn eller lage nye underkategorier. Koden bestemmer hvilken hovedpost de hører til (f.eks. 37 havner under «Daglig liv»).</p>
        <div class="tabell-wrap"><table><thead><tr><th style="width:80px">Kode</th><th>Navn</th></tr></thead><tbody>
        ${kat.map((k, i) => `<tr><td class="${erHovedgruppe(k.kode) ? '' : 'demp'}">${k.kode}</td><td><input data-katnavn="${i}" value="${esc(k.navn)}" style="margin:0;${erHovedgruppe(k.kode) ? 'font-weight:600' : ''}"></td></tr>`).join('')}
        </tbody></table></div>
        <div class="knapper"><input id="nyKode" placeholder="Ny kode, f.eks. 37 eller 19.2" inputmode="decimal" style="width:180px;margin:0"><input id="nyKatNavn" placeholder="Navn" style="width:220px;margin:0"><button class="knapp" data-handling="nyKategori">Legg til kategori</button></div>
      </div>
      <div class="kort"><h3>Konto</h3>
        <p>${L.demoModus ? 'Demo-modus (ingen sky-lagring).' : 'Innlogget som <b>' + esc(S.bruker?.email || '') + '</b>.'} Du forblir innlogget på denne enheten til du logger ut.</p>
        <button class="knapp" data-handling="loggUt">Logg ut</button>
      </div>`;
  },
  etter() {
    $$('[data-egen]').forEach((el) => el.addEventListener('focus', () => { $(`input[name=rg${el.dataset.egen}][value=egen]`).checked = true; oppdaterRyddNotat(+el.dataset.egen); }));
    $$('[data-egen]').forEach((el) => el.addEventListener('input', () => oppdaterRyddNotat(+el.dataset.egen)));
    $$('#rydd input[type=radio]').forEach((el) => el.addEventListener('change', () => oppdaterRyddNotat(+el.name.slice(2))));
    $('#ryddDetaljer')?.addEventListener('toggle', (e) => { S.ryddApen = e.target.open; });
    $$('[data-katnavn]').forEach((el) => el.addEventListener('change', async () => {
      const kat = kategorier().map((k) => ({ ...k })); kat[+el.dataset.katnavn].navn = el.value.trim() || kat[+el.dataset.katnavn].navn;
      S.stilleRender = true; await L.lagreOppsett({ ...(L.hent().oppsett || {}), kategorier: kat }); toast('Lagret');
    }));
    $('#importFil').addEventListener('change', async (e) => {
      const fil = e.target.files[0]; if (!fil) return;
      try {
        const json = JSON.parse(await fil.text());
        if (json.format !== 'heidis-budsjett' || !json.aar) throw new Error('Dette ser ikke ut som en backup fra Heidis budsjett.');
        const aar = Object.keys(json.aar);
        if (!confirm(`Gjenopprette ${aar.length} år (${aar.join(', ')}) fra filen? Eksisterende data for disse årene blir erstattet.`)) return;
        if (json.kategorier && !json.oppsett) json.oppsett = { kategorier: json.kategorier };
        await L.importer(json); toast('Gjenopprettet ' + aar.length + ' år'); tegn();
      } catch (err) { alert('Kunne ikke lese filen: ' + err.message); }
    });
  },
};

// ---------- Handlinger (klikk) ----------
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-mer]')) { $('#nav').classList.toggle('vis-mer'); return; }
  if (!e.target.closest('.mer-liste')) $('#nav')?.classList.remove('vis-mer');
  const post = e.target.closest('[data-post]');
  if (post) { $('#dlgListe').open && $('#dlgListe').close(); apnePost(post.dataset.post, +post.dataset.aar); return; }
  if (e.target.closest('[data-filter-mangler]')) { S.filterKat = 'mangler'; return; }
  const h = e.target.closest('[data-handling]'); if (!h) return;
  const a = h.dataset.handling;
  if (a === 'loggUt') return L.loggUt();
  if (a === 'slaaSammen') {
    const gi = +h.dataset.g, gr = S.ryddGrupper[gi], v = gr.varianter;
    const valg = $(`input[name=rg${gi}]:checked`)?.value;
    const med = $$(`[data-med="${gi}"]:checked`).map((c) => v[+c.value].tekst);
    const til = valgtRyddNavn(gi);
    if (!til) { alert('Skriv inn det riktige navnet først.'); return; }
    if (med.length < (valg === 'egen' ? 1 : 2)) { alert('Velg minst to tekster å slå sammen.'); return; }
    const valgte = v.filter((x) => med.includes(x.tekst));
    const tilNotat = (x) => (gr.type === 'butikk' ? restForNavn(gr, x, til) : '');
    const antall = valgte.reduce((s2, x) => s2 + (x.tekst === til && !tilNotat(x) ? 0 : x.antall), 0);
    if (!confirm(`Gi ${antall} kvitteringer navnet «${til}»?${valgte.some(tilNotat) ? ' Det som stod etter butikknavnet flyttes til notatet.' : ''}`)) return;
    S.ryddApen = true;
    if (gr.type === 'butikk') await slaaSammenButikk(gr, med, til); else await slaaSammen(med, til);
    toast('Slått sammen'); tegn();
  }
  if (a === 'ikkeLike') {
    const gr = S.ryddGrupper[+h.dataset.g];
    const o = L.hent().oppsett || {};
    const nokkel = gr.type === 'butikk' ? 'b:' + gr.rot : gr.varianter.map((x) => x.tekst).sort().join('|');
    S.ryddApen = true; await L.lagreOppsett({ ...o, ikkeLike: [...(o.ikkeLike || []), nokkel] }); tegn();
  }
  if (a === 'angreRydd') {
    if (!confirm('Sette tilbake alle tekster og notater til slik de var før du slo dem sammen?')) return;
    for (const [aar, d] of Object.entries(L.hent().aar)) {
      if (!(d.transaksjoner || []).some((t) => t.tekstOpprinnelig != null)) continue;
      await lagre(+aar, (x) => { for (const t of x.transaksjoner) if (t.tekstOpprinnelig != null) {
        t.tekst = t.tekstOpprinnelig; delete t.tekstOpprinnelig;
        if (t.notatOpprinnelig != null) { if (t.notatOpprinnelig) t.notat = t.notatOpprinnelig; else delete t.notat; delete t.notatOpprinnelig; }
      } });
    }
    toast('Satt tilbake'); tegn();
  }

  if (a === 'kopierBudsjett') { const fra = L.hent().aar[h.dataset.fra].budsjett; await lagre(S.aar, (d) => { d.budsjett = JSON.parse(JSON.stringify(fra)); }); tegn(); }
  if (a === 'nyttBudsjett') { await lagre(S.aar, (d) => { d.budsjett = { poster: [{ id: nyId(), navn: 'Mat', belop: 0, kat: 31 }], lonn: {} }; }); tegn(); }
  if (a === 'nyPost') { await lagre(S.aar, (d) => { d.budsjett.poster.push({ id: nyId(), navn: 'Ny post', belop: 0 }); }); tegn(); }
  if (a === 'slettPost') { if (confirm('Fjerne denne budsjettposten?')) { await lagre(S.aar, (d) => { d.budsjett.poster.splice(+h.dataset.i, 1); }); tegn(); } }
  if (a === 'tema') { settTema(h.dataset.tema); tegn(); }
  if (a === 'skrift') { settSkrift(h.dataset.str); tegn(); }
  if (a === 'lastNed') lastNedBackup();
  if (a === 'excel') eksporterExcel();
  if (a === 'nyKategori') {
    const kode = Math.round(tolkTall($('#nyKode').value) * 100) / 100, navn = $('#nyKatNavn').value.trim();
    if (!(kode >= 10 && kode <= 119) || !navn) return alert('Skriv inn en kode mellom 10 og 119 og et navn.');
    if (kategorier().some((k) => k.kode === kode)) return alert('Koden finnes allerede.');
    const kat = [...kategorier(), { kode, navn }].sort((x, y) => x.kode - y.kode);
    await L.lagreOppsett({ ...(L.hent().oppsett || {}), kategorier: kat }); tegn();
  }
});

function lastNed(navn, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = navn; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function lastNedBackup() {
  const d = L.hent();
  const fil = { format: 'heidis-budsjett', versjon: 1, eksportert: new Date().toISOString(), oppsett: d.oppsett, aar: d.aar };
  lastNed(`heidis-budsjett-backup-${idag()}.json`, new Blob([JSON.stringify(fil, null, 1)], { type: 'application/json' }));
}
async function eksporterExcel() {
  if (!window.XLSX) {
    await new Promise((ok, feil) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = feil; document.head.appendChild(s); });
  }
  const wb = XLSX.utils.book_new();
  for (const aar of alleAar().filter((a) => L.hent().aar[a]).reverse()) {
    const d = aarData(aar);
    const rader = [['Dato', 'Tekst', 'Ut', 'Inn', 'Kode', 'Kategori', 'Notat']].concat(
      [...d.transaksjoner].sort((a, b) => a.d.localeCompare(b.d)).map((t) => [t.d, t.tekst, t.ut || '', t.inn || '', t.kat ?? '', katNavnRen(t.kat), [t.ref, t.notat].filter(Boolean).join(' ')]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rader), `Kvitteringer ${aar}`);
    const r = B.regnskap(d.transaksjoner);
    const reg = [['Kode', 'Kategori', ...MND3, 'Totalt']];
    const linje = (k, navn, arr) => reg.push([k, navn, ...arr.map((v) => Math.round(v * 100) / 100), Math.round(arr.reduce((a, b) => a + b, 0) * 100) / 100]);
    linje('', 'Inntekter', r.inntekt); linje('', 'Utgifter', r.utgifter); linje('', 'Overskudd', r.resultat); reg.push([]);
    for (const k of kategorier()) linje(k.kode, k.navn, erHovedgruppe(k.kode) ? r.gruppe[k.kode] || new Array(12).fill(0) : r.kat[k.kode] || new Array(12).fill(0));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(reg), `Regnskap ${aar}`);
  }
  XLSX.writeFile(wb, `heidis-budsjett-${idag()}.xlsx`);
}

// ---------- Ny / endre kvittering ----------
let redigerer = null; // { id, aar }
// ---------- Rydd i forslag (like tekster) ----------
function tekstTelling() {
  const cnt = new Map();
  for (const d of Object.values(L.hent().aar)) for (const t of d.transaksjoner || []) { const k = String(t.tekst ?? '').trim(); if (k) cnt.set(k, (cnt.get(k) || 0) + 1); }
  return cnt;
}
function finnLikeTekster() {
  const cnt = tekstTelling();
  const ikke = new Set(L.hent().oppsett?.ikkeLike || []);
  const grp = new Map();
  for (const k of cnt.keys()) { const n = kompakt(k); if (!n) continue; if (!grp.has(n)) grp.set(n, []); grp.get(n).push(k); }
  const nokler = [...grp.keys()];
  const far = new Map(nokler.map((k) => [k, k]));
  const rot = (k) => { while (far.get(k) !== k) k = far.get(k); return k; };
  const botter = new Map();
  for (const k of nokler) { const b = k.slice(0, 3); if (!botter.has(b)) botter.set(b, []); botter.get(b).push(k); }
  for (const liste of botter.values()) for (let i = 0; i < liste.length; i++) for (let j = i + 1; j < liste.length; j++) {
    const a = liste[i], b = liste[j];
    if (Math.min(a.length, b.length) >= 6 && likhet(a, b) >= 0.88) far.set(rot(a), rot(b));
  }
  const samlet = new Map();
  for (const k of nokler) { const r = rot(k); if (!samlet.has(r)) samlet.set(r, []); samlet.get(r).push(...grp.get(k)); }
  return [...samlet.values()].filter((v) => v.length > 1)
    .map((v) => v.sort((a, b) => cnt.get(b) - cnt.get(a)).map((t) => ({ tekst: t, antall: cnt.get(t) })))
    .filter((v) => !ikke.has(v.map((x) => x.tekst).sort().join('|')))
    .sort((a, b) => b.reduce((s, x) => s + x.antall, 0) - a.reduce((s, x) => s + x.antall, 0));
}
// Hvor i teksten slutter «butikknavnet» (n bokstaver/tall i kompakt form)? -1 hvis det ikke passer på et ordskille
function navnSlutt(t, n) {
  let acc = 0;
  for (let i = 0; i < t.length; i++) {
    acc += kompakt(t[i]).length;
    if (acc === n) return i + 1 < t.length && kompakt(t[i + 1]) ? -1 : i + 1;
    if (acc > n) return -1;
  }
  return -1;
}
function resten(t, n) { const i = navnSlutt(t, n); return i < 0 ? '' : t.slice(i).replace(/^[\s,.!:;\-–/+]+/, '').trim(); }
function finnButikkGrupper() {
  const cnt = tekstTelling();
  const ikke = new Set(L.hent().oppsett?.ikkeLike || []);
  const tekster = [...cnt.keys()];
  const nokler = [...new Set(tekster.map(kompakt).filter((k) => k.length >= 3))].sort((a, b) => a.length - b.length);
  const grp = new Map();
  for (const t of tekster) {
    const k = kompakt(t); if (!k) continue;
    const rot = nokler.find((r) => k.startsWith(r) && (r === k || navnSlutt(t, r.length) > 0));
    if (!rot) continue;
    if (!grp.has(rot)) grp.set(rot, []);
    grp.get(rot).push(t);
  }
  const ut = [];
  for (const [rot, liste] of grp) {
    if (liste.length < 2 || !liste.some((t) => kompakt(t) === rot) || !liste.some((t) => kompakt(t) !== rot) || ikke.has('b:' + rot)) continue;
    const stor = (t) => (t[0] !== t[0].toLowerCase() ? 1 : 0);
    const navn = liste.filter((t) => kompakt(t) === rot).sort((a, b) => stor(b) - stor(a) || cnt.get(b) - cnt.get(a));
    const andre = liste.filter((t) => kompakt(t) !== rot).sort((a, b) => cnt.get(b) - cnt.get(a));
    ut.push({ type: 'butikk', rot, navn: navn.map((t) => ({ tekst: t, antall: cnt.get(t) })),
      varianter: [...navn, ...andre].map((t) => ({ tekst: t, antall: cnt.get(t), rest: resten(t, rot.length) })) });
  }
  return ut.sort((a, b) => b.varianter.reduce((s2, x) => s2 + x.antall, 0) - a.varianter.reduce((s2, x) => s2 + x.antall, 0));
}
// Det som skal til notatet når varianten x får navnet «til». Det som allerede står i det valgte navnet, gjentas ikke i notatet
function restForNavn(gruppe, x, til) {
  const k = kompakt(x.tekst), n = kompakt(til);
  if (k === n) return '';
  if (n.length > gruppe.rot.length && k.startsWith(n) && navnSlutt(x.tekst, n.length) > 0) return resten(x.tekst, n.length);
  return x.rest;
}
async function slaaSammenButikk(gruppe, med, til) {
  const rest = new Map(gruppe.varianter.filter((x) => med.includes(x.tekst)).map((x) => [x.tekst, restForNavn(gruppe, x, til)]));
  for (const [aar, d] of Object.entries(L.hent().aar)) {
    if (!(d.transaksjoner || []).some((t) => rest.has(String(t.tekst ?? '').trim()))) continue;
    await lagre(+aar, (x) => {
      for (const t of x.transaksjoner) {
        const k = String(t.tekst ?? '').trim(); if (!rest.has(k) || (t.tekst === til && !rest.get(k))) continue;
        t.tekstOpprinnelig ??= t.tekst; t.notatOpprinnelig ??= t.notat ?? '';
        t.tekst = til;
        const r = rest.get(k); if (r) t.notat = [r, t.notat].filter(Boolean).join(' · ');
      }
    });
  }
}
async function slaaSammen(fra, til) {
  const fraSett = new Set(fra);
  for (const [aar, d] of Object.entries(L.hent().aar)) {
    if (!(d.transaksjoner || []).some((t) => fraSett.has(String(t.tekst ?? '').trim()) && t.tekst !== til)) continue;
    await lagre(+aar, (x) => { for (const t of x.transaksjoner) if (fraSett.has(String(t.tekst ?? '').trim()) && t.tekst !== til) { t.tekstOpprinnelig ??= t.tekst; t.tekst = til; } });
  }
}
function tekstForslag() {
  // Per tekst: antall ganger brukt, siste kategori, siste beløp og siste dato (nyeste først)
  const kart = new Map();
  const alle = Object.values(L.hent().aar).flatMap((d) => d.transaksjoner || []).sort((a, b) => b.d.localeCompare(a.d));
  const cnt = tekstTelling();
  for (const t of alle) {
    const k = String(t.tekst ?? '').trim(); if (!k) continue;
    const n = kompakt(k) || k.toLowerCase(); const f = kart.get(n);
    if (f) { f.antall++; if (cnt.get(k) > cnt.get(f.tekst)) f.tekst = k; continue; }
    if (t.kat == null) continue;
    kart.set(n, { tekst: k, kat: t.kat, inn: !!t.inn && !t.ut, belop: Math.abs((t.ut || 0) - (t.inn || 0)) || t.ut || t.inn || 0, d: t.d, antall: 1 });
  }
  return kart;
}
let forslag = new Map();
function apnePost(id = null, aar = S.aar) {
  lagrer = false;
  forslag = tekstForslag();
  lukkKombo();
  redigerer = id ? { id, aar } : null;
  const t = id ? aarData(aar).transaksjoner.find((x) => x.id === id) : null;
  $('#postTittel').textContent = t ? 'Endre kvittering' : 'Ny kvittering';
  $('#pSlett').hidden = !t; $('#pLagreNy').hidden = !!t;
  const inn = t ? (erInntekt(t.kat) || (!t.ut && !!t.inn)) : false;
  $(`input[name=retning][value=${inn ? 'inn' : 'ut'}]`).checked = true;
  $('#pTekst').value = t?.tekst || '';
  $('#pBelop').value = t ? fmt2.format(Math.abs((t.ut || 0) - (t.inn || 0)) || t.ut || t.inn || 0) : '';
  const standardDato = S.aar === new Date().getFullYear() ? idag() : `${S.aar}-01-01`;
  $('#pDato').value = t?.d || standardDato;
  $('#pNotat').value = [t?.ref, t?.notat].filter(Boolean).join(' · ');
  oppdaterKatValg(inn, t?.kat ?? (inn ? 11 : ''));
  $('#pHint').textContent = '';
  $('#dlgPost').showModal();
  setTimeout(() => (t ? $('#pBelop') : $('#pTekst')).focus(), 30);
}
function oppdaterKatValg(inn, valgt) {
  const kat = kategorier().filter((k) => erInntekt(k.kode) === inn);
  $('#pKat').innerHTML = `<option value="" disabled ${valgt === '' || valgt == null ? 'selected' : ''}>Velg kategori …</option>` +
    katValg(kat, valgt).replace(/<optgroup label="[^"]*">\s*<\/optgroup>/g, '');
}
$$('input[name=retning]').forEach((r) => r.addEventListener('change', () => oppdaterKatValg(r.value === 'inn' && r.checked, r.value === 'inn' ? 11 : '')));
// «Hva?»: egen nedtrekksliste som filtrerer mens man skriver (mest brukte først)
let komboTreff = [], komboValgt = -1;
function lukkKombo() { $('#tekstListe').hidden = true; $('#pTekst').setAttribute('aria-expanded', 'false'); komboTreff = []; komboValgt = -1; }
function visKombo() {
  const q = $('#pTekst').value.trim().toLowerCase();
  if (!q) { lukkKombo(); return; }
  const alle = [...forslag.values()].filter((f) => f.tekst.toLowerCase().includes(q) && f.tekst.toLowerCase() !== q);
  const poeng = (f) => (f.tekst.toLowerCase().startsWith(q) ? 0 : 1);
  komboTreff = alle.sort((a, b) => poeng(a) - poeng(b) || b.antall - a.antall || b.d.localeCompare(a.d)).slice(0, 8);
  if (!komboTreff.length) { lukkKombo(); return; }
  komboValgt = -1;
  tegnKombo();
  $('#tekstListe').hidden = false; $('#pTekst').setAttribute('aria-expanded', 'true');
}
function tegnKombo() {
  $('#tekstListe').innerHTML = komboTreff.map((f, i) => `<div class="kombo-valg ${i === komboValgt ? 'aktiv' : ''}" role="option" data-i="${i}">
    <span class="kombo-tekst">${esc(f.tekst)}</span><span class="kombo-info">${esc(katNavn(f.kat))} · sist ${kr2(f.belop)}</span></div>`).join('');
}
function velgKombo(i) {
  const f = komboTreff[i]; if (!f) return;
  $('#pTekst').value = f.tekst; lukkKombo(); bruktForslag(f);
  $('#pBelop').focus();
}
$('#tekstListe').addEventListener('mousedown', (e) => { const el = e.target.closest('[data-i]'); if (el) { e.preventDefault(); velgKombo(+el.dataset.i); } });
$('#pTekst').addEventListener('keydown', (e) => {
  if ($('#tekstListe').hidden) { if (e.key === 'ArrowDown') visKombo(); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); komboValgt = Math.min(komboTreff.length - 1, komboValgt + 1); tegnKombo(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); komboValgt = Math.max(0, komboValgt - 1); tegnKombo(); }
  else if (e.key === 'Enter' && komboValgt >= 0) { e.preventDefault(); velgKombo(komboValgt); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); lukkKombo(); }
});
$('#pTekst').addEventListener('blur', () => setTimeout(lukkKombo, 150));
function bruktForslag(f) {
  const inn = erInntekt(f.kat);
  $(`input[name=retning][value=${inn ? 'inn' : 'ut'}]`).checked = true;
  oppdaterKatValg(inn, f.kat);
  $('#pHint').textContent = `Kategori foreslått ut fra tidligere: ${katNavn(f.kat)}`;
}
$('#pTekst').addEventListener('input', () => {
  visKombo();
  const f = forslag.get($('#pTekst').value.trim().toLowerCase());
  if (!f) return;
  const inn = erInntekt(f.kat);
  $(`input[name=retning][value=${inn ? 'inn' : 'ut'}]`).checked = true;
  oppdaterKatValg(inn, f.kat);
  $('#pHint').textContent = `Kategori foreslått ut fra tidligere: ${katNavn(f.kat)}`;
});
// ---------- Varsel om dobbeltført kvittering ----------
const langDato = (d) => `${+d.slice(8, 10)}. ${MND[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
function dobbeltKort(t, etikett, forklaring = '') {
  return `<div class="dobbelt-kort"><div class="dobbelt-etikett">${etikett}</div>
    <div class="dobbelt-linje"><span>${esc(t.tekst)}</span><span class="dobbelt-belop">${kr2(Math.abs((t.ut || 0) - (t.inn || 0)))}</span></div>
    <div>${langDato(t.d)}</div><div>${esc(katNavn(t.kat))}</div>${t.notat ? `<div>Notat: ${esc(t.notat)}</div>` : ''}
    ${forklaring ? `<div class="dobbelt-hvorfor">${forklaring}</div>` : ''}</div>`;
}
function hvorfor(x) {
  if (x.sikker) return 'Samme dato, samme beløp og samme navn.';
  if (x.sammeNavn) return `Samme beløp og navn. Bare ${x.dager} dag${x.dager > 1 ? 'er' : ''} imellom.`;
  return 'Samme dato og samme beløp, men et annet navn.';
}
/** Viser varselet og venter på svar: 'lagre', 'ikke' eller 'tilbake' (Esc) */
function sporOmDobbelt(t, treff) {
  const dlg = $('#dlgDobbelt');
  $('#dobbeltTittel').textContent = treff[0].sikker ? 'Denne er allerede ført' : 'Denne kan være ført fra før';
  $('#dobbeltInnhold').innerHTML = dobbeltKort(t, 'Du skriver nå') +
    treff.slice(0, 3).map((x) => dobbeltKort(x.t, 'Ført fra før', hvorfor(x))).join('') +
    (treff.length > 3 ? `<p>Og ${treff.length - 3} til som ligner.</p>` : '');
  dlg.returnValue = '';
  dlg.showModal();
  dlg.scrollTop = 0;
  return new Promise((ok) => dlg.addEventListener('close', () => ok(dlg.returnValue || 'tilbake'), { once: true }));
}
let lagrer = false; // hindrer at et dobbeltklikk på «Lagre» fører kvitteringen to ganger
async function lagrePost(ny) {
  if (lagrer) return;
  lagrer = true;
  try { await lagrePostNaa(ny); } finally { lagrer = false; }
}
async function lagrePostNaa(ny) {
  const skjema = $('#postSkjema');
  if (!skjema.reportValidity()) return;
  const belop = tolkTall($('#pBelop').value);
  if (!belop) { $('#pBelop').focus(); return; }
  const kat = +$('#pKat').value;
  const inn = $('input[name=retning]:checked').value === 'inn';
  const dato = $('#pDato').value; const aar = +dato.slice(0, 4);
  const gammel = redigerer ? aarData(redigerer.aar).transaksjoner.find((x) => x.id === redigerer.id) : null;
  const t = { id: gammel?.id || nyId(), d: dato, tekst: $('#pTekst').value.trim(), kat, [inn ? 'inn' : 'ut']: Math.abs(belop) };
  const notat = $('#pNotat').value.trim(); if (notat) t.notat = notat;
  // Ved endring varsles det bare hvis dato, beløp eller navn er endret
  const uendret = gammel && gammel.d === t.d && String(gammel.tekst ?? '').trim() === t.tekst &&
    Math.abs(((gammel.ut || 0) - (gammel.inn || 0)) - ((t.ut || 0) - (t.inn || 0))) < 0.005;
  const treff = uendret ? [] : finnDobbelt(t, [aar - 1, aar, aar + 1].flatMap((a) => L.hent().aar[a]?.transaksjoner || []));
  if (treff.length) {
    const svar = await sporOmDobbelt(t, treff);
    if (svar === 'tilbake') return;
    if (svar === 'ikke') {
      if (ny) { apnePost(); $('#pDato').value = dato; } else $('#dlgPost').close();
      toast(gammel ? 'Endringen ble ikke lagret' : 'Ikke lagret');
      return;
    }
  }
  if (redigerer && redigerer.aar !== aar) await lagre(redigerer.aar, (d) => { d.transaksjoner = d.transaksjoner.filter((x) => x.id !== redigerer.id); });
  await lagre(aar, (d) => {
    const i = d.transaksjoner.findIndex((x) => x.id === t.id);
    if (i >= 0) d.transaksjoner[i] = t; else d.transaksjoner.push(t);
    d.transaksjoner.sort((a, b) => a.d.localeCompare(b.d));
  });
  // Vis hva som er igjen av månedsbudsjettet for denne posten
  const mnd = +dato.slice(5, 7) - 1;
  const bud = aarData(aar).budsjett;
  const post = !inn && bud ? B.maanedsbudsjett(bud, B.regnskap(aarData(aar).transaksjoner), mnd).poster.find((p) => p.kat === kat) : null;
  if (post) toast(`Lagret. ${post.navn} i ${MND[mnd]}: ${post.igjen < -0.5 ? 'over med ' + kr(-post.igjen) : kr(post.igjen) + ' igjen'}`, 5000);
  else toast(`Lagret: ${t.tekst || katNavn(kat)} ${kr2(belop)}`);
  if (aar !== S.aar) S.aar = aar;
  S.mnd = mnd;
  tegn();
  if (ny) { const dato0 = $('#pDato').value; apnePost(); $('#pDato').value = dato0; }
  else $('#dlgPost').close();
}
$('#postSkjema').addEventListener('submit', (e) => { e.preventDefault(); lagrePost(false); });
$('#pLagreNy').addEventListener('click', () => lagrePost(true));
$('#pAvbryt').addEventListener('click', () => $('#dlgPost').close());
$('#pSlett').addEventListener('click', async () => {
  if (!redigerer || !confirm('Slette denne kvitteringen?')) return;
  const { id, aar } = redigerer;
  await lagre(aar, (d) => { d.transaksjoner = d.transaksjoner.filter((x) => x.id !== id); });
  $('#dlgPost').close(); toast('Slettet'); tegn();
});

// ---------- Oppstart ----------
$('#nyKnapp').onclick = () => apnePost();
$('#fab').onclick = () => apnePost();
$('#loggUt').onclick = () => L.loggUt();
$('#aarValg').onchange = (e) => { S.aar = +e.target.value; tegn(); };
$('#aarForrige').onclick = () => { S.aar--; tegn(); };
$('#aarNeste').onclick = () => { S.aar++; tegn(); };
window.addEventListener('hashchange', gaaTil);
document.addEventListener('keydown', (e) => {
  if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('#app').hidden && !$('#dlgPost').open && !$('#dlgBeskjed').open) { e.preventDefault(); apnePost(); }
});

$('#loginSkjema').addEventListener('submit', async (e) => {
  e.preventDefault();
  const feil = $('#loginFeil'); feil.hidden = true;
  try { await L.loggInn($('#epost').value.trim(), $('#passord').value); }
  catch (err) {
    feil.textContent = /invalid|wrong|user-not-found|credential/i.test(err.code || err.message) ? 'Feil e-post eller passord.' : /too-many/i.test(err.code || '') ? 'For mange forsøk. Vent litt og prøv igjen.' : 'Kunne ikke logge inn: ' + err.message;
    feil.hidden = false;
  }
});
$('#glemt').addEventListener('click', async () => {
  const ep = $('#epost').value.trim();
  if (!ep) { $('#epost').focus(); alert('Skriv inn e-postadressen først.'); return; }
  try { await L.glemtPassord(ep); alert('Hvis adressen er registrert, er det sendt en e-post med lenke for å lage nytt passord.'); }
  catch (err) { alert('Kunne ikke sende: ' + err.message); }
});

L.paaEndring(() => {
  if ($('#app').hidden) return;
  if (S.stilleRender) { S.stilleRender = false; return; }
  const a = document.activeElement;
  if (a && $('#side').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; // ikke forstyrr mens hun skriver
  tegn();
});

L.start(
  (bruker) => {
    S.bruker = bruker;
    $('#laster').hidden = true; $('#login').hidden = true; $('#app').hidden = false;
    gaaTil();
    if (!$('#dlgBeskjed').open) $('#dlgBeskjed').showModal();
  },
  () => {
    $('#dlgBeskjed').close();
    $('#laster').hidden = true; $('#app').hidden = true; $('#login').hidden = false;
    $('#demoTekst').hidden = !L.demoModus;
  },
).catch((e) => { console.error(e); $('#laster').innerHTML = '<p class="feil">Kunne ikke starte appen: ' + esc(e.message) + '</p>'; });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
