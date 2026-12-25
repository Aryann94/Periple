// ===== Page Projet : le chemin d'un prix, de la page où il est relevé jusqu'au ticket =====
// Un seul papier du début à la fin. Le défilement donne une avance de 0 à 3 (quatre étapes), et chaque élément va d'une place à la suivante.

// ----- Réglages -----
const PASSAGES = [[0.1, 0.27], [0.38, 0.54], [0.66, 0.92]];      // en parts du trajet : quand on change d'étape. Entre deux, rien ne bouge, on lit
const VOISINS  = ['LAO', 'GRC', 'CHE'];                           // les tickets qui viennent se comparer au Japon. Sur téléphone, sans la Grèce
const JOURS    = 14;
const DOUCEUR  = 9;                                              // la scène rattrape le défilement : plus grand = plus vite
export const POSTES = [
  { cle: 'hebergement', nom: 'Logement',  ton: '--statut-e-visa' },
  { cle: 'repas',       nom: 'Repas',     ton: '--statut-arrivee' },
  { cle: 'activites',   nom: 'Activités', ton: '--statut-sans-visa' },
  { cle: 'transport',   nom: 'Transport', ton: '--statut-eta' },
];

const borner = v => Math.min(1, Math.max(0, v)), entre = (a, b, t) => a + (b - a) * t;
const poser = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const deux = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }), euros = v => `${new Intl.NumberFormat('fr-FR').format(v)}\u00A0€`;
const boite = (classe, parent, html = '') => { const e = document.createElement('div'); e.className = classe; e.innerHTML = html; parent.append(e); return e; };
const placer = (e, x, y, l, h) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.width = `${l.toFixed(1)}px`; if (h != null) e.style.height = `${h.toFixed(1)}px`; };
// Un texte qui roule : ses versions sont l'une sous l'autre, derrière un cache
const rouleau = textes => `<span class="pj-roule"><span>${textes.map(t => `<i>${t}</i>`).join('')}</span></span>`;

// prix : [{ iso3, nom, dollars: [4], euros: [4] }], le prix d'une journée au niveau Standard, dans l'ordre de POSTES
export function creerScene(section, prix, { calme }) {
  const plateau = section.querySelector('.pj-plateau'), colle = section.querySelector('.pj-scene-colle'), etapes = section.querySelector('ol'), items = [...etapes.children];
  const sejour = p => p.euros.map(v => Math.round(v * JOURS)), total = p => sejour(p).reduce((a, b) => a + b, 0);
  const japon = prix.find(p => p.iso3 === 'JPN'), J = sejour(japon), T = total(japon), voisins = VOISINS.map(i => prix.find(p => p.iso3 === i));

  const accroches = boite('pj-accroches', plateau), papier = boite('pj-papier', plateau), tete = boite('pj-papier-tete', plateau, rouleau(['Japon, relevé en dollars', 'budget.csv', 'Japon, 14 jours', '']));
  const pied = boite('pj-papier-pied', plateau, `${rouleau(['Total', 'Japon'])}<b>${euros(T)}</b>`);
  const teintes = POSTES.map(p => { const e = boite('pj-teinte', plateau); e.style.background = `var(${p.ton})`; return e; });
  const rangs = POSTES.map((p, k) => boite('pj-rang', plateau, rouleau([p.nom, `JPN, ${p.cle}`, p.nom]) + rouleau([`${deux.format(japon.dollars[k])}\u00A0$`, deux.format(japon.euros[k]).replace(',', '.'), euros(J[k])])));
  const barre = boite('pj-barre', plateau);
  const pendus = voisins.map(p => {
    const e = boite('pj-voisin', accroches), parts = sejour(p);
    e.innerHTML = `<div>${POSTES.map((q, k) => `<i style="flex:${parts[k]};background:var(${q.ton})"></i>`).join('')}</div><p>${p.nom}<b>${euros(total(p))}</b></p>`;
    return { e, haut: total(p) };
  });

  let M = null, t = 0, vu = -1, dernier = 0;
  function mesurer() {
    const L = plateau.clientWidth, H = plateau.clientHeight; if (!L) return;
    const petit = L < 520, cadre = parseFloat(getComputedStyle(plateau).paddingTop), bas = H - parseFloat(getComputedStyle(plateau).paddingBottom), place = bas - cadre;
    const z = petit ? 1 : Math.min(1.6, Math.max(1, Math.min(L / 700, H / 700)));      // z : tout grandit avec l'écran
    const tete = petit ? 52 : 72 * z, rang = Math.min(petit ? 44 : 60 * z, (place - tete - 76 * z) / 4), l0 = Math.min(440 * z, L - 8);
    const nombre = petit ? 3 : 4, legende = petit ? 122 : 156 * z, ecart = petit ? 8 : 16, l1 = (L - legende - ecart * (nombre - 1)) / nombre;
    const barreH = 26, sommet = cadre + barreH - 8, long = (bas - sommet - 52 * z) / Math.max(...pendus.map(v => v.haut));
    M = { L, z, petit, cadre, tete, rang, l0, x0: (L - l0) / 2, pied: petit ? 52 : 64 * z, milieu: cadre + place / 2, l1, x1: 4, legende: 4 + l1 + 14, large: legende - 24, ecart, sommet, long, barreH };
    pendus.forEach(({ e, haut }, i) => {
      const cache = petit && VOISINS[i] === 'GRC'; e.hidden = cache;
      const c = petit && i > 1 ? i - 1 : i;
      e.lastChild.style.fontSize = `${petit ? 13 : 15 * z}px`;
      e.style.width = `${l1}px`; e.style.left = `${legende + (c + 1) * (l1 + ecart)}px`; e.firstChild.style.height = `${haut * long}px`;
    });
    accroches.style.clipPath = `inset(${sommet}px -40px -80px)`; accroches.style.setProperty('--sommet', `${sommet}px`);
    M.montant = pied.lastChild.offsetWidth / parseFloat(getComputedStyle(pied).fontSize);      // la largeur de « 1 742 € », en parts de la taille du texte
    vu = -1;
  }
  function dessiner(t) {
    const a = borner(t), b = borner(t - 1), g = borner(t - 2), f = poser(borner(g / 0.75)), petit = M.petit;      // g : la dernière étape. f : la part du papier, qui finit avant l'arrivée des autres tickets
    etapes.style.transform = calme ? '' : `translateY(${(-t * 100).toFixed(2)}%)`;
    const vif = Math.round(t); items.forEach((li, i) => li.classList.toggle('est-la', i === vif));
    // Le papier : posé un peu de travers, il se redresse, s'allonge pour le total, puis devient un ticket
    const h0 = M.tete + 4 * M.rang + 16 + M.pied * b, y0 = M.milieu - h0 / 2, h1 = T * M.long;
    placer(papier, entre(M.x0, M.x1, f), entre(y0, M.sommet, f), entre(M.l0, M.l1, f), entre(h0, h1, f));
    plateau.style.setProperty('--penche', `${(-1.6 * (1 - a)).toFixed(2)}deg`);
    const taille = (g, p) => `${entre(g, p, f).toFixed(2)}px`;
    const gros = petit ? 18 : 24 * M.z, fin = petit ? 13 : 15 * M.z;
    placer(tete, entre(M.x0 + 24, M.x1 + 8, f), entre(y0, M.sommet, f) + M.tete * 0.3, M.l0 - 48);
    tete.style.fontSize = `${gros}px`;
    // « Total » devient « Japon », et le montant passe de la droite à la ligne du dessous
    const corps = entre(gros, fin, f), large = entre(M.l0 - 48, M.l1, f), marge = entre((M.pied - 1.3 * gros) / 2, 0, f);
    placer(pied, entre(M.x0 + 24, M.x1, f), entre(y0 + M.tete + 4 * M.rang + 12, M.sommet + h1 + 11, f), large, entre(M.pied * b, 2.7 * fin, f));
    pied.style.fontSize = `${corps.toFixed(2)}px`;
    pied.firstChild.style.transform = `translateY(${marge.toFixed(1)}px)`; pied.firstChild.firstChild.style.transform = `translateY(${(-50 * borner(f * 2)).toFixed(2)}%)`;
    pied.lastChild.style.transform = `translate(${((large - M.montant * corps) * (1 - f)).toFixed(1)}px, ${(marge + 1.27 * fin * f).toFixed(1)}px)`;
    pied.style.setProperty('--trait', f > 0.02 || b < 0.02 ? 0 : 1);
    let y = M.sommet, libre = M.sommet + 4;      // libre : sous la ligne de légende d'avant, pour que deux petites parts ne se touchent pas
    rangs.forEach((e, k) => {
      const yr = y0 + M.tete + k * M.rang, h = J[k] * M.long, hf = petit ? 16 : 20 * M.z, ligne = Math.max(y + h / 2 - hf / 2, libre); libre = ligne + hf;
      placer(e, entre(M.x0 + 38 + 22 * M.z, M.legende, f), entre(yr, ligne, f), entre(M.l0 - 62 - 22 * M.z, M.large, f), entre(M.rang, hf, f));
      e.style.fontSize = taille(petit ? 16 : 20 * M.z, petit ? 12 : 14 * M.z); e.style.setProperty('--trait', f > 0.02 ? 0 : 1);
      placer(teintes[k], entre(M.x0 + 24, M.x1 + 2, f), entre(yr + M.rang / 2 - 11 * M.z, y, f), entre(22 * M.z, M.l1 - 4, f), entre(22 * M.z, h, f));
      teintes[k].style.borderRadius = `${(5 * (1 - f)).toFixed(1)}px`;
      y += h;
      for (const r of e.querySelectorAll('.pj-roule > span')) r.style.transform = `translateY(${(-Math.min(t, 2) * 100 / 3).toFixed(2)}%)`;
    });
    tete.querySelector('.pj-roule > span').style.transform = `translateY(${(-(t < 2 ? t : 2 + borner(f * 4)) * 25).toFixed(2)}%)`;
    // La barre arrive de la droite, puis les autres tickets en descendent
    placer(barre, (1 - poser(borner(g / 0.5))) * (M.L + 200), M.cadre, M.L, M.barreH);
    pendus.forEach(({ e, haut }, i) => { e.style.transform = `translateY(${(-(1 - poser(borner((g - 0.58 - i * 0.06) / 0.3))) * (haut * M.long + 90 * M.z)).toFixed(1)}px)`; });
  }
  const visee = () => {
    const r = section.getBoundingClientRect(), p = borner(-r.top / Math.max(1, r.height - colle.offsetHeight));
    return PASSAGES.reduce((s, [a, b]) => s + poser(borner((p - a) / (b - a))), 0);
  };
  function image(maintenant) {
    const dt = Math.min(0.05, (maintenant - dernier) / 1000 || 0); dernier = maintenant;
    if (M && plateau.getClientRects().length) {
      const but = calme ? 3 : visee(); t = calme || Math.abs(but - t) < 5e-4 ? but : t + (but - t) * (1 - Math.exp(-dt * DOUCEUR));
      if (Math.abs(t - vu) > 1e-4) dessiner(vu = t);
    }
    if (proche && !calme) requestAnimationFrame(image); else tourne = false;
  }
  // La boucle ne tourne que près de l'écran
  let proche = false, tourne = false;
  const lancer = () => { if (!tourne) { tourne = true; dernier = performance.now(); requestAnimationFrame(image); } };
  new IntersectionObserver(([e]) => { proche = e.isIntersecting; if (proche) { if (vu < 0) t = visee(); lancer(); } }, { rootMargin: '50% 0px' }).observe(section);
  new ResizeObserver(() => { mesurer(); if (M) { dessiner(vu = t = calme ? 3 : t); lancer(); } }).observe(plateau);
  // Au clavier, un lien d'une étape cachée amène la page à cette étape
  etapes.addEventListener('focusin', ev => {
    if (calme) return;
    const i = items.findIndex(li => li.contains(ev.target)), p = i ? Math.min(1, PASSAGES[i - 1][1] + 0.03) : 0;
    if (Math.round(visee()) !== i) scrollTo({ top: scrollY + section.getBoundingClientRect().top + p * (section.offsetHeight - colle.offsetHeight) });
  });
}
