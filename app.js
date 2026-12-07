/* My Love Dolce Convivium · app ordini
   Funziona in due modi:
   - locale: i dati restano su questo dispositivo (IndexedDB), anche senza internet;
   - tempo reale: se in firebase-config.js c'è la configurazione di Firebase, tutti i
     dispositivi vedono gli stessi dati all'istante (con copia offline automatica). */
(() => {
'use strict';

/* ---------- Utilità ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const meseOra = () => oggi().slice(0, 7);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clona = o => JSON.parse(JSON.stringify(o ?? null));
const euro = n => (Number(n) || 0).toLocaleString('it-IT', {style: 'currency', currency: 'EUR'});
const giornoLungo = d => new Date(d + 'T12:00').toLocaleDateString('it-IT', {weekday: 'long', day: 'numeric', month: 'long'});
const giornoBreve = d => new Date(d + 'T12:00').toLocaleDateString('it-IT', {weekday: 'short', day: 'numeric', month: 'short'});
const nomeMese = m => new Date(m + '-15T12:00').toLocaleDateString('it-IT', {month: 'long', year: 'numeric'});
const imgOk = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s);
const ricorda = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const leggi = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

const STATI = ['Da fare', 'In lavorazione', 'Pronto', 'Consegnato'];
const UNITA = ['persone', 'kg', 'pezzi', 'kit'];
const DISEGNI = {torta: 'Torta', buffet: 'Buffet con torta', salato: 'Buffet salato', piccola: 'Dolci piccoli', grande: 'Dolci grandi', panettone: 'Panettone', kit: 'Kit', cesta: 'Cesta'};
const ICONA_ID = {p1: 'buffet', p2: 'salato', p3: 'piccola', p8: 'grande', p4: 'torta', p5: 'panettone', p6: 'kit', p7: 'cesta'};
function iconaPer(p) {
  if (DISEGNI[p.icona]) return p.icona;
  if (ICONA_ID[p.id]) return ICONA_ID[p.id];
  const n = (p.nome || '').toLowerCase();
  return /buffet/.test(n) ? (/senza/.test(n) ? 'salato' : 'buffet') : /piccol|mignon/.test(n) ? 'piccola' : /grand|cannol|sfoglia/.test(n) ? 'grande' : /panett|pandoro/.test(n) ? 'panettone' : /cest/.test(n) ? 'cesta' : /kit|confez|scatol/.test(n) ? 'kit' : 'torta';
}
const disegno = k => `<svg viewBox="0 0 120 90" aria-hidden="true"><use href="#d-${k}"/></svg>`;
const etichettaQta = u => ({kg: 'Kg', persone: 'Persone', pezzi: 'Pezzi', kit: 'Kit'}[u] || 'Kg');
const RUOLI = {admin: 'Amministratore', banco: 'Banconista', lab: 'Pasticciere'};
const VISTE = {admin: ['nuovo', 'ordini', 'prod', 'archivio', 'stats', 'imp'], banco: ['nuovo', 'ordini', 'prod', 'archivio'], lab: ['prod', 'ordini']};
const ETICHETTE = {nuovo: 'Nuovo', ordini: 'Ordini', prod: 'Produzione', archivio: 'Archivio', stats: 'Andamenti', imp: 'Gestione'};
const ICONE = {
  nuovo: '<path d="M12 5v14M5 12h14"/>',
  ordini: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8.5h6M9 12.5h6M9 16.5h3"/>',
  prod: '<path d="M7 11a5 5 0 0 1 10 0v1H7z"/><path d="M6 12h12l-1.5 8h-9z"/>',
  archivio: '<rect x="3.5" y="4" width="17" height="5" rx="1"/><path d="M5 9v10.5h14V9M10 13h4"/>',
  stats: '<path d="M3 20h18M6 20v-6M11 20V6M16 20v-9M21 20V9"/>',
  imp: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>'
};

/* ---------- Dati di partenza (esempi, modificabili) ---------- */
const SEED_P = [
  {id: 'p1', ord: 1, nome: 'Buffet con torta', gruppo: 'Feste', unita: 'persone', prezzo: 0, icona: 'buffet', foto: '', pre: {}, campi: [{titolo: 'Nel buffet', voci: ['Piccola pasticceria', 'Salatini', 'Pizzette', 'Tramezzini', 'Rustici']}]},
  {id: 'p2', ord: 2, nome: 'Buffet senza torta', gruppo: 'Feste', unita: 'persone', prezzo: 0, icona: 'salato', foto: '', pre: {}, campi: [{titolo: 'Nel buffet', voci: ['Piccola pasticceria', 'Salatini', 'Pizzette', 'Tramezzini', 'Rustici']}]},
  {id: 'p3', ord: 3, nome: 'Piccola pasticceria', gruppo: 'Feste', unita: 'kg', prezzo: 0, icona: 'piccola', foto: '', pre: {}, campi: [{titolo: 'Assortimento', voci: ['Bignè', 'Cannoli', 'Babà', 'Crostatine', 'Mignon al cioccolato', 'Frutta']}]},
  {id: 'p8', ord: 4, nome: 'Grande pasticceria', gruppo: 'Feste', unita: 'pezzi', prezzo: 0, icona: 'grande', foto: '', pre: {}, campi: [{titolo: 'Assortimento', voci: ['Cannoli', 'Sfogliatelle', 'Cornetti', 'Babà', 'Cassatine', 'Diplomatici', 'Graffe']}]},
  {id: 'p4', ord: 5, nome: 'Torta', gruppo: 'Feste', unita: 'kg', prezzo: 0, icona: 'torta', foto: '', pre: {}, campi: [{titolo: 'Decorazione', voci: ['Panna', 'Pasta di zucchero', 'Frutta fresca', 'Cialda con foto']}]},
  {id: 'p5', ord: 6, nome: 'Panettone singolo', gruppo: 'Natale', unita: 'pezzi', prezzo: 0, icona: 'panettone', foto: '', pre: {}, campi: []},
  {id: 'p6', ord: 7, nome: 'Kit da 3', gruppo: 'Natale', unita: 'kit', prezzo: 0, icona: 'kit', foto: '', pre: {}, campi: []},
  {id: 'p7', ord: 8, nome: 'Kit cesta', gruppo: 'Natale', unita: 'kit', prezzo: 0, icona: 'cesta', foto: '', pre: {}, campi: [{titolo: 'Contenuto', voci: ['Panettone', 'Pandoro', 'Torrone', 'Spumante', 'Biscotti', 'Cioccolatini', 'Confettura']}, {titolo: 'Confezione', voci: ['Cesta in vimini', 'Scatola regalo', 'Nastro rosa', "Biglietto d'auguri"]}]}
];
const SEED_O = [
  {id: 'o1', presetId: 'p4', nome: 'Torta', cliente: 'Giulia R. (esempio)', tel: '', data: oggi(), ora: '18:30', qta: 2, unita: 'kg', gusto: 'Pistacchio', scelte: {Decorazione: ['Panna']}, scritta: 'Buon compleanno Sofia', note: '', foto: '', prezzo: 0, acconto: 10, stato: 0, creato: Date.now()}
];

/* ---------- Stato ---------- */
let D = {presets: [], ordini: [], config: {pin: ''}};
let ruolo = leggi('mldc-ruolo') || 'banco';
let vista = leggi('mldc-vista') || '';
let periodo = leggi('mldc-periodo') || '90';
let sotto = 'oggi', query = '', giornoProd = oggi(), meseArch = meseOra();
let W = null, E = null, prezzoToccato = false;
let cloud = null, cloudApi = null, utente = null, statoCloud = 'locale', online = navigator.onLine;
const CFG = (() => {
  if (window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey) return window.FIREBASE_CONFIG;
  try { const c = JSON.parse(leggi('mldc-fb')); return c && c.apiKey ? c : null; } catch (e) { return null; }
})();

/* ---------- Archivio locale (IndexedDB, con riserva su localStorage) ---------- */
const store = {
  db: null,
  apri() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open('mldc', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(this.db = r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  },
  async get(k) {
    try {
      const db = await this.apri();
      return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    } catch (e) { const v = leggi('mldc-' + k); return v ? JSON.parse(v) : undefined; }
  },
  async set(k, v) {
    try {
      const db = await this.apri();
      await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); });
    } catch (e) { localStorage.setItem('mldc-' + k, JSON.stringify(v)); }
  }
};
let timerLoc = null;
function salvaLocale() {
  clearTimeout(timerLoc);
  timerLoc = setTimeout(() => store.set('stato', D).catch(() => toast('Memoria del dispositivo piena: esporta un backup')), 250);
}

/* ---------- Operazioni sui dati ---------- */
function errCloud(e) { console.error(e); if (statoCloud !== 'connesso') return; toast(String(e && e.code || '').includes('permission') ? 'Permesso negato: accedi di nuovo' : 'Errore di sincronizzazione, riprovo appena possibile'); }
function metti(tipo, obj) {
  const a = D[tipo], i = a.findIndex(x => x.id === obj.id);
  if (i < 0) a.push(obj); else a[i] = obj;
  render();
  if (cloud) cloud.set(tipo, obj).catch(errCloud); else salvaLocale();
}
function togli(tipo, id) {
  D[tipo] = D[tipo].filter(x => x.id !== id);
  render();
  if (cloud) cloud.del(tipo, id).catch(errCloud); else salvaLocale();
}
function mettiConfig(c) {
  D.config = c; render();
  if (cloud) cloud.set('config', {...c, id: 'main'}).catch(errCloud); else salvaLocale();
}

/* ---------- Tempo reale (Firebase) con account e inviti ---------- */
let proprietario = null, mioStaff = null, staff = [], inviti = [], setupFatto = true, mostraAccesso = false;
let codiceInvito = (new URLSearchParams(location.search).get('invito') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const genCodice = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint32Array(10)); return [...r].map(n => A[n % A.length]).join(''); };
const linkInvito = c => location.origin + location.pathname + '?invito=' + c;
const ERRORI = {
  'invito-inesistente': 'Codice invito non valido: controlla di averlo copiato bene.',
  'invito-usato': 'Questo invito è già stato usato. Chiedine uno nuovo al titolare.',
  'invito-scaduto': 'Questo invito è scaduto. Chiedine uno nuovo al titolare.',
  'auth/email-already-in-use': 'Esiste già un account con questa email: accedi con "Ho già un account".',
  'auth/weak-password': 'La password deve avere almeno 6 caratteri.',
  'auth/invalid-email': 'Email non valida.',
  'auth/invalid-credential': 'Email o password errate.',
  'auth/wrong-password': 'Email o password errate.',
  'auth/user-not-found': 'Email o password errate.',
  'auth/too-many-requests': 'Troppi tentativi: riprova tra qualche minuto.',
  'permission-denied': 'Operazione non permessa.'
};
const msgErr = e => ERRORI[e && (e.code || e.message)] || 'Qualcosa non ha funzionato, riprova.';

async function avviaCloud(cfg) {
  statoCloud = 'connessione'; render();
  try {
    const B = 'https://www.gstatic.com/firebasejs/10.12.5/';
    const [A, F, U] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-firestore.js'), import(B + 'firebase-auth.js')]);
    const app = A.initializeApp(cfg);
    let fs;
    try { fs = F.initializeFirestore(app, {localCache: F.persistentLocalCache({tabManager: F.persistentMultipleTabManager()})}); }
    catch (e) { fs = F.getFirestore(app); }
    const auth = U.getAuth(app);
    if (leggi('mldc-emu')) { F.connectFirestoreEmulator(fs, '127.0.0.1', 8085); U.connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true}); } // solo per i test
    const ref = (...p) => F.doc(fs, ...p);
    const locale = clona(D);
    const dati = [], gest = [];
    let stUnsub = null;
    const stop = a => { a.forEach(f => f()); a.length = 0; };
    // un ascolto che, se viene rifiutato o cade, riprova da solo dopo qualche secondo
    const ascolta = crea => {
      let vivo = true, un = null;
      const via = () => { un = crea(e => { console.warn(e); if (vivo) setTimeout(() => vivo && via(), 3000); }); };
      via();
      return () => { vivo = false; if (un) un(); };
    };
    const migra = (tipo, snap) => {
      const k = 'mldc-migrato-' + cfg.projectId + '-' + tipo;
      if (ruolo !== 'admin' || !snap.empty || snap.metadata.fromCache || leggi(k)) return;
      ricorda(k, '1');
      (locale[tipo] || []).forEach(o => F.setDoc(ref(tipo, o.id), clona(o)).catch(errCloud));
    };
    async function usaInvito(user, nome, codice) {
      const s = await F.getDoc(ref('inviti', codice));
      if (!s.exists()) throw new Error('invito-inesistente');
      const inv = s.data();
      if (inv.usatoDa) throw new Error('invito-usato');
      if (inv.scade < Date.now()) throw new Error('invito-scaduto');
      const b = F.writeBatch(fs);
      b.set(ref('staff', user.uid), {uid: user.uid, nome: nome || inv.nome || user.email, email: user.email, ruolo: inv.ruolo, attivo: true, invito: codice, creato: Date.now()});
      b.update(ref('inviti', codice), {usatoDa: user.uid, usatoIl: Date.now()});
      await b.commit();
      codiceInvito = ''; history.replaceState(null, '', location.pathname);
    }
    cloudApi = {
      login: (e, p) => U.signInWithEmailAndPassword(auth, e, p),
      crea: (e, p) => U.createUserWithEmailAndPassword(auth, e, p),
      logout: () => U.signOut(auth),
      set: (t, o) => F.setDoc(ref(t, o.id), clona(o)),
      del: (t, id) => F.deleteDoc(ref(t, id)),
      async registra(nome, email, pass, codice) {
        const cred = await U.createUserWithEmailAndPassword(auth, email, pass);
        try { await usaInvito(cred.user, nome, codice); }
        catch (e) { await cred.user.delete().catch(() => {}); throw e; }
      },
      usaInvito: (nome, codice) => usaInvito(auth.currentUser, nome, codice),
      async titolare(nome) {
        const u = auth.currentUser, b = F.writeBatch(fs);
        b.set(ref('staff', u.uid), {uid: u.uid, nome: nome || u.email, email: u.email, ruolo: 'admin', attivo: true, creato: Date.now()});
        b.set(ref('config', 'setup'), {proprietario: u.uid, creato: Date.now()});
        await b.commit();
      },
      async creaInvito(ruolo, nome) {
        const codice = genCodice();
        await F.setDoc(ref('inviti', codice), {codice, ruolo, nome: nome || '', creato: Date.now(), scade: Date.now() + 7 * 864e5, usatoDa: null, usatoIl: null, creatoDa: auth.currentUser.uid});
        return codice;
      },
      cambiaRuolo: (uid, r) => F.updateDoc(ref('staff', uid), {ruolo: r}),
      rimuovi: uid => F.deleteDoc(ref('staff', uid)),
      annullaInvito: c => F.deleteDoc(ref('inviti', c))
    };
    U.onAuthStateChanged(auth, u => {
      utente = u; stop(dati); stop(gest);
      if (stUnsub) { stUnsub(); stUnsub = null; }
      mioStaff = null; cloud = null;
      if (!u) { statoCloud = 'login'; return render(); }
      statoCloud = 'verifica'; render();
      let seq = 0, gestRuolo = null;
      stUnsub = F.onSnapshot(ref('staff', u.uid), {includeMetadataChanges: true}, async s => {
        const mio = ++seq;
        if (s.metadata.hasPendingWrites) return; // aspetto la conferma del server
        if (!s.exists() || !s.data().attivo) {
          stop(dati); stop(gest); gestRuolo = null; cloud = null; mioStaff = null;
          let sf = true;
          try { sf = (await F.getDoc(ref('config', 'setup'))).exists(); } catch (e) {}
          if (mio !== seq) return;
          setupFatto = sf; statoCloud = 'senza-accesso'; return render();
        }
        mioStaff = s.data(); ruolo = mioStaff.ruolo; cloud = cloudApi; statoCloud = 'connesso';
        if (!dati.length) dati.push(
          ascolta(err => F.onSnapshot(F.collection(fs, 'presets'), {includeMetadataChanges: true}, x => {
            D.presets = x.docs.map(d => d.data()).sort((a, b) => (a.ord || 0) - (b.ord || 0));
            online = !x.metadata.fromCache; migra('presets', x); render();
          }, err)),
          ascolta(err => F.onSnapshot(F.collection(fs, 'ordini'), x => { D.ordini = x.docs.map(d => d.data()); migra('ordini', x); render(); }, err)),
          ascolta(err => F.onSnapshot(ref('config', 'main'), x => { D.config = x.exists() ? x.data() : {pin: ''}; render(); }, err))
        );
        if (gestRuolo !== ruolo) {
          stop(gest); gestRuolo = ruolo;
          if (ruolo === 'admin') gest.push(
            ascolta(err => F.onSnapshot(F.collection(fs, 'staff'), x => { staff = x.docs.map(d => d.data()).sort((a, b) => (a.nome || '').localeCompare(b.nome || '')); render(); }, err)),
            ascolta(err => F.onSnapshot(ref('config', 'setup'), x => { proprietario = x.exists() ? x.data().proprietario : null; render(); }, err)),
          ascolta(err => F.onSnapshot(F.collection(fs, 'inviti'), x => { inviti = x.docs.map(d => d.data()).filter(i => !i.usatoDa).sort((a, b) => b.creato - a.creato); render(); }, err))
          );
        }
        render();
      }, errCloud);
    });
  } catch (e) {
    console.error(e); statoCloud = 'errore'; render();
    toast('Sincronizzazione non disponibile: lavoro solo su questo dispositivo');
  }
}

/* ---------- Foto ---------- */
function riduci(file, max, q) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('foto')); };
    img.src = url;
  });
}

/* ---------- Interfaccia generale ---------- */
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(el._t); el._t = setTimeout(() => el.style.display = 'none', 2800); }
function apri(html) { $('#foglio').innerHTML = html; $('#velo').classList.add('on'); $('#foglio').scrollTop = 0; }
function chiudi() { $('#velo').classList.remove('on'); $('#foglio').innerHTML = ''; W = null; E = null; confermaAdmin = false; }
const puo = {
  ordinare: () => ruolo !== 'lab',
  soldi: () => ruolo !== 'lab',
  admin: () => ruolo === 'admin'
};
const serveLogin = () => CFG && statoCloud !== 'errore' && statoCloud !== 'connesso';

function render() {
  if (!CFG && ruolo === 'admin' && D.config.pin && leggi('mldc-pinok') !== String(D.config.pin)) ruolo = 'banco';
  const vis = VISTE[ruolo] || VISTE.banco;
  if (!vis.includes(vista)) vista = vis[0];
  $('#nomeRuolo').textContent = mioStaff ? `${mioStaff.nome} · ${RUOLI[ruolo]}` : CFG ? 'Account' : RUOLI[ruolo];
  const p = $('#punto');
  p.className = 'punto' + (cloud ? (online ? ' ok' : ' off') : '');
  p.title = cloud ? (online ? 'Sincronizzato in tempo reale' : 'Offline: le modifiche partono appena torna la rete') : 'Dati solo su questo dispositivo';
  $('#nav').innerHTML = serveLogin() ? '' : vis.map(v => `<button data-vista="${v}" aria-current="${v === vista}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONE[v]}</svg>${ETICHETTE[v]}</button>`).join('');
  const f = document.activeElement, fid = f && f.id, pos = f && f.selectionStart;
  $('#main').innerHTML = serveLogin() ? vistaLogin() : {nuovo: vNuovo, ordini: vOrdini, prod: vProd, archivio: vArchivio, stats: vStats, imp: vImp}[vista]();
  if (fid && f !== document.activeElement) { const n = document.getElementById(fid); if (n && !$('#velo').classList.contains('on')) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }
}

function vistaLogin() {
  const box = h => `<div class="blocco" style="max-width:440px;margin:30px auto">${h}</div>`;
  if (statoCloud === 'connessione' || statoCloud === 'verifica') return '<p class="vuoto">Connessione in corso…</p>';
  if (statoCloud === 'senza-accesso') {
    if (!setupFatto) return box(`<h3>Benvenuto</h3><p class="sotto">L'app non ha ancora un titolare. Se sei il titolare della pasticceria, configura il tuo account come amministratore: da lì potrai invitare i dipendenti.</p>
      <form id="formTitolare"><label style="margin:14px 0">Il tuo nome<input id="tiNome" required autocomplete="name"></label><button class="btn pieno" style="width:100%">Sono il titolare: configura</button></form>
      <p class="det">Accesso come ${esc(utente && utente.email)} · <button class="btn mini" data-azione="esci">Esci</button></p>`);
    return box(`<h3>Accesso non attivo</h3><p class="sotto">Questo account (${esc(utente && utente.email)}) non è autorizzato: forse è stato rimosso o non ha ancora usato un invito.</p>
      <form id="formCodice"><div class="riga" style="grid-template-columns:1fr"><label>Il tuo nome<input id="coNome" autocomplete="name"></label><label>Codice invito<input id="coCodice" required value="${esc(codiceInvito)}" style="text-transform:uppercase"></label></div>
      <button class="btn pieno" style="width:100%">Usa invito</button></form><p><button class="btn" data-azione="esci" style="width:100%">Esci</button></p>`);
  }
  if (codiceInvito && !mostraAccesso) return box(`<h3>Benvenuto nello staff</h3><p class="sotto">Crea il tuo account per entrare nell'app di My Love Dolce Convivium.</p>
    <form id="formRegistra"><div class="riga" style="grid-template-columns:1fr">
    <label>Nome e cognome<input id="rgNome" required autocomplete="name"></label>
    <label>Email<input id="rgEmail" type="email" required autocomplete="username"></label>
    <label>Password (almeno 6 caratteri)<input id="rgPass" type="password" minlength="6" required autocomplete="new-password"></label></div>
    <button class="btn pieno" style="width:100%">Crea account ed entra</button></form>
    <p class="det">Codice invito: <code>${esc(codiceInvito)}</code> · <button class="btn mini" data-azione="hoAccount">Ho già un account</button></p>`);
  return box(`<h3>Accedi</h3><p class="sotto">Entra con l'email e la password del tuo account.</p>
    <form id="formLogin"><div class="riga" style="grid-template-columns:1fr">
    <label>Email<input id="lgEmail" type="email" autocomplete="username" required></label>
    <label>Password<input id="lgPass" type="password" autocomplete="current-password" required></label></div>
    <button class="btn pieno" style="width:100%">Entra</button></form>
    <details style="margin-top:14px"><summary class="det" style="cursor:pointer">Sei il titolare e non hai ancora un account?</summary>
    <form id="formNuovo" style="margin-top:10px"><div class="riga" style="grid-template-columns:1fr">
    <label>Email<input id="nuEmail" type="email" required autocomplete="username"></label>
    <label>Scegli una password (almeno 6 caratteri)<input id="nuPass" type="password" minlength="6" required autocomplete="new-password"></label></div>
    <button class="btn" style="width:100%">Crea il mio account</button>
    <p class="det">I dipendenti non si iscrivono da qui: entrano con il link di invito che mandi tu.</p></form></details>
    <details style="margin-top:8px"><summary class="det" style="cursor:pointer">Hai ricevuto un invito?</summary>
    <form id="formHoInvito" class="barra" style="margin-top:10px"><input class="cerca" id="hiCodice" placeholder="Codice invito" required style="text-transform:uppercase"><button class="btn">Continua</button></form></details>`);
}

/* ---------- Vista: nuovo ordine ---------- */
function immagine(p) { return imgOk(p.foto) ? `<img src="${p.foto}" alt="">` : disegno(iconaPer(p)); }
function vNuovo() {
  const gruppi = [...new Set(D.presets.map(p => p.gruppo || 'Altro'))];
  return `<div class="titolo"><div><h1>Nuovo ordine</h1><p class="sotto">Tocca un prodotto per iniziare l'ordine.</p></div>
    ${puo.admin() ? '<button class="btn" data-vista="imp">Gestisci preselezioni</button>' : ''}</div>` +
    (gruppi.map(g => `<section class="gruppo"><h2>${esc(g)}</h2><div class="tiles">${
      D.presets.filter(p => (p.gruppo || 'Altro') === g).map(p => `<button class="tile" data-p="${esc(p.id)}"><div class="img">${immagine(p)}</div>
        <div class="tx"><b>${esc(p.nome)}</b><small>${Number(p.prezzo) > 0 ? euro(p.prezzo) + ' / ' + esc(unitaSing(p.unita)) : 'a ' + esc(p.unita)}</small></div></button>`).join('')
    }</div></section>`).join('') || '<p class="vuoto">Nessuna preselezione. L\'amministratore può crearle da Impostazioni.</p>');
}
const unitaSing = u => u === 'persone' ? 'persona' : u === 'pezzi' ? 'pezzo' : u;

/* ---------- Vista: ordini ---------- */
const vociOrdine = x => [...(x.gusto ? [x.gusto.trim().charAt(0).toUpperCase() + x.gusto.trim().slice(1)] : []), ...Object.values(x.scelte || {}).flat()];
const riassunto = x => vociOrdine(x).join(', ');
function filtra(L) {
  if (!query) return L;
  const q = query.toLowerCase();
  return L.filter(x => [x.cliente, x.nome, x.tel, x.scritta, x.note, riassunto(x)].join(' ').toLowerCase().includes(q));
}
function card(x, conData) {
  const saldo = (Number(x.prezzo) || 0) - (Number(x.acconto) || 0);
  return `<div class="ord${x.stato === 3 ? ' fatto' : ''}"><div class="ora">${esc(x.ora || '--:--')}<small>${conData ? esc(giornoBreve(x.data)) : ''}</small></div>
    <button class="corpo" data-o="${esc(x.id)}">${imgOk(x.foto) ? `<img class="thumb" src="${x.foto}" alt="">` : ''}<span>
      <b>${esc(x.cliente || 'Senza nome')}</b> · ${esc(x.nome)} · ${esc(x.qta)} ${esc(x.unita || '')}
      ${riassunto(x) ? `<div class="det">${esc(riassunto(x))}</div>` : ''}${x.note ? `<div class="det">Note: ${esc(x.note)}</div>` : ''}
      ${x.scritta ? `<div class="scr">«${esc(x.scritta)}»</div>` : ''}</span></button>
    <div class="dx"><button class="stato s${x.stato}" data-st="${esc(x.id)}">${STATI[x.stato] || STATI[0]}</button>
    ${puo.soldi() && (Number(x.prezzo) > 0 || Number(x.acconto) > 0) ? `<div class="soldi">${Number(x.prezzo) > 0 ? 'Saldo ' + euro(saldo) : ''}${Number(x.acconto) > 0 ? `<br><span class="det">Acconto ${euro(x.acconto)}</span>` : ''}</div>` : ''}</div></div>`;
}
function vOrdini() {
  const o = oggi();
  let L = filtra(D.ordini.filter(x => sotto === 'oggi' ? x.data === o : x.data > o));
  L.sort((a, b) => (a.data + (a.ora || '')).localeCompare(b.data + (b.ora || '')));
  if (sotto === 'oggi') L.sort((a, b) => (a.stato === 3) - (b.stato === 3));
  return `<div class="titolo"><h1>Ordini</h1><input class="cerca" id="cerca" type="search" placeholder="Cerca cliente, prodotto, scritta" value="${esc(query)}"></div>
    <div class="barra"><div class="seg"><button data-sotto="oggi" aria-pressed="${sotto === 'oggi'}">Oggi</button><button data-sotto="prossimi" aria-pressed="${sotto === 'prossimi'}">Prossimi giorni</button></div></div>
    ${L.length ? L.map(x => card(x, sotto !== 'oggi')).join('') : `<p class="vuoto">${sotto === 'oggi' ? 'Nessun ritiro oggi.' : 'Nessun ordine nei prossimi giorni.'}</p>`}`;
}

/* ---------- Vista: produzione ---------- */
function vProd() {
  const L = filtra(D.ordini.filter(x => x.data === giornoProd && x.stato !== 3)).sort((a, b) => (a.ora || '').localeCompare(b.ora || ''));
  const G = {};
  L.forEach(x => (G[x.nome] = G[x.nome] || []).push(x));
  return `<div class="titolo"><div><h1>Da produrre</h1><p class="sotto">${esc(giornoLungo(giornoProd))} · ${L.length} ordini</p></div>
    <input class="cerca" id="giornoProd" type="date" value="${esc(giornoProd)}" aria-label="Giorno" style="max-width:200px"></div>` +
    (Object.keys(G).length ? Object.entries(G).map(([n, R]) => {
      const tot = {}, cnt = {};
      R.forEach(x => { tot[x.unita || ''] = (tot[x.unita || ''] || 0) + (Number(x.qta) || 0); vociOrdine(x).forEach(v => cnt[v] = (cnt[v] || 0) + 1); });
      return `<div class="blocco"><h3>${esc(n)} <span>${Object.entries(tot).map(([u, q]) => `${esc(q)} ${esc(u)}`).join(' + ')}</span></h3>
        ${Object.keys(cnt).length ? `<div class="conta">${Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([v, c]) => `<span>${esc(v)} × ${c}</span>`).join('')}</div>` : ''}
        ${R.map(x => `<div class="prow"><span class="t">${esc(x.ora || '--:--')}</span><button class="corpo" data-o="${esc(x.id)}">${imgOk(x.foto) ? `<img class="thumb" src="${x.foto}" alt="">` : ''}<span>
          <b>${esc(x.qta)} ${esc(x.unita || '')}</b> · ${esc(x.cliente || 'Senza nome')}${riassunto(x) ? `<div class="det">${esc(riassunto(x))}</div>` : ''}
          ${x.note ? `<div class="det">Note: ${esc(x.note)}</div>` : ''}${x.scritta ? `<div class="scr">«${esc(x.scritta)}»</div>` : ''}</span></button>
          <button class="stato s${x.stato}" data-st="${esc(x.id)}">${STATI[x.stato]}</button></div>`).join('')}</div>`;
    }).join('') : '<p class="vuoto">Niente da produrre per questo giorno.</p>');
}

/* ---------- Vista: archivio ---------- */
function archiviati() {
  const o = oggi();
  let L = D.ordini.filter(x => x.data < o || x.stato === 3);
  if (meseArch) L = L.filter(x => (x.data || '').startsWith(meseArch));
  return filtra(L).sort((a, b) => (b.data + (b.ora || '')).localeCompare(a.data + (a.ora || '')));
}
function vArchivio() {
  const L = archiviati();
  const incasso = L.reduce((s, x) => s + (Number(x.prezzo) || 0), 0);
  const mesi = {};
  L.forEach(x => (mesi[(x.data || '').slice(0, 7)] = mesi[(x.data || '').slice(0, 7)] || []).push(x));
  return `<div class="titolo"><div><h1>Archivio</h1><p class="sotto">Ordini passati e consegnati${cloud ? ', sincronizzati e salvati anche offline' : ', salvati su questo dispositivo'}.</p></div>
    <input class="cerca" id="cerca" type="search" placeholder="Cerca nell'archivio" value="${esc(query)}"></div>
    <div class="barra"><input class="cerca" id="meseArch" type="month" value="${esc(meseArch)}" style="max-width:200px" aria-label="Mese">
    <button class="btn mini" data-azione="tutti">Tutti i mesi</button>
    <button class="btn mini" data-azione="xlsx">Excel</button>
    <button class="btn mini" data-azione="gfogli">Google Fogli</button>
    ${puo.admin() ? '<button class="btn mini" data-azione="backup">Backup completo</button>' : ''}</div>
    <div class="tot"><div><b>${L.length}</b><span>ordini</span></div>${puo.soldi() ? `<div><b>${euro(incasso)}</b><span>totale ordini</span></div>` : ''}</div>
    ${L.length ? Object.entries(mesi).map(([m, R]) => `<p class="mese">${esc(nomeMese(m))}</p>${R.map(x => card(x, true)).join('')}`).join('') : '<p class="vuoto">Nessun ordine in archivio per questo periodo.</p>'}`;
}
function scarica(nome, testo, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([testo], {type: tipo}));
  a.download = nome; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function esportaCSV() {
  const c = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const righe = [['Data', 'Ora', 'Cliente', 'Telefono', 'Prodotto', 'Kg / pezzi', 'Unità', 'Gusto e scelte', 'Scritta', 'Note', 'Prezzo', 'Acconto', 'Stato']];
  archiviati().forEach(x => righe.push([x.data, x.ora, x.cliente, x.tel, x.nome, x.qta, x.unita, riassunto(x), x.scritta, x.note, String(x.prezzo || 0).replace('.', ','), String(x.acconto || 0).replace('.', ','), STATI[x.stato]]));
  scarica(`archivio-${meseArch || 'completo'}.csv`, '﻿' + righe.map(r => r.map(c).join(';')).join('\r\n'), 'text/csv');
}

/* ---------- Excel e Google Fogli ---------- */
function caricaXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    sc.onload = () => res(window.XLSX); sc.onerror = rej; document.head.appendChild(sc);
  });
}
function righeOrdini(L) {
  return L.map(x => ({Data: x.data, Ora: x.ora || '', Cliente: x.cliente || '', Telefono: puo.soldi() ? x.tel || '' : '', Prodotto: x.nome, 'Kg / pezzi': Number(x.qta) || 0, 'Unità': x.unita || '', Gusto: x.gusto || '',
    Scelte: Object.values(x.scelte || {}).flat().join(', '), Scritta: x.scritta || '', Note: x.note || '', 'Prezzo €': Number(x.prezzo) || 0, 'Acconto €': Number(x.acconto) || 0, 'Saldo €': (Number(x.prezzo) || 0) - (Number(x.acconto) || 0), Stato: STATI[x.stato] || ''}));
}
function riepilogoProdotti(L) {
  const G = {};
  L.forEach(x => { const g = G[x.nome] = G[x.nome] || {Prodotto: x.nome, Ordini: 0, 'Kg / pezzi': 0, 'Unità': x.unita || '', 'Totale €': 0}; g.Ordini++; g['Kg / pezzi'] += Number(x.qta) || 0; g['Totale €'] += Number(x.prezzo) || 0; });
  return Object.values(G).sort((a, b) => b.Ordini - a.Ordini);
}
async function esportaExcel(L, nome, google) {
  try {
    const X = await caricaXLSX(), wb = X.utils.book_new();
    const ws = X.utils.json_to_sheet(righeOrdini(L));
    ws['!cols'] = [10, 6, 22, 14, 22, 9, 8, 22, 34, 26, 30, 10, 10, 10, 14].map(w => ({wch: w}));
    X.utils.book_append_sheet(wb, ws, 'Ordini');
    const ws2 = X.utils.json_to_sheet(riepilogoProdotti(L)); ws2['!cols'] = [{wch: 24}, {wch: 8}, {wch: 10}, {wch: 8}, {wch: 12}];
    X.utils.book_append_sheet(wb, ws2, 'Per prodotto');
    X.writeFile(wb, nome + '.xlsx');
    if (google) { window.open('https://sheets.new', '_blank', 'noopener'); toast('In Google Fogli: File → Importa → Carica, e scegli il file appena scaricato'); }
  } catch (e) { esportaCSV(); toast('Excel non disponibile senza internet: ho scaricato un CSV'); }
}

/* ---------- Vista: andamenti ---------- */
const fmtData = t => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
const piuGiorni = (d, n) => { const t = new Date(d + 'T12:00'); t.setDate(t.getDate() + n); return fmtData(t); };
const lunedi = d => { const t = new Date(d + 'T12:00'); t.setDate(t.getDate() - (t.getDay() + 6) % 7); return fmtData(t); };
function intervallo() {
  const fine = oggi();
  if (periodo === 'tutto') { const min = D.ordini.reduce((m, x) => x.data && x.data < m ? x.data : m, fine); return {inizio: min, fine, prima: null, giorni: Math.round((new Date(fine) - new Date(min)) / 864e5) + 1}; }
  const g = Number(periodo), inizio = piuGiorni(fine, -g + 1);
  return {inizio, fine, giorni: g, prima: {inizio: piuGiorni(inizio, -g), fine: piuGiorni(inizio, -1)}};
}
const nelPeriodo = (a, b) => D.ordini.filter(x => x.data >= a && x.data <= b);
function delta(ora, prima) {
  if (prima == null) return '';
  if (!prima) return ora ? '<span class="su">nuovo</span>' : '';
  const v = Math.round((ora - prima) / prima * 100);
  return v > 0 ? `<span class="su">▲ ${v}%</span>` : v < 0 ? `<span class="giu">▼ ${Math.abs(v)}%</span>` : '<span class="det">= stabile</span>';
}
function barre(R, fmt) {
  const max = Math.max(1, ...R.map(r => r.v));
  return `<div class="hbars">${R.map(r => `<div class="hb"><div class="hb-t"><span>${esc(r.k)}</span><b>${fmt ? fmt(r) : r.v}</b></div><div class="hb-b"><i style="width:${Math.max(2, r.v / max * 100)}%"></i></div>${r.extra || ''}</div>`).join('')}</div>`;
}
function vStats() {
  const I = intervallo(), L = nelPeriodo(I.inizio, I.fine), P = I.prima ? nelPeriodo(I.prima.inizio, I.prima.fine) : null;
  const inc = A => A.reduce((s, x) => s + (Number(x.prezzo) || 0), 0);
  const incL = inc(L), incP = P ? inc(P) : null;
  const scelta = `<div class="seg">${[['30', '30 giorni'], ['90', '3 mesi'], ['365', '12 mesi'], ['tutto', 'Tutto']].map(([k, l]) => `<button data-periodo="${k}" aria-pressed="${periodo === k}">${l}</button>`).join('')}</div>`;
  const testa = `<div class="titolo"><div><h1>Andamenti</h1><p class="sotto">Ordini con ritiro dal ${esc(giornoBreve(I.inizio))} a oggi${P ? ', confrontati con il periodo precedente' : ''}.</p></div>
    <button class="btn mini" data-azione="xlsxPeriodo">Scarica dati del periodo (Excel)</button></div><div class="barra">${scelta}</div>`;
  if (!L.length) return testa + '<p class="vuoto">Nessun ordine in questo periodo: gli andamenti compaiono man mano che inserisci ordini.</p>';

  // andamento nel tempo
  const passo = I.giorni <= 31 ? 'g' : I.giorni <= 120 ? 's' : 'm';
  const chiave = d => passo === 'g' ? d : passo === 's' ? lunedi(d) : d.slice(0, 7);
  const B = {};
  for (let d = I.inizio; d <= I.fine; d = piuGiorni(d, 1)) B[chiave(d)] = 0;
  L.forEach(x => { B[chiave(x.data)] = (B[chiave(x.data)] || 0) + 1; });
  const keys = Object.keys(B).sort(), maxB = Math.max(1, ...Object.values(B));
  const etich = k => passo === 'm' ? new Date(k + '-15T12:00').toLocaleDateString('it-IT', {month: 'short'}) : new Date(k + 'T12:00').toLocaleDateString('it-IT', {day: 'numeric', month: 'short'});
  const ogni = Math.ceil(keys.length / 8);
  const tempo = `<div class="colonne">${keys.map(k => `<div title="${esc(etich(k))}: ${B[k]} ordini"><i style="height:${B[k] / maxB * 100}%"></i></div>`).join('')}</div>
    <div class="col-et">${keys.map((k, i) => `<span>${i % ogni === 0 ? esc(etich(k)) : ''}</span>`).join('')}</div>`;

  // prodotti
  const conta = (A, f) => { const m = {}; A.forEach(x => f(x).forEach(k => m[k] = (m[k] || 0) + 1)); return m; };
  const prodL = conta(L, x => [x.nome]), prodP = P ? conta(P, x => [x.nome]) : {};
  const qta = {}; L.forEach(x => { const k = x.nome; qta[k] = qta[k] || {}; qta[k][x.unita || ''] = (qta[k][x.unita || ''] || 0) + (Number(x.qta) || 0); });
  const prod = Object.entries(prodL).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({k, v, extra: `<div class="hb-x">${Object.entries(qta[k]).map(([u, q]) => `${esc(Math.round(q * 10) / 10)} ${esc(u)}`).join(' + ')} ${P ? delta(v, prodP[k] || 0) : ''}</div>`}));
  const mai = D.presets.map(p => p.nome).filter(n => !prodL[n]);

  // gusti e voci
  const vociL = conta(L, vociOrdine);
  const voci = Object.entries(vociL).sort((a, b) => b[1] - a[1]);
  const tutteVoci = [...new Set(D.presets.flatMap(p => (p.campi || []).flatMap(c => c.voci)))];
  const vociMai = tutteVoci.filter(v => !vociL[v]);

  // giorni della settimana
  const GS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'], gs = [0, 0, 0, 0, 0, 0, 0];
  L.forEach(x => { gs[(new Date(x.data + 'T12:00').getDay() + 6) % 7]++; });

  const kpi = `<div class="tot">
    <div><b>${L.length}</b><span>ordini ${P ? delta(L.length, P.length) : ''}</span></div>
    ${puo.soldi() ? `<div><b>${euro(incL)}</b><span>totale ordini ${P ? delta(incL, incP) : ''}</span></div><div><b>${euro(L.length ? incL / L.length : 0)}</b><span>media per ordine</span></div>` : ''}
    <div><b>${esc(prod[0] ? prod[0].k : '—')}</b><span>il più richiesto</span></div></div>`;
  return testa + kpi +
    `<div class="griglia">
    <div class="blocco ampio"><h3>Ordini nel tempo <span class="det">${passo === 'g' ? 'per giorno' : passo === 's' ? 'per settimana' : 'per mese'}</span></h3>${tempo}</div>
    <div class="blocco"><h3>Cosa vendi di più</h3>${barre(prod, r => r.v + (r.v === 1 ? ' ordine' : ' ordini'))}
      ${mai.length ? `<p class="det"><b>Nessun ordine nel periodo:</b> ${esc(mai.join(', '))}</p>` : ''}</div>
    <div class="blocco"><h3>Gusti e voci più richiesti</h3>${voci.length ? barre(voci.slice(0, 12).map(([k, v]) => ({k, v}))) : '<p class="det">Ancora nessuna scelta registrata.</p>'}
      ${voci.length > 3 ? `<p class="det"><b>Meno richiesti:</b> ${esc(voci.slice(-3).reverse().map(([k, v]) => `${k} (${v})`).join(', '))}</p>` : ''}
      ${vociMai.length ? `<p class="det"><b>Mai scelti:</b> ${esc(vociMai.slice(0, 15).join(', '))}${vociMai.length > 15 ? '…' : ''}</p>` : ''}</div>
    <div class="blocco"><h3>Giorni più carichi</h3>${barre(GS.map((k, i) => ({k, v: gs[i]})))}</div>
    </div>`;
}

/* ---------- Vista: impostazioni ---------- */
function vImp() {
  const pre = [...D.presets].sort((a, b) => (a.ord || 0) - (b.ord || 0));
  return `<div class="titolo"><div><h1>Gestione</h1><p class="sotto">Solo per gli amministratori.</p></div></div>
  ${sezPersonale()}
  <section class="sez"><div class="titolo"><h2>Preselezioni</h2><button class="btn pieno" data-azione="nuovaPre">+ Nuova preselezione</button></div>
    <div class="plist">${pre.map((p, i) => `<div class="prow2"><span class="mini-img">${immagine(p)}</span><div><b>${esc(p.nome)}</b><div class="det">${esc(p.gruppo)} · ${Number(p.prezzo) > 0 ? euro(p.prezzo) + ' / ' + esc(unitaSing(p.unita)) : 'prezzo da impostare'}</div></div>
      <button class="btn mini" data-su="${i}" aria-label="Sposta su" ${i ? '' : 'disabled'}>↑</button><button class="btn mini" data-giu="${i}" aria-label="Sposta giù" ${i < pre.length - 1 ? '' : 'disabled'}>↓</button>
      <button class="btn mini" data-modpre="${esc(p.id)}">Modifica</button></div>`).join('')}</div></section>
  ${CFG ? '' : `<section class="sez"><h2>PIN amministratore</h2><div class="blocco"><p class="det" style="margin-top:0">Chiesto quando qualcuno passa al ruolo Amministratore. Lascia vuoto per non usarlo.</p>
    <div class="barra" style="margin:0"><input class="cerca" id="pinNuovo" inputmode="numeric" autocomplete="off" value="${esc(D.config.pin || '')}" placeholder="Nessun PIN"><button class="btn" data-azione="salvaPin">Salva PIN</button></div></div></section>`}
  <section class="sez"><h2>Sincronizzazione</h2><div class="blocco">${
    cloud ? `<p style="margin-top:0"><b>Attiva in tempo reale.</b> Progetto <code>${esc(CFG.projectId)}</code>, accesso come <code>${esc(utente && utente.email)}</code>.</p><button class="btn" data-azione="esci">Esci da questo dispositivo</button>`
    : CFG ? `<p style="margin-top:0">Configurazione presente ma non connessa${statoCloud === 'errore' ? ' (errore di caricamento: controlla internet)' : ''}.</p>`
    : `<p style="margin-top:0">Ora i dati restano <b>solo su questo dispositivo</b>. Per vedere gli stessi ordini su tutti i tablet in tempo reale, segui le istruzioni nel file README del progetto e incolla qui la configurazione di Firebase (oppure inseriscila nel file <code>firebase-config.js</code> per tutti i dispositivi).</p>
       <label>Configurazione Firebase<textarea id="fbCfg" placeholder='{"apiKey": "...", "authDomain": "...", "projectId": "...", "appId": "..."}'></textarea></label>
       <button class="btn pieno" data-azione="salvaFb" style="margin-top:10px">Attiva su questo dispositivo</button>`
  }</div></section>
  <section class="sez"><h2>Backup</h2><div class="blocco"><p class="det" style="margin-top:0">Il backup contiene preselezioni, foto e tutti gli ordini. Conservalo al sicuro: ci sono nomi e telefoni dei clienti.</p>
    <div class="barra" style="margin:0"><button class="btn" data-azione="backup">Scarica backup</button><span class="btn file">Ripristina backup<input type="file" accept="application/json,.json" id="importa"></span></div></div></section>`;
}

const bottoniInvito = () => `<div class="inv-rapidi">${Object.entries(RUOLI).map(([k, v]) => `<button class="btn ${k === 'admin' ? '' : 'pieno'}" data-invita="${k}">+ ${v}</button>`).join('')}</div>`;
function sezPersonale() {
  if (!cloud) return `<section class="sez"><h2>Personale</h2><div class="blocco"><p style="margin:0">Gli inviti funzionano quando è attiva la <b>sincronizzazione in tempo reale</b>.</p></div></section>`;
  const scad = t => new Date(t).toLocaleDateString('it-IT', {day: 'numeric', month: 'long'});
  const blocca = p => p.uid === mioStaff.uid || p.uid === proprietario;
  return `<section class="sez" style="margin-top:8px"><h2>Personale</h2>
    <div class="blocco"><h3 style="margin:0 0 4px">Crea un link di invito</h3><p class="det" style="margin:0 0 12px">Tocca il ruolo: il link è pronto subito da mandare su WhatsApp.</p>${bottoniInvito()}</div>
    ${inviti.length ? `<h3 style="font-size:15px;margin:18px 0 8px;color:var(--mute)">Inviti in attesa</h3><div class="plist">${inviti.map(i => `<div class="prow2"><div><b>${esc(i.nome || 'Invito')}</b> · ${RUOLI[i.ruolo]}<div class="det">${i.scade < Date.now() ? 'Scaduto' : 'Valido fino al ' + scad(i.scade)} · codice <code>${esc(i.codice)}</code></div></div>
      <button class="btn mini" data-condividi="${esc(i.codice)}">Condividi</button><button class="btn mini rosso" data-annullainvito="${esc(i.codice)}">Annulla</button></div>`).join('')}</div>` : ''}
    <h3 style="font-size:15px;margin:18px 0 8px;color:var(--mute)">Chi ha accesso</h3>
    <div class="plist">${staff.map(p => `<div class="prow2"><div><b>${esc(p.nome)}</b>${p.uid === proprietario ? ' <span class="det">(titolare)</span>' : ''}${p.uid === mioStaff.uid ? ' <span class="det">(tu)</span>' : ''}<div class="det">${esc(p.email)}</div></div>
      ${blocca(p) ? `<span class="det">${RUOLI[p.ruolo]}</span>` : `<select class="cerca" style="max-width:170px" data-ruolostaff="${esc(p.uid)}" aria-label="Ruolo di ${esc(p.nome)}">${Object.entries(RUOLI).map(([k, v]) => `<option value="${k}" ${p.ruolo === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button class="btn mini rosso" data-rimuovi="${esc(p.uid)}">Rimuovi</button>`}</div>`).join('')}</div>
    <p class="det">Quando rimuovi qualcuno perde subito l'accesso su tutti i suoi dispositivi. Il titolare non può essere rimosso da nessuno.</p></section>`;
}
async function creaInvito(ruoloInv, nome) {
  if (ruoloInv === 'admin' && !confermaAdmin) {
    confermaAdmin = true;
    return apri(`<h3>Invitare un amministratore?</h3><p class="sotto">Un amministratore vede incassi e andamenti, modifica prodotti e prezzi, e può invitare o rimuovere altre persone (ma non il titolare).</p>
      <label>Nome (facoltativo)<input id="inNome" placeholder="es. Giulia"></label>
      <div class="piede"><div><button class="btn pieno" data-invita="admin">Sì, crea il link</button><button class="btn" data-azione="chiudi">Annulla</button></div></div>`);
  }
  confermaAdmin = false;
  try { const c = await cloud.creaInvito(ruoloInv, nome || ''); mostraInvito(c, ruoloInv, nome); }
  catch (e) { toast(msgErr(e)); }
}
let confermaAdmin = false;
function mostraInvito(codice, ruoloInv, nome) {
  const i = inviti.find(x => x.codice === codice) || {ruolo: ruoloInv, nome};
  const link = linkInvito(codice);
  const testo = `Ciao${i.nome ? ' ' + i.nome : ''}! Ecco il tuo invito come ${RUOLI[i.ruolo] || 'collaboratore'} per l'app di My Love Dolce Convivium. Apri il link e crea il tuo account: ${link}`;
  apri(`<h3>Link di invito pronto</h3><p class="sotto">Ruolo: <b>${RUOLI[i.ruolo] || ''}</b>. Vale 7 giorni e si usa una volta sola.</p>
    <label>Link<input id="lnInvito" readonly value="${esc(link)}"></label>
    <div class="piede"><div><a class="btn pieno" style="display:inline-flex;align-items:center;text-decoration:none" href="https://wa.me/?text=${encodeURIComponent(testo)}" target="_blank" rel="noopener">Invia su WhatsApp</a>
    <button class="btn" data-copia="${esc(link)}">Copia link</button></div><button class="btn" data-azione="chiudi">Fatto</button></div>`);
}
function apriAccount() {
  const adm = mioStaff && mioStaff.ruolo === 'admin';
  apri(`<h3>${esc(mioStaff ? mioStaff.nome : 'Account')}</h3><p class="sotto">${esc(utente ? utente.email : '')}${mioStaff ? ' · ' + RUOLI[mioStaff.ruolo] : ''}</p>
    ${installata() ? '' : '<button class="btn" data-azione="installa" style="width:100%;margin-top:12px">Installa l\'app sullo schermo</button>'}
    ${adm ? `<div class="blocco" style="margin-top:14px"><h3 style="margin:0 0 10px">Invita qualcuno</h3>${bottoniInvito()}</div>` : '<p class="det">Il ruolo lo decide un amministratore da Gestione → Personale.</p>'}
    <div class="piede"><button class="btn rosso" data-azione="esci">Esci da questo dispositivo</button><button class="btn" data-azione="chiudi">Chiudi</button></div>`);
}

/* ---------- Foglio: ordine ---------- */
function apriOrdine(id, presetId) {
  const es = id && D.ordini.find(x => x.id === id);
  if (es && !puo.ordinare()) return vistaOrdine(es);
  const p = D.presets.find(x => x.id === (es ? es.presetId : presetId)) || {campi: [], prezzo: 0, pre: {}};
  W = es ? clona(es) : {id: uid(), presetId: p.id, nome: p.nome, cliente: '', tel: '', data: oggi(), ora: '', qta: 1, unita: p.unita, gusto: '', scelte: clona(p.pre || {}), scritta: '', note: '', foto: imgOk(p.foto) ? p.foto : '', prezzo: Number(p.prezzo) || 0, acconto: 0, stato: 0, creato: Date.now()};
  W._nuovo = !es; W._p = p; prezzoToccato = !!es;
  disegnaOrdine();
}
function disegnaOrdine() {
  const p = W._p, campi = (p.campi || []).map(c => c.titolo);
  Object.keys(W.scelte).forEach(t => { if (!campi.includes(t)) campi.push(t); });
  const voci = t => { const c = (p.campi || []).find(x => x.titolo === t); return [...new Set([...(c ? c.voci : []), ...(W.scelte[t] || [])])]; };
  apri(`<h3>${esc(W.nome)}</h3><p class="sotto">${W._nuovo ? 'Nuovo ordine' : 'Modifica ordine'}</p>
  <div class="riga"><label>Cliente<input data-f="cliente" value="${esc(W.cliente)}" autocomplete="off"></label><label>Telefono<input data-f="tel" type="tel" value="${esc(W.tel)}"></label></div>
  <div class="riga"><label>Data ritiro<input data-f="data" type="date" value="${esc(W.data)}"></label><label>Ora<input data-f="ora" type="time" value="${esc(W.ora)}"></label>
    <label>${etichettaQta(W.unita)}<input data-f="qta" type="number" min="0" step="${W.unita === 'kg' ? '0.5' : '1'}" value="${esc(W.qta)}" inputmode="decimal"></label></div>
  <label>Gusto<input data-f="gusto" value="${esc(W.gusto || '')}" placeholder="Scrivi il gusto, es. pistacchio e lampone" autocomplete="off"></label>
  ${campi.map(t => `<div class="campo"><h4>${esc(t)}</h4><div class="chips">${voci(t).map(v => `<button class="chip" data-c="${esc(t)}" data-v="${esc(v)}" aria-pressed="${(W.scelte[t] || []).includes(v)}">${esc(v)}</button>`).join('')}</div>
    <div class="agg"><input placeholder="Aggiungi a ${esc(t.toLowerCase())}…" data-nuovo="${esc(t)}"><button class="btn mini" data-aggiungi="${esc(t)}">Aggiungi</button></div></div>`).join('')}
  <label>Scritta sulla torta<input data-f="scritta" value="${esc(W.scritta)}" placeholder="es. Auguri Marco"></label>
  <label style="margin-top:14px">Note<textarea data-f="note" placeholder="Allergie, consegna, colori, dettagli…">${esc(W.note)}</textarea></label>
  <div class="foto">${imgOk(W.foto) ? `<img src="${W.foto}" alt="Foto di riferimento">` : '<span class="ph">Nessuna foto</span>'}
    <div><span class="btn file">${imgOk(W.foto) ? 'Cambia foto' : 'Aggiungi foto di riferimento'}<input type="file" accept="image/*" data-foto="ordine"></span>
    ${imgOk(W.foto) ? ' <button class="btn rosso mini" data-azione="togliFotoOrd">Togli</button>' : ''}</div></div>
  <div class="riga"><label>Prezzo totale €<input data-f="prezzo" type="number" min="0" step="0.5" value="${esc(W.prezzo)}"></label><label>Acconto €<input data-f="acconto" type="number" min="0" step="0.5" value="${esc(W.acconto)}"></label>
    <label>Stato<select data-f="stato">${STATI.map((s, i) => `<option value="${i}" ${W.stato === i ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
  ${puo.admin() ? `<button class="btn mini" data-azione="mostraSalvaPre">Salva come nuova preselezione</button>
    <div class="salvapre" id="salvaPre"><input id="nomePre" placeholder="Nome, es. Torta unicorno" value="${esc(W.nome)}"><button class="btn" data-azione="okSalvaPre">Crea</button></div>` : ''}
  <div class="piede"><div><button class="btn pieno" data-azione="okOrd">Salva ordine</button><button class="btn" data-azione="chiudi">Annulla</button></div>
    ${W._nuovo ? '' : '<button class="btn rosso" data-azione="delOrd">Elimina</button>'}</div>`);
}
function leggiOrdine() {
  $$('#foglio [data-f]').forEach(el => {
    let v = el.value;
    if (['qta', 'prezzo', 'acconto', 'stato'].includes(el.dataset.f)) v = Number(v) || 0;
    W[el.dataset.f] = v;
  });
}
function vistaOrdine(x) {
  apri(`<h3>${esc(x.nome)}</h3><p class="sotto">${esc(giornoLungo(x.data))}${x.ora ? ' · ore ' + esc(x.ora) : ''}</p>
  <dl class="vista"><dt>Cliente</dt><dd>${esc(x.cliente)}</dd><dt>${etichettaQta(x.unita)}</dt><dd>${esc(x.qta)} ${esc(x.unita || '')}</dd>${x.gusto ? `<dt>Gusto</dt><dd>${esc(x.gusto)}</dd>` : ''}
  ${Object.entries(x.scelte || {}).map(([t, v]) => `<dt>${esc(t)}</dt><dd>${esc(v.join(', '))}</dd>`).join('')}
  ${x.scritta ? `<dt>Scritta sulla torta</dt><dd><span class="scr">«${esc(x.scritta)}»</span></dd>` : ''}${x.note ? `<dt>Note</dt><dd>${esc(x.note)}</dd>` : ''}
  ${imgOk(x.foto) ? `<dt>Foto di riferimento</dt><dd><img src="${x.foto}" alt=""></dd>` : ''}</dl>
  <div class="campo"><h4>Stato</h4><div class="chips">${STATI.map((s, i) => `<button class="chip" data-setst="${esc(x.id)}:${i}" aria-pressed="${x.stato === i}">${s}</button>`).join('')}</div></div>
  <div class="piede"><span></span><button class="btn" data-azione="chiudi">Chiudi</button></div>`);
}

/* ---------- Foglio: preselezione ---------- */
function apriPreset(id) {
  const p = id && D.presets.find(x => x.id === id);
  E = p ? clona(p) : {id: uid(), ord: Math.max(0, ...D.presets.map(x => x.ord || 0)) + 1, nome: '', gruppo: 'Feste', unita: 'kg', prezzo: 0, icona: 'torta', foto: '', pre: {}, campi: [{titolo: 'Gusto', voci: []}]};
  E.pre = E.pre || {}; E._nuovo = !p;
  disegnaPreset();
}
function disegnaPreset() {
  apri(`<h3>${E._nuovo ? 'Nuova preselezione' : 'Modifica preselezione'}</h3><p class="sotto">Le voci si scrivono una per riga. Il gusto non va qui: si scrive a mano in ogni ordine.</p>
  <div class="foto">${imgOk(E.foto) ? `<img src="${E.foto}" alt="">` : '<span class="ph">Nessuna foto</span>'}
    <div><span class="btn file">${imgOk(E.foto) ? 'Cambia foto' : 'Aggiungi foto'}<input type="file" accept="image/*" data-foto="preset"></span>
    ${imgOk(E.foto) ? ' <button class="btn rosso mini" data-azione="togliFotoPre">Togli</button>' : ''}</div></div>
  ${imgOk(E.foto) ? '' : `<div class="campo"><h4>Disegno (se non metti una foto)</h4><div class="disegni">${Object.entries(DISEGNI).map(([k, l]) => `<button class="dis" data-icona="${k}" aria-pressed="${iconaPer(E) === k}" title="${l}">${disegno(k)}<span>${l}</span></button>`).join('')}</div></div>`}
  <div class="riga"><label>Nome<input data-e="nome" value="${esc(E.nome)}" placeholder="es. Torta unicorno"></label><label>Gruppo<input data-e="gruppo" value="${esc(E.gruppo)}" placeholder="Feste, Natale, Pasqua…"></label></div>
  <div class="riga"><label>Si vende a<select data-e="unita">${UNITA.map(u => `<option ${E.unita === u ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
    <label>Prezzo per unità €<input data-e="prezzo" type="number" min="0" step="0.5" value="${esc(E.prezzo)}"></label></div>
  ${E.campi.map((c, j) => `<div class="blocco"><div class="riga" style="margin-top:0"><label>Sezione<input data-ec="${j}" data-k="titolo" value="${esc(c.titolo)}"></label>
      <label>Voci<textarea data-ec="${j}" data-k="voci">${esc(c.voci.join('\n'))}</textarea></label></div>
      ${c.voci.length ? `<h4 style="font-size:13px;margin:0 0 6px">Già selezionati</h4><div class="chips">${c.voci.map(v => `<button class="chip" data-prec="${j}" data-v="${esc(v)}" aria-pressed="${(E.pre[c.titolo] || []).includes(v)}">${esc(v)}</button>`).join('')}</div>` : ''}
      <button class="btn rosso mini" data-delc="${j}" style="margin-top:10px">Togli sezione</button></div>`).join('')}
  <button class="btn" data-azione="addSez">+ Aggiungi sezione</button>
  <div class="piede"><div><button class="btn pieno" data-azione="okPre">Salva</button><button class="btn" data-azione="chiudi">Annulla</button></div>
    ${E._nuovo ? '' : '<button class="btn rosso" data-azione="delPre">Elimina</button>'}</div>`);
}

/* ---------- Foglio: ruolo ---------- */
function apriRuolo() {
  apri(`<h3>Chi sta usando questo dispositivo?</h3><p class="sotto">Il ruolo resta salvato su questo tablet o telefono.</p>
  <div class="riga" style="grid-template-columns:1fr">${Object.entries(RUOLI).map(([k, v]) => `<button class="btn ${k === ruolo ? 'pieno' : ''}" data-ruolo="${k}" style="min-height:56px">${v}</button>`).join('')}</div>
  <div id="pinBox" style="display:none"><label>PIN amministratore<input id="pinIn" type="password" inputmode="numeric" autocomplete="off"></label><button class="btn pieno" data-azione="okPin" style="margin-top:10px">Entra</button></div>
  <div class="piede"><span></span><button class="btn" data-azione="chiudi">Chiudi</button></div>`);
}
function impostaRuolo(r) {
  ruolo = r; ricorda('mldc-ruolo', r);
  vista = VISTE[r][0]; ricorda('mldc-vista', vista);
  chiudi(); render(); toast('Ruolo: ' + RUOLI[r]);
}

/* ---------- Azioni ---------- */
const azioni = {
  chiudi,
  okOrd() {
    leggiOrdine();
    if (!String(W.cliente).trim()) { toast('Scrivi il nome del cliente'); return $('[data-f=cliente]').focus(); }
    Object.keys(W.scelte).forEach(k => { if (!W.scelte[k].length) delete W.scelte[k]; });
    const o = clona(W); delete o._nuovo; delete o._p;
    sotto = o.data > oggi() ? 'prossimi' : 'oggi';
    if (ruolo !== 'lab' && o.data >= oggi()) vista = 'ordini';
    chiudi(); metti('ordini', o); toast('Ordine salvato');
  },
  delOrd(t) {
    if (!t.dataset.sicuro) { t.dataset.sicuro = 1; t.textContent = 'Tocca di nuovo per eliminare'; return; }
    const id = W.id; chiudi(); togli('ordini', id); toast('Ordine eliminato');
  },
  togliFotoOrd() { leggiOrdine(); W.foto = ''; disegnaOrdine(); },
  mostraSalvaPre() { $('#salvaPre').classList.add('on'); $('#nomePre').focus(); },
  okSalvaPre() {
    leggiOrdine();
    const nome = $('#nomePre').value.trim(); if (!nome) return $('#nomePre').focus();
    const b = W._p || {};
    const p = {id: uid(), ord: Math.max(0, ...D.presets.map(x => x.ord || 0)) + 1, nome, icona: iconaPer(b), gruppo: b.gruppo || 'Feste', unita: W.unita, prezzo: Number(b.prezzo) || 0, foto: imgOk(W.foto) ? W.foto : '', pre: clona(W.scelte),
      campi: Object.keys(W.scelte).map(t => ({titolo: t, voci: [...new Set([...(((b.campi || []).find(c => c.titolo === t) || {}).voci || []), ...W.scelte[t]])]}))};
    (b.campi || []).forEach(c => { if (!p.campi.some(x => x.titolo === c.titolo)) p.campi.push(clona(c)); });
    metti('presets', p); $('#salvaPre').classList.remove('on'); toast(`Preselezione "${nome}" creata`);
  },
  okPre() {
    E.nome = String(E.nome).trim();
    if (!E.nome) { toast('Dai un nome alla preselezione'); return $('[data-e=nome]').focus(); }
    E.campi = E.campi.filter(c => String(c.titolo).trim());
    Object.keys(E.pre).forEach(t => { const c = E.campi.find(x => x.titolo === t); E.pre[t] = c ? E.pre[t].filter(v => c.voci.includes(v)) : []; if (!E.pre[t].length) delete E.pre[t]; });
    const p = clona(E); delete p._nuovo; chiudi(); metti('presets', p); toast('Preselezione salvata');
  },
  delPre(t) {
    if (!t.dataset.sicuro) { t.dataset.sicuro = 1; t.textContent = 'Tocca di nuovo per eliminare'; return; }
    const id = E.id; chiudi(); togli('presets', id); toast('Preselezione eliminata');
  },
  togliFotoPre() { E.foto = ''; disegnaPreset(); },
  addSez() { E.campi.push({titolo: 'Nuova sezione', voci: []}); disegnaPreset(); },
  nuovaPre() { apriPreset(null); },
  okPin() {
    if ($('#pinIn').value === String(D.config.pin || '')) { ricorda('mldc-pinok', String(D.config.pin || '')); return impostaRuolo('admin'); }
    toast('PIN errato');
  },
  salvaPin() { const pin = $('#pinNuovo').value.trim(); ricorda('mldc-pinok', pin); mettiConfig({...D.config, pin}); toast('PIN salvato'); },
  tutti() { meseArch = ''; render(); },
  csv: esportaCSV,
  xlsx() { esportaExcel(archiviati(), `archivio-${meseArch || 'completo'}`, false); },
  gfogli() { esportaExcel(archiviati(), `archivio-${meseArch || 'completo'}`, true); },
  xlsxPeriodo() { const I = intervallo(); esportaExcel(nelPeriodo(I.inizio, I.fine), `andamenti-${I.inizio}-${I.fine}`, false); },
  backup() { scarica(`backup-mylove-${oggi()}.json`, JSON.stringify({app: 'mldc', versione: 1, data: new Date().toISOString(), presets: D.presets, ordini: D.ordini, config: D.config}), 'application/json'); },
  salvaFb() {
    const t = $('#fbCfg').value.trim();
    const m = t.match(/\{[\s\S]*\}/);
    let c = null;
    const src = m ? m[0] : t;
    try { c = JSON.parse(src); } catch (e) {
      try { c = JSON.parse(src.replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":').replace(/'/g, '"').replace(/,\s*}/g, '}')); } catch (e2) { c = null; }
    }
    if (!c || !c.apiKey || !c.projectId) return toast('Configurazione non valida: copia tutto il blocco firebaseConfig');
    ricorda('mldc-fb', JSON.stringify({apiKey: c.apiKey, authDomain: c.authDomain, projectId: c.projectId, storageBucket: c.storageBucket, messagingSenderId: c.messagingSenderId, appId: c.appId}));
    location.reload();
  },
  installa,
  nascondiInstalla() { ricorda('mldc-no-installa', oggi()); aggiornaInstalla(); },
  esci() { chiudi(); if (cloudApi) cloudApi.logout(); },
  hoAccount() { mostraAccesso = true; render(); },
  chiudiInvito() { chiudi(); }
};

/* ---------- Eventi ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return;
  const d = t.dataset;
  if (t.id === 'chipRuolo') return CFG ? (mioStaff ? apriAccount() : null) : apriRuolo();
  if (d.invita) { const n = $('#inNome'); t.disabled = true; return creaInvito(d.invita, n ? n.value.trim() : ''); }
  if (d.condividi) return mostraInvito(d.condividi);
  if (d.copia) { navigator.clipboard.writeText(d.copia).then(() => toast('Link copiato'), () => { $('#lnInvito').select(); toast('Seleziona e copia il link'); }); return; }
  if (d.annullainvito) { cloud.annullaInvito(d.annullainvito).then(() => toast('Invito annullato'), e => toast(msgErr(e))); return; }
  if (d.rimuovi) {
    if (!t.dataset.sicuro) { t.dataset.sicuro = 1; t.textContent = 'Conferma rimozione'; return; }
    const p = staff.find(x => x.uid === d.rimuovi);
    cloud.rimuovi(d.rimuovi).then(() => toast(`${p ? p.nome : 'Dipendente'} rimosso: non può più entrare`), e => toast(msgErr(e))); return;
  }
  if (d.vista) { vista = d.vista; ricorda('mldc-vista', vista); query = ''; render(); return scrollTo(0, 0); }
  if (d.ruolo) {
    if (d.ruolo === 'admin' && D.config.pin && ruolo !== 'admin') { $('#pinBox').style.display = 'block'; return $('#pinIn').focus(); }
    return impostaRuolo(d.ruolo);
  }
  if (d.azione) return azioni[d.azione] && azioni[d.azione](t);
  if (d.p) return apriOrdine(null, d.p);
  if (d.o) return apriOrdine(d.o);
  if (d.st) { const x = D.ordini.find(o => o.id === d.st); if (x) metti('ordini', {...x, stato: (x.stato + 1) % 4}); return; }
  if (d.setst) { const [id, i] = d.setst.split(':'); const x = D.ordini.find(o => o.id === id); chiudi(); if (x) metti('ordini', {...x, stato: Number(i)}); return; }
  if (d.sotto) { sotto = d.sotto; return render(); }
  if (d.periodo) { periodo = d.periodo; ricorda('mldc-periodo', periodo); return render(); }
  if (d.modpre) return apriPreset(d.modpre);
  if (d.su !== undefined || d.giu !== undefined) {
    const pre = [...D.presets].sort((a, b) => (a.ord || 0) - (b.ord || 0));
    const i = Number(d.su ?? d.giu), j = d.su !== undefined ? i - 1 : i + 1;
    if (!pre[j]) return;
    [pre[i], pre[j]] = [pre[j], pre[i]];
    pre.forEach((p, k) => { if (p.ord !== k + 1) metti('presets', {...p, ord: k + 1}); });
    return;
  }
  if (W) {
    if (d.c !== undefined && d.v !== undefined) {
      const a = W.scelte[d.c] = W.scelte[d.c] || [], k = a.indexOf(d.v);
      k < 0 ? a.push(d.v) : a.splice(k, 1); t.setAttribute('aria-pressed', k < 0); return;
    }
    if (d.aggiungi) {
      const inp = $$('[data-nuovo]').find(i => i.dataset.nuovo === d.aggiungi), v = inp.value.trim();
      if (!v) return inp.focus();
      leggiOrdine(); (W.scelte[d.aggiungi] = W.scelte[d.aggiungi] || []).push(v); return disegnaOrdine();
    }
  }
  if (E) {
    if (d.prec !== undefined) {
      const tit = E.campi[d.prec].titolo, a = E.pre[tit] = E.pre[tit] || [], k = a.indexOf(d.v);
      k < 0 ? a.push(d.v) : a.splice(k, 1); t.setAttribute('aria-pressed', k < 0); return;
    }
    if (d.delc !== undefined) { E.campi.splice(Number(d.delc), 1); return disegnaPreset(); }
    if (d.icona) { E.icona = d.icona; $$('[data-icona]').forEach(b => b.setAttribute('aria-pressed', b.dataset.icona === d.icona)); return; }
  }
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (W && d.f === 'qta' && !prezzoToccato && Number(W._p.prezzo) > 0) $('[data-f=prezzo]').value = Math.round(Number(el.value) * Number(W._p.prezzo) * 100) / 100;
  if (W && d.f === 'prezzo') prezzoToccato = true;
  if (E && d.e) E[d.e] = d.e === 'prezzo' ? Number(el.value) || 0 : el.value;
  if (E && d.ec !== undefined) {
    const c = E.campi[d.ec];
    if (d.k === 'titolo') { const old = c.titolo; c.titolo = el.value; if (E.pre[old]) { E.pre[el.value] = E.pre[old]; delete E.pre[old]; } }
    else c.voci = el.value.split('\n').map(s => s.trim()).filter(Boolean);
  }
  if (el.id === 'cerca') { query = el.value.trim(); render(); }
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (E && el.dataset.ec !== undefined && el.dataset.k === 'voci') disegnaPreset();
  if (el.id === 'giornoProd') { giornoProd = el.value || oggi(); render(); }
  if (el.id === 'meseArch') { meseArch = el.value; render(); }
  if (el.dataset.ruolostaff) cloud.cambiaRuolo(el.dataset.ruolostaff, el.value).then(() => toast('Ruolo aggiornato'), er => toast(msgErr(er)));
  if (el.dataset.foto && el.files[0]) {
    try {
      const url = await riduci(el.files[0], el.dataset.foto === 'ordine' ? 900 : 640, 0.72);
      if (el.dataset.foto === 'ordine' && W) { leggiOrdine(); W.foto = url; disegnaOrdine(); }
      if (el.dataset.foto === 'preset' && E) { E.foto = url; disegnaPreset(); }
    } catch (er) { toast('Non riesco a leggere questa foto: prova con un JPG o PNG'); }
  }
  if (el.id === 'importa' && el.files[0]) {
    try {
      const b = JSON.parse(await el.files[0].text());
      if (!Array.isArray(b.presets) || !Array.isArray(b.ordini)) throw new Error('formato');
      b.presets.forEach(p => metti('presets', p));
      b.ordini.forEach(o => metti('ordini', o));
      if (b.config) mettiConfig(b.config);
      toast(`Ripristinati ${b.presets.length} preselezioni e ${b.ordini.length} ordini`);
    } catch (er) { toast('File di backup non valido'); }
    el.value = '';
  }
});
document.addEventListener('submit', async e => {
  const f = e.target, id = f.id;
  if (!['formLogin', 'formRegistra', 'formTitolare', 'formCodice', 'formHoInvito', 'formNuovo'].includes(id)) return;
  e.preventDefault();
  if (id === 'formHoInvito') { codiceInvito = $('#hiCodice').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); mostraAccesso = false; return render(); }
  const b = f.querySelector('button'), txt = b.textContent;
  b.disabled = true; b.textContent = 'Attendi…';
  try {
    if (id === 'formLogin') await cloudApi.login($('#lgEmail').value.trim(), $('#lgPass').value);
    if (id === 'formNuovo') await cloudApi.crea($('#nuEmail').value.trim(), $('#nuPass').value);
    if (id === 'formRegistra') await cloudApi.registra($('#rgNome').value.trim(), $('#rgEmail').value.trim(), $('#rgPass').value, codiceInvito);
    if (id === 'formTitolare') await cloudApi.titolare($('#tiNome').value.trim());
    if (id === 'formCodice') await cloudApi.usaInvito($('#coNome').value.trim(), $('#coCodice').value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  } catch (er) { toast(msgErr(er)); b.disabled = false; b.textContent = txt; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#velo').classList.contains('on')) chiudi();
  if (e.key === 'Enter' && e.target.id === 'pinIn') azioni.okPin();
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.nuovo) { e.preventDefault(); $$('[data-aggiungi]').find(b => b.dataset.aggiungi === e.target.dataset.nuovo).click(); }
});
$('#velo').addEventListener('click', e => { if (e.target.id === 'velo') chiudi(); });
addEventListener('online', () => { online = true; render(); });
addEventListener('offline', () => { online = false; render(); });

/* ---------- Installazione sullo schermo ---------- */
let promptInstalla = null;
const installata = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = () => /android/i.test(navigator.userAgent);
const ICO_CONDIVIDI = '<svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/></svg>';
const ICO_PIU = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';
const ICO_MENU = '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/></svg>';
function aggiornaInstalla() {
  const box = $('#installa');
  const puoi = !installata() && (promptInstalla || ios() || android());
  if (!puoi || leggi('mldc-no-installa') === oggi()) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="inst"><div class="inst-in"><img src="icon-192.png" alt=""><div><b>Installa l'app</b>Aprila dallo schermo, a tutto schermo.</div>
    <button class="btn pieno" data-azione="installa">Installa</button><button class="inst-x" data-azione="nascondiInstalla" aria-label="Non ora">×</button></div></div>`;
}
async function installa() {
  if (promptInstalla) {
    promptInstalla.prompt();
    const r = await promptInstalla.userChoice.catch(() => null);
    promptInstalla = null; aggiornaInstalla();
    if (r && r.outcome === 'accepted') toast('App installata: la trovi tra le app del dispositivo');
    return;
  }
  if (ios()) return apri(`<h3>Installa su iPhone o iPad</h3><p class="sotto">Ci vogliono tre tocchi.</p>
    <ol class="passi"><li><span>Tocca il pulsante <b>Condividi</b> ${ICO_CONDIVIDI} nella barra di Safari (in basso su iPhone, in alto su iPad).</span></li>
    <li><span>Scorri e tocca <b>Aggiungi alla schermata Home</b> ${ICO_PIU}.</span></li>
    <li><span>Tocca <b>Aggiungi</b>. Troverai l'icona con la torta "My Love" tra le tue app.</span></li></ol>
    <p class="det">Se non vedi la voce, apri questa pagina con Safari e riprova.</p>
    <div class="piede"><span></span><button class="btn pieno" data-azione="chiudi">Ho capito</button></div>`);
  apri(`<h3>Installa sullo schermo</h3><p class="sotto">Il tuo browser non mostra il pulsante automatico: si fa dal menu.</p>
    <ol class="passi"><li><span>Tocca il menu ${ICO_MENU} in alto a destra del browser.</span></li>
    <li><span>Scegli <b>Installa app</b> oppure <b>Aggiungi a schermata Home</b>.</span></li>
    <li><span>Conferma. L'icona con la torta "My Love" comparirà tra le tue app.</span></li></ol>
    <div class="piede"><span></span><button class="btn pieno" data-azione="chiudi">Ho capito</button></div>`);
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalla = e; aggiornaInstalla(); });
addEventListener('appinstalled', () => { promptInstalla = null; aggiornaInstalla(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- Avvio ---------- */
(async () => {
  const s = await store.get('stato');
  if (s && Array.isArray(s.presets)) D = {config: {pin: ''}, ...s};
  else { D = {presets: clona(SEED_P), ordini: clona(SEED_O), config: {pin: ''}}; salvaLocale(); }
  if (!leggi('mldc-v3')) {
    // il gusto ora si scrive a mano: tolgo le sezioni "Gusto" dalle preselezioni e sposto le scelte nel campo gusto
    D.presets.forEach(p => {
      p.campi = (p.campi || []).filter(c => !/gust/i.test(c.titolo));
      Object.keys(p.pre || {}).forEach(k => { if (/gust/i.test(k)) delete p.pre[k]; });
      p.icona = iconaPer(p);
    });
    D.ordini.forEach(o => Object.keys(o.scelte || {}).forEach(k => {
      if (/gust/i.test(k)) { o.gusto = [o.gusto, ...o.scelte[k]].filter(Boolean).join(', '); delete o.scelte[k]; }
    }));
    ricorda('mldc-v3', '1'); salvaLocale();
  }
  render(); aggiornaInstalla();
  if (CFG) avviaCloud(CFG);
})();
})();
