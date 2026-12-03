# Saisie des caisses de récolte – point par point

Application web (téléphone ou PC) pour la saisie des caisses récoltées par les
5 équipes, à chaque point de ramassage, par calibre (Petit / Moyen / Gros).
Toutes les saisies sont enregistrées dans un fichier Excel.

## Fonctionnement

1. **Agent de ramassage** – page `Saisie` (sur téléphone) :
   - choisit la date, la tournée, le voyage, l'équipe et le point ;
   - saisit le nombre de caisses par calibre (boutons + / −) ;
   - enregistre → l'application passe automatiquement au point suivant.
   - En bas de page : récapitulatif du voyage en cours (avec suppression en cas d'erreur).
2. **Responsable** – page `Tableau de bord` :
   - totaux par calibre ;
   - quantités par tournée, par voyage, par équipe, par tournée et équipe ;
   - détail de toutes les saisies ; filtre par date ;
   - bouton de téléchargement du fichier Excel.

## Fichier Excel (`data/recolte.xlsx`)

Mis à jour à chaque saisie (copie de sécurité `recolte.xlsx.bak`). Feuilles :
`Saisies` (données brutes), `Par date`, `Par tournée`, `Par voyage`,
`Par équipe`, `Par point`.

## Installation et lancement

```bash
pip install -r requirements.txt
python app.py
```

Ouvrir `http://<adresse-ip-du-PC>:5000` depuis les téléphones connectés au même
réseau Wi-Fi (ou `http://localhost:5000` sur le PC).

## Paramètres (variables d'environnement)

| Variable        | Défaut               | Rôle                                 |
|-----------------|----------------------|--------------------------------------|
| `NB_EQUIPES`    | 5                    | Nombre d'équipes                     |
| `NB_POINTS_MAX` | 10                   | Nombre de points affichés par défaut |
| `RECOLTE_EXCEL` | `data/recolte.xlsx`  | Chemin du fichier Excel              |
| `PORT`          | 5000                 | Port du serveur                      |
| `SECRET_KEY`    | –                    | Clé de session Flask (à changer)     |

> Ne pas garder le fichier Excel ouvert dans Excel pendant les saisies :
> le télécharger via le bouton « Excel » pour le consulter.

## Version site web (sans serveur)

`web/index.html` est la même application sous forme de page web hébergée sur
claude.ai : les saisies sont stockées dans une base partagée en direct entre
l'agent et le responsable, et l'export Excel est généré dans le navigateur
(onglet « Tableau de bord » → « Excel — ce jour » / « Excel — toutes les dates »).
