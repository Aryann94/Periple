// ===== Page Projet : les titres en relief, le sommaire, les deux passeports, le petit mur de tickets et les photos =====
// Tout le texte est dans projet.html : sans ce script, la page se lit quand même.
import { creerRelief } from './relief.js';
import { creerScene, POSTES } from './projet-scene.js';
import { animer } from './projet-mouvement.js';
import { creerCiel } from './projet-ciel.js';

const page = document.querySelector('.page-projet'), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
page.classList.add('avec-scene');                                  // tout de suite : la scène du prix prend sa hauteur avant qu'on saute à une partie
const enRelief = e => { const { id } = e, r = creerRelief(e.localName, e.textContent, { vivant: !calme && !!window.gsap, ...(id && { id }) }); e.replaceWith(r); };
page.querySelectorAll('h1, h2:not(.pj-dit), .pj-panneau h4, .pj-outils dd > span').forEach(enRelief);

// ----- Le sommaire : il montre la partie qu'on lit. Un clic change l'adresse sans remplir l'historique -----
const liens = [...page.querySelectorAll('.sommaire a')], parties = liens.map(a => page.querySelector(a.getAttribute('href')));
function suivre() {
  if (page.hidden || page.inert) return;
  const bas = scrollY + innerHeight > document.documentElement.scrollHeight - 4;
  const i = bas ? parties.length - 1 : parties.findLastIndex(p => p.getBoundingClientRect().top < innerHeight * 0.4);
  liens.forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}
addEventListener('scroll', suivre, { passive: true });
page.addEventListener('page:prete', suivre);
suivre();
page.querySelector('.sommaire').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  history.replaceState(null, '', a.getAttribute('href'));
  const partie = parties[liens.indexOf(a)], h2 = partie.querySelector('h2');
  partie.scrollIntoView({ behavior: 'auto' });                    // la page est longue : la traverser en glissant ferait défiler toute la scène du prix
  h2.tabIndex = -1; h2.focus({ preventScroll: true });          // au clavier, Tab continue dans cette partie
});

// ----- Ce qui se lit dans les fichiers du site. D3 arrive après, la page ne l'attend pas -----
const lire = import('d3');
const lus = new Map(), csv = f => lus.get(f) ?? lus.set(f, lire.then(d3 => d3.csv(f))).get(f);      // chaque fichier n'est lu qu'une fois

// Deux passeports côte à côte : combien de pays s'ouvrent sans démarche avant le départ
async function duel(zone) {
  // Les deux lignes prennent leur place tout de suite, les nombres arrivent après : la page ne grandit pas sous un lien qui vise plus bas
  const lignes = [['FRA', 'France'], ['AFG', 'Afghanistan']].map(([iso3, nom], n) => {
    const e = document.createElement('div');
    e.className = 'pj-passeport';
    e.innerHTML = `<label><span>Passeport</span><select aria-label="Passeport ${n + 1}"><option value="${iso3}">${nom}</option></select></label><div class="pj-fenetre"><i aria-hidden="true"></i><p aria-live="polite"><b>&nbsp;</b> pays</p></div>`;
    return e;
  });
  zone.replaceChildren(...lignes);
  const [pays, { comptes }] = await Promise.all([csv('data/pays_monde.csv'), fetch('data/visas_courbe.json').then(r => r.json())]);
  const choix = pays.filter(p => comptes[p.iso3]).sort((a, b) => a.nom_fr.localeCompare(b.nom_fr, 'fr')), valeur = i => comptes[i].at(-1), monde = pays.length - 1;
  for (const e of lignes) {
    const select = e.querySelector('select'), { value } = select, dire = () => { const v = valeur(select.value); e.querySelector('b').textContent = v; e.style.setProperty('--pj-part', v / monde); e.classList.toggle('est-haut', v > monde * 0.55); };
    select.innerHTML = choix.map(p => `<option value="${p.iso3}">${p.nom_fr}</option>`).join('');
    select.value = value; select.addEventListener('change', dire); dire();
  }
}

// Les prix d'une journée au niveau Standard : pour la scène, et pour le petit mur
async function prix() {
  const [releve, pays] = await Promise.all([csv('data/budget.csv'), csv('data/pays_liste.csv')]), noms = new Map(pays.map(p => [p.iso3, p.nom_fr])), par = new Map();
  for (const r of releve) if (r.niveau === 'moyen') {
    const p = par.get(r.iso3) ?? par.set(r.iso3, { iso3: r.iso3, nom: noms.get(r.iso3), dollars: [], euros: [] }).get(r.iso3), k = POSTES.findIndex(q => q.cle === r.categorie);
    p.dollars[k] = +r.montant_usd_jour; p.euros[k] = +r.montant_eur_jour;
  }
  return [...par.values()];
}
function mur(zone, liste) {
  const total = p => p.euros.reduce((a, b) => a + b, 0), tries = [...liste].sort((a, b) => total(a) - total(b)), haut = total(tries.at(-1));
  zone.replaceChildren(...tries.filter((_, i) => i % 3 === 0 || i === tries.length - 1).map((p, i, { length }) => {
    const e = document.createElement('div'); e.style.height = `${total(p) / haut * 100}%`; e.style.setProperty('--rang', i / (length - 1));
    e.innerHTML = POSTES.map((q, k) => `<i style="flex:${p.euros[k]};background:var(${q.ton})"></i>`).join('');
    return e;
  }));
}

// ----- Les photos : une galerie, et la liste complète avec chaque auteur, sa licence et un lien vers l'original -----
async function photos(section) {
  const [pays, quiz, liste, questions] = await Promise.all([csv('data/photos_pays.csv'), csv('data/quiz_photos.csv'), csv('data/pays_liste.csv'), fetch('data/quiz_questions.json').then(r => r.json())]);
  const noms = new Map(liste.map(p => [p.iso3, p.nom_fr])), licence = p => p.licence.replace('Public domain', 'domaine public');
  const titre = p => (questions.questions ?? questions).find(q => q.id === p.question)?.options[p.option]?.titre ?? 'Question du quiz';
  const duPays = pays.map(p => ({ image: p.image, nom: noms.get(p.iso3), lieu: p.lieu, auteur: p.auteur, licence: licence(p), page: p.page, cadrage: (+p.cadrage || 50) / 100 }));
  const duQuiz = quiz.map(p => ({ image: p.image, nom: titre(p), lieu: 'Une réponse du quiz', auteur: p.auteur, licence: licence(p), page: p.page, cadrage: 0.5, large: true }));
  section.querySelector('.pj-photos').replaceChildren(...[...duPays, ...duQuiz].map(p => {
    const li = document.createElement('li'), a = Object.assign(document.createElement('a'), { href: p.page, target: '_blank', rel: 'noopener' });
    const img = Object.assign(new Image(), { loading: 'lazy', decoding: 'async', alt: '', width: 480, height: 640, src: `img/photos/${p.image}-affiche.avif` });
    const nom = document.createElement('b'), qui = document.createElement('span');
    nom.textContent = p.nom; qui.textContent = `${p.auteur}, ${p.licence}`;
    a.append(img, nom, qui); li.append(a);
    return li;
  }));
  if (calme) return;
  // Une photo large toutes les quatre photos de pays, à peu près
  const melange = duPays.flatMap((p, i) => { const k = Math.floor((i + 1) * duQuiz.length / duPays.length); return k > Math.floor(i * duQuiz.length / duPays.length) ? [p, duQuiz[k - 1]] : [p]; });
  const zone = section.querySelector('.pj-galerie'), liste52 = section.querySelector('.pj-liste'), montrer = oui => { zone.hidden = !oui; liste52.hidden = oui; };      // la galerie donne déjà chaque auteur : la liste ne sert que sans elle
  zone.addEventListener('galerie:coupee', () => montrer(false));
  montrer(true);
  const { creerGalerie } = await import('./projet-galerie.js').catch(e => { sinon(e); return {}; });
  if (!await creerGalerie?.(zone, melange)) montrer(false);
}
const sinon = e => console.warn('Page Projet :', e);                // réseau coupé : le texte et les liens vers les CSV restent

// Une adresse avec #donnees : la page grandit pendant qu'elle se remplit, donc on s'y replace à la fin, sauf si la personne a déjà bougé
let bouge = false;
for (const geste of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(geste, () => { bouge = true; }, { once: true, passive: true });
const ancre = parties.find(p => `#${p.id}` === location.hash);
Promise.all([
  duel(page.querySelector('.pj-duel-lignes')).catch(sinon),
  prix().then(liste => { mur(page.querySelector('.pj-mur'), liste); creerScene(page.querySelector('.pj-scene'), liste, { calme }); }).catch(e => { page.classList.remove('avec-scene'); sinon(e); }),
  document.fonts.ready,
]).then(() => { if (ancre && !bouge && !page.hidden && !page.inert) ancre.scrollIntoView({ behavior: 'auto' }); });

// Les photos sont tout en bas : elles attendent qu'on s'en approche
creerCiel(page);
animer(page);
const guetteur = new IntersectionObserver(([e]) => { if (e.isIntersecting) { guetteur.disconnect(); photos(e.target).catch(sinon); } }, { rootMargin: '150% 0px' });
guetteur.observe(page.querySelector('#credits'));
