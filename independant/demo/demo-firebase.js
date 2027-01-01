/* Version de DÉMONSTRATION : remplace Firebase par une base gardée dans ce navigateur (localStorage).
   Même application, mêmes écrans ; comptes de démonstration prêts ; rien n'est envoyé sur internet.
   Les droits (admin / agent / lecture seule) sont imités ici pour que l'essai ressemble au vrai. */
(function () {
  "use strict";
  var KDB = "demo-recolte-db2", KAUTH = "demo-recolte-auth2", KSESS = "demo-recolte-session2";
  var lire = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  var ecrire = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };
  var auj = function () { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  var err = function (code) { var e = new Error(code); e.code = code; return e; };
  var tard = function (v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 60); }); };
  var DOM = "@recolte.example.com";

  /* ---------- données de départ ---------- */
  function initialiser() {
    if (localStorage.getItem(KDB)) return;
    var ferme = clone(window.RECOLTE_FERME || { calibres: [], parcours: [] });
    var p1 = ferme.parcours.find(function (p) { return p.code === "P01"; });
    if (p1) { p1.agent = "Yousef"; p1.chef = "Chef secteur 1"; p1.tracteur = "T01"; }
    var d = auj(), t = Date.now();
    var db = {
      "meta/init": { admin: "u_admin", date: t },
      "users/u_admin": { identifiant: "admin", nom: "Administrateur (démo)", role: "admin", cree: t },
      "users/u_yousef": { identifiant: "yousef", nom: "Yousef (agent de transfert P01)", role: "agent", parcours: "P01", cree: t },
      "users/u_said": { identifiant: "said", nom: "Saïd (agent de transfert P03)", role: "agent", parcours: "P03", cree: t },
      "users/u_chef": { identifiant: "chef", nom: "Chef secteur (P01)", role: "chef", parcours: "P01", cree: t },
      "config/ferme": ferme
    };
    db["jours/" + d] = { date: d };
    db["fiches/" + d + "_P01"] = { date: d, parcours: "P01", agent: "Yousef", chef: "Chef secteur 1", tracteur: "T01", nbEquipes: 4,
      equipes: [{ equipe: "37", effectif: 18 }, { equipe: "38", effectif: 16 }, { equipe: "61", effectif: 18 }, { equipe: "74", effectif: 15 }], ts: t };
    [["d1", "37", "A03", { c1216: 22, c1620: 15 }, "08:10"], ["d2", "38", "A04", { c1216: 18, c1620: 11, cat2: 2 }, "08:25"],
     ["d3", "61", "A04", { c1216: 25, c1620: 19 }, "08:40"]].forEach(function (x) {
      var tot = 0; for (var k in x[3]) tot += x[3][k];
      db["saisies/" + x[0]] = { id: x[0], date: d, parcours: "P01", voyage: 1, equipe: x[1], parcelle: x[2], q: x[3], total: tot, kg: tot * 3,
        agent: "Yousef", obs: "", heure: x[4], par: "u_yousef", ts: t };
    });
    ecrire(KDB, db);
    var comptes = {};
    comptes["admin" + DOM] = { uid: "u_admin", pw: "admin123" };
    comptes["yousef" + DOM] = { uid: "u_yousef", pw: "agent123" };
    comptes["said" + DOM] = { uid: "u_said", pw: "agent123" };
    comptes["chef" + DOM] = { uid: "u_chef", pw: "chef123" };
    ecrire(KAUTH, comptes);
  }
  initialiser();

  /* ---------- base de données ---------- */
  var ecouteurs = [];
  var prevenir = function () { setTimeout(function () { ecouteurs.slice().forEach(function (f) { f(); }); }, 0); };
  addEventListener("storage", function (e) { if (e.key === KDB) prevenir(); });
  var base = function () { return lire(KDB, {}); };
  function sauver(maj) { var b = base(); maj(b); ecrire(KDB, b); prevenir(); }

  function roleDe(uid) { var u = uid && base()["users/" + uid]; return u ? u.role : "aucun"; }
  /* imitation des règles de sécurité (firestore.rules) */
  function autorise(uid, op, path) {
    var r = roleDe(uid), col = path.split("/")[0], actif = ["admin", "agent", "chef", "lecteur"].indexOf(r) >= 0, agent = r === "admin" || r === "agent";
    if (op === "read") return col === "meta" || actif || path === "users/" + uid;
    if (col === "users" || col === "config") return r === "admin";
    if (col === "clotures") return op === "delete" || op === "update" ? r === "admin" : agent;
    if (col === "fiches" && op === "delete") return r === "admin";
    if (col === "fiches" || col === "jours") return agent || r === "chef"; /* le chef secteur remplit la page Information */
    if (col === "previsions" || col === "realisations") return r === "admin";
    return agent;
  }

  function Snap(path, data) { this.id = path.split("/").pop(); this.exists = data != null; this._d = data; this.metadata = { fromCache: false, hasPendingWrites: false }; this.ref = { path: path }; }
  Snap.prototype.data = function () { return clone(this._d); };

  function Firestore(app) { this.app = app; }
  Firestore.prototype.useEmulator = function () {};
  Firestore.prototype.enablePersistence = function () { return Promise.resolve(); };
  Firestore.prototype._uid = function () { var u = this.app.auth().currentUser; return u && u.uid; };
  Firestore.prototype.doc = function (path) { return new DocRef(this, path); };
  Firestore.prototype.collection = function (nom) { return new Requete(this, nom, []); };
  Firestore.prototype.batch = function () {
    var fs = this, ops = [];
    return { set: function (ref, data) { ops.push([ref.path, data]); return this; },
      commit: function () { return tard().then(function () { sauver(function (b) { ops.forEach(function (o) { b[o[0]] = clone(o[1]); }); }); }); } };
  };

  function DocRef(fs, path) { this.fs = fs; this.path = path; this.id = path.split("/").pop(); }
  DocRef.prototype._verifier = function (op) { if (!autorise(this.fs._uid(), op, this.path)) throw err("permission-denied"); };
  DocRef.prototype.get = function () { var self = this; return tard().then(function () { self._verifier("read"); return new Snap(self.path, base()[self.path]); }); };
  DocRef.prototype.set = function (data) { var self = this; return tard().then(function () { self._verifier(base()[self.path] ? "update" : "create"); sauver(function (b) { b[self.path] = clone(data); }); }); };
  DocRef.prototype.update = function (data) { var self = this; return tard().then(function () { if (!base()[self.path]) throw err("not-found"); self._verifier("update"); sauver(function (b) { Object.assign(b[self.path], clone(data)); }); }); };
  DocRef.prototype.delete = function () { var self = this; return tard().then(function () { self._verifier("delete"); sauver(function (b) { delete b[self.path]; }); }); };
  DocRef.prototype.onSnapshot = function (suivant, erreur) {
    var self = this, f = function () { if (!autorise(self.fs._uid(), "read", self.path)) { if (erreur) erreur(err("permission-denied")); return; } suivant(new Snap(self.path, base()[self.path])); };
    ecouteurs.push(f); setTimeout(f, 30); return function () { ecouteurs = ecouteurs.filter(function (x) { return x !== f; }); };
  };

  function Requete(fs, nom, filtres) { this.fs = fs; this.nom = nom; this.filtres = filtres; }
  Requete.prototype.where = function (champ, op, val) { return new Requete(this.fs, this.nom, this.filtres.concat([[champ, val]])); };
  Requete.prototype.doc = function (id) { return new DocRef(this.fs, this.nom + "/" + id); };
  Requete.prototype._docs = function () {
    var b = base(), pre = this.nom + "/", fl = this.filtres;
    return Object.keys(b).filter(function (k) { return k.indexOf(pre) === 0 && k.split("/").length === 2 && fl.every(function (x) { return b[k][x[0]] === x[1]; }); })
      .map(function (k) { return new Snap(k, b[k]); });
  };
  Requete.prototype.get = function () { var self = this; return tard().then(function () { var d = self._docs(); return { docs: d, size: d.length, empty: !d.length, metadata: { fromCache: false } }; }); };
  Requete.prototype.onSnapshot = function (suivant, erreur) {
    var self = this, f = function () {
      if (!autorise(self.fs._uid(), "read", self.nom + "/x")) { if (erreur) erreur(err("permission-denied")); return; }
      var d = self._docs(); suivant({ docs: d, size: d.length, empty: !d.length, metadata: { fromCache: false, hasPendingWrites: false } });
    };
    ecouteurs.push(f); setTimeout(f, 30); return function () { ecouteurs = ecouteurs.filter(function (x) { return x !== f; }); };
  };

  /* ---------- comptes ---------- */
  function Utilisateur(auth, uid, email) { this._a = auth; this.uid = uid; this.email = email; }
  Utilisateur.prototype.reauthenticateWithCredential = function (c) { var self = this; return tard().then(function () { var a = lire(KAUTH, {})[self.email]; if (!a || a.pw !== c.pw) throw err("auth/invalid-credential"); }); };
  Utilisateur.prototype.updatePassword = function (pw) { var self = this; return tard().then(function () { if (String(pw).length < 6) throw err("auth/weak-password"); var a = lire(KAUTH, {}); a[self.email].pw = pw; ecrire(KAUTH, a); }); };

  function Auth(app) { this.app = app; this.garder = app.name === "[DEFAULT]"; this.currentUser = null; this._cb = [];
    if (this.garder) { var s = lire(KSESS, null); if (s) this.currentUser = new Utilisateur(this, s.uid, s.email); } }
  Auth.prototype.useEmulator = function () {};
  Auth.prototype.setPersistence = function (p) { if (p === "none") this.garder = false; return Promise.resolve(); };
  Auth.prototype._changer = function (u) { this.currentUser = u; if (this.garder) ecrire(KSESS, u ? { uid: u.uid, email: u.email } : null); var self = this; this._cb.forEach(function (cb) { setTimeout(function () { cb(self.currentUser); }, 0); }); };
  Auth.prototype.onAuthStateChanged = function (cb) { this._cb.push(cb); var self = this; setTimeout(function () { cb(self.currentUser); }, 0); return function () {}; };
  Auth.prototype.signInWithEmailAndPassword = function (email, pw) { var self = this; return tard().then(function () { var a = lire(KAUTH, {})[email]; if (!a || a.pw !== pw) throw err("auth/invalid-credential"); var u = new Utilisateur(self, a.uid, email); self._changer(u); return { user: u }; }); };
  Auth.prototype.createUserWithEmailAndPassword = function (email, pw) { var self = this; return tard().then(function () {
    var a = lire(KAUTH, {}); if (a[email]) throw err("auth/email-already-in-use"); if (String(pw).length < 6) throw err("auth/weak-password");
    var uid = "u_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); a[email] = { uid: uid, pw: pw }; ecrire(KAUTH, a);
    var u = new Utilisateur(self, uid, email); self._changer(u); return { user: u }; }); };
  Auth.prototype.signOut = function () { this._changer(null); return Promise.resolve(); };

  /* ---------- objet firebase ---------- */
  var apps = [];
  function App(nom, cfg) { this.name = nom; this.options = cfg; this._auth = null; this._fs = null; }
  App.prototype.auth = function () { return this._auth || (this._auth = new Auth(this)); };
  App.prototype.firestore = function () { return this._fs || (this._fs = new Firestore(this)); };
  var defaut = function () { return apps.find(function (a) { return a.name === "[DEFAULT]"; }); };
  var fb = {
    apps: apps,
    initializeApp: function (cfg, nom) { var a = new App(nom || "[DEFAULT]", cfg); apps.push(a); return a; },
    firestore: function () { return defaut().firestore(); }
  };
  fb.auth = function () { return defaut().auth(); };
  fb.auth.Auth = { Persistence: { NONE: "none", LOCAL: "local", SESSION: "session" } };
  fb.auth.EmailAuthProvider = { credential: function (email, pw) { return { email: email, pw: pw }; } };
  window.firebase = fb;
  window.RECOLTE_FIREBASE = { apiKey: "demo", projectId: "demo-recolte" };

  /* ---------- bandeau « démonstration » et comptes d'essai ---------- */
  function bandeau() {
    var st = document.createElement("style");
    st.textContent = "#demo-bandeau{background:#bf4600;color:#fff;font:700 14px system-ui,sans-serif;padding:6px 12px;text-align:center}" +
      "#demo-bandeau button{margin-left:8px;font:inherit;border:1px solid #fff;background:transparent;color:#fff;border-radius:6px;padding:2px 8px;cursor:pointer}" +
      "#demo-comptes{margin:0 0 14px;padding:10px 12px;border-radius:10px;background:var(--pri2);font-size:15px}" +
      "#demo-comptes button{display:block;width:100%;text-align:left;margin-top:6px;min-height:44px;border:2px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);font:inherit;padding:6px 10px;cursor:pointer}";
    document.head.appendChild(st);
    var b = document.createElement("div"); b.id = "demo-bandeau";
    b.innerHTML = "VERSION DE DÉMONSTRATION — données gardées dans ce navigateur seulement <button type='button' id='demo-reset'>Remettre à zéro</button>";
    document.body.insertBefore(b, document.body.firstChild);
    document.getElementById("demo-reset").onclick = function () { [KDB, KAUTH, KSESS].forEach(function (k) { localStorage.removeItem(k); }); Object.keys(localStorage).filter(function (k) { return k.indexOf("recolte-") === 0; }).forEach(function (k) { localStorage.removeItem(k); }); location.hash = ""; location.reload(); };
    var f = document.getElementById("l-form");
    if (f) {
      var c = document.createElement("div"); c.id = "demo-comptes";
      c.innerHTML = "<b>Comptes d'essai</b> (touchez pour remplir) :" +
        "<button type='button' data-i='admin' data-p='admin123'><b>admin</b> / admin123 — administrateur</button>" +
        "<button type='button' data-i='yousef' data-p='agent123'><b>yousef</b> / agent123 — agent de transfert P01</button>" +
        "<button type='button' data-i='said' data-p='agent123'><b>said</b> / agent123 — agent de transfert P03</button>" +
        "<button type='button' data-i='chef' data-p='chef123'><b>chef</b> / chef123 — chef secteur P01</button>";
      f.parentNode.insertBefore(c, f);
      c.onclick = function (e) { var t = e.target.closest("[data-i]"); if (!t) return; document.getElementById("l-id").value = t.dataset.i; document.getElementById("l-pass").value = t.dataset.p; };
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bandeau); else bandeau();
})();
