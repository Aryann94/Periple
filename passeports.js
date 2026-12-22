// ===== Page Passeports : à gauche ton passeport et ce qu'il ouvre, au centre le globe, à droite la destination et ses règles =====
import { creerGlobe } from './globe.js';
import { creerRecherche } from './recherche.js';
import { creerRelief } from './relief.js';

// ----- Réglages -----
const DEPART = 'FRA';
// Plus l'entrée est simple, plus la touche est haute. La hauteur répète la couleur, elle n'apporte pas d'autre mesure.
const STATUTS = {
  sans_visa:    { couleur: '--statut-sans-visa', hauteur: 1,    nom: 'Sans visa' },
  visa_arrivee: { couleur: '--statut-arrivee',   hauteur: 0.74, nom: 'Visa à l’arrivée' },
  eta:          { couleur: '--statut-eta',       hauteur: 0.42, nom: 'Autorisation en ligne (eTA)', ligne: 'Autorisation en ligne', court: 'eTA' },
  e_visa:       { couleur: '--statut-e-visa',    hauteur: 0.28, nom: 'Visa en ligne (e-\u2060visa)', court: 'E-\u2060visa' },
  visa_requis:  { couleur: '--statut-visa',      hauteur: 0.12, nom: 'Visa à demander' },
  interdit:     { couleur: '--statut-interdit',  hauteur: 0,    nom: 'Entrée refusée' },
  chez_soi:     { couleur: '--statut-chez-soi',  hauteur: 1.1,  nom: 'Ton passeport' },
  sans_donnee:  { couleur: '--statut-inconnu',   hauteur: 0.05, nom: 'Pas de données' },
};
const CODES = Object.keys(STATUTS);
const SANS_DEMARCHE = ['sans_visa', 'visa_arrivee'];             // la définition du compteur, la même partout (section technique)
// Chaque groupe commence par son total : 148 = 123 + 25. Le détail et la légende du globe sont la même liste.
const GROUPES = [['Tu pars directement', SANS_DEMARCHE], ['Tu demandes avant', ['eta', 'e_visa', 'visa_requis']]];
// Où est le globe : centre et rayon, en px, pour une zone de W par H
const PLACE = (W, H) => {
  if (W >= 760) return { x: W / 2, y: H * 0.53, r: Math.min(W * 0.27, H * 0.42) };
  const haut = 158, bas = 300;                                    // téléphone : entre les deux champs et le bilan
  return { x: W / 2, y: haut + (H - haut - bas) / 2, r: Math.max(84, Math.min(W * 0.43, (H - haut - bas) / 2)) };
};

const racine = document.getElementById('passeports');
const page = racine.closest('.page');
const calme = !window.gsap || matchMedia('(prefers-reduced-motion: reduce)').matches;
const style = getComputedStyle(document.documentElement);
const rvb = nom => { const h = style.getPropertyValue(nom).trim(); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
const dater = d => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ');
const lire = async (url, type = 'json') => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} : ${r.status}`); return r[type](); };

// Crée un élément. Le texte passe toujours par textContent : aucune donnée n'est lue comme du HTML.
function h(balise, proprietes = {}, ...enfants) {
  const e = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(proprietes)) {
    if (valeur === undefined || valeur === null || valeur === false) continue;
    if (cle === 'class') e.className = valeur;
    else if (cle === 'text') e.textContent = valeur;
    else if (cle === 'codes') e.codes = valeur;
    else if (cle.startsWith('on')) e.addEventListener(cle.slice(2), valeur);
    else e.setAttribute(cle, valeur === true ? '' : valeur);
  }
  e.append(...enfants.flat().filter(x => x || x === 0));
  return e;
}
// La petite touche d'un statut : même couleur et même hauteur que sur le globe
const touche = statut => h('i', { class: 'touche', 'aria-hidden': 'true', style: `--c: var(${STATUTS[statut].couleur}); --h: ${STATUTS[statut].hauteur}` });

// ----- Un total : trois chiffres qui tournent pendant que la vague passe -----
function creerTotal() {
  const e = h('span', { class: 'total', 'aria-hidden': 'true' });
  const crans = [0, 1, 2].map(() => {
    const bande = h('span', { class: 'total-bande' }, Array.from({ length: 10 }, (_, n) => h('span', { text: n })));
    const cran = h('span', { class: 'total-cran' }, bande);
    e.append(cran);
    return { cran, bande };
  });
  let dernier = null;
  return { element: e, poser(n) {
    if (n === dernier) return;
    dernier = n;
    const s = String(n).padStart(3, ' ');
    crans.forEach(({ cran, bande }, i) => {
      cran.classList.toggle('vide', s[i] === ' ');
      bande.style.translate = `0 ${-(+s[i] || 0) * 10}%`;
    });
  } };
}

async function demarrer() {
  const titre = racine.querySelector('h1');
  titre.replaceWith(creerRelief('h1', titre.textContent));
  const canvas = racine.querySelector('.globe'), gauche = racine.querySelector('.pass-choix'), droite = racine.querySelector('.pass-infos');
  const etiquette = racine.querySelector('.decor-nom'), dit = racine.querySelector('.pass-dit');
  let durees = null, verifies = new Map();                       // chargés après le globe : ils ne servent qu'à la fiche
  try {
    const [monde, visas] = await Promise.all([lire('img/globe/monde.json'), lire('data/visas_historique.json')]);
    const aspects = Object.fromEntries(CODES.map((s, rang) => [s, { couleur: rvb(STATUTS[s].couleur), hauteur: STATUTS[s].hauteur, rang }]));
    const rang = new Map(visas.codes.map((c, i) => [c, i])), photo = visas.photos.at(-1), total = visas.codes.length;
    const statut = (de, vers) => {
      if (!rang.has(vers)) return 'sans_donnee';
      if (de === vers) return 'chez_soi';
      return visas.statuts[photo.matrice[rang.get(de) * total + rang.get(vers)]].statut;
    };
    const compter = de => { const n = Object.fromEntries(CODES.map(s => [s, 0])); visas.codes.forEach(c => { n[statut(de, c)]++; }); return n; };
    const libre = n => SANS_DEMARCHE.reduce((s, c) => s + n[c], 0);
    const libres = new Map(visas.codes.map(c => [c, libre(compter(c))]));

    let passeport = null, choisi = null, isole = null, survole = null;      // isole, survole : listes de statuts
    const duree = (de, vers) => durees?.get(de + vers);
    const phrase = (de, vers) => { const s = statut(de, vers), j = duree(de, vers); return STATUTS[s].nom + (j ? `, ${j} jours maximum` : ''); };

    const globe = await creerGlobe(canvas, {
      monde, place: PLACE, calme,
      auSurvol(p, x, y, clavier) {
        etiquette.classList.toggle('vu', !!p);
        if (!p) return;
        etiquette.replaceChildren(p.nom, h('small', { text: p.iso3 === passeport ? 'Ton passeport' : phrase(passeport, p.iso3) }));
        if (clavier) dit.textContent = `${p.nom} : ${p.iso3 === passeport ? 'ton passeport' : phrase(passeport, p.iso3)}`;
        const l = etiquette.offsetWidth, limite = (canvas.clientWidth < 760 ? canvas.clientWidth : droite.offsetLeft) - 12;      // jamais sur la colonne de droite
        const gx = x + 16 + l < limite ? x + 16 : x - 16 - l;
        etiquette.style.transform = `translate(${gx}px, ${Math.max(8, y - 24 - etiquette.offsetHeight)}px)`;
      },
      auChoix: p => ouvrirFiche(p),
      auDessin: () => placerNoms(),
      auZoom: z => { plus.disabled = z >= 5; moins.disabled = z <= 1; },
    });
    const noms = globe.noms().sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), nom = iso3 => globe.pays(iso3).nom;

    // ----- Colonne de gauche : ton passeport, puis ce qu'il ouvre. Chaque ligne sert aussi de légende au globe -----
    const champ = creerRecherche({
      titre: 'Passeport', options: noms, choisir: prendre, entete: 'Départs directs',
      detail: iso3 => h('span', { text: libres.get(iso3) }),
    });
    const lignes = new Map();
    // Un total ou une ligne : la souris montre ces pays seuls, un clic garde ce filtre
    const filtre = codes => ({ codes, onclick: () => isoler(isole === codes ? null : codes), onpointerenter: ev => { if (ev.pointerType === 'mouse') { survole = codes; eclairer(); } }, onpointerleave: () => { if (survole === codes) { survole = null; eclairer(); } } });
    const ligne = s => {
      const nombre = h('b'), b = h('button', { type: 'button', class: 'bilan-ligne', 'aria-pressed': 'false', ...filtre([s]) },
        touche(s), h('span', {}, h('span', { text: STATUTS[s].ligne ?? STATUTS[s].nom, class: STATUTS[s].court && 'long' }), STATUTS[s].court && h('span', { text: STATUTS[s].court, class: 'court' })), nombre);
      lignes.set(s, { b, nombre });
      return b;
    };
    const totaux = GROUPES.map(([texte, codes]) => ({ texte, codes, compteur: creerTotal(), lu: h('span', { class: 'lu' }) }));
    const refus = h('div', { class: 'bilan-groupe' }, ligne('interdit'));
    // La même liste en une barre : la part de chaque statut, dans le même ordre et les mêmes couleurs
    const parts = new Map([...GROUPES.flatMap(g => g[1]), 'interdit'].map(s => [s, h('span', { class: 'part', style: `--c: var(${STATUTS[s].couleur})`, ...filtre([s]) })]));
    gauche.append(champ.element, h('div', { class: 'bilan' },
      h('div', { class: 'parts', 'aria-hidden': 'true' }, [...parts.values()]),
      totaux.map(({ texte, codes, compteur, lu }) => h('div', { class: 'bilan-groupe' },
        h('h2', {}, h('button', { type: 'button', class: 'bilan-total', 'aria-pressed': 'false', ...filtre(codes) }, h('span', { text: texte }), lu, compteur.element, h('span', { class: 'unite', text: 'pays' }))),
        codes.map(ligne))),
      refus));
    const source = h('p', { class: 'source' }), mois = new Date(`${photo.date}T12:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    racine.append(source);
    // Au bord de l'écran, jamais dans la fiche : la date et la source, puis la vérification à la main quand il y en a une
    function sourcer() {
      const v = choisi && verifies.get(passeport + choisi.iso3);
      source.replaceChildren(...[v && h('span', {}, `${nom(passeport)} → ${choisi.nom} : vérifié le ${dater(v.date_verification)} sur `, h('a', { href: v.source_url, target: '_blank', rel: 'noopener', text: v.source_url.includes('diplomatie.gouv') ? 'France Diplomatie' : v.source_url.includes('europa.eu') ? 'europa.eu' : 'Passport Index' }), '.'),
        h('span', { text: `Passport Index, ${mois}. À vérifier avant de partir.` })].filter(Boolean));
    }

    // ----- Colonne de droite : où tu vas, puis la fiche du pays -----
    const cherche = creerRecherche({
      titre: 'Destination', vide: 'Cherche un pays', options: noms, detail: iso3 => touche(statut(passeport, iso3)),
      choisir: iso3 => ouvrirFiche(globe.pays(iso3), true),
      effacer: () => { ouvrirFiche(null); canvas.focus({ preventScroll: true, focusVisible: false }); },
    });
    const fiche = h('section', { class: 'fiche volet', 'aria-live': 'polite', hidden: true });
    droite.append(cherche.element, h('div', { class: 'volets' }, fiche));

    // Qui garde sa couleur : les pays du filtre, sinon le passeport et la destination, sinon tout le monde. Les autres s'aplatissent et passent en papier.
    function eclairer() {
      const codes = survole ?? isole;
      globe.eclairer(codes ? p => p.iso3 === passeport || codes.includes(statut(passeport, p.iso3)) : choisi ? p => p === choisi || p.iso3 === passeport : null);
    }
    function isoler(codes) {
      isole = codes;
      gauche.querySelectorAll('.bilan button').forEach(b => b.setAttribute('aria-pressed', String(!!codes && b.codes === codes)));
      eclairer();
    }
    // Le nom des deux pays reliés, écrit à côté d'eux sur le globe
    const noms2 = ['depart', 'arrivee'].map(c => { const e = h('span', { class: `globe-nom globe-nom--${c}`, 'aria-hidden': 'true' }, h('span')); canvas.after(e); return e; });
    function placerNoms() {
      const ou = choisi && choisi.iso3 !== passeport ? globe.ancres() : null;
      noms2.forEach((e, i) => {
        const p = ou && (i ? ou.arrivee : ou.depart);
        e.classList.toggle('vu', !!p);
        if (!p) return;
        const texte = i ? choisi.nom : nom(passeport);
        if (e.firstChild.textContent !== texte) {                 // autre pays : l'étiquette se range, puis ressort au bon endroit
          if (e.firstChild.textContent && e.pays) { e.pays = null; clearTimeout(e.attente); e.attente = setTimeout(() => { e.firstChild.textContent = ''; placerNoms(); }, calme ? 0 : 180); }
          if (e.firstChild.textContent) { e.classList.remove('vu'); return; }
          e.firstChild.textContent = texte; e.pays = texte;
        }
        // Les deux noms s'écartent du fil : au-dessus pour le pays du haut, en dessous pour l'autre
        const autre = i ? ou.depart : ou.arrivee, d = autre ? p[1] - autre[1] : i ? 1 : -1;
        if (Math.abs(d) > 24 || e.dataset.cote === undefined) e.dataset.cote = d > 0 ? 'bas' : 'haut';
        e.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`;
      });
    }

    // ----- La fiche : les règles dans les deux sens -----
    // Même grille que le bilan : la couleur, le nom, puis la valeur au bord droit
    const regle = (de, vers) => h('div', { class: 'regle' },
      h('h2', {}, h('span', { text: nom(de) }), h('span', { class: 'regle-fleche', 'aria-label': 'vers' }), h('span', { text: nom(vers) })),
      h('p', { class: 'regle-statut' }, touche(statut(de, vers)), h('strong', { text: STATUTS[statut(de, vers)].nom }), duree(de, vers) && h('span', { text: `${duree(de, vers)} jours maximum` })));
    function remplir() {
      const p = choisi;
      fiche.setAttribute('aria-label', p.nom);
      fiche.replaceChildren(...(!p.iso3
        ? [h('p', { text: 'Ce territoire n’a pas son propre passeport, et Passport Index ne donne pas ses règles d’entrée.' })]
        : p.iso3 === passeport ? [h('p', { text: 'C’est le passeport que tu as choisi. Choisis un autre pays pour voir ses règles.' })]
          : [regle(passeport, p.iso3), regle(p.iso3, passeport),
            h('button', { class: 'btn btn--petit', type: 'button', onclick: () => { prendre(p.iso3); canvas.focus({ preventScroll: true, focusVisible: false }); } }, 'Prendre ce passeport')]));
    }
    // La fiche glisse derrière un bord, à l'arrivée comme au départ
    let bascule = null;
    function ouvrirFiche(p, approcher = false) {
      if (p === choisi) return;
      const avant = choisi;
      choisi = p;
      etiquette.classList.remove('vu');
      globe.choisir(p);
      globe.relier(passeport, p && p.iso3 !== passeport ? p : null, { approcher });
      cherche.poser(p?.iso3 ?? null, p && !p.iso3 ? p.nom : '');
      survole = null;
      isoler(null);
      if (p) remplir();
      sourcer();
      page.classList.toggle('a-fiche', !!p);
      bascule?.progress(1); bascule = null;
      if (calme) { fiche.hidden = !p; return; }
      if (avant && p) { gsap.fromTo([...fiche.children], { '--vol': 105 }, { '--vol': 0, duration: 0.7, stagger: 0.05, ease: 'expo.out', clearProps: '--vol' }); return; }
      fiche.hidden = false;
      bascule = p ? gsap.fromTo(fiche, { '--glisse': 100 }, { '--glisse': 0, duration: 0.75, ease: 'expo.out' })
        : gsap.fromTo(fiche, { '--glisse': 0 }, { '--glisse': 100, duration: 0.55, ease: 'power3.inOut', onComplete: () => { fiche.hidden = true; } });
    }
    addEventListener('keydown', ev => { if (ev.key === 'Escape' && choisi && !page.hidden && !page.inert) ouvrirFiche(null); });

    // ----- Changer de passeport : la vague part, et chaque chiffre change quand elle atteint le pays -----
    function prendre(iso3) {
      const avant = passeport;
      if (iso3 === avant) return;
      passeport = iso3;
      etiquette.classList.remove('vu');
      champ.poser(iso3);
      const n = compter(iso3), fin = libre(n), somme = (etat, codes) => codes.reduce((t, s) => t + etat[s], 0);
      refus.hidden = !n.interdit;
      const reste = choisi && choisi.iso3 !== iso3;                // la destination ne change pas : seul le départ du fil se déplace
      globe.relier(iso3, reste ? choisi : null);
      if (!reste) globe.viser(iso3);
      globe.montrer(iso3, vers => aspects[statut(iso3, vers)], {
        avance(passee) {
          if (iso3 !== passeport) return;
          const etat = Object.fromEntries(CODES.map(s => [s, 0]));
          for (const c of visas.codes) { const s = passee(c) ? statut(iso3, c) : avant ? statut(avant, c) : null; if (s) etat[s]++; }
          totaux.forEach(({ codes, compteur }) => compteur.poser(somme(etat, codes)));
          lignes.forEach(({ nombre }, s) => { const v = String(etat[s]); if (nombre.textContent !== v) { nombre.textContent = v; parts.get(s).style.flexGrow = v; parts.get(s).classList.toggle('vide', !etat[s]); } });
        },
      });
      totaux.forEach(({ codes, lu }) => { lu.textContent = `${somme(n, codes)} `; });
      dit.textContent = `${nom(iso3)} : ${fin} pays où tu pars directement, dont ${n.sans_visa} sans visa.`;
      if (choisi) { if (choisi.iso3 === iso3) ouvrirFiche(null); else remplir(); }
      sourcer();
      isoler(null);
    }

    // ----- Zoom : deux touches posées au coin du globe -----
    const [plus, moins] = racine.querySelectorAll('.zoom button');
    plus.addEventListener('click', () => globe.zoomer(1));
    moins.addEventListener('click', () => globe.zoomer(-1));
    moins.disabled = true;
    const caler = () => { const { x, y, r } = PLACE(racine.clientWidth, racine.clientHeight); for (const [c, v] of [['x', x], ['y', y], ['r', r]]) racine.style.setProperty(`--globe-${c}`, `${v.toFixed(1)}px`); };
    new ResizeObserver(() => { if (racine.clientWidth) caler(); }).observe(racine);
    caler();

    // Au départ, le monde est une feuille blanche et plate. La première vague lui donne ses couleurs.
    globe.montrer(DEPART, () => aspects.sans_donnee, { anime: false });
    globe.viser(DEPART, 0);
    totaux.forEach(({ compteur }) => compteur.poser(0));
    champ.poser(DEPART);
    await globe.preparer();
    const ouvrir = () => { if (!passeport && !page.hidden) prendre(DEPART); };
    page.addEventListener('page:prete', ouvrir);
    if (!page.hidden && !page.inert) setTimeout(ouvrir, calme ? 0 : 400);
    window.Globe = globe;

    // Les durées et les vérifications arrivent ensuite, sans retarder la page
    Promise.all([import('d3'), lire('data/visas.csv', 'text'), lire('data/corrections_visas.csv', 'text')]).then(([d3, csv, notes]) => {
      durees = new Map(d3.csvParseRows(csv).filter(l => l[3]).map(l => [l[0] + l[1], l[3]]));
      durees.delete('passeport_iso3destination_iso3');
      verifies = new Map(d3.csvParse(notes).map(l => [l.passeport_iso3 + l.destination_iso3, l]));
      if (choisi) remplir();
      sourcer();
    }).catch(e => console.warn('Durées indisponibles', e));
  } catch (e) {
    console.warn('Globe indisponible', e);
    racine.classList.add('en-panne');
    racine.querySelector('.globe-panne').hidden = false;
  }
  delete page.dataset.attendre;
}
demarrer();
