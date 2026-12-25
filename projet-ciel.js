// ===== Page Projet : un seul fond derrière toute la page =====
// Il va du crème au corail, puis revient au crème, avec les ciels clairs du quiz (--alt-12 à --alt-8). D'une partie à la suivante, il ne passe qu'à la teinte voisine,
// et il prend tout un écran pour le faire : aucune coupure, et le texte garde la même encre partout.
import { creerTrace, couleur } from './courant.js';
import { borner } from './ressort.js';

const PARTIES = [['.pj-manifeste', 11], ['.pj-duel', 10], ['.pj-trio', 9], ['.pj-prix', 8], ['.pj-plis', 9], ['.pj-fabrique', 10], ['#donnees', 11], ['#credits', 12]];

export function creerCiel(page) {
  const fond = Object.assign(document.createElement('div'), { className: 'pj-fond' }), sommaire = page.querySelector('.sommaire');
  fond.setAttribute('aria-hidden', 'true');
  page.prepend(fond);
  const trace = creerTrace({ classe: 'pj-trace', teinte: couleur('--ink') });
  if (trace) fond.append(trace.canvas);
  const ciels = Array.from({ length: 13 }, (_, i) => couleur(`--alt-${i}`)), parties = PARTIES.map(([s, n]) => [page.querySelector(s), n]);
  let vu = -1, avant = 0;
  function image() {
    if (page.hidden) return;
    let n = 12;
    for (const [e, but] of parties) { const k = borner(0, 1, 1 - e.getBoundingClientRect().top / innerHeight); n += (but - n) * k * k * (3 - 2 * k); }      // du moment où la partie entre en bas à celui où elle touche le haut
    if (Math.abs(n - vu) < 1e-3) return;
    vu = n;
    const i = Math.min(11, Math.floor(n)), k = n - i, ton = `rgb(${ciels[i].map((v, j) => Math.round((v + (ciels[i + 1][j] - v) * k) * 255))})`;
    fond.style.backgroundColor = ton;
    sommaire.style.setProperty('--pj-ton', ton);                   // le tour des mots du sommaire
  }
  if (window.gsap) gsap.ticker.add(t => { image(); if (!page.hidden) trace?.avancer(Math.min(0.05, t - avant)); avant = t; });
  else { addEventListener('scroll', image, { passive: true }); page.addEventListener('page:entree', image); }
  image();
}
