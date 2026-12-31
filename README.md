# Trajectoire

Jeu de carrière de footballeur, de 16 ans à la retraite : un centre de formation où tout commence (un seul contrat pro pour deux), choix, matchs clés joués en direct, penalties et coups francs jouables, dribbles, tacles et passes au bon moment, conférences de presse, téléphone et réseaux sociaux, vestiaire, calendrier, tournois internationaux, vie perso (agent, famille, placements), rival, talents, défis de départ, dynasties et vies d'après-carrière jouables.

Version publiée : https://claude.ai/artifact/7Hpbg6m2A94JtGXD5aPxne (avec les classements partagés)

Version installable sur téléphone : https://lakenzence.github.io/Trajectoire/ (une fois GitHub Pages activé, voir plus bas)

## Lancer en local

```bash
npm start
```

Puis ouvrir http://localhost:5182. Le serveur entoure `trajectoire.html` du même squelette HTML que la page publiée. Aucune installation n'est nécessaire pour jouer : le jeu n'a pas d'étape de build.

## Vérifier avant de publier

```bash
npm install        # une seule fois : installe TypeScript (vérification seulement, rien n'est compilé)
npm run check      # vérification de types de tous les scripts : noms inconnus, fautes de frappe, mauvais arguments
npm test           # carrières complètes jouées par un bot : plantages, « undefined »/« NaN » à l'écran, jauges hors bornes
npm run equilibrage  # rapport chiffré sur 200 carrières, poste par poste (niveau, trophées, Ballons d'Étoile, répétitions…)
npm run equilibrage:rapide  # 30 carrières, pour un coup d'œil après un changement
node tools/i18n.js rapport          # part du texte traduite en anglais, fichier par fichier
node tools/i18n.js extraire js/ecrans/coequipiers.js   # les textes de ce fichier encore sans traduction
node tools/i18n.js manques 6        # 6 carrières jouées en anglais : textes affichés restés en français
```

Les carrières d'une série s'enchaînent comme chez un même joueur (Panthéon et carnet gardés) : la ligne « Déjà vus à la carrière d'avant » mesure la part des événements d'une carrière déjà sortis à la précédente.

`npm run equilibrage -- 400 5001` simule 400 carrières à partir de la graine 5001. `npm run equilibrage -- 200 1 --graines 3` réunit trois séries de graines différentes : un écart qui tient sur plusieurs graines n'est pas du bruit. Les tests et le rapport sont reproductibles : un problème signalé avec sa graine se rejoue à l'identique.

## Langues

Le jeu est écrit en français, la langue de référence ; l'anglais se choisit dans Options (la langue du navigateur est prise au premier lancement). Les écrans continuent d'écrire en français : `js/noyau/langue.js` traduit chaque texte affiché avant qu'il soit peint, grâce aux dictionnaires `js/langues/en.js` (interface), `js/langues/en-recit.js` (récits) et `js/langues/en-suites.js` (divisions, liste, rachat du club), où la clé est le texte français. Ce qui manque reste en français.

- Clé à trous : `"Saison {n:0}"` (un nombre), `"Signer {au:0}"` (un nom précédé de son article français, « au Racing », « à l'Olympique » : la traduction ne garde que le nom), `{du:0}`, `{de:0}`, `{le:0}`, `{Le:0}`, `{en:0}`, ou `{0}` pour n'importe quel texte, traduit à son tour s'il est connu.
- Les morceaux séparés par « · » et les phrases d'un paragraphe se traduisent aussi un par un ; un paragraphe n'est traduit que si toutes ses phrases le sont.
- Dans le code, `t("Texte {0}", [x])` sert là où rien ne s'affiche dans la page.
- Ajouter une langue : une ligne dans `LANGUES` (`js/noyau/langue.js`), un fichier `js/langues/es.js` chargé dans `trajectoire.html` avec des `dico("es", {…})`, puis `node tools/i18n.js rapport es`.

## Organisation

| Fichier | Contenu |
| --- | --- |
| `trajectoire.html` | La page : titre, polices, chargement des styles et des scripts dans l'ordre |
| `css/style.css` | La structure des écrans et des mini-jeux |
| `css/theme.css` | L'apparence : nuit bleu-violet, boutons violets, or pour la gloire, photos et animations (chargé après `style.css`) |
| `img/` | Photos des scènes et de l'accueil (Pexels, licence libre, sans club ni joueur réel) |
| `anim/` | Animations Lottie : trophée, confettis, étoile (LottieFiles, Lottie Simple License) ; lottie-web est chargé depuis cdnjs à la première animation |
| **`js/noyau/`** | |
| `langue.js` | Langues (chargé en premier) : `t(texte, params)`, langue gardée dans `trajectoire_langue` ou devinée du navigateur, traduction au vol de tout ce qui s'affiche (écrans, fenêtres, canvas des mini-jeux). Le texte français sert de clé ; voir « Langues » plus bas |
| `donnees.js` | Postes, profils, pays et clubs fictifs, utilitaires, sauvegardes par emplacement |
| `clubs-d2.js` | Les clubs fictifs de deuxième division, dix par pays (chargé juste après `donnees.js`) |
| `mp4.js` | Fabrique un fichier MP4 dans le navigateur : compression par WebCodecs, image par image (donc fluide même sur un téléphone lent), et assemblage du fichier. Sans WebCodecs, `clip.js` se replie sur MediaRecorder |
| `demarrage.js` | Raccourcis clavier et lancement du jeu (toujours chargé en dernier) |
| **`js/contenu/`** | Ce qui raconte la carrière : à enrichir sans toucher aux écrans |
| `evenements.js` | Événements de carrière, talents, objectifs, relations du vestiaire |
| `chaines.js` | Histoires en plusieurs épisodes sur plusieurs saisons, variantes de texte des événements fréquents |
| `vie-perso.js` | Agents, couple et enfants, été, logement, placements, écran « Ma vie » et leurs événements |
| `foot-reel.js` | Histoires inspirées du football réel (clause libératoire, salaires impayés, ultras, remontada, gardien buteur…), avec leur catégorie, les rares et leurs pistes |
| `departs.js` | Points de départ (club de ta région, exil précoce, formé dans un géant, joueur tardif, fils de légende, vieux lion) et défis Exilé et Prodige, débloqués par le Panthéon (`lock`) |
| `histoires-ciblees.js` | Histoires selon le pays, le niveau du club, la sélection et la fin de carrière ; retours dans les anciens clubs ; légendes des carrières passées ; suites qui reviennent des années plus tard |
| `dilemmes.js` | Dilemmes de la carrière vivante : souvenirs qui citent un choix fait des saisons plus tôt, course au titre (jouer blessé, crise, maintien), style du coach, vrais choix où tout coûte |
| `defis.js` | Défis de départ (Parti de rien, Un club une vie, Corps de verre, Sans filet) |
| **`js/ecrans/`** | |
| `lieux.js` | Les lieux : la photo de chaque histoire (`LIEUX`, sinon celle de sa catégorie) et le son de l'endroit (`DECORS` : pluie, nuit, vestiaire, hôpital, bureau, presse, stade…), synthétisé, qui suit la photo à l'écran (`decorSync`) et se tait pendant les matchs. Pour situer une nouvelle histoire : ajouter son identifiant à un lieu |
| `progres.js` | Le potentiel se gagne : le bilan du centre, les choix (jugés face aux autres réponses possibles) et les gestes réussis en match remplissent l'élan de la saison (`p.elan`), qui déplace le potentiel jusqu'à 28 ans, puis freine ou accélère le déclin |
| `interface.js` | Création du joueur, rendu, écrans en onglets (`tabsHtml`), fenêtres accessibles, sons, écussons, conseils, taille du texte |
| `saison.js` | Simulation de la saison, calendrier match par match, journal, distinctions, Ballon d'Étoile, saison rapide |
| `vivant.js` | La carrière vivante : classement qui avance à chaque moment de la saison et match clé à enjeu, qualités et axe de travail, entraîneurs à style, réputation construite par les choix (`p.persona`, `p.memo`), rêve de carrière et note finale, récap de saison en cartes |
| `competitions.js` | Classement complet, buteurs et passeurs du championnat, Coupe des Champions (qualification, tirage au sort animé, parcours) et cérémonie du Ballon d'Étoile |
| `mercato.js` | Intersaison : offres, négociation en direct (patience du directeur sportif), enchères, talents |
| `fin-de-carriere.js` | Après-carrière jouable (télé, dirigeant, académie, agent), bilan final, entraîneur, Héritage |
| `pantheon.js` | Panthéon, succès, défi du jour, records partagés, carte en image, stats |
| `carnet.js` | Carnet des histoires : mémoire des événements vécus d'une carrière à l'autre (`trajectoire_vus`), tirage qui favorise l'inédit, écran du carnet et carte « nouvelles histoires » du bilan |
| `monde.js` | Réputation dans chaque club (`clubRep`) et offre de retour aux sources, clubs qui montent et chutent (`p.world`), légendes du Panthéon qui reviennent, titre de carrière, unes de journal |
| `centre.js` | Le centre de formation, début de chaque nouvelle carrière : match d'essai, trois saisons de 16 à 18 ans pour un seul contrat pro, trois personnages qui se souviennent de tes choix (Vasseur, Sacha, le proche), six fins et le film de ces trois ans. `cfToCareer()` enchaîne sur la carrière (Sacha devient le rival, état gardé dans `p.cf`) et `CF_EVENTS` fait revenir ces personnages ensuite. « Créer mon joueur en détail » ouvre la création classique |
| `centre-suite.js` | La suite du centre : l'arc de Sacha entre les saisons pro 4 et 8 (jusqu'au penalty de la 88e minute rejoué à l'envers), les suites des choix du centre (genou, Valmont, vidéo, porte du vestiaire) et l'épilogue après la retraite, où c'est toi qui tiens le carnet |
| `releve.js` | La relève : après l'épilogue, la carrière suivante est celle du gamin du carnet, et l'ancien joueur dirige le centre. L'essai suit l'épilogue, les gens du centre changent de nom à l'affichage (`relNoms`), et trois scènes de carrière lui répondent |
| `chapitres.js` | Les trois chapitres de la carrière après le centre : la percée (titulaire avant 23 ans), le sommet (un grand titre avant 30 ans), la dernière danse (choisir comment tu pars). Rappel à chaque avant-saison, verdict à l'intersaison (`p.acts`), scènes d'ouverture, offre qui suit le choix de la dernière danse, carte « Tes chapitres » au bilan |
| `rythme.js` | Le rythme de la carrière (voir `docs/boucle-de-jeu.md`) : grandes saisons jouées en détail, saisons de transition qui passent vite (deux moments, match clé simulé sauf s'il y a un enjeu), intrigues de la saison annoncées avant la reprise et prioritaires dans le tirage |
| `coequipiers.js` | Les coéquipiers qui comptent : capitaine, meilleur pote, vétéran ou gamin, qui vieillissent, se souviennent de tes choix (`p.crew`), partent, reviennent en face au match clé, t'écrivent et apparaissent dans le film de carrière |
| `concurrent.js` | Le concurrent : un joueur nommé, avec son caractère, se bat pour ta place (`p.conc`) sur une ou plusieurs saisons. Ses scènes, la barre « La place », le banc au match clé, le verdict au bilan, et la relève (un gamin du centre) après trente et un ans |
| `adieu.js` | Le match d'adieu : quand la carrière s'arrête, un dernier match à jouer contre « Les anciens » (`p.adieu`), de l'invitation au stade vide, avec les gens de ta carrière en tribune ; on peut le refuser |
| `suites.js` | Le moteur des petites histoires à choix entre le bilan et l'été (`SUITES`, `p.suite`) : barrage, descente, montée, liste, rachat |
| `divisions.js` | Deux divisions par pays : le dernier descend, le premier de D2 monte, l'avant-dernier joue un barrage. Classement, scènes de deuxième division, promesse au club. Absent du défi du jour, du défi entre amis et du mode Histoire |
| `liste.js` | La liste de la sélection : un sélectionneur nommé, avec son caractère (`p.natc`), lit vingt-trois noms avant un grand tournoi ; absence possible, rappel de dernière minute |
| `proprio.js` | Le rachat du premier club (`p.own`) : l'onglet « Président » de l'été, une décision par an, les scènes de président, la revente et l'après-carrière |
| `direction.js` | Le dirigeant de chaque club (président ou directeur sportif, nommé, avec son caractère) : sa voix à l'été et en négociation, et sa mémoire des refus, départs et offres retirées (`p.bosses`) |
| `panoplie.js` | Les récompenses du Panthéon : crampons, célébration, numéro, chant du public, choisis au Panthéon et visibles en 3D et dans le stade |
| `partage.js` | La carte de fin de carrière au format story, la une d'un grand moment à partager (« Partager ce moment », avec le lien du jeu) et le film de carrière exporté en vidéo (canvas et MediaRecorder) |
| `clip.js` | Ma carrière en vidéo : le clip vertical d'une vingtaine de secondes (trois buts en 3D, les unes, les trophées, l'invitation à jouer). `clipPlan()` écrit le montage, `clipStage()` prépare les images, `clipSound()` compose la bande-son, `clipScreen()` ouvre la fenêtre (bilan final et album de carrière) |
| `histoire.js` | Défi de la semaine (même classement que le défi du jour, `p.daily` porte la clé de la semaine) et mode Histoire en 5 chapitres |
| `installation.js` | Version web seulement (page avec manifeste) : enregistre le service worker et affiche « Installer l'appli » sur l'accueil |
| `sauvegardes.js` | Export et import de toutes les sauvegardes (code à copier ou fichier) |
| `telephone.js` | Le téléphone : messages avec réponses rapides (agent, famille, coach, pote, rival, messages privés), fil des réseaux sociaux (tendances, commentaires, bad buzz auquel répondre, rumeurs de mercato, abonnés et compte certifié, habitués qui te suivent toute la carrière, live avec les abonnés) et adieux de fin de carrière |
| `urgences.js` | Appels et messages urgents qui s'ouvrent seuls (offre de dernière minute, boulette, famille, brassard, sélection…) : `URGENTS` |
| `sensations.js` | Les sensations : petite vibration à chaque bouton touché, jauges qui glissent et s'allument quand elles bougent, résultat d'un pari en or ou en rouge |
| `habillage.js` | Icônes SVG, icône de chaque choix devinée d'après son texte, illustrations de secours, silhouette de l'accueil, barre de navigation et menu, lecture des animations Lottie |
| `avatar.js` | Avatar du joueur (teint, coiffure, cheveux, barbe) en SVG, et son éditeur |
| `noms.js` | Éditeur de noms : clubs et championnats renommés dans le navigateur du joueur (chargé juste après `donnees.js`) |
| `entrainement.js` | Centre d'entraînement et statistiques des mini-jeux (envoyées au stockage partagé, collection `minis`) |
| `defi-amis.js` | Défi entre amis : un code AMI-XXXXXX pour rejouer le même départ, envoyé comme lien (`?defi=AMI-XXXXXX` ouvre directement le défi) |
| `cinq.js` | Les 5 du jour : cinq mini-jeux tirés de la date, les mêmes pour tous, un seul essai ; série de jours, résultat à partager en carrés, lien `?cinq=1` (`trajectoire_cinq`) |
| `ligue.js` | La ligue entre potes : un groupe qui joue les mêmes 5 du jour, classement du lundi au dimanche, champion de la semaine, lien d'invitation `?ligue=CODE` (`trajectoire_ligue`). Les scores passent par le service en ligne décrit dans « La ligue entre potes » plus bas |
| `pote.js` | Croiser vos carrières : la vraie carrière d'un pote entre dans la tienne (`p.pote`), en rival ou en coéquipier. Elle tient tout entière dans un lien `?pote=CODE` (saisons, clubs, niveaux, titres), sans serveur ; une carrière pas finie continue toute seule jusqu'au lien suivant. Scènes, matchs, bilan de saison, comparaison finale |
| `hiver.js` | Mercato d'hiver jouable et rééducation après une blessure |
| `vestiaire.js` | Le vestiaire visible : coéquipiers, humeurs, pote, jaloux, capitaine |
| **`js/match/`** | |
| `match.js` | Match clé en direct : actions par poste, mi-temps, mini-terrain, célébrations, contres (une action défensive réussie peut relancer ton équipe) |
| `ordinaires.js` | Matchs de saison : une action jouée en cours de saison (championnat ou coupe), et la prolongation jouable des finales |
| `dialogues.js` | Actions supplémentaires par poste (tirées en priorité parmi les moins récemment vues, avec variantes de texte dans `ACT_ALT`), phrase de contexte selon le score, réactions du banc et des tribunes, dialogues entre deux actions (`MATCH_TALKS`) |
| `niveau.js` | Le niveau de l'adversaire dans les mini-jeux, tiré de la force de l'équipe d'en face : il monte avec ta carrière |
| `stade3d.js` | Le stade 3D des mini-jeux (Three.js chargé à la demande) et le footballeur animé de `img/3d/joueur.glb` ; repli en 2D sans connexion |
| `penalty.js` | Coups de pied arrêtés jouables : penalty (placé, en force, Panenka), plongeon, tirs au but, coup franc avec mur et effet : le déroulé de la séance, et la version en 2D jouée sans 3D |
| `conference.js` | Conférence de presse d'après-match, avec chrono |
| `action.js` | Le dribble et la frappe de loin joués en direct, en 3D : `World` (les règles, sans dessin) et `Action` (commandes, caméras, ralenti) ; sans 3D, `duel.js` prend le relais |
| `gestes.js` | Le tacle, la sortie aérienne, les têtes, la passe et la transversale joués en direct : pour chacun, ses règles et sa mise en scène ; `action.js` fournit l'écran et les commandes |
| `arrets.js` | Penalty et coup franc joués en direct, au tir ou dans les cages : élan et puissance, effet en plein vol, gardien qui lit la visée ; même contrat que `gestes.js` |
| `duel.js` | Les gestes de chaque poste joués au bon moment : dribble, tacle, sortie aérienne, passe ; réglage des mini-jeux |
| `tournoi.js` | Championnat du Monde et Coupe Continentale joués l'été : groupes, quarts, demie, finale, tirs au but jouables |
| `ambiance.js` | Sifflets, battements de cœur, météo, voix du commentateur |
| `stade-son.js` | Le son du stade, synthétisé : fond de foule en stéréo avec réverbération, chants à plusieurs voix, montée sur occasion, explosion sur but, silence avant un penalty |
| `direct.js` | Le match clé en direct : entre deux actions, le chrono défile, les buts tombent à leur minute avec le score et la foule, et la dernière action d'un match serré devient un « moment décisif » |
| **`tools/`** | |
| `serve.js` | Serveur de développement local |
| `build.js` | Version web installable (`dist/web`) et archive itch.io (`npm run build`) |
| `moteur.js` | Charge le jeu dans Node avec un faux DOM, pour les tests et l'équilibrage |
| `simulateur.js` | Bot qui joue des carrières complètes et relève les problèmes |
| `equilibrage.js` | Rapport d'équilibrage |
| `tests/` | Tests de bout en bout (`node --test`) |
| `types/globals.d.ts` | Ce que la page publiée ajoute au navigateur (`window.claude`), pour la vérification de types |

Les scripts sont des scripts classiques qui partagent le même espace global : l'ordre de chargement dans `trajectoire.html` compte, et le moteur de tests le lit au même endroit. Un nouveau fichier s'ajoute donc à un seul endroit.

## Ajouter du contenu

- **Un événement** : un objet de plus dans `EVENTS` (voir l'en-tête de `evenements.js` pour les effets possibles). Effets propres à la vie perso : `agent`, `couple`, `kid`, `clubStr`.
- **Catégorie, rareté, piste** : `scene:"vestiaire"` (une clé de `SCENES`) range l'événement dans le carnet ; `rare:true` le fait sortir peu souvent ; `hint:"…"` l'affiche comme piste dans le carnet tant qu'il n'a pas été vécu.
- **Un point de départ ou un défi verrouillé** : `lock:{d:"ce qu'il faut faire", t:hof=>vrai si débloqué}` dans `DEPARTS` ou `DEFIS`.
- **Un titre de carrière** : un objet de plus dans `TITLES` (`monde.js`) ; l'ordre de la liste donne la priorité du titre principal.
- **Une suite** : un événement `seedOnly:true`, déclenché par `seed:{ev, d:[min, max]}` dans les effets d'un choix (ou `addSeed(...)`).
- **Une variante de texte** : une ligne de plus dans `ALT` (`chaines.js`).
- **Un mini-jeu dans un événement** : `mini:"shoot" | "save" | "fk" | "fksave"` sur un choix risqué. Dans le match clé, les actions reçoivent `pen` ou `duel` (`dribble`, `tacle`, `aerien`, `passe`) dans `tagPen` (`penalty.js`).
- **Un message ou un post** : `msg(contact, texte, réponses)` et `post(type, auteur, texte, {replies})` dans `telephone.js` ; un post avec `replies` se répond depuis le fil.
- **Un appel urgent** : un objet de plus dans `URGENTS` (`urgences.js`), avec `when` (« saison » ou « ete »), une condition et des réponses (`fx`, `risk` ou `run`). Une réponse avec `next:{id, d:[min,max]}` programme une suite ; une suite porte `follow:true`.
- **Une variante de situation de match** : une ligne de plus dans `ACT_ALT` (`dialogues.js`), sous le texte d'origine de l'action.
- **Un dialogue de match** : un objet de plus dans `MATCH_TALKS` (`dialogues.js`), avec une condition sur le match et des réponses (`boost`, `calm`, `moral`, `rep`, `form` ou `risk`).
- Les emojis passent par `EMOJI_IC` (`habillage.js`) : un emoji sans icône disparaît à l'affichage, et un test le signale.
- Lancer `npm test` ensuite : le bot passe par le nouveau contenu au fil des carrières.

## La ligue entre potes

Les scores de la ligue vivent dans une base [Supabase](https://supabase.com) (le plan gratuit suffit). `serveur/ligue.sql` contient tout le service : les tables, dans un schéma privé que l'API n'expose pas, et les six fonctions que le jeu appelle.

Le projet s'appelle « trajectoire » dans l'organisation LaKenzence. Pour repartir d'un autre projet :

1. Dans Supabase, *SQL Editor* : coller `serveur/ligue.sql` et l'exécuter. Le relancer après une modification met les fonctions à jour sans toucher aux scores.
2. Dans `js/ecrans/ligue.js`, remplir `LIGUE` avec l'adresse du projet et sa clé publique (*publishable*, jamais la clé *secret*). Tant que l'adresse est vide, la ligue n'apparaît pas dans le jeu.
3. Pour vérifier le service sur une base Postgres : `psql -v ON_ERROR_STOP=1 -f serveur/ligue-test.sql` (tout est annulé à la fin).

Un joueur n'a pas de compte : son navigateur garde une clé secrète, reprise dans l'export des sauvegardes. Le jeu annonce lui-même ses scores, donc un tricheur décidé peut mentir : la ligue est faite pour des potes. Un projet Supabase gratuit se met en pause après une semaine sans aucune visite ; il se relance depuis son tableau de bord.

## Publier

`npm run build` construit la **version web installable** dans `dist/web` : une vraie page `index.html`, un manifeste d'application, les icônes (`img/app/`) et un service worker qui garde tout le jeu en cache pour jouer hors connexion. Il produit aussi `dist/trajectoire-itch.zip` pour itch.io. Hors de claude.ai, tout fonctionne sauf les classements et records partagés. Pour la tester : `npm start`, puis http://localhost:5182/dist/web/.

**GitHub Pages** : à chaque push sur `main`, le workflow `.github/workflows/pages.yml` lance la vérification de types et les tests, construit `dist/web` et la publie. À activer une fois dans le dépôt (public) : *Settings → Pages → Source : GitHub Actions*. Sur téléphone, l'accueil du jeu propose alors « Installer l'appli » (Android) ou explique l'ajout à l'écran d'accueil (iPhone, depuis Safari).

Les étapes de lancement sont dans `LANCEMENT.md`.


La page publiée est `trajectoire.html`, avec `css/`, `js/`, `img/` et `anim/` (et leurs sous-dossiers) envoyés comme fichiers d'accompagnement. Les crédits des photos et animations sont dans Options. `tools/`, `tests/`, `types/` et `node_modules/` ne sont pas publiés.
Le classement du défi du jour (`scores`), les records (`records`) et les statistiques des mini-jeux (`minis`) sont stockés dans la base partagée de l'artifact : chaque joueur n'écrit que son propre document, sans nom, et la page additionne les totaux. Les règles d'accès de `minis` sont les mêmes que celles de `scores` (lecture pour tous, écriture de son propre document).
