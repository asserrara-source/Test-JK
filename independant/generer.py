#!/usr/bin/env python3
"""Produit la version indépendante (Firebase) de l'application à partir de web/index.html.

    python3 independant/generer.py

La version claude.ai (web/index.html) reste la source des écrans et des calculs.
Ce script remplace seulement ce qui dépend de claude.ai :
  - la base de données  -> Firebase Firestore
  - les comptes         -> Firebase Authentication (identifiant + mot de passe)
  - le téléchargement   -> fichier Excel enregistré sur le téléphone / le PC
et ajoute l'écran de connexion et la page « Compte » (gestion des utilisateurs).
"""
import pathlib, sys

ICI = pathlib.Path(__file__).resolve().parent
SRC = ICI.parent / "web" / "index.html"
OUT = ICI / "www" / "index.html"
s = SRC.read_text(encoding="utf-8")


def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit(f"Motif trouvé {n} fois au lieu de {count} :\n{old[:120]}")
    s = s.replace(old, new)


# ---------- scripts : bibliothèques locales (l'APK fonctionne sans CDN) ----------
rep('<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>',
    '<script src="lib/xlsx.full.min.js"></script>\n'
    '<script src="lib/firebase-app-compat.js"></script>\n'
    '<script src="lib/firebase-auth-compat.js"></script>\n'
    '<script src="lib/firebase-firestore-compat.js"></script>\n'
    '<script src="ferme.js"></script>\n'
    '<script src="config.js"></script>')

# ---------- paramètres de départ de la ferme (ferme.js) ----------
rep('  parcours:[{code:"P01",chef:"",agent:"",tracteur:"",equipes:[],parcelles:[]}]};',
    '  parcours:(window.RECOLTE_FERME&&window.RECOLTE_FERME.parcours)||[{code:"P01",chef:"",agent:"",tracteur:"",equipes:[],parcelles:[]}]};')

# ---------- styles ----------
rep('#qui:empty{display:none}', '''#qui:empty{display:none}
#login{position:fixed;inset:0;z-index:30;background:var(--bg);overflow:auto;padding:24px 14px}
#login .card{max-width:420px;margin:6vh auto 0}
#login h2{color:var(--leaf)}
#login .go{width:100%;margin-top:14px}
#login .err{color:var(--accent);font-weight:600;min-height:1.5em;margin:10px 0 0}
#login textarea{width:100%;min-height:150px;font:13px/1.4 ui-monospace,monospace;padding:8px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--ink);margin-top:4px}
.urow{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}
.urow b{display:block}.urow small{color:var(--mute)}
@media(max-width:600px){.urow{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
.role-admin{color:var(--leaf);font-weight:700}.role-desactive{color:var(--accent);text-decoration:line-through}''')

# ---------- titre ----------
rep('<title>Récolte – fichier de transfert</title>', '<title>Récolte – saisie des caisses</title>')

# ---------- navigation : page Compte ----------
rep('    <a href="#parametres" data-v="parametres">Paramètres</a>\n',
    '    <a href="#parametres" data-v="parametres">Paramètres</a>\n'
    '    <a href="#compte" data-v="compte">Compte</a>\n')

# ---------- écran de connexion + page Compte ----------
rep('</main>\n', '''<section id="v-compte" data-view hidden>
  <div class="card">
    <h2>Mon compte</h2>
    <p id="c-moi" style="font-size:17px"></p>
    <h3 style="margin-top:16px">Changer mon mot de passe</h3>
    <div class="g3">
      <label>Mot de passe actuel<input type="password" id="c-old" autocomplete="current-password"></label>
      <label>Nouveau mot de passe <small>(6 caractères minimum)</small><input type="password" id="c-new" autocomplete="new-password"></label>
      <label>Répéter le nouveau<input type="password" id="c-new2" autocomplete="new-password"></label>
    </div>
    <button class="btn" type="button" id="c-pass" style="margin-top:10px">Changer le mot de passe</button>
    <button class="btn" type="button" id="c-out" style="margin-top:10px">Se déconnecter</button>
  </div>
  <div class="card" id="c-admin" hidden>
    <h2>Utilisateurs</h2>
    <p class="note">Rôles : <b>administrateur</b> (tout, y compris Paramètres, Utilisateurs et « Rouvrir » un voyage) ·
      <b>agent de saisie</b> (Information, La base, Voyage terminé, Résultat) · <b>lecture seule</b> (Résultat).
      « Désactivé » bloque immédiatement l'accès. Mot de passe oublié : désactivez le compte et créez-en un nouveau.</p>
    <h3 style="margin-top:14px">Créer un compte</h3>
    <div class="g3">
      <label>Identifiant <small>(sans espace, ex. yousef)</small><input id="u-id" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
      <label>Nom complet<input id="u-nom" autocomplete="off"></label>
      <label>Mot de passe <small>(6 caractères minimum)</small><input id="u-pass" autocomplete="new-password"></label>
      <label>Rôle<select id="u-role"><option value="agent">Agent de saisie</option><option value="lecteur">Lecture seule</option><option value="admin">Administrateur</option></select></label>
    </div>
    <button class="go" type="button" id="u-add" style="margin-top:12px">Créer le compte</button>
    <h3 style="margin-top:20px">Comptes existants</h3>
    <div id="u-list"></div>
  </div>
</section>
</main>

<div id="login" hidden><div class="card">
  <h2>Récolte — connexion</h2>
  <div id="l-form">
    <label>Identifiant<input id="l-id" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
    <label style="margin-top:10px">Mot de passe<input type="password" id="l-pass" autocomplete="current-password"></label>
    <button class="go" type="button" id="l-go">Se connecter</button>
  </div>
  <div id="l-init" hidden>
    <p class="note">Première utilisation : créez le compte <b>administrateur</b>. Il pourra ensuite créer les comptes des agents.</p>
    <label>Identifiant administrateur<input id="a-id" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
    <label style="margin-top:10px">Nom complet<input id="a-nom" autocomplete="off"></label>
    <label style="margin-top:10px">Mot de passe <small>(6 caractères minimum)</small><input type="password" id="a-pass" autocomplete="new-password"></label>
    <button class="go" type="button" id="a-go">Créer le compte administrateur</button>
  </div>
  <div id="l-cfg" hidden>
    <p class="note">Première installation : collez ci-dessous la <b>configuration Firebase</b> de votre ferme (une seule fois par téléphone).<br>
      Elle s'obtient sur un ordinateur : console.firebase.google.com &gt; votre projet &gt; ⚙ Paramètres du projet &gt; Vos applications &gt; Web &gt;
      bloc <code>const firebaseConfig = {…}</code>. Voir le guide d'installation.</p>
    <textarea id="cfg-txt" spellcheck="false" placeholder="Appui long ici, puis « Coller » le bloc copié depuis la console Firebase"></textarea>
    <button class="go" type="button" id="cfg-go">Enregistrer la configuration</button>
  </div>
  <p class="err" id="l-err" role="alert"></p>
</div></div>
''')

# ---------- variables de session déclarées tôt (la page Compte peut s'afficher avant la connexion) ----------
rep('let db=null,dl=null,canWrite=true,canAdmin=false,usr=null,meId="";',
    'let db=null,dl=null,canWrite=false,canAdmin=false,usr=null,meId="",moi=null,annuaire=[];')

# ---------- noms des personnes : lus dans la collection users ----------
rep('''async function chargerNoms(ids){if(!usr||!usr.profiles)return;const m=[...new Set(ids)].filter(i=>i&&!noms.has(i));if(!m.length)return;
  try{const ps=await usr.profiles(m);m.forEach(i=>noms.set(i,(ps&&ps[i]&&ps[i].name)||""));render()}catch(_){}}''',
    '''function chargerNoms(){} /* les noms viennent de la collection users (voir plus bas) */''')

# ---------- messages qui parlaient de claude.ai ----------
rep('''catch(err){if(err&&err.code==="invalid_argument"){flash("Envoi refusé : vous n'avez pas le droit d'écrire. Demandez l'accès « Contributeur ».","err");canWrite=false}break}''',
    '''catch(err){if(err&&(err.code==="invalid_argument"||err.code==="permission-denied")){flash("Envoi refusé : votre compte n'a pas le droit d'écrire. Demandez à l'administrateur le rôle « agent de saisie ».","err");canWrite=false}break}''')
rep('''return fail("Accès en lecture seule : demandez au responsable l'accès « Contributeur ».","err");''',
    '''return fail("Accès en lecture seule : demandez à l'administrateur le rôle « agent de saisie ».","err");''')
rep('''"Lecture seule : seuls le propriétaire et les éditeurs de la page peuvent modifier les paramètres."''',
    '''"Lecture seule : seul l'administrateur peut modifier les paramètres."''')

# ---------- route : page Compte ----------
rep('''const ok=["information","base","resultat","indicateurs","parametres"].includes(v)''',
    '''const ok=["information","base","resultat","indicateurs","parametres","compte"].includes(v)''')
rep('''if(ok==="parametres")drawParams();''', '''if(ok==="parametres")drawParams();if(ok==="compte")drawCompte();''')

# ---------- démarrage : Firebase au lieu de claude.ai ----------
debut = s.index('(async()=>{\n  db=await claude.use("db");')
fin = s.index('})();\n', debut) + len('})();\n')
s = s[:debut] + (ICI / "demarrage.js").read_text(encoding="utf-8") + s[fin:]

if "claude." in s.replace('window.claude&&window.claude.use){const d=await window.claude.use("downloads")', ""):
    sys.exit("Il reste une référence à claude.ai dans la version indépendante.")
OUT.write_text(s, encoding="utf-8")
print("OK ->", OUT.relative_to(ICI.parent), f"({len(s)//1024} Ko)")

# ---------- version de démonstration (sans Firebase, données dans le navigateur) ----------
d = s
for lib in ("app", "auth", "firestore"):
    d = d.replace(f'<script src="lib/firebase-{lib}-compat.js"></script>\n', "")
d = d.replace('<script src="config.js"></script>', '<script src="demo-firebase.js"></script>')
d = d.replace("<title>Récolte – saisie des caisses</title>", "<title>Récolte – DÉMONSTRATION</title>")
if "firebase-app-compat" in d or "demo-firebase.js" not in d:
    sys.exit("Version de démonstration : remplacement des scripts impossible.")
DEMO = ICI / "demo" / "index.html"
DEMO.write_text(d, encoding="utf-8")
print("OK ->", DEMO.relative_to(ICI.parent), "(démonstration : à servir avec lib/xlsx.full.min.js et ferme.js de www/)")
