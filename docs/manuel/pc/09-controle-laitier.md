# Contrôle laitier

Où : PC

- Tableau triable : N° de travail, Date de mise bas, C1 à Cn (jusqu'au dernier contrôle importé, 8 au plus). La colonne du n° reste
  visible quand les contrôles défilent.
- Distribution du dernier contrôle (ou du contrôle filtré) en tranches de 500 mL : moins de 500, 500 à 1000, 1000 à 1500,
  1500 à 2000, 2000 à 2500. Une valeur pile sur une limite va dans la tranche du dessus.
- Suivi CLS avec cellules importées : colonne « Cellules » et filtre au-dessus d'un seuil.
- Carte « Moyenne par contrôle · à la traite » : avec le résumé SIEOL du contrôle, moyenne et nombre de brebis viennent de lui
  (« SIEOL · … brebis ») ; sans résumé, calculées sur toutes les brebis contrôlées ce jour-là, même sorties depuis
  (« calculé sur … brebis »). Les exports reprennent ces moyennes (tuiles du PDF, feuille « Moyennes troupeau » de l'Excel).
- Du lait = une quantité supérieure à 0 : un contrôle à 0 mL ou un code seul n'entre ni dans les moyennes calculées, ni dans les
  brebis contrôlées, ni dans la distribution ou les filtres. Le « 0 » et son code restent affichés sur la fiche.
- Situation de traite d'une brebis sans aucun contrôle avec du lait dans la campagne : code 07 (contrôle sauté) = traite ;
  06 (malade), 08 (mammite) ou 09 (tarie) = pas traite. Un seul contrôle avec du lait = traite, quels que soient les autres codes.
  « Mise à la traite » reste possible avec un 06 ou un 08 ; avec un 09, le contrôle fait foi. Un contrôle à 0 mL sans code :
  « Contrôle à 0 mL sans code : à vérifier » sur la fiche, la brebis n'est jamais classée toute seule.
- Import : Paramètres › Imports, carte « Contrôle laitier » (« Importer les fichiers SIEOL » ou « Importer un fichier Excel »).
  Le fichier résumé peut être importé seul. Si un résumé est déjà enregistré, ce qui lui manque est ajouté sans question et
  montré dans l'aperçu (« Résumés déjà enregistrés : informations ajoutées ») ; une valeur différente reste à trancher
  (« Garder l'actuel » ou « Remplacer »). Rien n'est enregistré avant « Confirmer l'import ».
