// ===== Le pied de page de l'accueil : ce qui bouge pendant que l'écran du casque se soulève =====
// Tout suit le défilement, dans les deux sens : rien ne se joue tout seul. En mouvement réduit, tout est déjà en place.
import { creerRelief } from './relief.js';
import { creerTrace, couleur } from './courant.js';

// ----- Réglages -----
const RETARD  = 0.3;                   // les textes partent 30 % d'écran plus bas, et rattrapent leur place
const LETTRES = { debut: 0, ecart: 0.055, duree: 0.5, bas: 1.35, penche: 9 };      // en parts du trajet, puis en hauteurs de lettre et en degrés
const VOL     = { debut: 0.3, fin: 1 };
const VAGUE   = 0.3;                   // hauteur de la route, de part et d'autre du milieu des lettres
const TIRET   = [11, 12];              // px : un trait, un vide
const BOUCLE  = 180;                   // px : place à droite du mot à partir de laquelle la route fait une boucle
const AVION   = [44, 84];              // px : longueur, sur téléphone et sur grand écran
const calme   = !window.gsap || matchMedia('(prefers-reduced-motion: reduce)').matches;

const page = document.querySelector('.page-accueil'), piste = page.querySelector('.hero-track'), hero = page.querySelector('.hero');
const pied = page.querySelector('.pied'), corps = pied.querySelector('.pied-corps'), mot = pied.querySelector('.pied-mot');
const borner = v => Math.min(1, Math.max(0, v)), poser = t => 1 - (1 - t) ** 3;

// ----- Le mot, et la route -----
const NS = 'http://www.w3.org/2000/svg';
const svg = (balise, attributs, parent) => { const e = document.createElementNS(NS, balise); for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v); parent?.append(e); return e; };
const titre = creerRelief('p', 'Periple', { vivant: !calme, logo: [0] }), lettres = [...titre.querySelectorAll('.lettre')];
const dessous = svg('svg', { class: 'pied-route', 'aria-hidden': 'true' }), dessus = svg('svg', { class: 'pied-route', 'aria-hidden': 'true' });
mot.replaceChildren(dessous, titre, dessus);
const coupe = svg('clipPath', { id: 'pied-devant' }, svg('defs', {}, dessus));
const derriere = svg('path', {}, dessous), devant = svg('path', { 'clip-path': 'url(#pied-devant)' }, dessus);
// L'avion du globe (vol.js), vu de dessus, le nez vers la droite. Une unité = sa longueur
const avion = svg('g', { class: 'pied-avion' }, dessus);
svg('path', { d: 'M.5 0C.5.05.4.1.3.11L.17.115-.1.52H-.21L-.1.115-.3.09-.41.21H-.5L-.46 0-.5-.21H-.41L-.3-.09-.1-.115-.21-.52H-.1L.17-.115.3-.11C.4-.1.5-.05.5 0Z' }, avion);

let M = { course: 0, ecran: 1, corps: 1, mot: 1, long: 0, route: [[0, 0, 0], [0, 0, 0]], avion: 60 }, dernier = -1;

// Les points de la route, calculés une fois : [x, y, distance depuis le départ]. Les demander au SVG à chaque image coûtait plusieurs millisecondes
function semer(d) {
  const n = d.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number), route = [[n[0], n[1], 0]];
  for (let i = 2, [x, y] = n; i < n.length; i += 6) {
    const [a, b, e, f, g, h] = n.slice(i, i + 6);
    for (let j = 1; j <= 60; j++) {
      const t = j / 60, u = 1 - t, px = u ** 3 * x + 3 * u * u * t * a + 3 * u * t * t * e + t ** 3 * g, py = u ** 3 * y + 3 * u * u * t * b + 3 * u * t * t * f + t ** 3 * h, q = route.at(-1);
      route.push([px, py, q[2] + Math.hypot(px - q[0], py - q[1])]);
    }
    x = g; y = h;
  }
  return route;
}
function point(distance) {
  let a = 0, b = M.route.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (M.route[m][2] <= distance) a = m; else b = m; }
  const [p, q] = [M.route[a], M.route[b]], t = borner((distance - p[2]) / (q[2] - p[2] || 1));
  return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t };
}

function mesurer() {
  if (page.hidden || !mot.clientWidth) return;
  const l = mot.clientWidth, H = hero.offsetHeight;
  M.course = piste.offsetHeight - H; M.ecran = H;
  // Le mot prend toute la largeur, sauf sur un écran large et bas, où les textes gardent leur place
  const px = parseFloat(getComputedStyle(titre).fontSize) || 100, mots = titre.querySelector('.mot'), rapport = mots.offsetWidth / px;
  const libre = H - corps.querySelector('.pied-haut').offsetHeight - corps.querySelector('.pied-bas').offsetHeight - parseFloat(getComputedStyle(corps).paddingTop) - parseFloat(getComputedStyle(corps).paddingBottom) - 40;
  const taille = l < 700 ? l / rapport : Math.min(l / rapport, Math.max(80, libre / 0.92));
  if (Math.abs(taille - px) > 0.5) mot.style.setProperty('--mot', `${taille.toFixed(1)}px`);
  // Plus haut que la fenêtre (petit téléphone) : on le découvre par le haut, puis il défile
  pied.style.setProperty('--pied-cale', `${Math.min(0, innerHeight - pied.offsetHeight)}px`);

  const cases = lettres.map(e => [e.offsetLeft + (e.offsetParent === mot ? 0 : e.offsetParent.offsetLeft), e.offsetWidth]);
  const h = M.mot = titre.offsetHeight, milieu = h * 0.5, bords = [cases[0][0], ...cases.map(([x, w]) => x + w)];
  // La route : elle arrive de gauche, monte et descend d'une lettre à l'autre. S'il reste de la place à droite du mot, elle y fait une boucle
  const points = [[-l * 0.12, milieu + h * VAGUE * 0.4], ...bords.map((x, i) => [x, milieu + (i % 2 ? -1 : 1) * h * VAGUE])];
  let d = `M${points[0].join(' ')}`;
  for (let i = 1; i < points.length; i++) { const [a, b] = [points[i - 1], points[i]], t = (b[0] - a[0]) * 0.5; d += `C${a[0] + t} ${a[1]} ${b[0] - t} ${b[1]} ${b.join(' ')}`; }
  const [x0, y0] = points.at(-1), place = l - x0;
  if (place > BOUCLE) {
    const r = Math.min(place * 0.2, h * 0.24), x = x0 + place * 0.46, y = milieu + r * 1.15, c = r * 0.5523, xf = l - place * 0.06, yf = milieu - h * 0.34;
    d += `C${x0 + place * 0.2} ${y0} ${x - place * 0.24} ${y} ${x} ${y}C${x + c} ${y} ${x + r} ${y - r + c} ${x + r} ${y - r}C${x + r} ${y - r - c} ${x + c} ${y - 2 * r} ${x} ${y - 2 * r}`
      + `C${x - c} ${y - 2 * r} ${x - r} ${y - r - c} ${x - r} ${y - r}C${x - r} ${y - r + c} ${x - c} ${y} ${x} ${y}C${x + place * 0.24} ${y} ${xf - place * 0.08} ${yf + h * 0.3} ${xf} ${yf}`;
  }
  M.avion = AVION[0] + (AVION[1] - AVION[0]) * borner((l - 360) / 1000);
  derriere.setAttribute('d', d); devant.setAttribute('d', d);
  M.route = semer(d); M.long = M.route.at(-1)[2];
  coupe.replaceChildren(...cases.flatMap(([x, w], i) => (i % 2 ? [] : [svg('rect', { x, y: -h, width: w, height: h * 3 })])));
  dernier = -1;
}

function dessiner(p) {
  hero.style.setProperty('--leve', borner(p * 12).toFixed(3));
  if (window.Scroll) Scroll.leve = p;                                // le casque se retire : la scène rend ses aigus à la musique
  const k = calme ? 1 : p;
  corps.style.transform = k < 1 ? `translateY(${(M.ecran * RETARD * (1 - k)).toFixed(1)}px)` : '';
  lettres.forEach((e, i) => {
    const r = 1 - poser(borner((k - LETTRES.debut - i * LETTRES.ecart) / LETTRES.duree));
    e.style.transform = r ? `translateY(${(M.mot * LETTRES.bas * r).toFixed(1)}px) rotate(${(LETTRES.penche * r * (i % 2 ? -1 : 1)).toFixed(2)}deg)` : '';
  });
  const fait = M.long * borner((k - VOL.debut) / (VOL.fin - VOL.debut)), [plein, vide] = TIRET;
  let tirets = '';
  for (let x = 0; x < fait; x += plein + vide) tirets += `${Math.min(plein, fait - x).toFixed(1)} ${x + plein + vide < fait ? vide : 1e5} `;
  for (const e of [derriere, devant]) { e.style.display = fait > 1 ? '' : 'none'; e.setAttribute('stroke-dasharray', tirets.trim() || '0 1'); }
  const a = point(fait), b = point(Math.max(0, fait - 6)), c = point(Math.min(M.long, fait + 6));
  avion.style.display = fait > 1 ? '' : 'none';
  avion.setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${(Math.atan2(c.y - b.y, c.x - b.x) * 180 / Math.PI).toFixed(1)}) scale(${M.avion.toFixed(1)})`);
}

// ----- À chaque image, seulement quand la hauteur a changé. Pendant une transition, la page défile dans son propre cadre -----
let eau = null;
function image(_, ms = 16) {
  if (page.hidden) return;
  const y = page.classList.contains('page--entre') ? page.scrollTop : page.inert ? null : scrollY;
  if (y === null) return;
  const p = borner((y - M.course) / M.ecran);
  if (Math.abs(p - dernier) > 1e-4) dessiner(dernier = p);
  if (p > 0) eau?.avancer(ms / 1000);
}
new ResizeObserver(() => { mesurer(); image(); }).observe(pied);
new ResizeObserver(() => { mesurer(); image(); }).observe(titre);
addEventListener('resize', () => { mesurer(); image(); });
page.addEventListener('page:entree', () => { mesurer(); image(); });
mesurer(); image();
if (window.gsap) gsap.ticker.add(image); else addEventListener('scroll', () => image(), { passive: true });

// L'eau que la souris remue, comme partout sur le site. La préparer bloque l'écran 0,1 s : on attend que l'astronaute soit posé et que rien ne bouge depuis une seconde
(async () => {
  let geste = performance.now();
  for (const t of ['scroll', 'wheel', 'pointermove', 'touchmove']) addEventListener(t, () => { geste = performance.now(); }, { passive: true });
  while (document.documentElement.classList.contains('is-arriving') || page.hidden || window.Pages?.occupe || performance.now() - geste < 1000) await new Promise(r => setTimeout(r, 200));
  eau = creerTrace({ classe: 'pied-eau', teinte: couleur('--ink') });
  if (eau) pied.prepend(eau.canvas);
})();

// ----- Boutons et clavier : le pied de page est sous l'écran, donc une touche Tab doit aussi le découvrir -----
pied.querySelector('.pied-remonter').addEventListener('click', () => window.Scroll?.remonter?.() ?? scrollTo(0, 0));
pied.addEventListener('focusin', e => { if (dernier < 0.98 && e.target.matches(':focus-visible')) window.Scroll?.bas?.(); });
hero.addEventListener('focusin', e => { if (dernier > 0.02 && e.target.matches(':focus-visible')) window.Scroll?.dive?.(); });
