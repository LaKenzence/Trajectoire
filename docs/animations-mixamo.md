# Le footballeur 3D et ses animations

`img/3d/joueur.glb` contient le footballeur du jeu : un corps, cinq coiffures et des gants, sur un squelette Mixamo.

- **Le corps** est sculpté par le code (`tools/joueur.js`) : `node tools/joueur.js` relit le squelette et les mouvements du
  fichier, refait les formes et réécrit le fichier. Pour changer une proportion, une coiffure ou un maillot, c'est là.
- **Les couleurs et le visage** sont peints à l'affichage par `lookMat` dans `js/match/stade3d.js`.
- **Les mouvements** : 26 viennent de Mixamo (course, frappes, plongeons, tacle…). La course balle au pied, les
  célébrations, la déception et le saut de la tête sont écrits dans le code (`writeClips`, `js/match/stade3d.js`).

## Ajouter un mouvement Mixamo

1. Le télécharger sur [mixamo.com](https://www.mixamo.com) (compte Adobe) : **FBX Binary, Without Skin, 30 images/s**.
2. Lancer `node tools/mixamo.js` (port 5183), ouvrir la page et cliquer sur « Convertir ». La liste `CLIPS` de
   `tools/mixamo.html` donne le nom de chaque fichier attendu.
3. Remplacer `img/3d/joueur.glb` par le fichier produit, puis lancer `node tools/joueur.js` pour refaire le corps.
