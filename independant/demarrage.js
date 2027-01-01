/* ===================== VERSION INDÉPENDANTE : Firebase (comptes + base de données) ===================== */
/* L'identifiant d'un utilisateur devient une adresse technique « identifiant@recolte.example.com » :
   Firebase l'exige, mais aucun e-mail n'est jamais envoyé (example.com est un domaine réservé). */
const DOMAINE="recolte.example.com";
const propre=i=>String(i||"").trim().toLowerCase();
const idValide=i=>/^[a-z0-9][a-z0-9._-]{1,29}$/.test(i);
const idVersEmail=i=>`${i}@${DOMAINE}`;
const ROLES={admin:"administrateur",agent:"agent de transfert",chef:"chef secteur",lecteur:"lecture seule",desactive:"désactivé"};
const AVEC_PRC=r=>r==="agent"; /* seul l'agent de transfert est lié à un parcours ; le chef secteur voit tous les parcours */
const msgErr=e=>{const c=(e&&e.code)||"";return ({
  "auth/invalid-credential":"Identifiant ou mot de passe incorrect.","auth/invalid-login-credentials":"Identifiant ou mot de passe incorrect.",
  "auth/wrong-password":"Identifiant ou mot de passe incorrect.","auth/user-not-found":"Identifiant ou mot de passe incorrect.",
  "auth/invalid-email":"Identifiant non valable.","auth/too-many-requests":"Trop d'essais. Réessayez dans quelques minutes.",
  "auth/network-request-failed":"Pas de réseau : la connexion demande internet.","auth/email-already-in-use":"Cet identifiant existe déjà.",
  "auth/weak-password":"Mot de passe trop court (6 caractères minimum).","auth/requires-recent-login":"Reconnectez-vous puis recommencez.",
  "auth/operation-not-allowed":"La connexion par identifiant n'est pas activée dans Firebase (Authentication > Sign-in method > E-mail/Mot de passe).",
  "permission-denied":"Action refusée : votre compte n'a pas ce droit.","unavailable":"Pas de réseau pour le moment.",
  "timeout":"Le serveur ne répond pas. Vérifiez le réseau et réessayez."
  })[c]||("Erreur : "+(c||(e&&e.message)||"inconnue"))};
const lerr=t=>{$("l-err").textContent=t||""};
function montrer(part){$("login").hidden=!part;["l-form","l-init","l-cfg"].forEach(id=>$(id).hidden=id!==part);if(part)$("chargement").hidden=true}

/* ---------- téléchargement du fichier Excel ---------- */
dl={async save({filename,data}){
  if(window.AndroidBridge&&window.AndroidBridge.saveFile){ /* APK : Android demande où enregistrer le fichier */
    const u=new Uint8Array(data);let t="";for(let i=0;i<u.length;i+=0x8000)t+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));
    window.AndroidBridge.saveFile(filename,btoa(t));return {status:"saved"}}
  if(window.claude&&window.claude.use){const d=await window.claude.use("downloads");return d.save({filename,data})} /* page de démonstration ouverte dans Claude */
  const url=URL.createObjectURL(new Blob([data],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);return {status:"saved"}}};

/* ---------- configuration Firebase : config.js, sinon collée une fois sur le téléphone ---------- */
function lireConfig(){const m=store.get("recolte-firebase",null);if(m&&m.apiKey&&m.projectId)return m; /* collée sur ce téléphone : prioritaire */
  const c=window.RECOLTE_FIREBASE;if(c&&c.apiKey&&c.projectId&&!/VOTRE|A_REMPLIR/.test(c.apiKey))return c;return null}
/* clé Firebase refusée : on propose de coller la bonne configuration */
const cleRefusee=e=>{const c=String((e&&e.code)||"")+" "+String((e&&e.message)||"");if(!/api-key|API key|API_KEY/i.test(c))return false;
  /* une configuration collée avant est refusée alors que l'application a la sienne : on l'oublie et on reprend celle de l'application (une seule fois) */
  {const m=store.get("recolte-firebase",null),c0=window.RECOLTE_FIREBASE;if(m&&c0&&c0.apiKey&&!/VOTRE|A_REMPLIR/.test(c0.apiKey)&&m.apiKey!==c0.apiKey&&!sessionStorage.getItem("recolte-cfg-reprise")){sessionStorage.setItem("recolte-cfg-reprise","1");localStorage.removeItem("recolte-firebase");location.reload();return true}}
  montrer("l-cfg");lerr("La configuration Firebase de cette application n'est pas acceptée (clé apiKey). Collez le bloc « const firebaseConfig = {…} » copié depuis la console Firebase. Détail : "+c.trim().slice(0,220));return true};
function parseConfig(t){const o={};
  t=String(t||"").replace(/[\u201C\u201D\u201E\u00AB\u00BB]/g,'"').replace(/[\u2018\u2019]/g,"'"); /* guillemets « typographiques » (WhatsApp, Word…) */
  for(const k of ["apiKey","authDomain","projectId","storageBucket","messagingSenderId","appId"]){const m=String(t).match(new RegExp(k+"[\"']?\\s*:\\s*[\"']([^\"']+)[\"']"));if(m)o[k]=m[1]}
  return o.apiKey&&o.projectId?o:null}
$("cfg-go").onclick=()=>{const t=$("cfg-txt").value.trim();
  if(!t)return lerr("Le cadre est vide. Créez d'abord le projet Firebase (guide, étape 1), copiez le bloc « const firebaseConfig = {…} » puis collez-le ici (appui long > Coller).");
  const c=parseConfig(t);if(!c)return lerr("Configuration non reconnue : le bloc collé doit contenir apiKey et projectId. Copiez tout le bloc depuis la console Firebase.");store.set("recolte-firebase",c);location.reload()};

const FB=lireConfig();
let auth=null,fdb=null,demarre=false,enCreation=false; /* moi et annuaire : déclarés avec db (voir generer.py) */
const emuler=a=>{if(FB.emulateur&&!a.__emu){a.useEmulator("http://"+FB.emulateur+":9099",{disableWarnings:true});a.__emu=1}};
if(!FB){montrer("l-cfg");etat("Configuration Firebase manquante.")}
else{
  try{
    firebase.initializeApp(FB);auth=firebase.auth();fdb=firebase.firestore();
    emuler(auth);if(FB.emulateur)fdb.useEmulator(FB.emulateur,8080);
    fdb.enablePersistence({synchronizeTabs:true}).catch(()=>{}); /* données gardées sur le téléphone hors réseau */
    etat("Connexion…");
    auth.onAuthStateChanged(u=>{u?ouvrir(u):fermer()});
  }catch(e){montrer("l-form");lerr("Démarrage impossible : "+msgErr(e))}
}

async function fermer(){
  if(demarre){location.reload();return}
  montrer("l-form");
  try{const m=await fdb.doc("meta/init").get();if(!m.exists)montrer("l-init")}catch(e){}
}
$("l-go").onclick=async()=>{const i=propre($("l-id").value),p=$("l-pass").value;lerr("");
  if(!i||!p)return lerr("Entrez l'identifiant et le mot de passe.");
  const b=$("l-go");b.disabled=true;b.classList.add("loading");b.textContent="Connexion…";
  try{await auth.signInWithEmailAndPassword(idVersEmail(i),p)}
  catch(e){if(!cleRefusee(e))lerr(msgErr(e))}
  finally{b.disabled=false;b.classList.remove("loading");b.textContent="Se connecter"}};
$("l-id").addEventListener("keydown",e=>{if(e.key==="Enter")$("l-pass").focus()});
$("l-pass").addEventListener("keydown",e=>{if(e.key==="Enter")$("l-go").click()});

/* première utilisation : le premier compte créé est l'administrateur (les règles Firebase ne l'autorisent qu'une fois) */
$("a-go").onclick=async()=>{const i=propre($("a-id").value),nom=$("a-nom").value.trim().slice(0,60),p=$("a-pass").value;lerr("");
  if(!idValide(i))return lerr("Identifiant : 2 à 30 caractères (lettres minuscules, chiffres, point, tiret), sans espace.");
  if(!nom)return lerr("Entrez le nom complet.");
  if(p.length<6)return lerr("Mot de passe trop court (6 caractères minimum).");
  const bt=$("a-go");bt.disabled=true;bt.textContent="Création…";enCreation=true;
  try{const cr=await auth.createUserWithEmailAndPassword(idVersEmail(i),p),uid=cr.user.uid;
    const b=fdb.batch();
    b.set(fdb.doc("users/"+uid),{identifiant:i,nom,role:"admin",cree:Date.now(),par:uid});
    b.set(fdb.doc("meta/init"),{admin:uid,date:Date.now()});
    await b.commit();enCreation=false;ouvrir(cr.user)}
  catch(e){enCreation=false;if(!cleRefusee(e))lerr(msgErr(e));bt.disabled=false;bt.textContent="Créer le compte administrateur";if(auth.currentUser)auth.signOut()}};

async function ouvrir(u){
  if(enCreation)return;
  let p=null;
  try{const d=await fdb.doc("users/"+u.uid).get();p=d.exists?d.data():null}
  catch(e){if(e&&e.code==="permission-denied")p=null;else p=store.get("recolte-profil-"+u.uid,null)} /* hors réseau : dernier profil connu sur ce téléphone */
  if(!p||!ROLES[p.role]||p.role==="desactive"){
    lerr(p&&p.role==="desactive"?"Ce compte est désactivé. Voyez l'administrateur.":"Ce compte n'est pas autorisé.");montrer("l-form");await auth.signOut();return}
  store.set("recolte-profil-"+u.uid,p);
  moi={uid:u.uid,...p};meId=u.uid;
  canAdmin=p.role==="admin";canWrite=p.role==="admin"||p.role==="agent"||p.role==="chef";monRole=p.role;
  monPrc=AVEC_PRC(p.role)&&p.parcours?String(p.parcours):""; /* agent lié à un parcours : il ne saisit et ne voit que celui-ci */
  noms.set(meId,p.nom||p.identifiant||"");
  $("qui").textContent=`${p.nom||p.identifiant} · ${ROLES[p.role]}${monPrc?" · parcours "+monPrc:""}`;
  $("login").hidden=true;$("chargement").hidden=true;
  if(demarre)return;demarre=true;db=fdb;
  if(!canWrite)flash("Accès en lecture seule : vous pouvez consulter les résultats.","info");
  if(p.role==="chef")flash("Chef secteur : vous remplissez la page Information. Saisie et Transfert sont en lecture seule.","info");
  fdb.collection("users").onSnapshot(s=>{
      annuaire=s.docs.map(d=>({uid:d.id,...d.data()}));annuaire.forEach(x=>noms.set(x.uid,x.nom||x.identifiant||""));
      const m=annuaire.find(x=>x.uid===meId);if(m&&(m.role!==moi.role||String(m.parcours||"")!==String(moi.parcours||""))&&!s.metadata.hasPendingWrites){location.reload();return} /* rôle ou parcours changé par l'administrateur (confirmé par le serveur) */
      render();if(location.hash==="#compte")drawCompte()},
    err=>{if(err&&err.code==="permission-denied")location.reload()});
  db.doc("config/ferme").onSnapshot(s=>{
      /* base neuve : l'administrateur y enregistre automatiquement les paramètres de départ de la ferme (ferme.js) */
      if(!s.exists&&canAdmin&&!s.metadata.fromCache){fdb.doc("config/ferme").set(cleanCfg(DEFAUT)).then(()=>flash("Paramètres de la ferme chargés : calibres, parcours et parcelles. Modifiables dans Réglages.","ok")).catch(()=>{});return}
      /* base déjà remplie sans variétés : l'administrateur ajoute une fois celles de ferme.js aux parcours qui n'en ont pas */
      if(s.exists&&canAdmin&&!s.metadata.fromCache&&!s.metadata.hasPendingWrites){const c=cleanCfg(s.data()),F=window.RECOLTE_FERME;
        if(F&&F.surfaces&&!Object.keys(c.surfaces||{}).length){c.surfaces=F.surfaces;fdb.doc("config/ferme").set(c).then(()=>flash("Surfaces des parcelles ajoutées. Modifiables dans Réglages (import de la fiche parcelle).","ok")).catch(()=>{});return}
        if(F&&!c.parcours.some(p=>p.variete)){let k=0;c.parcours.forEach(p=>{const d=F.parcours.find(x=>x.code===p.code);if(d&&d.variete){p.variete=d.variete;k++}});
          if(k){fdb.doc("config/ferme").set(c).then(()=>flash(`Variétés ajoutées à ${k} parcours. Modifiables dans Réglages.`,"ok")).catch(()=>{})}}}
      if(s.exists){cfg=cleanCfg(s.data());store.set("recolte-cfg3",cfg);drawCrates();render();if(location.hash==="#parametres")drawParams()}},()=>{});
  db.collection("jours").onSnapshot(s=>{days=s.docs.map(d=>String(d.data().date||d.id));renderSel()},()=>{});
  subscribe(today());flush();route();
}

/* ---------- page Compte ---------- */
function drawCompte(){
  if(!moi)return;
  $("c-moi").innerHTML=`<b>${esc(moi.nom||"")}</b> · identifiant <b>${esc(moi.identifiant||"")}</b> · ${esc(ROLES[moi.role]||"")}${monPrc?` · parcours <b>${esc(monPrc)}</b>`:""}`;
  $("c-admin").hidden=!canAdmin;if(!canAdmin)return;
  const optP=v=>`<option value="">Tous les parcours</option>`+cfg.parcours.map(p=>`<option value="${esc(p.code)}"${p.code===v?" selected":""}>${esc(p.code)}${p.variete?" — "+esc(p.variete):""}</option>`).join("");
  {const v=$("u-prc").value;$("u-prc").innerHTML=optP(v)}
  const l=[...annuaire].sort((a,b)=>(a.role==="desactive")-(b.role==="desactive")||String(a.nom||"").localeCompare(String(b.nom||""),"fr"));
  $("u-list").innerHTML=l.map(x=>`<div class="urow"><div><b class="role-${esc(x.role)}">${esc(x.nom||"")}</b><small>identifiant : ${esc(x.identifiant||"")}${x.cree?" · créé le "+new Date(x.cree).toLocaleDateString("fr-FR"):""}${x.uid===meId?" · (vous)":""}</small></div>
    <select data-urole="${esc(x.uid)}" aria-label="Rôle de ${esc(x.nom||"")}" ${x.uid===meId?"disabled":""}>${Object.entries(ROLES).filter(([k])=>k!=="lecteur"||x.role==="lecteur").map(([k,v])=>`<option value="${k}" ${k===x.role?"selected":""}>${v}</option>`).join("")}</select>
    ${AVEC_PRC(x.role)?`<select data-uprc="${esc(x.uid)}" aria-label="Parcours de ${esc(x.nom||"")}">${optP(String(x.parcours||""))}</select>`:"<span></span>"}</div>`).join("")||`<p class="empty">Aucun compte.</p>`;
}
$("u-list").addEventListener("change",async e=>{
  const tp=e.target.closest("[data-uprc]");
  if(tp){const x=annuaire.find(a=>a.uid===tp.dataset.uprc);if(!x)return;
    try{await timeout(fdb.doc("users/"+x.uid).update({parcours:tp.value}),15000);flash(`${x.nom} : ${tp.value?"parcours "+tp.value:"tous les parcours"}.`,"ok")}
    catch(err){tp.value=String(x.parcours||"");flash(msgErr(err),"err")}
    return}
  const t=e.target.closest("[data-urole]");if(!t)return;const x=annuaire.find(a=>a.uid===t.dataset.urole);if(!x)return;
  if(t.value==="agent"&&!x.parcours){t.value=x.role;return flash("Agent de transfert : choisissez d'abord son parcours (passez-le en chef secteur, choisissez le parcours, puis agent de transfert).","err")}
  if(!await ask(`Passer ${x.nom} en « ${ROLES[t.value]} » ?`)){t.value=x.role;return}
  try{await timeout(fdb.doc("users/"+x.uid).update({role:t.value}),15000);flash(`${x.nom} : ${ROLES[t.value]}.`,"ok")}
  catch(err){t.value=x.role;flash(msgErr(err),"err")}});
$("u-add").onclick=async()=>{
  if(!canAdmin)return;
  const i=propre($("u-id").value),nom=$("u-nom").value.trim().slice(0,60),p=$("u-pass").value,role=$("u-role").value,parcours=AVEC_PRC(role)?$("u-prc").value:"";
  if(role==="agent"&&!parcours)return flash("Agent de transfert : choisissez son parcours (un seul parcours par agent).","err");
  if(!idValide(i))return flash("Identifiant : 2 à 30 caractères (lettres minuscules, chiffres, point, tiret), sans espace.","err");
  if(!nom)return flash("Entrez le nom complet.","err");
  if(p.length<6)return flash("Mot de passe trop court (6 caractères minimum).","err");
  if(annuaire.some(a=>a.identifiant===i))return flash("Cet identifiant existe déjà.","err");
  const bu=$("u-add");bu.disabled=true;
  try{
    /* une 2e connexion Firebase crée le compte sans déconnecter l'administrateur */
    const sec=firebase.apps.find(a=>a.name==="creation")||firebase.initializeApp(FB,"creation"),sa=sec.auth();emuler(sa);
    await sa.setPersistence(firebase.auth.Auth.Persistence.NONE);
    const cr=await sa.createUserWithEmailAndPassword(idVersEmail(i),p);
    await timeout(fdb.doc("users/"+cr.user.uid).set({identifiant:i,nom,role,parcours,cree:Date.now(),par:meId}),15000);
    await sa.signOut();
    $("u-id").value=$("u-nom").value=$("u-pass").value="";
    flash(`Compte créé pour ${nom} : identifiant « ${i} ». Donnez-lui son identifiant et son mot de passe.`,"ok")}
  catch(e){flash(msgErr(e),"err")}
  finally{bu.disabled=false}};
$("c-pass").onclick=async()=>{const o=$("c-old").value,a=$("c-new").value,b=$("c-new2").value;
  if(a.length<6)return flash("Nouveau mot de passe trop court (6 caractères minimum).","err");
  if(a!==b)return flash("Les deux nouveaux mots de passe ne sont pas identiques.","err");
  try{const u=auth.currentUser;await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email,o));await u.updatePassword(a);
    $("c-old").value=$("c-new").value=$("c-new2").value="";flash("Mot de passe changé.","ok")}
  catch(e){flash(msgErr(e),"err")}};
$("c-out").onclick=async()=>{
  if(outbox.length&&!await ask(`${outbox.length} saisie(s) pas encore envoyée(s) depuis ce téléphone. Se déconnecter quand même ? Elles partiront à la prochaine connexion.`))return;
  await auth.signOut()};
