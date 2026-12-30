'use strict';
const EYES_FILE = 'eyes.json';   // base du gameplay « deviner un personnage avec son œil »
const VOICES_FILE = 'voices.json'; // base des gameplays « voix » (personnage / doubleur)
const VOICE_DIR = 'audio/extracts/voices/';
const SPECIAL_RATIO = 0.2;       // part des manches « gameplay spécial » (œil, voix) dans un blindtest, répartie entre les gameplays activés
const TYPE_CAT = {anime:'animes',animes:'animes',film:'films',films:'films',serie:'series',series:'series','dessin anime':'series',cartoon:'series',jeu:'jeux',jeux:'jeux','jeu video':'jeux','jeux video':'jeux'};
const toEyeItem = (e, i) => ({ id: e.id || 'eye-'+(i+1), _eye: true, gameplay: 'retine', name: e.name, oeuvre: e.oeuvre, type: e.type, aliases: e.aliases || [], year: e.year, studio: e.studio, image: 'img/eyes/'+e.eye, thumbnail: e.thumbnail ? 'img/tn/'+e.thumbnail : '', characterImg: e.character ? 'img/character/'+e.character : '' });
const langOf = l => { const x = String(l||'').toLowerCase().trim(); return x === 'vf' ? 'vf' : (x === 'vo' || x === 'jp' || x === 'vostfr') ? 'vo' : ''; };
const toVoiceItems = (v, i) => {
  const id = v.id || 'voice-'+String(i+1).padStart(3, '0'), local = !!v['no-yt'];
  const base = { _voice: true, oeuvre: v.oeuvre, type: v.type, lang: langOf(v.lang), year: v.year, studio: v.studio, views: v.views, start: v.start, end: v.end,
    url: local ? (/^audio\//.test(v.url) ? v.url : VOICE_DIR+v.url) : v.url,
    ...(local ? { 'no-yt': true, thumbnail: v.character ? 'img/character/'+v.character : v.thumbnail ? 'img/tn/'+v.thumbnail : '' } : {}) };
  const out = [{ ...base, id: id+'-perso', gameplay: 'voix-perso', name: v.name, aliases: v.aliases || [], doubleurs: v.actor ? [v.actor] : [] }];
  if (v.actor) out.push({ ...base, id: id+'-actor', gameplay: 'voix-doubleur', name: v.actor, aliases: v.actorAliases || [], charName: v.name });
  return out;
};
const DATA_FILES = ['data.json']; // ajoute d'autres fichiers ici (ex. 'data/animes.json')
const $ = s => document.querySelector(s);
const YMIN = 1860, YMAX = new Date().getFullYear();
const STD = [['theme','Thème principal'],['ost','Bande son (OST)'],['extrait','Extrait']];
const PROD_F = [['disney','Disney'],['pixar','Pixar'],['dreamworks','DreamWorks'],['illumination','Illumination'],['ghibli','Studio Ghibli']];
const PROD_S = [['disney','Disney'],['pixar','Pixar'],['dreamworks','DreamWorks']];
const CATS = [
  {id:'musiques',label:'Musiques',icon:'🎵',subs:[['rapfr','Rap FR'],['rapus','Rap US'],['classique','Classique'],['rock','Rock'],['metal','Metal'],['blackmetal','Black Metal'],['punk','Punk'],['alternatif','Alternatif'],['electro','Électronique'],['techno','Techno'],['house','House'],['dnb','Drum and Bass'],['breakcore','Breakcore'],['phonk','Phonk'],['neophonk','Neo-Phonk'],['pop','Pop'],['kpop','K-Pop'],['jpop','J-Pop'],['rnb','RnB'],['reggae','Reggae'],['beauf','Beauf'],['musique','Autres genres']]},
  {id:'films',label:'Films',icon:'🎬',subs:STD,studios:PROD_F},
  {id:'series',label:'Séries',icon:'📺',subs:[...STD,['cartoon','Dessins animés']],studios:PROD_S},
  {id:'animes',label:'Animes',icon:'🌸',subs:[['opening','Opening'],['ending','Ending'],['ost','Bande son (OST)'],['extrait','Extrait']]},
  {id:'jeux',label:'Jeux vidéo',icon:'🎮',subs:[['theme','Thème principal'],['ost','Bande son'],['cinematique','Extrait de cinématique']],studios:[['nintendo','Nintendo']]},
  {id:'memes',label:'Mèmes',icon:'😂',subs:[['fr','Mèmes français'],['en','Mèmes internationaux (anglais)'],['politique','Mèmes politiques (français)']]},
  {id:'parodies',label:'Parodies',icon:'🎭',subs:[['web','YouTube et réseaux sociaux'],['ytp','YouTube Poop'],['tv','Télévision']]}
];
const GP = [
  ['face','Reconnaissance faciale','👤','Un visage, un personnage'],
  ['retine','Reconnaissance rétinale','👁️','Un œil (ou deux), un personnage'],
  ['voix-perso','Reconnaissance vocale · personnage','🗣️','Une voix, un personnage'],
  ['voix-doubleur','Reconnaissance vocale · doubleur','🎙️','Une voix, un doubleur'],
  ['premieres','Premières secondes','⏱️','Les premières secondes d’un anime, d’une série ou d’un film'],
  ['progressive','Révélation progressive','🔤','Les lettres apparaissent, les points baissent (multijoueur)']
];
const catKeys = c => [...(c.subs ? c.subs.map(s => c.id+'.'+s[0]) : [c.id]), ...(c.studios||[]).map(s => c.id+'.@'+s[0])];
const ALL = CATS.flatMap(catKeys);
const OLD = ALL.filter(k => !k.includes('.@') && k !== 'series.cartoon' && k !== 'parodies.ytp' && !k.startsWith('musiques.'));
const DEF = {
  categories: ALL, catsSeen: OLD, players: 0, names: Array.from({length:8},(_,i)=>'Joueur '+(i+1)),
  gameplays: [], firstTypes: ['anime','serie','film'], firstDur: 30, vaLang: 'both', animeLang: 'both',
  guessTime: 30, revealTime: 8, rounds: 10, volume: 70, sfx: true, ytKey: '', years: [YMIN, YMAX], blacklist: ['Harry Potter','J.K. Rowling']
};
const S = {};
for (const k in DEF) { try { const v = localStorage.getItem('bt_'+k); S[k] = v === null ? structuredClone(DEF[k]) : JSON.parse(v); } catch { S[k] = structuredClone(DEF[k]); } }
const set = (k,v) => { S[k] = v; try { localStorage.setItem('bt_'+k, JSON.stringify(v)); } catch {} };
const tog = (a,v) => a.includes(v) ? a.filter(x => x!==v) : [...a,v];
{ const nk = ALL.filter(k => !S.catsSeen.includes(k)); if (nk.length) { set('categories', [...new Set([...S.categories, ...nk])]); set('catsSeen', ALL); } }
if (S.vaLang === 'jp') set('vaLang', 'vo');
const n = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' et ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = [...a]; for (let i=a.length-1;i>0;i--) { const j = Math.random()*(i+1)|0; [a[i],a[j]] = [a[j],a[i]]; } return a; };
const ytId = u => (String(u||'').match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/)||[])[1];
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2400); };
const show = id => ['home','game','end'].forEach(x => $('#'+x).classList.toggle('hidden', x !== id));

let DATA = [], loadErr = '';
async function loadData() {
  try {
    let all = [];
    for (const f of DATA_FILES) { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(f); all = all.concat(await r.json()); }
    try {
      const r = await fetch(EYES_FILE, { cache: 'no-store' });
      if (!r.ok) console.warn('[Blindtest] '+EYES_FILE+' introuvable (HTTP '+r.status+') : le gameplay œil sera indisponible');
      else {
        const j = await r.json(), ok = j.filter(e => e.eye && e.name && !e.todo);
        j.filter(e => !(e.eye && e.name) && !e.todo).forEach(e => console.warn('[Blindtest] '+EYES_FILE+' : entrée ignorée (champ "eye" ou "name" manquant)', e));
        console.info('[Blindtest] '+EYES_FILE+' : '+ok.length+' personnage(s) chargé(s)');
        all = all.concat(ok.map((e, i) => toEyeItem(e, i)));
      }
    } catch (e) { console.warn('[Blindtest] Erreur de lecture de '+EYES_FILE+' (JSON invalide ?) :', e.message); }
    try {
      const r = await fetch(VOICES_FILE, { cache: 'no-store' });
      if (!r.ok) console.info('[Blindtest] '+VOICES_FILE+' absent (HTTP '+r.status+') : gameplays « voix » indisponibles');
      else {
        const j = await r.json(), ok = j.filter(v => v.name && v.url && !v.todo);
        j.filter(v => !(v.name && v.url) && !v.todo).forEach(v => console.warn('[Blindtest] '+VOICES_FILE+' : entrée ignorée (champ "name" ou "url" manquant)', v));
        console.info('[Blindtest] '+VOICES_FILE+' : '+ok.length+' voix chargée(s)');
        all = all.concat(ok.flatMap((v, i) => toVoiceItems(v, i)));
      }
    } catch (e) { console.warn('[Blindtest] Erreur de lecture de '+VOICES_FILE+' (JSON invalide ?) :', e.message); }
    DATA = all;
  } catch (e) { loadErr = 'Impossible de lire les fichiers JSON ('+e.message+'). Ouvre le site via un petit serveur local : lance « python -m http.server » dans ce dossier, puis va sur http://localhost:8000'; }
}

/* ---------- filtrage ---------- */
function excluded(it, bl, cats) {
  if (!ytId(it.url) && !it.image && !(it['no-yt'] && it.url)) return 'média manquant';
  if (it.year && (it.year < S.years[0] || it.year > S.years[1])) return 'année hors de la frise';
  if (it.gameplay) {
    if (!S.gameplays.includes(it.gameplay)) return 'gameplay désactivé';
    if (it._eye || it._voice) { const c = TYPE_CAT[n(it.type)]; if (c && !S.categories.some(k => k.startsWith(c+'.') && !k.includes('.@'))) return 'catégorie « '+c+' » désactivée'; }
    if ((it.gameplay === 'voix-doubleur' || it.gameplay === 'voix-perso') && S.vaLang !== 'both' && it.lang && langOf(it.lang) !== S.vaLang) return 'langue';
    if (it.gameplay === 'premieres' && !S.firstTypes.includes(it.media)) return 'type de première seconde désactivé';
  } else {
    if (!cats.has(it.category+'.'+it.type)) return 'sous-catégorie désactivée';
    if (it.studio && !cats.has(it.category+'.@'+it.studio)) return 'production désactivée';
    if (it.category === 'animes' && it.type === 'extrait' && S.animeLang !== 'both' && it.lang && it.lang !== S.animeLang) return 'langue';
  }
  const hay = ' ' + [it.name, it.oeuvre, it.author, ...(it.actors||[]), ...(it.doubleurs||[])].filter(Boolean).map(n).join(' | ') + ' ';
  return bl.some(t => hay.includes(' '+t+' ')) ? 'liste noire' : null;
}
function pool() {
  const bl = S.blacklist.map(n).filter(Boolean), cats = new Set(S.categories);
  return DATA.filter(it => !excluded(it, bl, cats));
}
function specialReport(flag, file, label) {
  const all = DATA.filter(i => i[flag]);
  if (!all.length) return console.warn('[Blindtest] Gameplay '+label+' activé, mais aucune entrée n\u2019est chargée ('+file+' introuvable ou vide).');
  const bl = S.blacklist.map(n).filter(Boolean), cats = new Set(S.categories), why = {}; let ok = 0;
  all.forEach(i => { const r = excluded(i, bl, cats); if (r) (why[r] = why[r] || []).push(i.name); else ok++; });
  console.info('[Blindtest] Gameplay '+label+' : '+ok+'/'+all.length+' entrée(s) éligible(s). Exclues :', why);
}
const eyeReport = () => specialReport('_eye', EYES_FILE, 'œil');
const voiceReport = () => specialReport('_voice', VOICES_FILE, 'voix');
function specialNote(flag, file, icon) {
  const all = DATA.filter(i => i[flag]), ok = pool().filter(i => i[flag]);
  const msg = !all.length ? 'Aucune entrée chargée : '+file+' est introuvable ou vide (voir la console).' : ok.length ? ok.length+' entrée(s) éligible(s) avec ces réglages.' : 'Aucune des '+all.length+' entrée(s) n’est éligible avec ces réglages (années, catégories, langue ou liste noire).';
  return `<p class="text-sm ${ok.length ? 'text-slate-400' : 'text-amber-300'} mt-3">${icon} ${msg}</p>`;
}
const eyeNote = () => specialNote('_eye', EYES_FILE, '👁️');
const voiceNote = () => specialNote('_voice', VOICES_FILE, '🎙️');

/* ---------- accueil ---------- */
const chip = (on, act, v, label, cls='') => `<button class="chip ${on?'on':''} ${cls}" data-act="${act}" data-v="${esc(v)}">${label}</button>`;
const rng = (k,label,min,max,unit) => `<label class="block"><div class="flex justify-between text-sm mb-2"><span>${label}</span><b data-out="${k}">${S[k]} ${unit}</b></div><input type="range" class="rng" min="${min}" max="${max}" value="${S[k]}" data-k="${k}" data-u="${unit}"></label>`;

let genresOpen = false;
function subsHTML(c) {
  const chips = c.subs.map(x => chip(S.categories.includes(c.id+'.'+x[0]),'sub',c.id+'.'+x[0],x[1])).join('');
  if (c.id !== 'musiques') return `<div class="flex flex-wrap gap-2">${chips}</div>`;
  const on = c.subs.filter(x => S.categories.includes(c.id+'.'+x[0])).length;
  return `<div class="flex flex-wrap items-center gap-3 mb-2 text-sm text-slate-400"><span>${on} genre${on > 1 ? 's' : ''} sur ${c.subs.length}</span><button class="btn !py-1 !px-3" data-act="genres-toggle" aria-controls="genres">${genresOpen ? 'Réduire ▴' : 'Afficher tous les genres ▾'}</button></div><div id="genres" class="genre-fold ${genresOpen ? 'open' : ''}"><div><div class="flex flex-wrap gap-2 pb-1">${chips}</div></div></div>`;
}
function renderHome() {
  const y = scrollY;
  const cats = CATS.map(c => {
    const keys = catKeys(c);
    const cnt = keys.filter(k => S.categories.includes(k)).length;
    const extra = c.id==='animes' && S.categories.includes('animes.extrait')
      ? `<div class="flex gap-2 mt-2 items-center text-sm text-slate-400">Extraits :${[['both','VF et VOSTFR'],['vf','VF'],['vostfr','VOSTFR']].map(l => chip(S.animeLang===l[0],'alang',l[0],l[1])).join('')}</div>` : '';
    return `<div class="card"><button class="chip ${cnt===keys.length?'on':cnt?'half':''} mb-3" data-act="cat" data-v="${c.id}">${c.icon} ${c.label}</button>
      ${subsHTML(c)}${c.studios ? `<p class="text-xs text-slate-500 mt-3 mb-1">Productions</p><div class="flex flex-wrap gap-2">${c.studios.map(x => chip(S.categories.includes(c.id+'.@'+x[0]),'sub',c.id+'.@'+x[0],x[1])).join('')}</div>` : ''}${extra}</div>`;
  }).join('');
  const players = `<div class="flex flex-wrap gap-2">${Array.from({length:9},(_,i)=>chip(S.players===i,'players',i,i===0?'Sans joueur':i)).join('')}</div>` +
    (S.players ? `<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">${Array.from({length:S.players},(_,i)=>`<input class="inp" data-name="${i}" maxlength="16" value="${esc(S.names[i])}">`).join('')}</div>` : '<p class="text-sm text-slate-500 mt-3">Un seul joueur, il suffit de taper la réponse.</p>');
  const gps = GP.map(g => `<div>${chip(S.gameplays.includes(g[0]),'gp',g[0],g[2]+' '+g[1])}<p class="text-xs text-slate-500 mt-1 ml-2">${g[3]}</p></div>`).join('');
  const gpx = ((S.gameplays.includes('voix-doubleur') || S.gameplays.includes('voix-perso')) ? `<div class="flex gap-2 mt-4 items-center text-sm text-slate-400">Langue des voix :${[['both','VF et VO'],['vf','VF'],['vo','VO']].map(l => chip(S.vaLang===l[0],'va',l[0],l[1])).join('')}</div>` : '') +
    (S.gameplays.includes('premieres') ? `<div class="mt-4 text-sm text-slate-400 flex flex-wrap gap-2 items-center">Premières secondes :${[['anime','Anime'],['serie','Série'],['film','Film']].map(l => chip(S.firstTypes.includes(l[0]),'ft',l[0],l[1])).join('')}</div><div class="mt-3 max-w-sm">${rng('firstDur','Durée de l’extrait',5,60,'s')}</div>` : '') +
    (S.gameplays.includes('progressive') && !S.players ? '<p class="text-sm text-amber-300 mt-3">Choisis au moins 2 joueurs pour activer la révélation progressive.</p>' : '') + (S.gameplays.includes('retine') ? eyeNote() : '') + (S.gameplays.includes('voix-perso') || S.gameplays.includes('voix-doubleur') ? voiceNote() : '');
  let ticks = ''; for (let t = 1880; t <= YMAX; t += 20) ticks += `<span class="tick" style="left:${(t-YMIN)/(YMAX-YMIN)*100}%">${t}</span>`;
  const dl = [...new Set(DATA.flatMap(i => [i.name, i.oeuvre, i.author, ...(i.actors||[]), ...(i.doubleurs||[])]).filter(Boolean))].map(v => `<option value="${esc(v)}">`).join('');
  $('#home').innerHTML = `
  <header class="mb-10"><h1 class="text-5xl md:text-6xl font-extrabold tracking-tight">Blindtest</h1><p class="text-slate-400 mt-2">Règle ta partie, lance la musique, devine avant les autres.</p></header>
  ${loadErr ? `<div class="card border-red-500/50 text-red-300 mb-6">${esc(loadErr)}</div>` : ''}
  <div class="space-y-6">
   <section><h2 class="text-xl font-semibold mb-3">Catégories</h2><div class="grid md:grid-cols-2 gap-4">${cats}</div></section>
   <section class="card"><h2>Joueurs</h2>${players}</section>
   <section class="card"><h2>Gameplays supplémentaires</h2><div class="grid md:grid-cols-2 gap-x-4 gap-y-3">${gps}</div>${gpx}</section>
   <section class="card"><h2>Temps et manches</h2><div class="grid md:grid-cols-3 gap-6">${rng('guessTime','Temps pour deviner',10,90,'s')}${rng('revealTime','Temps de la réponse',3,20,'s')}${rng('rounds','Nombre de manches',3,50,'')}</div></section>
   <section class="card"><h2>Années de sortie : <span id="yl" class="text-pink-400">${S.years[0]} – ${S.years[1]}</span></h2>
    <div class="tl"><div class="tl-rail"></div><div class="tl-fill" id="tlf"></div>
     <input type="range" id="y0" min="${YMIN}" max="${YMAX}" value="${S.years[0]}"><input type="range" id="y1" min="${YMIN}" max="${YMAX}" value="${S.years[1]}">${ticks}</div></section>
   <section class="card"><h2>Nombre de vues (facultatif)</h2><p class="text-sm text-slate-400 mb-3">Moins d’1 million de vues : badge « Difficile » (+1 point). Moins de 500 000 : « Challenge ! » (+2 points). Les vues viennent du champ <code>views</code> du JSON (voir update_views.py) ou, à défaut, de l’API YouTube avec ta clé.</p><input class="inp" data-sk="ytKey" placeholder="Clé API YouTube Data v3" value="${esc(S.ytKey)}"></section>
   <section class="card"><h2>Liste noire</h2><p class="text-sm text-slate-400 mb-3">Toute œuvre liée à ces noms (titre, auteur, acteur, doubleur) est exclue.</p>
    <div class="flex flex-wrap gap-2 mb-3">${S.blacklist.map((b,i)=>`<button class="chip on" data-act="bl-del" data-v="${i}">${esc(b)} ✕</button>`).join('') || '<span class="text-sm text-slate-500">Aucune exclusion</span>'}</div>
    <div class="flex gap-2"><input id="blIn" list="dl" class="inp" placeholder="Un titre, un acteur, un doubleur…"><button class="btn" data-act="bl-add">Ajouter</button></div><datalist id="dl">${dl}</datalist></section>
  </div>
  <footer class="mt-14 text-center"><a href="https://github.com/SorenKyojin/BlindTest" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"><svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg><span>SorenKyojin/BlindTest sur GitHub</span></a></footer>
  <div class="startbar"><span id="cnt" class="text-sm text-slate-400"></span><button class="btn-primary" data-act="start">Lancer la partie</button></div>`;
  updYears(); updCount(); scrollTo(0, y);
}
function updYears() { const [a,b] = S.years; const f = $('#tlf'); if (!f) return; f.style.left = (a-YMIN)/(YMAX-YMIN)*100+'%'; f.style.width = (b-a)/(YMAX-YMIN)*100+'%'; $('#yl').textContent = a+' – '+b; }
function updCount() { const c = $('#cnt'); if (!c) return; const p = pool(); c.innerHTML = '<b class="text-white">'+p.length+'</b> extraits · <b class="text-white">'+new Set(p.map(workKey)).size+'</b> œuvres'; }

$('#home').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, v = b.dataset.v;
  if (a === 'genres-toggle') { genresOpen = !genresOpen; $('#genres').classList.toggle('open', genresOpen); b.textContent = genresOpen ? 'Réduire ▴' : 'Afficher tous les genres ▾'; return; }
  if (a === 'cat') { const c = CATS.find(c => c.id===v), keys = catKeys(c); set('categories', keys.every(k => S.categories.includes(k)) ? S.categories.filter(k => !keys.includes(k)) : [...new Set([...S.categories, ...keys])]); }
  else if (a === 'sub') set('categories', tog(S.categories, v));
  else if (a === 'players') set('players', +v);
  else if (a === 'gp') set('gameplays', tog(S.gameplays, v));
  else if (a === 'ft') { if (S.firstTypes.length > 1 || !S.firstTypes.includes(v)) set('firstTypes', tog(S.firstTypes, v)); }
  else if (a === 'va') set('vaLang', v);
  else if (a === 'alang') set('animeLang', v);
  else if (a === 'bl-del') set('blacklist', S.blacklist.filter((_,i) => i !== +v));
  else if (a === 'bl-add') { const i = $('#blIn'), t = i.value.trim(); if (t && !S.blacklist.some(x => n(x)===n(t))) set('blacklist', [...S.blacklist, t]); }
  else if (a === 'start') return startGame();
  renderHome();
});
$('#home').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'blIn') $('[data-act=bl-add]').click(); });
$('#home').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.k) { set(t.dataset.k, +t.value); t.closest('label').querySelector('[data-out]').textContent = t.value+' '+t.dataset.u; }
  else if (t.dataset.name !== undefined) { const a = [...S.names]; a[+t.dataset.name] = t.value; set('names', a); }
  else if (t.dataset.sk) { set(t.dataset.sk, t.value.trim()); return; }
  else if (t.id === 'y0' || t.id === 'y1') {
    let a = +$('#y0').value, b = +$('#y1').value;
    if (a > b) { if (t.id==='y0') a = b; else b = a; $('#y0').value = a; $('#y1').value = b; }
    set('years', [a,b]); updYears(); updCount();
  } else return;
  updCount();
});

/* ---------- partie ---------- */
let G = null, ytp = null, playerReady = null;
const ytApi = new Promise(r => window.onYouTubeIframeAPIReady = r);
{ const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => {}; document.head.appendChild(s); }
function initPlayer() {
  if (playerReady) return playerReady;
  playerReady = new Promise(res => ytApi.then(() => { ytp = new YT.Player('ytbox', { width:'100%', height:'100%',
    playerVars:{controls:0,disablekb:1,rel:0,modestbranding:1,playsinline:1,iv_load_policy:3,fs:0},
    events:{ onReady:() => { applyVol(); res(); },
      onStateChange:e => { if (e.data === 1) applyVol(); if (e.data === 1 && G && G.phase === 'guess') startTimer(); },
      onError:e => { if (G && G.phase === 'guess') { warnBlocked(G.item, e && e.data); toast('Vidéo indisponible, on passe à la suite'); next(); } } } }); }));
  return playerReady;
}
const label = it => { if (it.gameplay) { const g = GP.find(x => x[0]===it.gameplay); return g[2]+' '+g[1]; } const c = CATS.find(c => c.id===it.category), s = c && c.subs && c.subs.find(s => s[0]===it.type); const st = c && c.studios && c.studios.find(x => x[0]===it.studio); return c ? c.icon+' '+c.label+(s?' · '+s[1]:'')+(st?' · '+st[1]:'') : ''; };
const caption = it => ({face:'Qui est ce personnage ?',retine:'À qui appartient ce regard ?','voix-perso':'Qui est ce personnage ?','voix-doubleur':'Qui est ce doubleur ?',premieres:'Quelle est cette œuvre ?'})[it.gameplay] || (it.category==='musiques' ? 'Quel est ce titre ?' : 'Quelle est cette œuvre ?');
const prog = () => S.players > 0 && S.gameplays.includes('progressive');

/* ---------- réponses, vues, volume ---------- */
const lev = (a, b) => { const m = a.length, k = b.length; if (!m) return k; let p = Array.from({length:k+1}, (_,j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= k; j++) c[j] = Math.min(p[j]+1, c[j-1]+1, p[j-1] + (a[i-1] === b[j-1] ? 0 : 1)); p = c; } return p[k]; };
const close = (a, b) => a && b && Math.min(a.length, b.length) >= 4 && lev(a, b) <= Math.max(1, Math.floor(Math.max(a.length, b.length) * 0.2));
function judge(it, raw) {
  const v = n(raw); if (!v) return 'no';
  const names = [it.name, ...(it.aliases||[])].map(n).filter(Boolean), au = n(it.author);
  const needA = it.category === 'musiques' && au;
  const full = needA ? names.flatMap(x => [au+' '+x, x+' '+au]) : names;
  if (full.includes(v)) return 'ok';
  const parts = needA ? [...names, au] : names;
  if (needA && parts.includes(v)) return 'almost';
  if (full.some(f => close(v, f)) || parts.some(p => close(v, p))) return 'almost';
  const vt = v.split(' ');
  if (v.replace(/ /g,'').length >= 3 && [...parts, ...full].some(f => { const ft = f.split(' '); return vt.length < ft.length && vt.every(t => ft.includes(t)); })) return 'almost';
  return 'no';
}
const tier = v => v == null ? null : v < 500000 ? {k:'challenge', t:'Challenge !', b:2} : v < 1e6 ? {k:'hard', t:'Difficile', b:1} : null;
const vcache = {};
async function getViews(it) {
  if (Number.isFinite(it.views)) return it.views;
  const id = ytId(it.url); if (!id || !S.ytKey) return null;
  if (id in vcache) return vcache[id];
  try {
    const j = await (await fetch('https://www.googleapis.com/youtube/v3/videos?part=statistics&id='+id+'&key='+encodeURIComponent(S.ytKey))).json();
    const v = j.items && j.items[0] ? +j.items[0].statistics.viewCount : NaN;
    return vcache[id] = Number.isFinite(v) ? v : null;
  } catch { return null; }
}
function renderHdr() {
  if (!G || !G.item) return;
  $('#hdr').innerHTML = `Manche ${G.i+1}/${G.queue.length} · ${esc(label(G.item))}${S.players ? '' : ' · '+G.scores[0]+' pts'}${G.tier ? ` <span class="badge ${G.tier.k}">${G.tier.t}</span>` : ''}`;
}
function say(msg, cls) { const f = $('#fb'); if (f) f.innerHTML = `<span class="fb ${cls}">${msg}</span>`; }
let prevVol = 70;
const bgm = new Audio(); bgm.loop = true; let bgmList = null;
async function loadBgm() {
  if (bgmList) return; bgmList = [];
  for (let i = 1; i <= 40; i++) { const u = 'audio/bgm_eyes'+i+'.mp3'; try { const r = await fetch(u, { method: 'HEAD' }); if (!r.ok) break; bgmList.push(u); } catch { break; } }
}
const bgmStop = () => { try { bgm.pause(); bgm.currentTime = 0; } catch {} };
function bgmSync(it) { if (!it._eye || !bgmList || !bgmList.length) return bgmStop(); bgm.src = bgmList[Math.random() * bgmList.length | 0]; bgm.volume = S.volume / 100 * 0.6; bgm.play().catch(() => {}); }
const IMG_ERR = `onerror="this.style.display='none';console.warn('[Blindtest] Image introuvable : '+this.getAttribute('src'))"`;
const eyeHTML = (it, full) => { const big = full && it.characterImg; return `<img class="${big ? 'char' : 'eye'}" src="${esc(big ? it.characterImg : it.image)}" alt="" ${IMG_ERR}>` + (it.thumbnail ? `<img class="tn" src="${esc(it.thumbnail)}" alt="" ${IMG_ERR}>` : ''); };
const YT_ERR = {2:'lien invalide',5:'erreur du lecteur HTML5',100:'vidéo introuvable, supprimée ou privée',101:'lecture intégrée interdite par le propriétaire',150:'lecture intégrée interdite par le propriétaire',153:'référent absent : ouvre le site via http://localhost, pas en file://'};
function warnBlocked(it, code) { console.warn('[Blindtest] Vidéo bloquée — nom : « '+it.name+' » | auteur : '+(it.author || 'inconnu')+' | lien : '+it.url+' | id : '+it.id+' | erreur YouTube '+code+(YT_ERR[code] ? ' ('+YT_ERR[code]+')' : '')); }
const sfx = f => { if (!S.sfx) return; const a = new Audio('audio/'+f); a.volume = S.volume / 100; a.play().catch(() => {}); };
const au = new Audio(); au.preload = 'auto';
au.onplaying = () => { applyVol(); if (G && G.phase === 'guess') startTimer(); };
au.ontimeupdate = () => { if (G && G.endAt && au.currentTime >= G.endAt) au.pause(); };
au.onerror = () => { if (G && G.phase === 'guess' && G.item && G.item['no-yt']) { console.warn('[Blindtest] Fichier audio introuvable — nom : « '+G.item.name+' » | auteur : '+(G.item.author || 'inconnu')+' | fichier : '+G.item.url+' | id : '+G.item.id); toast('Fichier audio introuvable : '+G.item.url); next(); } };
const mPause = () => { try { ytp.pauseVideo(); } catch {} try { au.pause(); } catch {} };
const mPlay = () => { if (G && G.item && G.item['no-yt']) au.play().catch(() => {}); else try { ytp.playVideo(); } catch {} };
const mStop = () => { try { ytp.stopVideo(); } catch {} try { au.pause(); } catch {} bgmStop(); };
function applyVol() { au.volume = S.volume / 100; bgm.volume = S.volume / 100 * 0.6; try { ytp.setVolume(S.volume); S.volume === 0 ? ytp.mute() : ytp.unMute(); } catch {} }
function setVol(v) {
  v = Math.max(0, Math.min(100, +v)); set('volume', v); if (v > 0) prevVol = v;
  $('#vol').value = v; $('#volIco').textContent = v === 0 ? '🔇' : v < 40 ? '🔈' : '🔊'; applyVol(); updVolWarn();
}
function updVolWarn() { $('#volwarn').classList.toggle('hidden', !(G && G.phase === 'guess' && G.item && (ytId(G.item.url) || G.item['no-yt']) && S.volume <= 2)); }
$('#vol').addEventListener('input', e => setVol(e.target.value));
$('#volIco').onclick = () => setVol(S.volume > 0 ? 0 : prevVol || 70);
function setSfx(v) { set('sfx', !!v); const b = $('#sfx'); b.textContent = S.sfx ? '🔔' : '🔕'; b.title = S.sfx ? 'Sons du jeu : activés' : 'Sons du jeu : coupés'; b.setAttribute('aria-pressed', String(!S.sfx)); }
$('#sfx').onclick = () => { setSfx(!S.sfx); if (S.sfx) sfx('correct.wav'); };

const workKey = it => it.work ? n(it.work) : it.oeuvre ? n(it.oeuvre) : it.category === 'musiques' ? n(it.name+' '+it.author) : n(it.name);
function pickQueue(p) {
  const seen = new Set();
  const take = (arr, k) => { const out = []; for (const it of arr) { if (out.length >= k) break; const w = workKey(it); if (seen.has(w)) continue; seen.add(w); out.push(it); } return out; };
  const spec = {}; p.filter(i => i._eye || i._voice).forEach(i => (spec[i.gameplay] = spec[i.gameplay] || []).push(i));
  const groups = Object.values(spec).map(shuffle), normal = shuffle(p.filter(i => !i._eye && !i._voice));
  const per = !groups.length ? 0 : normal.length ? Math.max(1, Math.round(S.rounds * SPECIAL_RATIO / groups.length)) : Math.ceil(S.rounds / groups.length);
  let E = []; groups.forEach(g => E.push(...take(g, per)));
  E = shuffle(E).slice(0, S.rounds);
  const q = take(normal, S.rounds - E.length);
  E.forEach(e => q.splice(Math.random() * (q.length + 1) | 0, 0, e));
  return q;
}
async function startGame() {
  const p = pool();
  if (S.gameplays.includes('retine')) eyeReport();
  if (S.gameplays.includes('voix-perso') || S.gameplays.includes('voix-doubleur')) voiceReport();
  if (!p.length) return toast('Aucun extrait ne correspond à ces réglages');
  show('game');
  const queue = pickQueue(p);
  if (queue.some(i => i._eye || i._voice)) console.info('[Blindtest] Manches spéciales dans cette partie : '+queue.filter(i => i._eye).length+' œil, '+queue.filter(i => i._voice).length+' voix / '+queue.length);
  G = { queue, i: 0, scores: Array(Math.max(1,S.players)).fill(0), phase: 'idle', found: 0 };
  $('#play').innerHTML = '';
  if (p.some(i => ytId(i.url))) { toast('Chargement du lecteur…'); await Promise.race([initPlayer(), new Promise(r => setTimeout(r, 8000))]); if (!ytp || !ytp.loadVideoById) toast('Lecteur YouTube indisponible : vérifie ta connexion'); }
  if (queue.some(i => i._eye)) await loadBgm();
  if (queue.length < S.rounds) toast('Seulement '+queue.length+' œuvres différentes avec ces réglages');
  startRound();
}
function startRound() {
  clearInterval(G.timer); clearTimeout(G.rt);
  const it = G.item = G.queue[G.i];
  au.pause(); Object.assign(G, { endAt:0, phase:'guess', locked:new Set(), buzzed:null, paused:false, el:0, mc:0, timer:0 });
  const st = $('#stage'); st.classList.remove('revealed','paused'); st.classList.toggle('img', !!it.image); st.classList.toggle('thumb', !!it['no-yt']);
  const pic = it.image || (it['no-yt'] && it.thumbnail);
  $('#imgbox').innerHTML = it._eye ? eyeHTML(it, false) : pic ? `<img src="${esc(pic)}" alt="" onerror="this.style.display='none'">` : '';
  $('#cap').textContent = caption(it); $('#answer').innerHTML = '';
  G.tier = null; renderHdr(); getViews(it).then(v => { if (G && G.item === it) { G.tier = tier(v); renderHdr(); } }); updVolWarn();
  $('#bar').style.width = '100%'; $('#clock').textContent = S.guessTime;
  const letters = [...it.name].map((c,i) => /[\p{L}\p{N}]/u.test(c) ? i : -1).filter(i => i >= 0);
  G.order = shuffle(letters); $('#mask').className = 'mask'; $('#mask').innerHTML = prog() ? maskHTML() : '';
  renderPlay(); bgmSync(it);
  const id = ytId(it.url);
  if (it['no-yt'] && it.url) {
    try { ytp && ytp.stopVideo(); } catch {}
    const s0 = it.start || 0; G.endAt = it.gameplay === 'premieres' ? s0 + S.firstDur : (it.end || 0);
    au.src = it.url + (s0 ? '#t='+s0 : ''); au.volume = S.volume / 100; au.play().catch(() => {});
    G.fallback = setTimeout(() => { if (G && G.phase === 'guess' && !G.timer) startTimer(); }, 6000);
  } else if (id && ytp && ytp.loadVideoById) {
    const s = it.start || 0, e = it.gameplay === 'premieres' ? s + S.firstDur : it.end;
    ytp.loadVideoById({ videoId:id, startSeconds:s, ...(e ? {endSeconds:e} : {}) });
    G.fallback = setTimeout(() => { if (G && G.phase==='guess' && !G.timer) startTimer(); }, 6000);
  } else { try { ytp && ytp.stopVideo(); } catch {} startTimer(); }
}
function maskHTML(full) {
  const show = new Set(full ? G.order : G.order.slice(0, G.mc)), nm = [...G.item.name];
  return nm.map((c,i) => c === ' ' ? '<span class="sp"></span>' : /[\p{L}\p{N}]/u.test(c) ? `<span class="l ${show.has(i) && !full ? 'on' : ''}">${show.has(i) ? esc(c) : '_'}</span>` : `<span class="l">${esc(c)}</span>`).join('');
}
function startTimer() {
  if (G.timer) return; clearTimeout(G.fallback);
  G.timer = setInterval(() => {
    if (G.paused) return;
    G.el += 0.1; const f = Math.min(1, G.el / S.guessTime);
    $('#bar').style.width = (100 - f*100)+'%'; $('#clock').textContent = Math.max(0, Math.ceil(S.guessTime - G.el));
    if (prog()) { const c = Math.floor(f * G.order.length * 0.7); if (c !== G.mc) { G.mc = c; $('#mask').innerHTML = maskHTML(); } }
    if (G.el >= S.guessTime) reveal(null);
  }, 100);
}
function renderPlay() {
  const el = $('#play');
  if (G.phase !== 'guess') { el.innerHTML = S.players ? playersHTML(true) : ''; return; }
  const form = who => `<form id="f" class="flex gap-2 max-w-xl mx-auto mt-4">${who?`<span class="self-center text-sm text-amber-300 whitespace-nowrap">${esc(who)}</span>`:''}<input id="ans" class="inp" autocomplete="off" placeholder="Ta réponse…"><button class="btn-primary !px-5">Valider</button>${S.players?'<button type="button" class="btn" data-cancel>✕</button>':''}</form><div id="fb" class="text-center min-h-[1.75rem] mt-3"></div>`;
  if (!S.players) { el.innerHTML = form(''); $('#ans').focus(); return; }
  el.innerHTML = playersHTML(false) + (G.buzzed !== null ? form(S.names[G.buzzed]) : '<p class="text-center text-sm text-slate-500 mt-3">Clique sur ton nom (ou touche 1 à '+S.players+') pour buzzer</p>');
  if (G.buzzed !== null) $('#ans').focus();
}
function playersHTML(dis, win) {
  return `<div class="grid gap-3" style="grid-template-columns:repeat(${Math.min(S.players,4)},minmax(0,1fr))">${Array.from({length:S.players},(_,i)=>`<button class="pl ${G.buzzed===i?'me':''} ${G.locked&&G.locked.has(i)?'out':''} ${win===i?'win':''}" data-p="${i}" ${dis||G.locked.has(i)?'disabled':''}><span class="text-sm text-slate-300">${esc(S.names[i])}</span><b>${G.scores[i]}</b></button>`).join('')}</div>`;
}
function buzz(p) {
  if (G.phase !== 'guess' || G.locked.has(p) || G.buzzed !== null) return;
  G.buzzed = p; G.paused = true; $('#stage').classList.add('paused'); mPause();
  renderPlay();
}
function resume() { G.buzzed = null; G.paused = false; $('#stage').classList.remove('paused'); mPlay(); }
$('#play').addEventListener('click', e => {
  const p = e.target.closest('[data-p]'); if (p) return buzz(+p.dataset.p);
  if (e.target.closest('[data-cancel]')) { resume(); renderPlay(); }
});
$('#play').addEventListener('submit', e => {
  e.preventDefault(); if (G.phase !== 'guess') return;
  const inp = $('#ans'), it = G.item; if (!n(inp.value)) return;
  const r = judge(it, inp.value), f = $('#f');
  if (r === 'ok') {
    let base = 1;
    if (prog()) base = Math.max(1, Math.ceil(5 * (1 - G.mc / (G.order.length * 0.7 || 1))));
    const bonus = G.tier ? G.tier.b : 0, pts = base + bonus, w = S.players ? G.buzzed : 0;
    G.scores[w] += pts; G.found++; reveal(w, pts, bonus);
  } else if (r === 'almost') { say('Presque !', 'almost'); sfx('presque.mp3'); inp.select(); }
  else {
    sfx('incorrect.mp3'); f.classList.add('shake'); setTimeout(() => f.classList.remove('shake'), 400);
    if (S.players) { const p = G.buzzed; G.locked.add(p); resume(); toast('Raté, '+S.names[p]+' est éliminé pour cette manche'); if (G.locked.size >= S.players) return reveal(null); renderPlay(); }
    else { inp.value = ''; say('Non, essaie encore', 'wrong'); inp.focus(); }
  }
});
function reveal(w, pts = 0, bonus = 0) {
  if (G.phase !== 'guess') return;
  G.phase = 'reveal'; clearInterval(G.timer); clearTimeout(G.fallback); G.timer = 0; G.buzzed = null; G.paused = false;
  const it = G.item, id = ytId(it.url);
  G.endAt = 0; try { if (it['no-yt']) au.play(); else if (it.gameplay === 'premieres' && id) ytp.loadVideoById({videoId:id, startSeconds:it.start||0}); else ytp.playVideo(); } catch {}
  $('#stage').classList.remove('paused'); $('#stage').classList.add('revealed');
  if (it._eye) $('#imgbox').innerHTML = eyeHTML(it, true);
  $('#mask').className = 'mask full'; $('#mask').innerHTML = maskHTML(true);
  $('#bar').style.width = '0%';
  if (w !== null) sfx('correct.wav');
  const info = [it.year, it.author, it.oeuvre, it.charName ? 'Personnage : '+it.charName : '', (it.actors||[]).join(', '), (it.doubleurs||[]).length ? 'Voix : '+it.doubleurs.join(', ') : ''].filter(Boolean).map(esc).join(' · ');
  const res = w === null ? '<p class="text-slate-400 mt-1">Personne n’a trouvé</p>' : `<p class="text-pink-400 font-semibold mt-1">${(S.players ? esc(S.names[w]) : 'Bien joué !')+' +'+pts+(bonus ? ' (bonus '+bonus+')' : '')}</p>`;
  $('#answer').innerHTML = `<div class="ans"><h3>${esc(it.name)}</h3><p class="text-slate-400 text-sm mt-1">${info}</p>${res}<div class="rb" style="animation-duration:${S.revealTime}s"></div><button class="btn mt-4" data-next>Suivant →</button></div>`;
  renderHdr();
  $('#play').innerHTML = S.players ? playersHTML(true, w) : '';
  updVolWarn(); G.rt = setTimeout(next, S.revealTime * 1000);
}
function next() {
  clearTimeout(G.rt); clearInterval(G.timer); G.timer = 0; mStop();
  G.i++; G.i >= G.queue.length ? endGame() : startRound();
}
$('#answer').addEventListener('click', e => { if (e.target.closest('[data-next]')) next(); });
function leave() { if (G) { clearTimeout(G.rt); clearInterval(G.timer); clearTimeout(G.fallback); G.phase = 'idle'; } mStop(); }
$('#quit').onclick = () => { leave(); show('home'); renderHome(); };
document.addEventListener('keydown', e => {
  if ($('#game').classList.contains('hidden') || !G) return;
  const typing = document.activeElement && document.activeElement.tagName === 'INPUT';
  if (G.phase === 'guess' && S.players && !typing && /^[1-8]$/.test(e.key) && +e.key <= S.players) buzz(+e.key - 1);
  if (G.phase === 'reveal' && e.key === 'Enter') next();
  if (e.key === 'Escape' && G.buzzed !== null) { resume(); renderPlay(); }
});
function endGame() {
  leave(); show('end');
  const tot = G.queue.length;
  const rows = (S.players ? G.scores.map((s,i) => [S.names[i], s]).sort((a,b) => b[1]-a[1]) : [['Bonnes réponses', G.found+' / '+tot], ['Points', G.scores[0]]]);
  const top = rows[0][1];
  $('#end').innerHTML = `<h1 class="text-4xl font-extrabold text-center">${S.players ? (rows.filter(r => r[1]===top).length>1 ? 'Égalité !' : esc(rows[0][0])+' gagne !') : G.scores[0]+' pts'}</h1>
   <div class="space-y-3 mt-10">${rows.map((r,i) => `<div class="card flex justify-between items-center ${i===0&&S.players?'!border-pink-500':''}" style="animation:in .5s ${i*.12}s both"><span>${S.players?(i+1)+'. ':''}${esc(r[0])}</span><b class="text-2xl">${r[1]}</b></div>`).join('')}</div>
   <div class="flex gap-3 justify-center mt-10"><button class="btn-primary" id="again">Rejouer</button><button class="btn" id="goHome">Réglages</button></div>`;
  $('#again').onclick = startGame; $('#goHome').onclick = () => { show('home'); renderHome(); };
}

setVol(S.volume); setSfx(S.sfx);
loadData().then(renderHome);
