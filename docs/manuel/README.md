# Manuel Ovilog (source des manuels mobile et PC et des fiches pratiques)

Ce dossier est la source UNIQUE de la documentation des éleveurs. Il suit l'application : tout changement visible de l'appli met à jour,
dans le même commit, la page et les fiches concernées (règle de `CLAUDE.md`, contrôle `test_manuel_libelles`).

## Organisation

- `mobile/` : manuel Ovilog mobile, un fichier par rubrique du menu (`00-demarrer.md`, puis l'ordre du menu, `99-aide.md`).
- `pc/` : manuel Ovilog PC, même découpage.
- `fiches/` : fiches pratiques, un pas à pas par fichier (le modèle visuel sera fourni par le propriétaire).

## Règles d'écriture

- Langage d'éleveur, vouvoiement, aucun jargon technique (jamais « EID » : « n° officiel », « n° électronique (puce) »).
- Entre « », SEULEMENT un libellé exact de l'appli (bouton, titre, onglet, message). Une partie variable s'écrit « … »
  (ex. « Démarrer la campagne … »). Un autre texte cité s'écrit entre guillemets droits "…".
- Chaque page de rubrique commence par `# <nom exact de la ligne du menu>`, puis une ligne `Où : Mobile`, `Où : PC` ou `Où : Mobile et PC`.
- Aucune date de campagne écrite en dur : les dates dépendent du réglage de chaque élevage (Paramètres › Campagne).
  Seule la Déclaration annuelle parle du 1er janvier (année civile, règle officielle).
- Rien de ce qui est réservé à l'administrateur (Administration, verrou de version, versions de test, Messages reçus), rien du chantier
  « Notification EDE » tant que son interrupteur est désactivé chez les éleveurs (menu Réglementaire, documents de circulation, fiches
  partenaires), rien du Bilan économique.

## Fiches pratiques au gabarit (une page A4)

- Une fiche au gabarit commence par `# Titre`, puis les en-têtes `Où :`, `Numéro :` (deux chiffres, unique), `Rubrique :`
  (mot du bandeau vert), `Résumé :`, `Durée :`, `Fréquence :`, `Appareil :`.
- Puis, dans cet ordre, les sept sections `## Il vous faut`, `## Avant de lancer, on coche`, `## La recette, pas à pas` (6 étapes
  au plus, numérotées « 1. »), `## Ce qui change`, `## Ce qui reste`, `## Les pièges`, `## C'est réussi quand…` ; seul `**gras**`
  est mis en forme.
- Rendu : `node tools/fiches/generer_fiches.mjs <dossier de sortie>` (HTML et PDF A4 au modèle validé, police Roboto de l'appli,
  sans réseau ; `OVILOG_VERSION=1.0.N` ajoute le n° de version au pied). Contrôle : `test_fiches_gabarit` (une page, sections, étapes).
