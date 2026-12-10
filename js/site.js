(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Barre du haut et dock mobile */
  const barre = $('#barre'), dock = $('#dock'), estimation = $('#estimation');
  const surDefile = () => {
    barre.classList.toggle('pleine', scrollY > 40);
    const r = estimation.getBoundingClientRect();
    const dansForm = r.top < innerHeight * 0.7 && r.bottom > innerHeight * 0.3;
    dock.classList.toggle('visible', scrollY > innerHeight * 0.6 && !dansForm);
    majAnnee();
  };
  addEventListener('scroll', surDefile, { passive: true });

  /* Menu mobile */
  const tiroir = $('#tiroir'), ouvrir = $('#ouvrir-menu');
  const menu = (etat) => {
    tiroir.classList.toggle('ouvert', etat);
    tiroir.setAttribute('aria-hidden', !etat);
    ouvrir.setAttribute('aria-expanded', etat);
    document.body.style.overflow = etat ? 'hidden' : '';
    if (etat) $('#fermer-menu').focus();
  };
  ouvrir.addEventListener('click', () => menu(true));
  $('#fermer-menu').addEventListener('click', () => { menu(false); ouvrir.focus(); });
  $$('a', tiroir).forEach(a => a.addEventListener('click', () => menu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && tiroir.classList.contains('ouvert')) menu(false); });

  /* Film du héros : un seul fichier, fondus intégrés, aucun lien au défilement */
  const fond = $('#heros-fond');
  if (fond) {
    const petit = innerWidth < 760;
    fond.style.backgroundImage = `url(img/film${petit ? '-m' : ''}.jpg)`;
    if (!reduit) {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
      ['muted', 'playsinline', 'loop', 'autoplay'].forEach(k => v.setAttribute(k, ''));
      v.poster = `img/film${petit ? '-m' : ''}.jpg`;
      v.src = `video/film${petit ? '-m' : ''}.mp4`;
      fond.appendChild(v); v.play().catch(() => {});
    }
  }

  /* Révélations */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); }
  }), { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
  $$('.rev,.rev-img').forEach(el => io.observe(el));

  /* 1980 qui se remplit */
  const annee = $('#annee');
  function majAnnee() {
    if (!annee) return;
    const r = annee.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (innerHeight * 0.92 - r.top) / (innerHeight * 0.55)));
    annee.style.setProperty('--rempli', (reduit ? 100 : p * 100) + '%');
  }

  /* Carte du territoire (chargée seulement à l'approche) */
  const carte = $('#carte');
  if (carte) {
    const voir = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return;
      voir.disconnect();
      const s = document.createElement('script');
      s.src = 'vendor/leaflet.js';
      s.onload = () => {
        const base = [49.2176, -68.1825];
        const large = innerWidth >= 940;
        const m = L.map(carte, { scrollWheelZoom: false, dragging: !('ontouchstart' in window), zoomControl: large, attributionControl: true })
          .setView(large ? [49.2, -68.35] : [49.2, -67.95], large ? 9 : 8);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 13, attribution: 'Imagerie © Esri, Maxar, Earthstar Geographics' }).addTo(m);
        (large ? [['Ragueneau', [49.085, -68.62]], ['Chute-aux-Outardes', [49.16, -68.44]], ['Pointe-aux-Outardes', [49.015, -68.4]], ['Pointe-Lebel', [49.115, -68.17]],
          ['Franquelin', [49.292, -67.9]], ['Godbout', [49.322, -67.6]], ['Baie-Trinité', [49.417, -67.3]]]
          : [['Ragueneau', [48.99, -68.5]], ['Godbout', [49.4, -67.72]], ['Baie-Trinité', [49.52, -67.42]]]).forEach(([nom, p]) => {
          L.marker(p, { interactive: false, icon: L.divIcon({ className: 'zone', html: `<span>${nom}</span>`, iconSize: [0, 0] }) }).addTo(m);
        });
        L.marker(base, { title: 'Excavation B.M.B., Baie-Comeau', icon: L.divIcon({ className: 'port', html: '<i></i><b>Baie-Comeau</b>', iconSize: [0, 0] }) }).addTo(m);
      };
      document.body.appendChild(s);
    }, { rootMargin: '500px' });
    voir.observe(carte);
  }

  /* Demande de prix par étapes */
  const SERVICES = {
    'Excavation et terrassement': { q: 'Quels travaux de terrain?', court: 'vos travaux de terrain', trajet: false, lieu: 'Où sont les travaux?',
      opts: ['Excavation', 'Terrassement', 'Remblayage et nivellement', 'Matériaux de remplissage'] },
    'Drains, fosses et égouts': { q: "Qu'est-ce qu'on installe ou répare?", court: 'vos travaux de drainage', trajet: false, lieu: 'Où sont les travaux?',
      opts: ['Drain de fondation', 'Étanchéité de fondation', 'Fosse septique', 'Aqueduc et égout'] },
    'Chemins et transport': { q: 'De quoi avez-vous besoin?', court: 'votre chemin ou votre transport', trajet: false, lieu: 'Où est le terrain?',
      opts: ['Chemin forestier', 'Ponceau', 'Sable et gravier', 'Machinerie avec opérateur'] },
    'Déneigement commercial': { q: 'Quel espace à déneiger?', court: 'votre déneigement', trajet: false, lieu: 'Où est le commerce?',
      opts: ['Stationnement', 'Cour ou entrée commerciale', 'Contrat pour la saison'] }
  };
  const INCERTAIN = 'À voir ensemble';
  const form = $('#form');
  const etat = { service: '', img: '', details: [], quand: '', projet: '' };
  let etape = 1;
  const suivant = $('#suivant'), retour = $('#retour'), mention = $('#mention');
  const barres = $$('.progres i', form);
  const boiteDetails = $('#details');
  const txt = (id, v, vide) => { const el = $(id); el.textContent = v || vide; el.classList.toggle('vide', !v); };

  function trajet() {
    const d = $('#depart').value.trim(), a = $('#arrivee').value.trim();
    const s = SERVICES[etat.service];
    if (s && !s.trajet) return d;
    return d && a ? `${d} → ${a}` : d ? `De ${d}` : a ? `Vers ${a}` : '';
  }

  function poseDetails() {
    const s = SERVICES[etat.service]; if (!s) return;
    boiteDetails.innerHTML = [...s.opts, INCERTAIN].map(o =>
      `<button type="button" class="tuile sans" aria-pressed="${etat.details.includes(o)}" data-valeur="${o}"><span>${o === INCERTAIN ? 'Je ne sais pas encore, on regarde ça ensemble' : o}</span><i class="coche"></i></button>`).join('');
    $('#titre-2').textContent = s.q;
    $('#titre-3').textContent = s.trajet ? "D'où à où, et pour quand?" : `${s.lieu} Et pour quand?`;
    $('#l-depart').textContent = s.trajet ? 'Départ' : 'Ville ou municipalité';
    $('#c-arrivee').hidden = !s.trajet;
    $('#c-arrivee').style.display = s.trajet ? '' : 'none';
    $('#depart').placeholder = 'Baie-Comeau';
    $('#rt-trajet').textContent = s.trajet ? 'Trajet' : 'Lieu';
  }

  function majRecap() {
    txt('#r-service', etat.service, 'À choisir');
    txt('#r-details', etat.details.join(' · '), 'À choisir');
    txt('#r-trajet', trajet(), 'À préciser');
    txt('#r-quand', etat.quand, 'À préciser');
    txt('#r-projet', etat.projet, 'À préciser');
    const ap = $('#apercu');
    if (etat.img && ap.dataset.img !== etat.img) { ap.dataset.img = etat.img; ap.innerHTML = `<img src="${etat.img}" alt="">`; }
  }

  const valide = () => etape === 1 ? !!etat.service : etape === 2 ? etat.details.length > 0 : true;

  function affiche() {
    $$('.etape', form).forEach(e => e.classList.toggle('active', +e.dataset.etape === etape));
    barres.forEach((b, i) => b.classList.toggle('fait', i < etape));
    retour.hidden = etape === 1;
    mention.hidden = etape !== 4;
    suivant.firstChild.textContent = etape === 4 ? 'Envoyer ma demande ' : 'Continuer ';
    suivant.disabled = !valide();
    majRecap();
  }

  function choisirService(valeur) {
    if (!SERVICES[valeur]) return;
    if (etat.service !== valeur) etat.details = [];
    etat.service = valeur;
    $$('[data-groupe="service"] .tuile', form).forEach(t => {
      const moi = t.dataset.valeur === valeur;
      t.setAttribute('aria-pressed', moi);
      if (moi) etat.img = t.dataset.img;
    });
    poseDetails();
  }

  function basculeDetail(valeur, forcer) {
    const a = etat.details.includes(valeur);
    if (valeur === INCERTAIN) etat.details = a && !forcer ? [] : [INCERTAIN];
    else {
      etat.details = etat.details.filter(d => d !== INCERTAIN);
      if (a && !forcer) etat.details = etat.details.filter(d => d !== valeur);
      else if (!a) etat.details.push(valeur);
    }
    poseDetails();
  }

  form.addEventListener('click', e => {
    const t = e.target.closest('.tuile'); if (!t) return;
    const g = t.closest('.tuiles').dataset.groupe;
    if (g === 'service') {
      choisirService(t.dataset.valeur); affiche();
      if (!reduit) setTimeout(() => { if (etape === 1) aller(2); }, 380);
      return;
    }
    if (g === 'details') basculeDetail(t.dataset.valeur);
    if (g === 'quand') {
      etat.quand = t.dataset.valeur;
      $$('[data-groupe="quand"] .tuile', form).forEach(x => x.setAttribute('aria-pressed', x === t));
    }
    affiche();
  });
  ['#depart', '#arrivee'].forEach(id => $(id).addEventListener('input', majRecap));

  function aller(n) {
    etape = n; affiche();
    const r = form.getBoundingClientRect();
    if (r.top < 70 || r.top > innerHeight * 0.5) scrollTo({ top: scrollY + r.top - 90, behavior: reduit ? 'auto' : 'smooth' });
  }

  const champOk = () => {
    let ok = true;
    const test = (id, f) => { const i = $(id); const bon = f(i.value.trim()); i.closest('.champ').classList.toggle('invalide', !bon); if (!bon && ok) i.focus(); ok = ok && bon; };
    test('#nom', v => v.length > 1);
    test('#tel', v => v.replace(/\D/g, '').length >= 10);
    test('#courriel', v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
    return ok;
  };

  suivant.addEventListener('click', () => {
    if (etape < 4) return aller(etape + 1);
    if (!champOk()) return;
    suivant.disabled = true; suivant.firstChild.textContent = 'Envoi… ';
    setTimeout(() => {
      $$('.etape', form).forEach(e => e.classList.remove('active'));
      $('#nav-etapes').style.display = 'none'; mention.hidden = true;
      $('.progres', form).style.display = 'none';
      const prenom = $('#nom').value.trim().split(' ')[0];
      const t = trajet();
      $('#merci-texte').textContent = `Merci ${prenom}. Demande reçue pour ${SERVICES[etat.service].court}${t ? ' (' + t + ')' : ''}. On vous rappelle au ${$('#tel').value.trim()}.`;
      try { // démo : la demande s'affiche dans le tableau de bord (gestion/) de ce navigateur
        const W = JSON.parse(localStorage.getItem('bmb-web') || '[]');
        W.unshift({ id: 'w' + Date.now(), date: new Date().toISOString(), nom: $('#nom').value.trim(), tel: $('#tel').value.trim(), courriel: $('#courriel').value.trim(), ville: t, message: $('#note').value.trim(), secteur: etat.service, services: etat.details.slice(), details: etat.projet ? [etat.projet] : [], debut: etat.quand, taille: $('#entreprise').value.trim() });
        localStorage.setItem('bmb-web', JSON.stringify(W.slice(0, 50)));
      } catch (e) {}
      $('#merci').classList.add('active');
      scrollTo({ top: scrollY + form.getBoundingClientRect().top - 90, behavior: reduit ? 'auto' : 'smooth' });
    }, 700);
  });
  retour.addEventListener('click', () => aller(etape - 1));
  $$('.champ input', form).forEach(i => i.addEventListener('input', () => i.closest('.champ').classList.remove('invalide')));

  /* Préremplissage depuis les services et les types de chargement */
  $$('[data-service]').forEach(a => a.addEventListener('click', () => {
    if ($('#merci').classList.contains('active')) return;
    choisirService(a.dataset.service);
    if (a.dataset.detail) basculeDetail(a.dataset.detail, true);
    etape = 2; affiche();
  }));

  /* Genre de projet (maison, commerce, chemin, municipal) */
  $$('[data-projet]').forEach(a => a.addEventListener('click', () => { etat.projet = a.dataset.projet; majRecap(); }));

  affiche(); surDefile();
})();
