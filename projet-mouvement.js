// ===== Page Projet : tout ce qui bouge avec la lecture =====
// Les textes montent derrière un cache avec les outils du quiz (quiz-mouvement.js). Le reste suit le défilement, dans les deux sens :
// chaque scène reçoit une avance de 0 à 1, écrite dans une variable CSS (--pj-…). Sans mouvement, projet.css garde les valeurs finales.
import { vivant, ouvrirTexte, ouvrirRelief, defilement } from './quiz-mouvement.js';
import { borner } from './ressort.js';

const poser = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), entre = (a, b, t) => a + (b - a) * t;
const VOYAGE = [0.04, 0.96];            // en parts de la descente : quand les trois objets quittent le titre, et quand ils sont rangés dans la phrase

export function animer(page) {
  ajusterOutils(page);
  if (!vivant) return;
  const un = s => page.querySelector(s), tous = s => [...page.querySelectorAll(s)];

  // ----- Une seule fois, quand le texte arrive à l'écran -----
  const aOuvrir = new Map(), oeil = new IntersectionObserver(vus => { for (const { isIntersecting, target } of vus) if (isIntersecting) { oeil.unobserve(target); aOuvrir.get(target)(); } }, { rootMargin: '0px 0px -14% 0px' });
  const quand = (e, fait) => { aOuvrir.set(e, fait); oeil.observe(e); };
  tous('h2.relief, .pj-panneau h4').forEach(e => { e.classList.add('attend'); quand(e.parentElement.matches('.pj-panneau-texte') ? e.parentElement : e, () => ouvrirRelief(e)); });
  tous('.pj-grand, .pj-enorme, .pj-titre, .pj-trio p, .pj-prix > .pj-texte, #donnees > .pj-texte, #credits > .pj-texte, .pj-panneau-texte > p').forEach(e => { e.classList.add('attend'); quand(e, () => ouvrirTexte(e)); });
  tous('.pj-plis summary, .pj-fichiers tbody tr, .pj-sources tbody tr, .pj-generique > div, .pj-outils > div').forEach(e => { e.classList.add('pj-monte'); quand(e, () => e.classList.add('est-monte')); });

  // ----- À chaque image : on lit toutes les places, puis on écrit -----
  const suivis = [], suivre = (e, avance, ecrire) => { if (e) suivis.push({ e, avance, ecrire, vu: -1 }); };
  const varie = (e, nom) => v => e.style.setProperty(nom, v.toFixed(4));
  const arrive = (debut, fin) => (r, H) => borner(0, 1, (H * debut - r.top) / (H * (debut - fin)));      // de 0 quand le haut est à « debut » de l'écran, à 1 quand il est à « fin »
  const colle = (r, H) => borner(0, 1, -r.top / Math.max(1, r.height - H));
  const phrase = un('.pj-manifeste');
  suivre(phrase, (r, H) => borner(0, 1, (colle(r, H) - 0.02) / 0.8), varie(phrase.querySelector('.pj-peint'), '--pj-lu'));
  const duel = un('.pj-duel-lignes');
  suivre(duel, (r, H) => poser(arrive(0.75, 0.02)(r, H)), varie(duel, '--pj-arrive'));
  const panneaux = tous('.pj-panneau');
  panneaux.forEach((p, i) => {
    suivre(p, arrive(0.9, 0.1), varie(p, '--pj-arrive'));
    if (panneaux[i + 1]) suivre(panneaux[i + 1], arrive(1, 0), varie(p, '--pj-recule'));
  });
  tous('.pj-modele-groupe > ul').forEach(e => suivre(e, arrive(0.8, 0.35), varie(e, '--pj-arrive')));
  tous('.pj-limites li').forEach(e => suivre(e, arrive(0.86, 0.42), varie(e.firstChild, '--pj-lu')));

  // ----- L'ouverture : trois objets descendent se ranger dans la phrase -----
  const ciel = un('.pj-ciel'), titre = un('h1');
  const places = tous('.pj-manifeste .pj-mini'), voyageurs = tous('.pj-voyageurs > span').map((e, i) => ({ e, dessin: e.firstElementChild, place: places[i], rang: i, entree: 1, souris: [22, 12, 22][i] }));
  const s = { x: 0, y: 0, vx: 0, vy: 0 };
  addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') { s.vx = ev.clientX / innerWidth - 0.5; s.vy = ev.clientY / innerHeight - 0.5; } }, { passive: true });
  places.forEach(p => p.classList.add('est-attendu'));
  titre.classList.add('attend');
  let ouverte = false;
  function ouvrir(delai = 0) {
    if (ouverte) return;
    ouverte = true;
    ouvrirRelief(titre, { delai });
    voyageurs.forEach((o, i) => gsap.to(o, { entree: 0, duration: 1.6, delay: delai + 0.25 + i * 0.1, ease: 'pose' }));
    ouvrirTexte(tous('.pj-fiche dt, .pj-fiche dd'), { delai: delai + 0.35, ecart: 0.03 });
  }
  const trait = corps => (200 / corps).toFixed(3);                   // dans les dessins SVG, 100 = la taille du texte : le contour garde 2 px
  let rangee = false;
  function cielImage(H, dt) {
    const r = ciel.getBoundingClientRect(), p = borner(0, 1, -r.top / r.height);
    if (p >= 1) { if (!rangee) { rangee = true; ranger(true); } return; }
    if (rangee) { rangee = false; ranger(false); }
    const k = 1 - Math.exp(-5 * dt); s.x += (s.vx - s.x) * k; s.y += (s.vy - s.y) * k;
    const arrivees = voyageurs.map(v => v.place.getBoundingClientRect()), departs = voyageurs.map(v => [v.e.offsetLeft + v.e.offsetWidth / 2, v.e.offsetTop + v.e.offsetHeight / 2, parseFloat(getComputedStyle(v.e).fontSize)]);
    const petit = parseFloat(getComputedStyle(voyageurs[0].place).fontSize);
    places.forEach(p => p.style.setProperty('--u', trait(petit)));
    voyageurs.forEach((v, i) => {
      const t = poser(borner(0, 1, (p - VOYAGE[0] - i * 0.03) / (VOYAGE[1] - VOYAGE[0] - 0.06))), a = arrivees[i], [x, y, grand] = departs[i], S = entre(1, petit / grand, t);
      const X = (a.left + a.width / 2 - r.left - x) * t - s.x * v.souris * (1 - t), Y = (a.top + a.height / 2 - r.top - y) * t - s.y * v.souris * (1 - t) + v.entree * H * 1.1;
      v.e.style.transform = `translate(${X.toFixed(2)}px, ${Y.toFixed(2)}px) rotate(${(v.entree * (i - 1) * 40 + Math.sin(t * Math.PI) * (i % 2 ? -26 : 26)).toFixed(2)}deg) scale(${S.toFixed(5)})`;
      v.dessin.style.setProperty('--s', S.toFixed(4)); v.dessin.style.setProperty('--u', trait(grand * S));
    });
  }
  // Arrivés, ils laissent la place aux mêmes dessins, qui sont déjà dans la phrase et défilent avec elle
  function ranger(oui) { places.forEach(p => p.classList.toggle('est-attendu', !oui)); voyageurs.forEach(v => { v.e.style.visibility = oui ? 'hidden' : ''; }); }

  let avant = 0;
  gsap.ticker.add(t => {
    if (page.hidden || !page.isConnected) return;
    const H = innerHeight, dt = Math.min(0.05, t - avant); avant = t;
    const places = suivis.map(({ e }) => e.getBoundingClientRect());
    suivis.forEach((x, i) => { const v = x.avance(places[i], H); if (Math.abs(v - x.vu) > 5e-4 || (v !== x.vu && (v === 0 || v === 1))) x.ecrire(x.vu = v); });
    cielImage(H, dt);
  });

  // ----- Avec la navigation du site -----
  page.addEventListener('page:entree', () => ouvrir(0.35));
  page.addEventListener('page:prete', () => defilement.ouvrir());
  page.addEventListener('page:sortie', () => defilement.fermer());
  if (!page.hidden) { ouvrir(0.1); if (!page.inert) defilement.ouvrir(); }
}

// Chaque ligne d'outils prend toute la largeur : une liste courte s'écrit donc plus grand
function ajusterOutils(page) {
  const zone = page.querySelector('.pj-outils');
  const ajuster = () => {
    const L = zone.clientWidth; if (!L) return;
    for (const dd of zone.querySelectorAll('dd')) { const t = dd.firstElementChild, corps = parseFloat(getComputedStyle(t).fontSize); dd.style.setProperty('--pj-taille', `${(corps * L / t.offsetWidth * 0.995).toFixed(2)}px`); }
  };
  new ResizeObserver(ajuster).observe(zone);
  document.fonts.ready.then(ajuster);
}
