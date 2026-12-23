// ===== Ton ticket : le pays choisi, en grand. Il sort de la machine, et l'ancien se décroche =====
// Le texte et les touches sont du HTML, posés sur un papier dessiné en SVG. La colonne de couleur est la même que sur les petits tickets.
import { ressort, avancer, poser, borner, freiner, calme } from './ressort.js';

// ----- Réglages -----
const TETE   = 84;                     // px : le nom du pays, le prix d'une journée et celui de la chambre
const LIGNE  = [40, 48];               // px : une ligne, à la souris puis au doigt
const BAS    = 620;                    // px : sous cette hauteur, le ticket prend ses aises et défile au lieu de se tasser
const AISE   = 62;                     // px : une ligne, quand il défile
const BARRE  = [18, 28];               // px : bord gauche et largeur de la colonne de couleur
const DENT   = [13, 7];                // px : largeur et hauteur d'une dent, en bas du papier
const EPAIS  = 5;                      // px : épaisseur du papier, vers la gauche et vers le bas comme les lettres du titre
const COTES  = [20, 50000];            // euros : le papier est au plus court à 20 €, au plus long à 50 000 €
const PAR_JOUR = 17;                   // px : en tirant le bas du ticket, un jour de plus tous les 17 px
const TIRAGE = [1.5, 0.95];            // secondes : la première impression, puis les suivantes

const NS = 'http://www.w3.org/2000/svg';
const ecrire = (e, t) => { if (e.textContent !== t) e.textContent = t; };

// Une ligne de dents, de gauche à droite, à la hauteur y
function dents(large, y, dx = 0) {
  const n = Math.round(large / DENT[0]), l = large / n;
  let d = '';
  for (let i = 0; i < n; i++) d += `L${((i + 0.5) * l + dx).toFixed(1)} ${(y + DENT[1]).toFixed(1)}L${((i + 1) * l + dx).toFixed(1)} ${y.toFixed(1)}`;
  return d;
}
const papier = (large, H, dx = 0) => `M${dx} -12L${dx} ${H.toFixed(1)}${dents(large, H, dx)}L${large + dx} -12Z`;

// Chaque ligne reste en face de sa couleur, et pousse ses voisines quand elles se toucheraient
function caser(centres, bas, haut) {
  const p = centres.map(c => borner(haut / 2, bas - haut / 2, c)), n = p.length;
  for (let i = 1; i < n; i++) p[i] = Math.max(p[i], p[i - 1] + haut);
  p[n - 1] = Math.min(p[n - 1], bas - haut / 2);
  for (let i = n - 2; i >= 0; i--) p[i] = Math.min(p[i], p[i + 1] - haut);
  return p;
}

// postes : [{ nom, couleur }] ; niveaux : [nom] ; tons : { encre, papier, bandes, ombre }
// changerNiveau(poste, niveau) ; jours : { lire(), changer(n), max } ; reveiller() relance le dessin
export function creerImprimante({ zone, postes, niveaux, tons, euros, changerNiveau, jours, reveiller }) {
  const balance = ressort(0, 5.5, 0.16, 0.01), tire = ressort(0, 13, 0.7, 0.1), roule = ressort(0, 16, 1, 0.2);      // degrés, px de papier tiré en trop, px remontés dans la machine
  const sortie = { t: calme ? 1 : 0, duree: TIRAGE[0] };
  let bout = calme ? 0 : -40;                                     // px de papier déjà sortis de la machine : budget.js en tire le bruit de l'imprimante
  let numero = 0, vu = '', somme = 0, fixe = null, rang = LIGNE[0], tenu = null, T = creer();      // tenu : la hauteur voulue pendant qu'on tire

  // Écran bas : le papier est plus long que la place, et la molette le remonte dans la machine
  const long = () => fixe === null && zone.clientHeight < BAS;
  const course = () => (long() ? Math.max(0, T.hauteur + 36 - zone.clientHeight) : 0);
  function rouler(v) {
    const but = borner(0, course(), v);
    if (but === roule.but) return false;
    roule.but = but; reveiller();
    return true;
  }
  zone.addEventListener('wheel', ev => { if (!ev.ctrlKey && course() && !tenu) { ev.preventDefault(); rouler(roule.but + ev.deltaY * (ev.deltaMode ? 30 : 1)); } }, { passive: false });
  zone.addEventListener('focusin', ev => {                                          // au clavier, le papier amène à l'écran ce qui a le focus
    if (!course() || !ev.target.matches(':focus-visible')) return;
    const r = ev.target.getBoundingClientRect(), z = zone.getBoundingClientRect();
    if (r.bottom > z.bottom - 12) rouler(roule.but + r.bottom - z.bottom + 24); else if (r.top < z.top + 12) rouler(roule.but + r.top - z.top - 24);
  });

  function creer() {
    const e = document.createElement('div');
    e.className = 'ticket';
    const groupe = `niveau-${++numero}`;                                             // deux tickets se croisent pendant une impression : chacun garde ses cases
    e.innerHTML = `<svg class="ticket-papier" aria-hidden="true"></svg>
      <div class="ticket-tete"><h2></h2><p></p><p></p></div>
      <div class="ticket-postes">${postes.map(({ nom }, k) => `<div class="ticket-ligne"><p><span>${nom}</span><small></small></p>
        <span class="euros" role="radiogroup" aria-label="${nom} : niveau">${niveaux.map((n, i) => `<label title="${nom} : ${n.toLowerCase()}"><input type="radio" name="${groupe}-${k}" value="${i}" aria-label="${n}">€</label>`).join('')}</span><b></b></div>`).join('')}</div>
      <div class="ticket-pied">
        <p class="ticket-total"><span>Sur place<small class="ticket-duree"></small></span><b></b></p>
        <p class="ticket-vol"><span>Billet d’avion</span><b>non compris</b></p>
        <div class="ticket-budget"><div><p><span></span><b></b></p><p></p></div></div>
      </div>
      <button class="tirette" type="button">+ 1 jour</button>`;
    const $ = s => e.querySelector(s), svg = $('svg');
    const tracer = (balise, attributs) => { const x = document.createElementNS(NS, balise); for (const [c, v] of Object.entries(attributs)) x.setAttribute(c, v); svg.append(x); return x; };
    const t = {
      e, svg, nom: $('h2'), parJour: $('.ticket-tete p'), chambre: $('.ticket-tete p:last-child'), postes: $('.ticket-postes'), pied: $('.ticket-pied'), budget: $('.ticket-budget'), tirette: $('.tirette'),
      total: $('.ticket-total b'), duree: $('.ticket-duree'), hauteur: 0,
      lignes: [...e.querySelectorAll('.ticket-ligne')].map(l => ({ l, detail: l.querySelector('small'), somme: l.querySelector(':scope > b'), niveaux: [...l.querySelectorAll('label')] })),
      bloc: tracer('path', { fill: tons.encre, stroke: tons.encre, 'stroke-width': 5, 'stroke-linejoin': 'round' }),
      blanc: tracer('path', { fill: tons.papier }),
      bandes: tons.bandes.map(c => tracer('path', { fill: c })),
      ombre: tracer('rect', { y: -10, height: 26, fill: tons.ombre }),               // l'ombre de la machine sur le papier
      fils: postes.map(() => tracer('path', { fill: 'none', stroke: tons.encre, 'stroke-width': 1.5 })),
      parts: postes.map(({ couleur }) => tracer('rect', { x: BARRE[0], width: BARRE[1], fill: couleur, stroke: tons.encre, 'stroke-width': 2 })),
      pli: tracer('path', { fill: 'none', stroke: tons.encre, 'stroke-width': 1.5, 'stroke-dasharray': '6 5' }),
    };
    t.postes.addEventListener('change', ev => changerNiveau(t.lignes.findIndex(({ l }) => l.contains(ev.target)), +ev.target.value));
    tirer(t.tirette);
    zone.append(e);
    new ResizeObserver(() => { vu = ''; reveiller(); }).observe(t.pied);              // le bas s'ouvre pour montrer ton budget : le papier s'allonge avec lui
    return t;
  }

  // Le bas du ticket : un clic ajoute un jour. Tiré, il déroule du papier, un jour tous les 17 px, puis se remet en place.
  function tirer(e) {
    let depart = null, bouge = false;
    e.addEventListener('pointerdown', ev => { depart = { y: ev.clientY, jours: jours.lire(), hauteur: T.hauteur }; bouge = false; e.setPointerCapture(ev.pointerId); });
    e.addEventListener('pointermove', ev => {
      if (!depart) return;
      const d = ev.clientY - depart.y;
      bouge ||= Math.abs(d) > 5;
      if (!bouge) return;
      jours.changer(borner(1, jours.max, depart.jours + Math.round(d / PAR_JOUR)), true);
      tenu = depart.hauteur + d;
      balance.vitesse += ev.movementX * 0.05;
      reveiller();
    });
    const lacher = () => { depart = tenu = null; tire.but = 0; reveiller(); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(type, lacher);
    e.addEventListener('click', () => { if (!bouge) jours.changer(Math.min(jours.max, jours.lire() + 1)); bouge = false; });
  }

  // La hauteur suit le prix, sans jamais sortir de la page. Pendant qu'on tire, le bas du papier reste sous la main.
  function mesurer() {
    const pied = T.pied.offsetHeight, mini = postes.length * (long() ? AISE : rang), place = fixe ?? zone.clientHeight - TETE - pied - 34;
    const part = borner(0, 1, Math.log(Math.max(1, somme) / COTES[0]) / Math.log(COTES[1] / COTES[0]));
    const lignes = mini + Math.max(0, place - mini) * part;
    if (tenu !== null) poser(tire, borner(-90, 190, tenu - TETE - lignes - pied));
    T.hauteur = TETE + lignes + tire.v + pied;
    return lignes + tire.v;
  }

  return {
    // place : la hauteur donnée aux quatre lignes quand la page défile. null : le ticket remplit la hauteur de sa zone. doigt : des lignes plus hautes.
    cadrer(place, doigt) { fixe = place; rang = LIGNE[+doigt]; if (place === null) zone.style.height = ''; vu = ''; },

    // Les textes. voyage : { nom, parJour, duree, details: [prix d'une journée], choix: [niveau], budget: null ou [ligne, phrase] }
    remplir({ nom, parJour, chambre, duree, details, choix, budget }) {
      ecrire(T.nom, nom); ecrire(T.chambre, chambre); ecrire(T.parJour, parJour); ecrire(T.duree, duree);
      T.lignes.forEach(({ detail, niveaux: n }, k) => {
        ecrire(detail, details[k]);
        n.forEach((l, i) => { l.classList.toggle('plein', i <= choix[k]); l.firstChild.checked = i === choix[k]; });
      });
      T.budget.classList.toggle('ouvert', !!budget);
      if (budget) [...T.budget.firstChild.children].forEach((p, i) => { if (!i) { ecrire(p.firstChild, budget[i][0]); ecrire(p.lastChild, budget[i][1]); } else ecrire(p, budget[i]); });
      T.tirette.disabled = jours.lire() >= jours.max;
      vu = '';
    },

    // L'ancien ticket se décroche et tombe, le nouveau sort de la machine
    imprimer() {
      if (calme) return;
      const vieux = T.e, tour = (numero % 2 ? -1 : 1) * (7 + (numero * 5) % 7);
      vieux.inert = true; vieux.setAttribute('aria-hidden', 'true'); vieux.style.zIndex = 2;
      vieux.animate([{ transform: `translateY(0) rotate(${balance.v}deg)` }, { transform: `translateY(${zone.clientHeight + 160}px) rotate(${tour}deg)` }],
        { duration: 620, easing: 'cubic-bezier(.45, 0, .9, .5)' }).onfinish = () => vieux.remove();
      T = creer();
      sortie.t = 0; sortie.duree = TIRAGE[1]; bout = -40;
      poser(tire, 0); poser(roule, 0); poser(balance, 0); balance.vitesse = 5;
    },
    rejouer() { if (!calme) { sortie.t = 0; sortie.duree = TIRAGE[0]; bout = -40; } },
    get bout() { return bout; },

    avancer(dt) {
      let vif = false;
      if (sortie.t < 1) { sortie.t = Math.min(1, sortie.t + dt / sortie.duree); vif = true; }
      vif = avancer(balance, dt) || vif;
      if (roule.but > course()) roule.but = course();
      vif = avancer(roule, dt) || vif;
      return avancer(tire, dt) || vif;
    },

    // valeurs : le prix de chaque poste à cet instant, en euros. Rien n'est redessiné si rien n'a changé.
    dessiner(valeurs) {
      const large = zone.clientWidth, etat = `${large} ${zone.clientHeight} ${sortie.t} ${balance.v} ${tire.v} ${roule.v} ${tenu} ${valeurs}`;
      if (etat === vu || !large) return;
      somme = valeurs.reduce((s, v) => s + v, 0);
      const long = mesurer(), aise = fixe === null && zone.clientHeight < BAS, H = T.hauteur;
      T.postes.style.height = `${long.toFixed(1)}px`;
      if (fixe !== null) zone.style.height = `${H.toFixed(0)}px`;

      let y = 0;
      const parts = valeurs.map(v => { const h = long * (somme > 0.01 ? v / somme : 1 / valeurs.length), p = { y, h }; y += h; return p; });
      const places = caser(parts.map(p => p.y + p.h / 2), long, aise ? AISE : rang);
      parts.forEach((p, k) => {
        const { l, somme: s } = T.lignes[k], milieu = TETE + p.y + p.h / 2, but = TETE + places[k];
        l.style.transform = `translateY(${places[k].toFixed(1)}px)`;
        ecrire(s, euros(valeurs[k]));
        T.parts[k].setAttribute('y', (TETE + p.y).toFixed(1)); T.parts[k].setAttribute('height', Math.max(0, p.h).toFixed(1));
        const x = BARRE[0] + BARRE[1];
        T.fils[k].setAttribute('d', `M${x} ${milieu.toFixed(1)}h3L${x + 9} ${but.toFixed(1)}h3`);
      });
      ecrire(T.total, euros(valeurs.reduce((s, v) => s + Math.round(v), 0)));       // la somme des lignes affichées

      T.blanc.setAttribute('d', papier(large, H));
      T.bloc.setAttribute('d', Array.from({ length: EPAIS + 1 }, (_, i) => papier(large, H + 2 * i, -1.2 * i)).join(''));
      T.bandes.forEach((p, i) => {                                                  // deux bandes grises, comme en bas des lettres
        const haut = H - 17 + 8 * i, retour = dents(large, H).split('L').slice(1, -1).reverse().map(q => `L${q}`).join('');
        p.setAttribute('d', `M0 ${haut.toFixed(1)}${dents(large, haut)}L${large} ${H.toFixed(1)}${retour}L0 ${H.toFixed(1)}Z`);
      });
      T.ombre.setAttribute('width', large); T.ombre.setAttribute('y', (roule.v - 10).toFixed(1));      // l'ombre reste sous la machine quand le papier remonte
      T.pli.setAttribute('d', `M${BARRE[0]} ${(TETE + long + 9).toFixed(1)}H${large - BARRE[0]}`);
      T.svg.setAttribute('width', large); T.svg.setAttribute('height', H);

      const cache = (H + 40) * (1 - freiner(sortie.t));
      bout = H - cache;
      T.e.style.transform = `translateY(${(-cache - roule.v).toFixed(1)}px) rotate(${balance.v.toFixed(3)}deg)`;
      vu = etat;
    },
  };
}
