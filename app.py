"""
Application de saisie des caisses récoltées, point de ramassage par point.

- /saisie   : interface de l'agent de ramassage (mobile)
- /         : tableau de bord du responsable (quantités par calibre,
              par voyage, par tournée, par équipe)
- /export   : téléchargement du fichier Excel

Toutes les saisies sont enregistrées dans un fichier Excel (data/recolte.xlsx).
Les feuilles de synthèse du fichier sont régénérées à chaque enregistrement.
"""

import os
import shutil
import threading
from collections import OrderedDict, defaultdict
from datetime import date, datetime

from flask import (Flask, flash, redirect, render_template, request,
                   send_file, url_for)
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

# --------------------------------------------------------------------------
# Configuration (modifiable par variables d'environnement)
# --------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
EXCEL_PATH = os.environ.get("RECOLTE_EXCEL",
                            os.path.join(BASE_DIR, "data", "recolte.xlsx"))
NB_EQUIPES = int(os.environ.get("NB_EQUIPES", 5))
NB_POINTS_MAX = int(os.environ.get("NB_POINTS_MAX", 10))
CALIBRES = ["Petit", "Moyen", "Gros"]

COLONNES = ["ID", "Date", "Heure", "Tournée", "Voyage", "Équipe", "Point",
            "Agent"] + CALIBRES + ["Total", "Observation"]

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "changer-cette-cle")
_verrou = threading.Lock()


# --------------------------------------------------------------------------
# Stockage Excel
# --------------------------------------------------------------------------
def lire_saisies():
    """Retourne la liste des saisies (dicts) lues depuis la feuille 'Saisies'."""
    if not os.path.exists(EXCEL_PATH):
        return []
    wb = load_workbook(EXCEL_PATH, read_only=True)
    if "Saisies" not in wb.sheetnames:
        return []
    ws = wb["Saisies"]
    lignes = list(ws.iter_rows(values_only=True))
    wb.close()
    if not lignes:
        return []
    entete = list(lignes[0])
    saisies = []
    for ligne in lignes[1:]:
        if ligne is None or ligne[0] is None:
            continue
        s = dict(zip(entete, ligne))
        for c in CALIBRES + ["Total", "ID", "Tournée", "Voyage", "Équipe",
                             "Point"]:
            s[c] = int(s.get(c) or 0)
        if isinstance(s.get("Date"), datetime):
            s["Date"] = s["Date"].date()
        if isinstance(s.get("Date"), str):
            s["Date"] = date.fromisoformat(s["Date"])
        s["Agent"] = s.get("Agent") or ""
        s["Observation"] = s.get("Observation") or ""
        s["Heure"] = str(s.get("Heure") or "")
        saisies.append(s)
    return saisies


def agreger(saisies, cle):
    """Somme des caisses par calibre, groupées selon la fonction `cle`."""
    res = OrderedDict()
    for s in sorted(saisies, key=cle):
        k = cle(s)
        if k not in res:
            res[k] = {c: 0 for c in CALIBRES}
            res[k]["Total"] = 0
            res[k]["Nb points"] = 0
        for c in CALIBRES:
            res[k][c] += s[c]
        res[k]["Total"] += s["Total"]
        res[k]["Nb points"] += 1
    return res


def totaux(saisies):
    t = {c: sum(s[c] for s in saisies) for c in CALIBRES}
    t["Total"] = sum(s["Total"] for s in saisies)
    return t


ENTETE_FILL = PatternFill("solid", fgColor="2E7D32")
ENTETE_FONT = Font(bold=True, color="FFFFFF")
TOTAL_FONT = Font(bold=True)
TOTAL_FILL = PatternFill("solid", fgColor="E8F5E9")
BORDURE = Border(*(Side(style="thin", color="BDBDBD"),) * 4)


def _ecrire_tableau(ws, entete, lignes, ligne_total=None):
    ws.append(entete)
    for row in lignes:
        ws.append(row)
    if ligne_total:
        ws.append(ligne_total)
    for cell in ws[1]:
        cell.fill = ENTETE_FILL
        cell.font = ENTETE_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
    if ligne_total:
        for cell in ws[ws.max_row]:
            cell.font = TOTAL_FONT
            cell.fill = TOTAL_FILL
    for row in ws.iter_rows():
        for cell in row:
            cell.border = BORDURE
    for i, titre in enumerate(entete, start=1):
        largeur = max([len(str(titre))] +
                      [len(str(r[i - 1])) for r in lignes if r[i - 1] is not None])
        ws.column_dimensions[get_column_letter(i)].width = min(largeur + 4, 40)
    ws.freeze_panes = "A2"


def ecrire_classeur(saisies, chemin):
    """Écrit le classeur complet : saisies brutes + feuilles de synthèse."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Saisies"
    lignes = []
    for s in sorted(saisies, key=lambda x: x["ID"]):
        lignes.append([s["ID"], s["Date"], s["Heure"], s["Tournée"],
                       s["Voyage"], s["Équipe"], s["Point"], s["Agent"]] +
                      [s[c] for c in CALIBRES] + [s["Total"], s["Observation"]])
    _ecrire_tableau(ws, COLONNES, lignes)
    for row in ws.iter_rows(min_row=2, min_col=2, max_col=2):
        for cell in row:
            cell.number_format = "DD/MM/YYYY"

    t = totaux(saisies)
    total_row = lambda n: ["TOTAL"] + [""] * (n - 1) + [t[c] for c in CALIBRES] + [t["Total"]]

    synth = [
        ("Par date", ["Date"], lambda s: (s["Date"],)),
        ("Par tournée", ["Date", "Tournée"],
         lambda s: (s["Date"], s["Tournée"])),
        ("Par voyage", ["Date", "Tournée", "Voyage"],
         lambda s: (s["Date"], s["Tournée"], s["Voyage"])),
        ("Par équipe", ["Date", "Tournée", "Équipe"],
         lambda s: (s["Date"], s["Tournée"], s["Équipe"])),
        ("Par point", ["Date", "Tournée", "Voyage", "Équipe", "Point"],
         lambda s: (s["Date"], s["Tournée"], s["Voyage"], s["Équipe"],
                    s["Point"])),
    ]
    for titre, cles, fn in synth:
        ws = wb.create_sheet(titre)
        agg = agreger(saisies, fn)
        rows = [list(k) + [v[c] for c in CALIBRES] + [v["Total"]]
                for k, v in agg.items()]
        _ecrire_tableau(ws, cles + CALIBRES + ["Total"], rows,
                        total_row(len(cles)) if rows else None)
        for row in ws.iter_rows(min_row=2, min_col=1, max_col=1):
            for cell in row:
                if isinstance(cell.value, date):
                    cell.number_format = "DD/MM/YYYY"

    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    tmp = chemin + ".tmp"
    wb.save(tmp)
    os.replace(tmp, chemin)


def _sauvegarde_securite():
    """Copie de sécurité du fichier avant modification."""
    if os.path.exists(EXCEL_PATH):
        shutil.copy2(EXCEL_PATH, EXCEL_PATH + ".bak")


# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------
def _int(nom, defaut=0, mini=0):
    try:
        v = int(request.values.get(nom, defaut))
    except (TypeError, ValueError):
        v = defaut
    return max(v, mini)


@app.route("/saisie", methods=["GET", "POST"])
def saisie():
    if request.method == "POST":
        quantites = {c: _int(c.lower()) for c in CALIBRES}
        if sum(quantites.values()) == 0:
            flash("Aucune caisse saisie : entrez au moins une quantité.",
                  "erreur")
            return redirect(url_for("saisie", **request.form))
        try:
            jour = date.fromisoformat(request.form.get("date", ""))
        except ValueError:
            jour = date.today()
        tournee = _int("tournee", 1, 1)
        voyage = _int("voyage", 1, 1)
        equipe = min(_int("equipe", 1, 1), NB_EQUIPES)
        point = _int("point", 1, 1)
        agent = request.form.get("agent", "").strip()
        obs = request.form.get("observation", "").strip()

        with _verrou:
            saisies = lire_saisies()
            nouvel_id = max([s["ID"] for s in saisies], default=0) + 1
            s = {"ID": nouvel_id, "Date": jour,
                 "Heure": datetime.now().strftime("%H:%M"),
                 "Tournée": tournee, "Voyage": voyage, "Équipe": equipe,
                 "Point": point, "Agent": agent, "Observation": obs,
                 **quantites, "Total": sum(quantites.values())}
            saisies.append(s)
            _sauvegarde_securite()
            ecrire_classeur(saisies, EXCEL_PATH)

        flash(f"Enregistré : Équipe {equipe} – Point {point} – "
              f"{s['Total']} caisses "
              f"(P {quantites['Petit']} / M {quantites['Moyen']} / "
              f"G {quantites['Gros']})", "ok")
        # Passage automatique au point suivant
        return redirect(url_for("saisie", date=jour.isoformat(),
                                tournee=tournee, voyage=voyage, equipe=equipe,
                                point=point + 1, agent=agent))

    saisies = lire_saisies()
    ctx = {
        "date": request.args.get("date", date.today().isoformat()),
        "tournee": _int("tournee", 1, 1),
        "voyage": _int("voyage", 1, 1),
        "equipe": min(_int("equipe", 1, 1), NB_EQUIPES),
        "point": _int("point", 1, 1),
        "agent": request.args.get("agent", ""),
    }
    try:
        jour = date.fromisoformat(ctx["date"])
    except ValueError:
        jour = date.today()
        ctx["date"] = jour.isoformat()
    # Saisies du voyage en cours, pour contrôle par l'agent
    en_cours = [s for s in saisies if s["Date"] == jour
                and s["Tournée"] == ctx["tournee"]
                and s["Voyage"] == ctx["voyage"]]
    return render_template("saisie.html", nb_equipes=NB_EQUIPES,
                           nb_points=NB_POINTS_MAX, calibres=CALIBRES,
                           en_cours=sorted(en_cours, key=lambda s: s["ID"],
                                           reverse=True),
                           total_voyage=totaux(en_cours), **ctx)


@app.route("/")
def tableau_de_bord():
    saisies = lire_saisies()
    dates = sorted({s["Date"] for s in saisies}, reverse=True)
    choix = request.args.get("date")
    if choix == "tout":
        jour = None
    elif choix:
        try:
            jour = date.fromisoformat(choix)
        except ValueError:
            jour = dates[0] if dates else None
    else:
        jour = dates[0] if dates else date.today()
    filtre = [s for s in saisies if jour is None or s["Date"] == jour]

    return render_template(
        "dashboard.html",
        calibres=CALIBRES,
        dates=dates,
        jour=jour,
        total=totaux(filtre),
        par_tournee=agreger(filtre, lambda s: (s["Date"], s["Tournée"])),
        par_voyage=agreger(filtre, lambda s: (s["Date"], s["Tournée"],
                                              s["Voyage"])),
        par_equipe=agreger(filtre, lambda s: (s["Équipe"],)),
        par_tournee_equipe=agreger(filtre, lambda s: (s["Date"], s["Tournée"],
                                                      s["Équipe"])),
        saisies=sorted(filtre, key=lambda s: s["ID"], reverse=True),
    )


@app.route("/supprimer/<int:sid>", methods=["POST"])
def supprimer(sid):
    with _verrou:
        saisies = lire_saisies()
        restantes = [s for s in saisies if s["ID"] != sid]
        if len(restantes) != len(saisies):
            _sauvegarde_securite()
            ecrire_classeur(restantes, EXCEL_PATH)
            flash(f"Saisie n°{sid} supprimée.", "ok")
    return redirect(request.referrer or url_for("tableau_de_bord"))


@app.route("/export")
def export():
    with _verrou:
        if not os.path.exists(EXCEL_PATH):
            ecrire_classeur([], EXCEL_PATH)
    nom = f"recolte_{date.today().isoformat()}.xlsx"
    return send_file(EXCEL_PATH, as_attachment=True, download_name=nom)


@app.template_filter("fdate")
def fdate(d):
    return d.strftime("%d/%m/%Y") if isinstance(d, date) else str(d)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    # host 0.0.0.0 : accessible depuis les téléphones sur le même réseau
    app.run(host="0.0.0.0", port=port, debug=False)
