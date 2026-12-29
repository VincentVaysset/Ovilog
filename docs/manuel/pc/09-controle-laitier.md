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
- Lait compté : une quantité supérieure à 0, avec un code 01 à 05, 08 ou sans code. Un 0 mL, un code seul, et les codes 06
  (malade), 07, 09, 10 et 11 (même avec du lait) n'entrent ni dans les moyennes calculées, ni dans les brebis contrôlées, ni dans
  la distribution ou les filtres. Le lait et le code restent affichés sur la fiche.
- Situation de traite : un contrôle avec du lait (06 compris, 11 non) = traite, quels que soient les autres codes. Sinon :
  07 (contrôle sauté) = traite ; 09 (tarie) et 10 (vide définitive) = pas traite, le contrôle fait foi ; un 10 suivi d'une mise
  bas de la même campagne ne compte plus. 06 ou 08 sans lait, 11 = pas traite, « Mise à la traite » reste possible. Un contrôle
  à 0 mL sans code ou un code 01 à 05 sans lait : « … : à vérifier » sur la fiche, la brebis n'est jamais classée toute seule.
- Import : Paramètres › Imports, carte « Contrôle laitier » (« Importer les fichiers SIEOL » ou « Importer un fichier Excel »).
  Le fichier résumé peut être importé seul. Si un résumé est déjà enregistré, ce qui lui manque est ajouté sans question et
  montré dans l'aperçu (« Résumés déjà enregistrés : informations ajoutées ») ; une valeur différente reste à trancher
  (« Garder l'actuel » ou « Remplacer »). Rien n'est enregistré avant « Confirmer l'import ».
- « À vérifier » : les lignes du fichier qu'Ovilog n'a pas su ranger. La pastille ambre "4 à vérifier" n'apparaît que s'il y en a, ici, à
  l'Accueil et dans Paramètres › Imports. Réglez-les quand vous avez le temps : touchez la bonne brebis, ou tapez son n° puis
  « Valider ». « Pas chez moi » retire la ligne. Lait mal écrit : retapez-le, puis « Enregistrer ». Si la brebis a déjà un autre
  lait pour ce contrôle, Ovilog demande : « Remplacer » ou « Garder Ovilog ». « Annuler » remet tout comme avant. Le même fichier importé deux fois ne
  crée pas de double, et une ligne reste dans sa campagne.
- Une combinaison impossible (01 à 05 sans lait ; 07, 09 ou 10 avec du lait) est importée telle quelle et signalée en ambre
  dans l'aperçu, à vérifier : rien n'est corrigé ni refusé.
