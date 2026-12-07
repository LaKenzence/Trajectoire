# Visages à générer

Format : WebP ou image carrée (je la recadre et la convertis), visage centré en buste (épaules visibles), fond sombre uni violet-bleu nuit (même ambiance que les portraits de img/perso/).
Dépose les fichiers ici avec exactement ces noms : le jeu les prend tout seul. Tant qu'un fichier manque, c'est le footballeur 3D qui s'affiche à sa place.

Base commune à ajouter à chaque prompt :
> photo portrait réaliste, buste de face, éclairage studio doux avec contre-jour violet, fond uni bleu nuit, regard caméra, 1:1

## Ton joueur (choix dans l'éditeur) — 5 images

L'ordre compte : le teint et les cheveux de chaque visage habillent aussi le joueur 3D des mini-jeux.

| Fichier | Prompt |
|---|---|
| joueur-1.webp | jeune footballeur de 17 ans, peau claire, cheveux bruns courts, maillot de foot violet |
| joueur-2.webp | jeune footballeur de 17 ans, peau mate, cheveux noirs bouclés, maillot de foot violet |
| joueur-3.webp | jeune footballeur de 17 ans, peau noire, crâne rasé, maillot de foot violet |
| joueur-4.webp | jeune footballeur de 17 ans, métis, cheveux bouclés noirs, maillot de foot violet |
| joueur-5.webp | jeune footballeur de 17 ans, peau très claire, cheveux blonds courts, maillot de foot violet |

## Personnages (chacun garde toujours la même photo, tirée de son nom)

| Fichiers | Qui | Prompt |
|---|---|---|
| coach-1.webp … coach-4.webp | les entraîneurs | entraîneur de foot de 45 à 60 ans, survêtement ou doudoune de club, air sérieux (varier : âge, teint, barbe, calvitie) |
| agent-1.webp … agent-3.webp | les agents | agent de joueurs de 35 à 55 ans, costume, chemise ouverte, sourire commercial (varier le style) |
| dirigeant-1.webp … dirigeant-4.webp | présidents et directeurs sportifs | dirigeant de club de 50 à 65 ans, costume sombre et cravate, air autoritaire (varier) |
| coequipier-1.webp … coequipier-10.webp | coéquipiers, rival, ton pote, joueurs nommés | footballeur de 18 à 33 ans en maillot d'entraînement (varier fortement : teint, coiffure, barbe, tatouage) |
| fan-1.webp … fan-8.webp | supporters et comptes du fil du téléphone | photo de profil de réseau social, supporter de 16 à 50 ans, tenue de tous les jours, écharpe de club pour certains (varier) |

Tu peux en faire plus ou moins : dis-le-moi et j'ajuste les nombres (NPC_FACES dans js/ecrans/avatar.js).
