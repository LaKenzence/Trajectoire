// Trajectoire · Tous les événements de carrière, talents, objectifs et relations du vestiaire
/* ============ Événements ============ */
// Effets : lvl, pot, form, moral, rep, money ; play (temps de jeu ce saison) ; flag/unflag
// Une option peut avoir risk:{p, good:{...}, bad:{...}} ; p peut être une fonction
/** @type {any[]} */
const EVENTS = [
 {id:"ecole",cond:()=>p.age<=17,txt:()=>"Le lycée te convoque : impossible de tout mener de front. Le centre de formation veut que tu passes à plein temps.",
  ch:[{t:"Tout miser sur le foot",fx:{lvl:2,moral:-2},why:"Plus d'entraînement, mais pas de plan B."},
      {t:"Garder les études en parallèle",fx:{form:-6,moral:4,flag:"diplome"},why:"Fatigant, mais rassurant pour l'avenir."}]},
 {id:"mentor",cond:()=>p.age<=21,txt:()=>"Un vétéran du vestiaire te prend à part après l'entraînement : « Tu as quelque chose. Si tu veux, je te montre les ficelles. »",
  ch:[{t:"Accepter ses conseils",fx:{lvl:2,pot:2,moral:3},why:"Son expérience te fait gagner des années."},
      {t:"Préférer tracer ta route seul",fx:{moral:2,rep:-1},why:"Indépendant, mais le vestiaire te trouve distant."}]},
 {id:"coach",cond:()=>true,txt:()=>"Le coach te reproche publiquement ton manque d'intensité à l'entraînement.",
  ch:[{t:"Faire des séances supplémentaires",fx:{lvl:1,form:-5,play:6},why:"Il remarque tes efforts."},
      {t:"Lui répondre sèchement",risk:{p:.35,good:{moral:6,rep:2,play:4,txt:"Il apprécie ton caractère."},bad:{moral:-8,play:-18,txt:"Tu es mis au placard quelques semaines."}}},
      {t:"Laisser couler",fx:{moral:-3},why:"Rien ne change vraiment."}]},
 {id:"soiree",cond:()=>true,txt:()=>"Des amis organisent une grosse soirée la veille d'un match important.",
  ch:[{t:"Y aller jusqu'au bout",risk:{p:.45,good:{moral:8,txt:"Personne n'en a rien su, et ça t'a fait du bien."},bad:{form:-10,rep:-5,play:-8,txt:"Des photos circulent sur les réseaux. Le club n'apprécie pas."}}},
      {t:"Passer une heure puis rentrer",fx:{moral:3,form:-2},why:"Un bon compromis."},
      {t:"Rester chez toi",fx:{form:4,moral:-2},why:"Frais pour le match, un peu frustré."}]},
 {id:"cuisse",cond:()=>true,txt:()=>"Une douleur à la cuisse à l'échauffement. Le match commence dans 20 minutes.",
  ch:[{t:"Jouer quand même",risk:{p:()=>p.trait==="athl"?.7:.5,good:{rep:3,moral:5,play:3,txt:"Tu tiens 90 minutes et fais un grand match."},bad:{form:-25,play:-14,txt:"Déchirure. Deux mois d'arrêt."}}},
      {t:"Prévenir le staff",fx:{form:8,play:-3},why:"Une semaine de repos, la blessure est évitée."}]},
 {id:"agent",cond:()=>p.agent!=="requin"&&p.agent!=="fidele"&&p.age<=23,txt:()=>"Un agent au sourire éclatant t'attend devant le centre d'entraînement. Il promet « les plus grands clubs ».",
  ch:[{t:"Signer avec lui",fx:{agent:"requin",rep:2},why:"Plus d'offres à l'avenir, mais il prendra sa part."},
      {t:"Chercher un agent plus discret",fx:{agent:"fidele",rep:1},why:"Un agent de confiance, recommandé par un ancien du club."},
      {t:"Continuer avec ta famille",fx:{moral:4,agent:"famille"},why:"Moins de réseau, plus de sérénité."}]},
 {id:"interview",cond:()=>p.rep>=15,txt:()=>"Un journaliste te demande ce que tu penses des choix tactiques de ton entraîneur.",
  ch:[{t:"Langue de bois",fx:{},why:"Rien à signaler."},
      {t:"Dire franchement ce que tu penses",fx:{rep:4,play:-10,moral:2},why:"Les fans adorent, le coach beaucoup moins."},
      {t:"Faire son éloge",fx:{play:5,rep:-1},why:"Le coach apprécie. Certains te trouvent lisse."}]},
 {id:"sponsor",cond:()=>p.rep>=30,txt:()=>"Une marque de boissons énergisantes te propose un contrat publicitaire.",
  ch:[{t:"Signer",fx:{money:()=>Math.round(p.rep*12),rep:2,form:-3},why:"Beaucoup de tournages, un peu de fatigue."},
      {t:"Négocier plus",risk:{p:.5,good:{money:()=>Math.round(p.rep*25),rep:3,txt:"Ils acceptent. Joli coup."},bad:{moral:-3,txt:"Ils partent chez un autre joueur."}}},
      {t:"Refuser",fx:{form:2},why:"Tu restes concentré."}]},
 {id:"famille",cond:()=>true,txt:()=>"Ta famille traverse une période difficile et a besoin de toi.",
  ch:[{t:"Rentrer quelques jours",fx:{moral:6,form:-4,play:-4},why:"Tu manques un match, mais tu es là pour eux."},
      {t:"Les aider financièrement",cond:()=>p.money>=50,fx:{money:()=>-Math.round(Math.max(30,p.money*.1)),moral:5},why:"Ils vont mieux. Toi aussi."},
      {t:"Rester concentré sur le foot",fx:{lvl:1,moral:-7},why:"Le terrain avance, la tête moins."}]},
 {id:"poste",cond:()=>p.pos!=="GB",txt:()=>"Le coach veut te tester à un autre poste pour dépanner l'équipe.",
  ch:[{t:"Accepter avec le sourire",risk:{p:.55,good:{play:10,lvl:1,txt:"Tu t'y adaptes bien. Tu deviens indispensable."},bad:{moral:-4,play:-4,txt:"Tu es perdu sur le terrain."}}},
      {t:"Refuser poliment",fx:{play:-6,moral:2},why:"Le coach note."}]},
 {id:"penalty",cond:()=>p.pos!=="GB",txt:()=>"Derby, 90e minute, 1-1. Penalty. Le capitaine te tend le ballon.",
  ch:[{t:"Le tirer",risk:{p:()=>clamp(.45+(p.lvl-60)*.01+(p.moral-50)*.004,.25,.9),good:{rep:6,moral:8,moment:"Penalty décisif dans le derby",txt:"Lucarne. Le stade explose."},bad:{rep:-3,moral:-9,txt:"Arrêté. Les sifflets te poursuivent."}}},
      {t:"Laisser le capitaine tirer",fx:{moral:-3,trust:3},why:"Il marque. Personne ne parle de toi. Le coach, lui, a noté ton sens du collectif."}]},
 {id:"penaltyGB",cond:()=>p.pos==="GB",txt:()=>"Séance de tirs au but en coupe. Le dernier tireur adverse s'avance.",
  ch:[{t:"Partir tôt du bon côté",risk:{p:()=>clamp(.35+(p.lvl-60)*.01,.2,.75),good:{rep:6,moral:8,moment:"Arrêt décisif aux tirs au but",txt:"Arrêt ! Tes coéquipiers te portent en triomphe."},bad:{moral:-5,txt:"Il tire de l'autre côté."}}},
      {t:"Attendre jusqu'au dernier moment",risk:{p:.3,good:{rep:5,moral:7,moment:"Arrêt décisif aux tirs au but",txt:"Panenka lue, ballon capté !"},bad:{moral:-3,txt:"Imparable."}}}]},
 {id:"rival",cond:()=>p.age>=19,txt:()=>"Le club recrute un jeune très prometteur à ton poste.",
  ch:[{t:"Redoubler d'efforts",fx:{lvl:1,form:-5,play:3},why:"La concurrence te fait progresser."},
      {t:"L'aider à s'intégrer",fx:{rep:2,moral:3,play:-3},why:"Le vestiaire apprécie, lui aussi joue."},
      {t:"Le provoquer à l'entraînement",risk:{p:.4,good:{play:6,txt:"Il se démobilise."},bad:{rep:-4,play:-6,txt:"Le coach prend sa défense."}}}]},
 {id:"reseaux",cond:()=>!p.flags.influ&&p.defi!=="solo",txt:()=>"Une vidéo de ton geste technique fait des millions de vues.",
  ch:[{t:"Lancer ta chaîne",fx:{rep:5,money:40,form:-4,flag:"influ"},why:"Ta notoriété grimpe, tes nuits raccourcissent."},
      {t:"Rester discret",fx:{moral:2},why:"Tu laisses parler le terrain."}]},
 {id:"nutri",cond:()=>true,txt:()=>"Un nutritionniste propose un programme strict : fini les fast-foods.",
  ch:[{t:"Suivre le programme",fx:{form:10,pot:1,moral:-2},why:"Ton corps te remercie."},
      {t:"Faire à moitié",fx:{form:3},why:"Un petit mieux."},
      {t:"Refuser",fx:{moral:2,form:-2},why:"Tu gardes tes habitudes."}]},
 {id:"capitaine",cond:()=>!p.flags.cap&&p.age>=24&&(p.rep>=35||p.trait==="lead")&&p.lvl>=p.club.str-5,txt:()=>"Le coach te propose le brassard de capitaine.",
  ch:[{t:"Accepter",fx:{flag:"cap",rep:5,moral:5,play:6,moment:"Nommé capitaine"},why:"Tu deviens la voix du vestiaire."},
      {t:"Refuser",fx:{moral:-1},why:"Tu préfères te concentrer sur ton jeu."}]},
 {id:"augment",cond:()=>p.rep>=25&&p.contract>=2,txt:()=>"Ton entourage pense que tu mérites une revalorisation de salaire.",
  ch:[{t:"Exiger une augmentation",risk:{p:()=>clamp(.3+(p.lvl-p.club.str)*.03,.1,.85),good:{salary:1.35,moral:4,txt:"Le club cède : salaire revalorisé."},bad:{moral:-5,play:-6,rep:-2,txt:"Refus sec, ambiance tendue."}}},
      {t:"Rester fidèle",fx:{rep:2,moral:1},why:"Les supporters t'adorent."}]},
 {id:"passe",cond:()=>p.moral<40,txt:()=>"Tu traverses une mauvaise passe. Plus rien ne te réussit.",
  ch:[{t:"Consulter un préparateur mental",fx:{moral:14,money:-30},why:"Tu retrouves de la clarté."},
      {t:"Travailler seul, encore plus",risk:{p:.5,good:{moral:10,lvl:1,txt:"Le déclic arrive."},bad:{form:-10,moral:-4,txt:"Tu t'épuises."}}},
      {t:"Demander quelques jours de repos",fx:{moral:6,form:6,play:-4},why:"Ça fait du bien."}]},
 // les jauges racontent quelque chose : un passage à vide, l'euphorie, l'oubli
 {id:"videMoral",scene:"perso",cond:()=>p.moral>=40&&p.moral<65&&p.age>=18,txt:()=>"Le matin, tu n'as plus envie d'aller à l'entraînement. Le terrain, qui était ton refuge, ressemble à un bureau.",
  ch:[{t:"En parler au psychologue du club",fx:{moral:10,play:-2},why:"Une heure par semaine. Tu ressors un peu plus léger à chaque fois."},
      {t:"Rentrer voir ta famille deux jours",fx:{moral:8,form:3,trust:-3},why:"Le coach grince des dents, mais tu reviens avec le sourire."},
      {t:"Serrer les dents",risk:{p:.45,good:{moral:6,lvl:1,txt:"Un soir, à l'entraînement, le plaisir revient d'un coup. Tu ne sais pas pourquoi."},bad:{moral:-6,form:-6,txt:"Ça ne passe pas. Tu joues le match suivant comme un fantôme."}}}]},
 {id:"euphorie",scene:"vestiaire",cond:()=>p.moral>=92&&p.age>=19,txt:()=>"Tout te réussit en ce moment. Dans le vestiaire, certains commencent à te trouver un peu trop sûr de toi.",
  ch:[{t:"Rester humble et travailler encore",fx:{lvl:1,moral:-3,trust:4},why:"Le coach le remarque : « C'est maintenant qu'on voit les grands. »"},
      {t:"Profiter, tu l'as bien mérité",fx:{moral:4,form:-6,rep:2},why:"Les soirées s'enchaînent. Les jambes suivent un peu moins."},
      {t:"Promettre un titre en interview",risk:{p:.5,good:{rep:6,moral:3,txt:"Les supporters adorent. Le vestiaire te suit."},bad:{rep:-4,trust:-4,txt:"Ta phrase est affichée dans le vestiaire adverse avant le match. Ils gagnent."}}}]},
 {id:"oubli",scene:"medias",cond:()=>!!p.last?.d&&p.last.d.rep<=-5&&p.rep>=30&&!p.retired,txt:()=>`Un journaliste titre : « Que devient ${p.name} ? » Ça fait plus mal que tu ne veux l'admettre.`,
  ch:[{t:"Répondre sur le terrain, rien d'autre",fx:{play:5,lvl:1,moral:-2},why:"Tu restes après chaque entraînement. Le coach te remet dans le onze."},
      {t:"Accorder une grande interview",fx:{rep:6,moral:2,form:-2},why:"Deux pages, une photo en noir et blanc. On reparle de toi."},
      {t:"Faire comme si tu n'avais rien lu",fx:{moral:-4},why:"Tu l'as lu trois fois."}]},
 {id:"adieu",cond:()=>p.age>=bodyAge()-1&&!p.flags.adieu,txt:()=>"Ton corps te le rappelle un peu plus fort chaque matin. Ton agent te pose la question : cette saison sera-t-elle la dernière ?",
  ch:[{t:"Annoncer que c'est ta dernière saison",fx:{flag:"adieu",moral:6,rep:4,play:6,moment:"Annonce sa dernière saison"},why:"Une tournée d'adieu : chaque stade te réserve une ovation. À la fin de la saison, tu raccroches."},
      {t:"« Je m'arrêterai quand je ne prendrai plus de plaisir »",fx:{moral:2},why:"Tu repousses la question. Pour l'instant."}]},
 {id:"temoin",weight:.6,cond:()=>p.age>=30&&!p.flags.temoin,txt:()=>"Un gamin de 18 ans du centre de formation porte ton numéro en réserve. Avant son premier match en pro, il frappe à la porte de ton vestiaire.",
  ch:[{t:"Le prendre sous ton aile toute la saison",fx:{flag:"temoin",protege:true,moral:4,rep:2,form:-2,moment:"Prend un jeune talent sous son aile",seed:{ev:"protegeDebut",d:[1,2]}},why:"Tu restes après chaque entraînement pour lui. Le club parle de « passage de témoin »."},
      {t:"Lui offrir les crampons de ton premier match pro",fx:{flag:"temoin",protege:true,rep:3,moral:2,seed:{ev:"protegeDebut",d:[1,2]}},why:"Il ne les quittera plus. La photo fait le tour des réseaux."},
      {t:"« Débrouille-toi, comme moi à ton âge »",fx:{moral:-1,rep:-1},why:"Il repart sans un mot. Le vestiaire a tout entendu."}]},
 {id:"protegeDebut",seedOnly:true,cond:()=>!!p.protege,txt:()=>`${p.protege.name} joue son premier vrai match en pro. À la 70e minute, il marque… et traverse tout le terrain pour venir te le dédier.`,
  ch:[{t:"Le serrer dans tes bras devant tout le stade",fx:{moral:5,rep:2,moment:()=>`${p.protege.name} lui dédie son premier but`},why:"La photo fait la une le lendemain : « Le maître et l'élève »."},
      {t:"Lui rappeler que ce n'est qu'un début",fx:{moral:2,trust:2},why:"Il hoche la tête, sérieux. Il a compris."}]},
 {id:"protegeDepasse",cond:()=>!!p.protege&&!p.flags.protDep&&p.protege.club===p.club.name&&p.protege.lvl>=p.lvl-2,txt:()=>`Le coach te convoque : « ${p.protege.name} est prêt. Il va jouer à ta place. Je voulais que tu l'apprennes de moi. »`,
  ch:[{t:"L'accepter et l'aider à réussir",fx:{flag:"protDep",rep:4,moral:-2,play:-8,moment:()=>`Passe le témoin à ${p.protege.name}`},why:"Le vestiaire n'a jamais autant respecté quelqu'un."},
      {t:"Te battre pour ta place",risk:{p:()=>clamp(.35+(p.lvl-p.protege.lvl)*.05,.1,.8),good:{play:6,moral:3,txt:"Tu gardes ta place. Lui redouble d'efforts : vous vous tirez vers le haut."},bad:{flag:"protDep",play:-10,moral:-4,txt:"Il est meilleur, et tout le monde le voit. Toi aussi."}}},
      {t:"Demander à partir",fx:{flag:"forceDepart",moral:-1},why:"Ton agent prépare ton départ. Tu ne veux pas être un poids pour lui. Un jour, vous vous retrouverez face à face."}]},
 {id:"protegeOffre",cond:()=>!!p.protege&&!p.flags.protOff&&p.protege.lvl>=76,txt:()=>`${p.protege.name} t'appelle tard le soir : « Un grand club veut me recruter. Je ne sais pas quoi faire. Toi, tu ferais quoi ? »`,
  ch:[{t:"« Fonce. Tu es prêt. »",fx:{flag:"protOff",moral:2,rep:1},why:"Il signe. Dans son interview de présentation, il cite ton nom."},
      {t:"« Une saison de plus ici, et tu partiras plus fort. »",fx:{flag:"protOff",trust:3},why:"Il reste. Le club te remercie discrètement."}]},
 {id:"veteran",cond:()=>p.age>=31,txt:()=>"Le coach veut te donner un rôle de cadre : moins de minutes, plus de transmission.",
  ch:[{t:"Accepter ce rôle",fx:{play:-10,moral:3,rep:3,form:8},why:"Ton corps souffle, les jeunes progressent."},
      {t:"Exiger d'être titulaire",risk:{p:()=>clamp(.3+(p.lvl-p.club.str)*.04,.1,.8),good:{play:6,txt:"Tu le convaincs sur le terrain."},bad:{play:-12,moral:-6,txt:"Il ne cède pas."}}}]},
 {id:"croises",cond:()=>p.form<35||chance(.25),weight:.35,txt:()=>"Torsion du genou en pleine course. Diagnostic : rupture des ligaments croisés.",
  ch:[{t:"Opération classique, longue rééducation",fx:{play:-40,lvl:-2,form:-20,moment:"Rupture des ligaments croisés",seed:{ev:"genouRetour",d:[1,1]}},why:"Une saison presque blanche. Le chirurgien est formel : dans un an, tu seras comme neuf."},
      {t:"Traitement express pour revenir vite",risk:{p:.5,good:{play:-15,form:-10,flag:"genouFragile",moment:"Retour éclair après une grave blessure",seed:{ev:"genouAlerte",d:[1,2]},txt:"Retour spectaculaire en quatre mois. Mais le genou, lui, s'en souviendra."},bad:{play:-45,lvl:-7,pot:-6,form:-30,moment:"Rechute grave du genou",seed:{ev:"genouRetour",d:[1,1]},txt:"Rechute. Le genou ne sera plus jamais le même."}}},
      {t:"Mettre fin à ta carrière",cond:()=>p.age>=31,fx:{retire:"Blessure au genou"},why:"Tu choisis de t'arrêter."}]},
 // les suites de la rupture des croisés : le retour après l'opération, ou le genou réparé trop vite qui se rappelle à toi
 {id:"genouRetour",seedOnly:true,scene:"sante",cond:()=>true,txt:()=>"Un an après l'opération, ton premier match complet. Dans le vestiaire, le kiné te regarde lacer tes crampons sans rien dire.",
  ch:[{t:"Jouer libéré, sans penser au genou",risk:{p:.6,good:{rep:4,moral:8,moment:"Le retour : premier match complet après les croisés",txt:"Au premier tacle, tu y vas franc. Rien. À la fin du match, tu pleures dans les bras du kiné."},bad:{moral:-4,form:-6,txt:"Tu joues avec le frein à main. Chaque appui te fait peur. Ça viendra, dit le coach."}}},
      {t:"Monter en puissance, match après match",fx:{form:6,moral:3,trust:2,moment:"Retour progressif après les croisés"},why:"Vingt minutes, puis quarante, puis le match entier. En janvier, plus personne ne parle de ta blessure."}]},
 {id:"genouAlerte",seedOnly:true,scene:"sante",cond:()=>!!p.flags.genouFragile,txt:()=>"Le genou réparé en express gonfle à nouveau après l'entraînement. Le médecin du club fait la grimace devant l'IRM.",
  ch:[{t:"Une infiltration, et on joue",risk:{p:.55,good:{play:4,txt:"La douleur s'endort. Tu tiens jusqu'à la fin de saison… en serrant les dents."},bad:{play:-30,lvl:-3,form:-20,unflag:"genouFragile",moment:"Rechute du genou",seed:{ev:"genouRetour",d:[1,1]},txt:"Ça lâche en plein match. Cette fois, il faut opérer."}}},
      {t:"Deux mois de repos complet, pour de bon",fx:{play:-15,form:8,unflag:"genouFragile"},why:"Deux mois loin des terrains. Le genou dégonfle enfin. Le médecin te laisse repartir."},
      {t:"Te faire opérer, enfin",fx:{play:-35,form:-10,unflag:"genouFragile",seed:{ev:"genouRetour",d:[1,1]}},why:"Ce que tu aurais dû faire il y a deux ans. Le chirurgien promet un genou neuf."}]},
 {id:"fondation",cond:()=>p.rep>=40&&!p.flags.fond,txt:()=>"Tu as l'idée de créer une fondation pour les jeunes de ton quartier.",
  ch:[{t:"Te lancer",fx:{money:-150,rep:5,moral:6,flag:"fond",moment:"Création de sa fondation"},why:"Un projet qui te dépasse."},
      {t:"Plus tard",fx:{},why:"Le moment n'est pas venu."}]},
 {id:"console",cond:()=>p.age<=24,txt:()=>"Tu enchaînes les nuits blanches sur la console avec tes coéquipiers.",
  ch:[{t:"Lever le pied",fx:{form:5,moral:-1},why:"Le sommeil, c'est de la performance."},
      {t:"Continuer, c'est la cohésion",fx:{form:-6,moral:5,rep:1},why:"Le groupe est soudé, les jambes lourdes."}]},
 {id:"langue",cond:()=>p.club.country!==p.country&&!p.flags["lang_"+p.club.country],txt:()=>`Tu galères avec la langue et la vie ${pays(p.club.country,"en")}.`,
  ch:[{t:"Prendre des cours intensifs",fx:{moral:6,money:-15,play:3,flag:()=>"lang_"+p.club.country},why:"Tu comprends enfin les consignes."},
      {t:"Rester avec les compatriotes",fx:{moral:3,play:-4},why:"Confortable, mais tu restes à part."},
      {t:"Apprendre sur le tas",risk:{p:.5,good:{moral:5,flag:()=>"lang_"+p.club.country,txt:"Tu progresses vite."},bad:{moral:-6,play:-5,txt:"Le mal du pays s'installe."}}}]},
 {id:"arbitre",cond:()=>true,txt:()=>"Carton rouge très sévère. En sortant, tu craques devant les caméras.",
  ch:[{t:"Présenter des excuses",fx:{rep:2,moral:-2},why:"La sanction est réduite."},
      {t:"Maintenir tes propos",fx:{rep:-3,moral:3,play:-6},why:"Trois matchs de suspension."}]},
 {id:"sifflets",cond:()=>p.age>=20,txt:()=>"Après trois matchs sans briller, ton propre public te siffle.",
  ch:[{t:"Répondre sur le terrain",risk:{p:()=>clamp(.4+(p.moral-50)*.006,.2,.75),good:{rep:4,moral:8,txt:"Doublé et le stade scande ton nom."},bad:{moral:-6,txt:"Encore un match raté."}}},
      {t:"Faire un geste provocateur",fx:{rep:-6,moral:4},why:"Le clash fait la une."},
      {t:"Ignorer",fx:{moral:-2},why:"Ça finira par passer."}]},
 {id:"bagarre",cond:()=>true,txt:()=>"Deux coéquipiers en viennent aux mains dans le vestiaire.",
  ch:[{t:"Les séparer et calmer tout le monde",fx:{rep:2,moral:1,trust:3},why:"Le coach te remercie."},
      {t:"Prendre parti",risk:{p:.5,good:{moral:4,txt:"Tu gagnes un allié solide."},bad:{rep:-3,moral:-3,txt:"Le vestiaire se fracture."}}},
      {t:"Rester à l'écart",fx:{},why:"Pas ton problème."}]},
 {id:"pret",cond:()=>p.age<=21&&p.lvl<p.club.str-6,txt:()=>"Le directeur sportif te suggère d'aller t'aguerrir ailleurs en prêt la saison prochaine.",
  ch:[{t:"Être ouvert au prêt",fx:{flag:"wantLoan",moral:-1},why:"Tu auras plus de temps de jeu ailleurs."},
      {t:"Vouloir t'imposer ici",fx:{moral:2,lvl:1,form:-3},why:"Tu bosses comme un fou."}]},
 {id:"stage",cond:()=>p.age<=26,txt:()=>"Pendant la trêve, tu peux partir en stage individuel avec un préparateur réputé.",
  ch:[{t:"Payer le stage",cond:()=>p.money>=40,fx:{money:-40,lvl:2,form:5},why:"Tu reviens affûté."},
      {t:"Partir en vacances",fx:{moral:8,form:-3},why:"Tu recharges les batteries."},
      {t:"T'entraîner seul",fx:{lvl:1},why:"Efficace, sans plus."}]},

 /* --- Suites de choix passés --- */
 {id:"agentScandale",cond:()=>p.agent==="requin"&&p.age>=20,txt:()=>"La presse révèle que ton agent touche des commissions cachées sur tes transferts.",
  ch:[{t:"Le virer sur-le-champ",fx:{agent:"famille",moral:4,rep:2},why:"Tu reprends le contrôle de ta carrière."},
      {t:"Le défendre publiquement",risk:{p:.4,good:{moral:2,txt:"L'affaire est classée sans suite."},bad:{rep:-8,moral:-5,txt:"Il est mis en examen. Ton nom est éclaboussé."}}},
      {t:"Ne rien dire",fx:{rep:-2,money:()=>-Math.round(p.money*.08)},why:"Il continue à se servir."}]},
 {id:"familleContrat",cond:()=>p.agent==="famille"&&p.rep>=20,txt:()=>"Ton oncle, qui gère tes affaires, veut négocier lui-même ton prochain contrat face au directeur sportif.",
  ch:[{t:"Lui faire confiance",risk:{p:.5,good:{salary:1.2,moral:4,txt:"Il se montre redoutable. Salaire revalorisé."},bad:{moral:-4,rep:-2,txt:"Il s'emporte en réunion. Le club est refroidi."}}},
      {t:"Engager un avocat spécialisé",fx:{money:-25,salary:1.1},why:"Discret et efficace."}]},
 {id:"badBuzz",cond:()=>p.flags.influ,txt:()=>"Une de tes stories est mal interprétée. Les réseaux s'enflamment contre toi.",
  ch:[{t:"Publier une vidéo d'excuses",fx:{rep:-1,moral:-2},why:"La tempête retombe vite."},
      {t:"Contre-attaquer en ligne",risk:{p:.35,good:{rep:4,moral:3,txt:"L'humour paie : tu retournes la situation."},bad:{rep:-7,moral:-6,txt:"Ça empire. Le club te demande de supprimer ton compte."}}},
      {t:"Fermer tes comptes",fx:{unflag:"influ",form:6,moral:2,rep:-2},why:"Le calme revient dans ta tête."}]},
 {id:"capCrise",cond:()=>p.flags.cap,txt:()=>"Cinq défaites d'affilée. Dans le vestiaire, tous les regards se tournent vers toi, le capitaine.",
  ch:[{t:"Faire un discours enflammé",risk:{p:()=>p.trait==="lead"?.75:.5,good:{rep:4,moral:6,play:4,moment:"Discours de capitaine qui relance la saison",txt:"Le groupe se ressoude. Série de victoires."},bad:{moral:-5,txt:"Les mots sonnent creux."}}},
      {t:"Organiser un repas d'équipe",fx:{moral:4,rep:1},why:"L'ambiance s'améliore doucement."},
      {t:"Laisser le coach gérer",fx:{rep:-3},why:"Certains doutent de ton leadership."}]},
 {id:"fondationSuite",cond:()=>p.flags.fond,txt:()=>"Ta fondation inaugure son premier terrain. Les enfants du quartier t'attendent.",
  ch:[{t:"Y passer toute la journée",fx:{moral:8,rep:3,form:-3,moment:"Inauguration du terrain de sa fondation"},why:"Un moment inoubliable."},
      {t:"Passer en coup de vent",fx:{moral:2},why:"Tu avais entraînement."}]},
 {id:"reconversion",cond:()=>p.flags.diplome&&p.age>=30,txt:()=>"Grâce à ton diplôme, une école de commerce te propose une formation de dirigeant sportif en parallèle.",
  ch:[{t:"T'inscrire",fx:{moral:6,form:-4,flag:"dirigeant"},why:"L'après-carrière se prépare."},
      {t:"Pas maintenant",fx:{},why:"Le terrain d'abord."}]},

 /* --- Poste --- */
 {id:"gbBoulette",cond:()=>p.pos==="GB"&&p.lvl>=p.club.str-9,txt:()=>"89e minute : le ballon te glisse des mains et finit au fond. Défaite.",
  ch:[{t:"Assumer face aux caméras",fx:{rep:2,moral:-4},why:"Ton honnêteté est saluée."},
      {t:"Revoir la vidéo toute la nuit",fx:{lvl:1,form:-4,moral:-2},why:"Tu ne referas plus cette erreur."},
      {t:"Accuser la pelouse",fx:{rep:-3,moral:1},why:"Personne n'y croit."}]},
 {id:"defStar",cond:()=>p.pos==="DEF",txt:()=>"Ce soir, tu dois marquer l'attaquant le plus redouté du championnat.",
  ch:[{t:"Le coller à la culotte",risk:{p:()=>clamp(.45+(p.lvl-70)*.015,.2,.85),good:{rep:6,moral:5,moment:"Muselle la star adverse",txt:"Il ne touche pas un ballon. Tu es élu homme du match."},bad:{rep:-3,moral:-4,txt:"Il te dribble deux fois et marque."}}},
      {t:"L'intimider dès le début",risk:{p:.4,good:{rep:2,moral:3,txt:"Il disparaît du match."},bad:{play:-6,rep:-2,txt:"Carton rouge à la 30e."}}}]},
 {id:"attDisette",cond:()=>p.pos==="ATT"&&p.lvl>=p.club.str-9,txt:()=>"Huit matchs sans marquer. Les journalistes parlent de « panne sèche ».",
  ch:[{t:"Rester après l'entraînement pour frapper",fx:{lvl:1,form:-4,moral:2},why:"Les automatismes reviennent."},
      {t:"Demander à jouer plus bas, pour toucher le ballon",fx:{play:3,moral:3},why:"Tu te remets en confiance."},
      {t:"Changer de crampons",risk:{p:.5,good:{moral:8,txt:"Doublé dès le match suivant. Superstition validée."},bad:{moral:-3,txt:"Toujours rien."}}}]},
 {id:"milCPA",cond:()=>p.pos==="MIL",txt:()=>"Le tireur de coups francs se blesse. Le coach demande qui veut prendre le relais.",
  ch:[{t:"Lever la main",risk:{p:()=>p.trait==="tech"?.7:.45,good:{rep:4,play:5,moral:4,txt:"Ton premier coup franc termine en pleine lucarne."},bad:{moral:-3,txt:"Trois tentatives, trois tirs dans le mur."}}},
      {t:"Laisser un coéquipier",fx:{},why:"Pas ton truc."}]},

 /* --- Vestiaire et coach --- */
 {id:"nouveauCoach",cond:()=>p.age>=18,txt:()=>"Le coach est limogé. Son remplaçant ne te connaît pas du tout.",
  ch:[{t:"Aller te présenter dans son bureau",fx:{play:5,moral:2},why:"Il apprécie ton initiative."},
      {t:"Tout donner aux premiers entraînements",fx:{play:3,form:-4,lvl:1},why:"Il te remarque vite."},
      {t:"Attendre de voir",risk:{p:.5,good:{play:2,txt:"Il te garde dans le onze."},bad:{play:-10,moral:-4,txt:"Il ne compte pas sur toi."}}}]},
 {id:"systeme",cond:()=>p.pos!=="GB"&&p.age>=19,txt:()=>"Le coach change de système tactique, et ton rôle n'est plus vraiment clair.",
  ch:[{t:"Étudier les vidéos avec l'adjoint",fx:{lvl:1,play:4},why:"Tu deviens un élément clé du nouveau plan."},
      {t:"Lui dire que ça ne te convient pas",risk:{p:.35,good:{play:3,txt:"Il adapte un peu le dispositif pour toi."},bad:{play:-8,txt:"Il n'aime pas être contesté."}}}]},
 {id:"blesseCoequipier",cond:()=>true,txt:()=>"À l'entraînement, ton tacle trop appuyé blesse un coéquipier pour plusieurs semaines.",
  ch:[{t:"Aller le voir à l'hôpital",fx:{rep:3,moral:2},why:"Il ne t'en veut pas."},
      {t:"Lever le pied à l'entraînement",fx:{lvl:-1,moral:-2},why:"Tu perds un peu d'intensité."},
      {t:"« C'est le foot »",fx:{rep:-3},why:"Le vestiaire n'apprécie pas."}]},
 {id:"anciensClub",cond:()=>p.clubsHist.length>1,txt:()=>`Tu marques contre ${pick(p.clubsHist.filter(n=>n!==p.club.name))||"ton ancien club"}, ton ancien club. Les tribunes te regardent.`,
  ch:[{t:"Ne pas célébrer, par respect",fx:{rep:3,moral:1},why:"Les deux publics t'applaudissent."},
      {t:"Exploser de joie devant tes anciens supporters",fx:{rep:-2,moral:5},why:"Tes supporters actuels adorent."}]},
 {id:"mercatoHiver",cond:()=>p.lvl>=p.club.str-2&&p.age>=20&&p.age<=30,txt:()=>"Mercato d'hiver : un club plus prestigieux te veut, mais ton président refuse de te laisser partir.",
  ch:[{t:"Faire la grève de l'entraînement",risk:{p:.3,good:{flag:"forceDepart",moral:3,txt:"Le président cède : tu pourras partir cet été."},bad:{rep:-6,play:-15,moral:-5,txt:"Tu es mis à l'écart du groupe."}}},
      {t:"Rester pro et attendre l'été",fx:{rep:2,flag:"forceDepart"},why:"Tu marques des points. Les offres reviendront."},
      {t:"Prolonger, finalement",fx:{salary:1.15,moral:2,rep:1},why:"Le club te récompense de ta fidélité."}]},
 {id:"pari",cond:()=>p.age>=18,txt:()=>"Un ami d'enfance te demande discrètement la composition d'équipe avant un match. Il veut parier.",
  ch:[{t:"Refuser net",fx:{moral:-3},why:"Il le prend mal. Vous ne vous parlez plus pendant des mois, mais tu restes clean."},
      {t:"Lui donner l'info",risk:{p:.6,good:{moral:-2,txt:"Personne ne le saura. Mais tu dors mal."},bad:{rep:-15,play:-25,moral:-10,moment:"Suspendu pour une affaire de paris",txt:"L'enquête remonte jusqu'à toi. Lourde suspension."}}},
      {t:"Signaler l'approche au club",fx:{rep:4,trust:3,moral:-5},why:"Le club salue ton intégrité. Ton ami d'enfance, lui, ne te le pardonnera pas."}]},
 {id:"complement",cond:()=>p.age>=19,txt:()=>"Un préparateur extérieur te propose un « complément miracle » pour récupérer plus vite.",
  ch:[{t:"Refuser",fx:{},why:"Pas question de prendre de risques."},
      {t:"Le faire analyser par le médecin du club",fx:{form:2,rep:1},why:"Le doc confirme : à fuir."},
      {t:"Essayer",risk:{p:.6,good:{form:6,txt:"Rien de spécial… sûrement de la vitamine C."},bad:{rep:-12,play:-30,moral:-10,moment:"Contrôle positif et suspension",txt:"Contrôle positif. Suspension de plusieurs mois."}}}]},

 /* --- Vie perso --- */
 {id:"amour",cond:()=>p.age>=19&&!p.vie?.couple,weight:1.5,txt:()=>"Tu rencontres quelqu'un de spécial, mais qui vit à l'autre bout du pays.",
  ch:[{t:"Tenter la relation à distance",fx:{moral:6,form:-3,couple:"relation"},why:"Beaucoup de trajets, beaucoup de bonheur."},
      {t:"Te concentrer sur ta carrière",fx:{moral:-4,lvl:1},why:"Tu le regretteras peut-être."}]},
 {id:"enfant",cond:()=>p.vie?.couple&&p.age>=24&&!p.vie.kids,txt:()=>"Tu vas devenir parent ! La naissance est prévue en pleine fin de saison.",
  ch:[{t:"Manquer un match pour la naissance",fx:{moral:12,play:-3,kid:1,moment:"Naissance de son premier enfant"},why:"Rien ne vaut ce moment."},
      {t:"Jouer puis foncer à la maternité",risk:{p:.5,good:{moral:10,kid:1,moment:"Naissance de son premier enfant",txt:"Tu arrives juste à temps."},bad:{moral:-6,kid:1,moment:"Naissance de son premier enfant",txt:"Tu arrives trop tard. Tu t'en veux."}}}]},
 {id:"voiture",cond:()=>p.money>=200,txt:()=>"Tu as enfin les moyens de t'offrir la voiture de sport de tes rêves.",
  ch:[{t:"Te faire plaisir",fx:{money:-120,moral:6,rep:-1},why:"Le parking du centre d'entraînement s'en souvient."},
      {t:"Offrir une maison à tes parents à la place",fx:{money:-180,moral:8,rep:2},why:"Ta mère pleure de joie."},
      {t:"Garder ton argent",fx:{},why:"Raisonnable."}]},
 {id:"fisc",cond:()=>p.money>=400,txt:()=>"Le fisc s'intéresse à la façon dont sont déclarés tes droits à l'image.",
  ch:[{t:"Régulariser tout de suite",fx:{money:()=>-Math.round(p.money*.15),moral:-2},why:"Ça coûte cher, mais c'est réglé."},
      {t:"Contester avec des avocats",risk:{p:.45,good:{money:-30,txt:"Tu obtiens gain de cause."},bad:{money:()=>-Math.round(p.money*.3),rep:-6,txt:"Condamnation et gros titres."}}}]},
 {id:"jeuneFan",cond:()=>p.rep>=20,txt:()=>"Un enfant hospitalisé rêve de te rencontrer. Sa famille a écrit au club.",
  ch:[{t:"Lui rendre visite avec un maillot dédicacé",fx:{moral:6,rep:3},why:"Son sourire te portera toute la saison."},
      {t:"Lui envoyer une vidéo",fx:{rep:1},why:"Il est ravi."}]},
 {id:"documentaire",cond:()=>p.rep>=45,txt:()=>"Une plateforme de streaming veut filmer ta saison pour un documentaire.",
  ch:[{t:"Accepter",risk:{p:.6,good:{rep:6,money:200,moment:"Héros d'un documentaire",txt:"Énorme succès. Tu deviens une icône."},bad:{rep:-3,moral:-4,money:200,txt:"Le montage te montre sous un mauvais jour."}}},
      {t:"Refuser",fx:{form:2},why:"Ta vie privée reste privée."}]},
 {id:"tournee",cond:()=>p.club.str>=75,txt:()=>"Tournée de pré-saison sur un autre continent : chaleur, avions et opérations marketing.",
  ch:[{t:"Jouer le jeu à fond",fx:{rep:3,form:-6},why:"Les sponsors sont ravis, tes jambes moins."},
      {t:"Ménager ton corps",fx:{form:4,rep:-1},why:"Tu arrives frais au début de la saison."}]},

 /* --- Sélection --- */
 {id:"binational",cond:()=>p.caps===0&&p.age>=18&&p.age<=21&&p.lvl>=62,txt:()=>"Une autre fédération, celle du pays de tes grands-parents, te propose de jouer pour elle.",
  ch:[{t:"Rester fidèle à ton pays",fx:{moral:4,rep:2,nat:5},why:"Ton sélectionneur l'apprend. Il t'appelle le soir même : « Ta place, va la gagner. »"},
      {t:"Faire monter les enchères entre les deux",risk:{p:.5,good:{rep:4,nat:8,txt:"Ton sélectionneur prend peur et te convoque au prochain rassemblement."},bad:{moral:-5,rep:-3,txt:"Les deux fédérations se lassent. Plus personne ne t'appelle."}}}]},
 {id:"amicalBlesse",cond:()=>p.caps>0,txt:()=>"Le sélectionneur veut que tu joues un match amical malgré une gêne au genou. Ton club s'y oppose.",
  ch:[{t:"Écouter le sélectionneur",risk:{p:.6,good:{rep:3,txt:"Ça tient. Le sélectionneur te fait confiance."},bad:{form:-20,play:-10,txt:"Le genou lâche. Ton club est furieux."}}},
      {t:"Écouter ton club",fx:{form:5,rep:-2},why:"Le sélectionneur fait la grimace."}]},

 /* --- Fin de carrière --- */
 {id:"infiltration",cond:()=>p.age>=30,txt:()=>"Ton genou te fait souffrir chaque semaine. Le médecin propose des infiltrations pour tenir.",
  ch:[{t:"Accepter les infiltrations",risk:{p:.6,good:{form:8,play:4,txt:"Tu joues sans douleur."},bad:{form:-15,lvl:-2,txt:"Les douleurs reviennent, pires qu'avant."}}},
      {t:"Gérer avec du repos",fx:{play:-6,form:6},why:"Moins de matchs, mais tu tiens le coup."}]},
 {id:"jubile",cond:()=>p.age>=29&&p.seasons.filter(s=>s.club===p.club.name).length>=5,txt:()=>`Tes ${p.seasons.filter(s=>s.club===p.club.name).length} saisons ${auC(p.club.name)} font de toi une figure du club. Les supporters préparent un tifo à ton effigie.`,
  ch:[{t:"Saluer le virage un par un",fx:{moral:10,rep:4,moment:()=>`Tifo géant en son honneur ${auC(p.club.name)}`},why:"Frissons garantis."},
      {t:"Rester humble et concentré",fx:{moral:4,form:2},why:"Tu remercies sobrement."}]},
 {id:"exotique",cond:()=>p.age>=31&&p.rep>=30,txt:()=>"Un club d'un championnat lointain t'offre un pont d'or pour une dernière pige.",
  ch:[{t:"Signer et finir ta carrière là-bas",fx:{money:()=>Math.round(800+p.rep*20),retire:"Dernière pige dorée à l'étranger"},why:"Tu raccroches au soleil, les poches pleines."},
      {t:"Refuser : le haut niveau d'abord",fx:{moral:3,rep:2},why:"Tu as encore des choses à prouver."}]},
];

/* ============ Entourage et mode de vie ============ */
const ENTOURAGES = {
  parent:{n:"Un parent très présent",d:"Moral jamais au plus bas, mais un père qui veut tout contrôler",fx:{moral:5}},
  ami:{n:"Un ami d'enfance inséparable",d:"Moral +8, mais l'amitié et l'argent font rarement bon ménage",fx:{moral:8}},
  coach:{n:"Un coach perso exigeant",d:"Progression plus rapide, mais il coûte cher",fx:{lvl:2}},
  seul:{n:"Seul face au monde",d:"Potentiel +3, mais les soirs sont longs",fx:{pot:3,moral:-6}}
};
const LIFESTYLES = {
  pro:{n:"Moine du foot",d:"Forme +8 et progression bonus. Pas de sorties.",fx:{form:8}},
  fete:{n:"Roi de la nuit",d:"Moral +8, mais la forme s'use chaque saison",fx:{moral:8,form:-5}},
  discret:{n:"Discret",d:"Peu d'histoires avec les médias, réputation plus lente",fx:{}},
  star:{n:"Star des réseaux",d:"Réputation et argent plus rapides, forme fragile",fx:{rep:5}}
};

/* ============ Talents ============ */
const ALL = ["GB","DEF","MIL","ATT"];
const TALENTS = {
  finition:{n:"Tueur",i:"🎯",d:"+15 % de buts, frappes et face-à-face plus sûrs",pos:["ATT","MIL"],re:/frapp|pivot|reprise|tirer/i},
  frappe:{n:"Frappe de mule",i:"💥",d:"Frappes de loin, lobs et coups francs plus précis",pos:["ATT","MIL","DEF"],re:/30 mètres|lob|tirer directement/i},
  vision:{n:"Vision",i:"👁️",d:"+20 % de passes décisives, passes et centres plus sûrs",pos:["MIL","ATT","DEF"],re:/passe|centr|remis|feint/i},
  tete:{n:"Jeu de tête",i:"🗿",d:"Duels aériens plus souvent gagnés",pos:["ATT","DEF"],re:/tête|poteau/i},
  mur:{n:"Rempart",i:"🧱",d:"Tacles, pressing et interventions plus sûrs",pos:["DEF","MIL"],re:/tacle|serrer|presser|temporiser|faute|couper/i},
  reflexes:{n:"Réflexes",i:"🧤",d:"Arrêts plus sûrs, +15 % de clean sheets",pos:["GB"],re:/sortir|ligne|plonger|cages|capter/i},
  dribble:{n:"Dribbleur",i:"🌀",d:"Dribbles et conservation du ballon plus sûrs",pos:["ATT","MIL"],re:/dribbl|garder le ballon|contact/i},
  sangfroid:{n:"Sang-froid",i:"🧊",d:"Penalties, tirs au but et moments chauds",pos:ALL},
  grandmatch:{n:"Joueur des grands soirs",i:"🌙",d:"+10 % de réussite dans chaque match clé",pos:ALL},
  acier:{n:"Corps d'acier",i:"🦾",d:"Moins de blessures, déclin ralenti",pos:ALL},
  charisme:{n:"Charisme",i:"🎙️",d:"Médias, vestiaire et rival te réussissent mieux",pos:ALL},
  mental:{n:"Mental d'acier",i:"🧠",d:"Ton moral ne descend jamais sous 35",pos:ALL},
  travail:{n:"Bourreau de travail",i:"⏱️",d:"+1 niveau par saison jusqu'à 28 ans",pos:ALL}
};
const has = t=>p&&(p.talents||[]).includes(t);
// événements où un talent améliore les chances d'un choix risqué
const EVENT_TALENT = {penalty:"sangfroid",penaltyGB:"sangfroid",cuisse:"acier",croises:"acier",interview:"charisme",sifflets:"charisme",
  capCrise:"charisme",rivalPresse:"charisme",augment:"charisme",bagarre:"charisme",badBuzz:"charisme",rivalMemeClub:"charisme",
  defStar:"mur",attDisette:"finition",milCPA:"frappe",gbBoulette:"reflexes"};
function talentBonus(text){
  let b = has("grandmatch")?.1:0;
  for(const t of p.talents||[]) if(TALENTS[t].re&&TALENTS[t].re.test(text)) b += .12;
  if(/penalty|plonger|centre/i.test(text)&&has("sangfroid")) b += .08;
  return b;
}

/* ============ Objectifs personnels de saison ============ */
function goalOptions(){
  const strong = p.lvl>=p.club.str, o = [];
  const gt = {ATT:strong?16:9,MIL:strong?7:4,DEF:strong?3:2,GB:strong?12:7}[p.pos];
  o.push(p.pos==="GB"?{id:"cs",n:gt,t:`Garder ${gt} fois ta cage inviolée`}:{id:"buts",n:gt,t:`Marquer ${gt} buts`});
  if(p.pos!=="GB") o.push({id:"pd",n:{ATT:6,MIL:7,DEF:3}[p.pos],t:`Délivrer ${{ATT:6,MIL:7,DEF:3}[p.pos]} passes décisives`});
  const m = p.age<=18?15:strong?28:20;
  o.push({id:"apps",n:m,t:`Jouer ${m} matchs`});
  o.push({id:"note",n:strong?7:6.7,t:`Note moyenne d'au moins ${strong?"7,0":"6,7"}`});
  if(p.age>=18&&p.lvl>=COUNTRIES[p.country].nat-12) o.push({id:"sel",t:"Être appelé en sélection"});
  if(rivalActive()) o.push({id:"rival",t:`Finir la saison au-dessus ${deN(p.rival.name)} (niveau)`});
  if(p.club.str>=74) o.push({id:"trophee",t:"Gagner au moins un trophée"});
  o.push({id:"match",t:"Gagner le match clé de la saison"});
  return shuffle(o).slice(0,3);
}
function checkGoal(g,L){
  if(!g) return null;
  return {buts:L.goals>=g.n,cs:L.clean>=g.n,pd:L.assists>=g.n,apps:L.apps>=g.n,note:+L.rating>=g.n,sel:L.caps>0,
    rival:!p.rival||p.lvl>p.rival.lvl,trophee:L.tr.length>0,match:L.match?.res==="w"}[g.id];
}

/* ============ Événements : entourage, mode de vie, rival, suites ============ */
const rivalActive = ()=>p&&p.rival&&!p.rival.retired;
const RN = ()=>p.rival?esc(p.rival.name):"";
EVENTS.push(
 {id:"parentPression",cond:()=>p.ent==="parent"&&p.age<=24,txt:()=>"Ton père assiste à tous les entraînements et donne des consignes depuis le bord du terrain. Le staff commence à s'agacer.",
  ch:[{t:"Lui demander de prendre du recul",fx:{play:4,moral:-3},why:"Il est vexé, mais le staff respire."},
      {t:"Le défendre devant le staff",fx:{moral:3,play:-5},why:"Ta famille d'abord. Le coach le note."},
      {t:"Lui proposer de devenir ton agent",fx:{agent:"famille",moral:2,seed:{ev:"parentAgentRetour",d:[3,6]}},why:"Il est fou de joie. Reste à voir s'il est doué."}]},
 {id:"parentAgentRetour",seedOnly:true,cond:()=>true,txt:()=>"Ton père, devenu ton agent, s'est taillé une réputation de négociateur coriace. Il a un grand club au téléphone.",
  ch:[{t:"L'écouter",fx:{flag:"forceDepart",moral:3},why:"Un club plus prestigieux te fera une offre cet été."},
      {t:"Reprendre la main sur ta carrière",fx:{moral:-2,rep:1},why:"Il le prend mal, mais tu gardes le cap."}]},
 {id:"amiArgent",cond:()=>p.ent==="ami"&&p.money>=60,txt:()=>"Ton ami d'enfance veut ouvrir un restaurant et te demande de l'aider à le financer.",
  ch:[{t:"Lui prêter l'argent",fx:{money:-50,moral:4,seed:{ev:"amiRestoRetour",d:[2,4]}},why:"Il te serre dans ses bras."},
      {t:"Refuser",fx:{moral:-6},why:"Il ne dit rien, mais quelque chose s'est cassé."}]},
 {id:"amiRestoRetour",seedOnly:true,cond:()=>true,txt:()=>"Deux ans ont passé depuis que tu as prêté de l'argent à ton ami d'enfance pour son restaurant. Il t'invite à dîner.",
  ch:[{t:"Y aller",risk:{p:.55,good:{money:110,moral:6,txt:"Le restaurant cartonne. Il te rembourse le double, avec un plat à ton nom."},bad:{moral:-5,txt:"Faillite. Il est gêné, vous vous parlez moins."}}}]},
 {id:"amiJalousie",cond:()=>p.ent==="ami"&&p.rep>=35,txt:()=>"Ton ami d'enfance semble jaloux de ta réussite. Il raconte des choses sur toi à des journalistes.",
  ch:[{t:"Avoir une vraie discussion",fx:{moral:5},why:"Il s'excuse. Vous repartez sur de bonnes bases."},
      {t:"Couper les ponts",fx:{moral:-5,form:3},why:"Tu te protèges, mais il te manque."},
      {t:"L'embaucher dans ton entourage",fx:{money:-30,moral:4},why:"Il se sent enfin utile."}]},
 {id:"coachPerso",cond:()=>p.ent==="coach",txt:()=>"Ton coach perso et le préparateur physique du club se contredisent sur ta charge de travail.",
  ch:[{t:"Suivre ton coach perso",fx:{lvl:1,play:-4},why:"Tu progresses, le club grince des dents."},
      {t:"Suivre le club",fx:{play:4,form:3},why:"Le staff apprécie ta confiance."},
      {t:"Les réunir autour d'une table",risk:{p:.5,good:{lvl:1,form:4,txt:"Ils construisent un programme commun. Le meilleur des deux mondes."},bad:{moral:-3,txt:"Ça tourne au concours d'ego."}}}]},
 {id:"solitude",cond:()=>p.ent==="seul"&&p.moral<60,txt:()=>"Les soirs à l'appartement sont longs. Personne à appeler après les matchs.",
  ch:[{t:"Adopter un chien",fx:{moral:7},why:"Il t'attend à chaque retour. Ça change tout."},
      {t:"Voir un psychologue",fx:{moral:9,money:-20},why:"Tu mets enfin des mots sur les choses."},
      {t:"Te jeter dans le travail",fx:{lvl:1,moral:-3},why:"Le terrain comble le vide… pour l'instant."}]},
 {id:"fetardBoite",cond:()=>p.life==="fete",txt:()=>"Le patron de la boîte la plus branchée de la ville t'offre une table réservée à l'année.",
  ch:[{t:"Accepter",risk:{p:.55,good:{moral:6,form:-4,txt:"Des nuits mémorables, sans faire de vagues."},bad:{rep:-6,form:-8,play:-6,txt:"Bagarre à la sortie, photos partout. Le club te met à l'amende."}}},
      {t:"Refuser poliment",fx:{form:3,moral:-1},why:"Tu tiens bon."}]},
 {id:"proRigide",cond:()=>p.life==="pro",txt:()=>"Tes coéquipiers te trouvent trop sérieux : tu ne viens jamais aux sorties d'équipe.",
  ch:[{t:"Faire une exception ce soir",fx:{moral:4,form:-2,rep:1},why:"Tu découvres une autre facette du groupe."},
      {t:"Rester fidèle à ta routine",fx:{lvl:1,moral:-2},why:"Coucher 22 h, comme toujours."}]},
 {id:"starCollab",cond:()=>p.life==="star"&&p.rep>=20,txt:()=>"Une marque de streetwear veut sortir une collection à ton nom.",
  ch:[{t:"Signer",fx:{money:()=>Math.round(40+p.rep*12),rep:3,form:-4},why:"Shooting, lancement, soirées… et ventes record."},
      {t:"Refuser : le foot d'abord",fx:{form:3},why:"Ta communauté est déçue."}]},
 {id:"discretRumeur",cond:()=>p.life==="discret"&&p.rep>=25,txt:()=>"Ton silence médiatique intrigue. Des rumeurs de départ circulent dans la presse.",
  ch:[{t:"Démentir sobrement",fx:{moral:1,rep:1},why:"Les supporters sont rassurés."},
      {t:"Laisser dire",fx:{flag:"forceDepart",rep:-1},why:"Des clubs plus prestigieux se renseignent."}]},
 // rival
 {id:"rivalPresse",cond:()=>rivalActive()&&p.age>=18,txt:()=>`${RN()} te chambre dans la presse avant votre confrontation : « Il n'a jamais été à mon niveau. »`,
  ch:[{t:"Répondre avec humour",fx:{rep:3,moral:2},why:"Ta réplique fait le tour des réseaux."},
      {t:"Ignorer et laisser parler le terrain",fx:{moral:1,form:2},why:"Concentré sur l'essentiel."},
      {t:"Le provoquer encore plus fort",risk:{p:.45,good:{rep:5,moral:4,txt:"Tu marques contre lui et lui mimes ta réponse. Légendaire."},bad:{rep:-3,moral:-5,txt:"Il marque et imite ta célébration. Humiliation."}}}]},
 {id:"rivalSelection",cond:()=>rivalActive()&&p.rival.country===p.country&&p.age>=19&&p.lvl>=COUNTRIES[p.country].nat-12,txt:()=>`Le sélectionneur hésite entre toi et ${RN()} pour le prochain rassemblement.`,
  ch:[{t:"Tout donner à chaque match",fx:{nat:6,form:-4},why:"Tes performances parlent pour toi."},
      {t:"Demander un rendez-vous au sélectionneur",risk:{p:.4,good:{nat:8,txt:"Il apprécie ta démarche."},bad:{nat:-8,txt:"Il n'aime pas qu'on lui force la main."}}},
      {t:"Dire que vous pouvez jouer ensemble",fx:{nat:3,rep:2},why:"Ta maturité est saluée."}]},
 {id:"rivalBlessure",cond:()=>rivalActive()&&p.age>=21,weight:.6,txt:()=>`${RN()} se blesse gravement. Les journalistes guettent ta réaction.`,
  ch:[{t:"Lui envoyer un message de soutien",fx:{rival:-4,rep:3,moral:1,seed:{ev:"rivalAmitie",d:[2,5]}},why:"Il te répond par un simple « merci, ça me touche »."},
      {t:"« Ça ne me regarde pas »",fx:{rival:-4,rep:-2},why:"La phrase est mal perçue."}]},
 {id:"rivalAmitie",seedOnly:true,cond:()=>rivalActive(),txt:()=>`${RN()} n'a pas oublié ton message quand il était blessé. Il t'appelle : son club cherche un joueur comme toi, et il t'a recommandé.`,
  ch:[{t:"Être intéressé",fx:{flag:"forceDepart",moral:4},why:"Une offre pourrait arriver cet été."},
      {t:"Rester rivaux sur le terrain",fx:{moral:2,rep:1},why:"Respect mutuel, mais chacun son chemin."}]},
 {id:"rivalMemeClub",cond:()=>rivalActive()&&p.rival.club.name!==p.club.name&&p.club.str>=p.rival.club.str-3&&p.age>=22,txt:()=>`Ton club veut recruter ${RN()}. Le directeur sportif te demande ton avis.`,
  ch:[{t:"Accepter le défi",fx:{rivalJoin:true,lvl:1,play:-6},why:"Vous voilà coéquipiers… et concurrents au quotidien."},
      {t:"Mettre ton veto",risk:{p:()=>clamp(.3+(p.rep-40)*.01,.15,.8),good:{moral:3,rep:1,txt:"Le club renonce. Tu restes le patron."},bad:{rivalJoin:true,play:-8,moral:-6,txt:"Il signe quand même. Ambiance glaciale."}}}]},
 // suites de choix passés
 {id:"mentorCoach",seedOnly:true,cond:()=>p.age<=33,txt:()=>"Ton ancien mentor, celui qui t'avait pris sous son aile à tes débuts, est nommé entraîneur de ton club !",
  ch:[{t:"Lui sauter dans les bras",fx:{play:12,moral:6,moment:"Retrouvailles avec son mentor devenu entraîneur"},why:"Il te connaît par cœur et compte sur toi."},
      {t:"Rester professionnel",fx:{play:8,rep:1},why:"Il apprécie ta retenue."}]},
 {id:"coequipierRevanche",seedOnly:true,cond:()=>true,txt:()=>"Le coéquipier que tu avais blessé à l'entraînement, des années plus tôt, est devenu l'adjoint de ton coach. Il n'a pas oublié ton « c'est le foot ».",
  ch:[{t:"Aller enfin t'excuser",risk:{p:.6,good:{moral:4,play:2,txt:"Il accepte tes excuses. Une page se tourne."},bad:{play:-8,txt:"Trop tard. Il ne te fera pas de cadeaux."}}},
      {t:"Faire comme si de rien n'était",fx:{play:-10,moral:-3},why:"Il pèse sur chaque composition d'équipe."}]},
 {id:"jeuneFanRetour",seedOnly:true,cond:()=>true,txt:()=>"Le gamin que tu étais allé voir à l'hôpital a guéri… et il vient de signer son premier contrat pro dans ton club !",
  ch:[{t:"L'accueillir à l'entraînement",fx:{moral:10,rep:4,moment:"Retrouvailles émouvantes avec un ancien jeune fan devenu pro"},why:"Les caméras captent l'accolade. Tout le pays est ému."}]},
 {id:"pariRetour",seedOnly:true,cond:()=>true,txt:()=>"Un journaliste d'investigation ressort l'histoire des compositions d'équipe que tu avais données à ton ami pour parier.",
  ch:[{t:"Tout avouer",fx:{rep:-6,play:-10,moral:-4},why:"Sanction légère grâce à ta franchise."},
      {t:"Nier en bloc",risk:{p:.5,good:{moral:-2,txt:"Pas de preuve. L'affaire retombe."},bad:{rep:-15,play:-25,moral:-8,moment:"Rattrapé par une affaire de paris",txt:"Les messages fuitent. Lourde suspension."}}}]},
 {id:"concurrentRevanche",seedOnly:true,cond:()=>true,txt:()=>"Le jeune que tu avais provoqué à l'entraînement est devenu un cadre de ta sélection. Il a l'oreille du sélectionneur.",
  ch:[{t:"Faire la paix",fx:{nat:5,rep:2},why:"Il te tend la main. Il a grandi, toi aussi."},
      {t:"L'ignorer",fx:{nat:-8,moral:-2},why:"Les portes de la sélection se ferment un peu."}]},
 {id:"bagarreRetour",seedOnly:true,cond:()=>true,txt:()=>"Le coéquipier que tu avais défendu lors de la bagarre au vestiaire est devenu directeur sportif. Il te rappelle.",
  ch:[{t:"Discuter d'une arrivée",fx:{flag:"forceDepart",moral:4},why:"Il te fera une belle offre cet été."},
      {t:"Le remercier, sans plus",fx:{moral:2},why:"Ça fait plaisir de savoir qu'il se souvient."}]},
 {id:"interviewRetour",seedOnly:true,cond:()=>true,txt:()=>"Le coach que tu avais critiqué dans la presse vient d'être nommé dans ton club.",
  ch:[{t:"Aller lui serrer la main",risk:{p:.5,good:{play:2,txt:"Il passe l'éponge : « On a tous dit des bêtises. »"},bad:{play:-12,moral:-5,txt:"Il te met sur le banc dès la première semaine."}}},
      {t:"Demander à partir",fx:{flag:"forceDepart",moral:-3},why:"Ton agent prospecte."}]},
 {id:"familleRetour",seedOnly:true,cond:()=>true,txt:()=>"Ton petit frère, que tu étais rentré soutenir pendant les moments difficiles, signe dans un centre de formation. Il te dédie son contrat.",
  ch:[{t:"Lui donner tes conseils",fx:{moral:8,moment:"Son petit frère signe en centre de formation"},why:"« Tu étais là quand il fallait. » Tu as les larmes aux yeux."}]}
);
// les choix qui sèment une suite
function addSeed(id,i,branch,ev,d){ const c=EVENTS.find(e=>e.id===id).ch[i]; (branch?c.risk[branch]:c.fx).seed={ev,d}; }
addSeed("mentor",0,null,"mentorCoach",[5,9]);
addSeed("blesseCoequipier",2,null,"coequipierRevanche",[3,6]);
addSeed("jeuneFan",0,null,"jeuneFanRetour",[6,10]);
addSeed("pari",1,"good","pariRetour",[2,5]);
addSeed("rival",2,"good","concurrentRevanche",[4,7]);
addSeed("bagarre",1,"good","bagarreRetour",[5,9]);
addSeed("interview",1,null,"interviewRetour",[3,6]);
addSeed("famille",0,null,"familleRetour",[4,7]);

/* ============ Relations dans le vestiaire ============ */
function newRel(){
  const n = ()=>{ let s; do s = pick(FIRST)+" "+pick(LAST); while(p&&(s===p.name||s===p.rival?.name||s.split(" ")[0]===String(p.name).split(" ")[0])); return s; };
  return {trust:50, mate:n(), jealous:n()};
}
const MATE = ()=>esc(p.rel?.mate||"ton meilleur pote"), JEAL = ()=>esc(p.rel?.jealous||"un coéquipier");
EVENTS.push(
 {id:"coachTete",cond:()=>p.rel&&p.age>=18,txt:()=>`Le coach te convoque pour un tête-à-tête. Sa confiance en toi est ${p.rel.trust>=65?"au plus haut":p.rel.trust>=40?"correcte":"fragile"}.`,
  ch:[{t:"Lui demander plus de responsabilités",risk:{p:()=>clamp(.3+(p.rel.trust-50)*.01+(p.lvl-p.club.str)*.02,.1,.85),good:{trust:10,moral:4,txt:"« D'accord. Montre-moi. » Il te confie un rôle clé."},bad:{trust:-8,txt:"« Tu n'as encore rien prouvé. » Douche froide."}}},
      {t:"Écouter ses consignes",fx:{trust:5,lvl:1},why:"Il apprécie ton écoute."},
      {t:"Te plaindre de ton temps de jeu",fx:{trust:-8,moral:2},why:"Ça te soulage. Lui, moins."}]},
 {id:"mateAnniv",cond:()=>p.rel,txt:()=>`${MATE()}, ton meilleur pote du vestiaire, fête son anniversaire la veille d'un entraînement.`,
  ch:[{t:"Y aller, c'est ton pote",fx:{moral:6,form:-3},why:"Une soirée mémorable entre potes."},
      {t:"Passer en coup de vent",fx:{moral:2},why:"Il comprend."},
      {t:"Lui offrir un cadeau, mais rester chez toi",fx:{money:-5,form:2,moral:1},why:"Il est touché quand même."}]},
 {id:"jealousLeak",cond:()=>p.rel&&p.age>=19,txt:()=>`${JEAL()} raconte au coach que tu ne te donnes pas à l'entraînement. Il veut ta place.`,
  ch:[{t:"Le confronter devant tout le monde",risk:{p:.45,good:{trust:4,rep:2,txt:"Il se dégonfle. Le vestiaire est avec toi."},bad:{trust:-8,moral:-4,txt:"Ça dégénère, le coach vous punit tous les deux."}}},
      {t:"Répondre par le travail",fx:{trust:6,form:-4},why:"Le coach voit qui dit vrai."},
      {t:"En parler calmement au coach",fx:{trust:3},why:"Il apprécie ta maturité."}]},
 {id:"mateBanc",cond:()=>p.rel,txt:()=>`${MATE()} a perdu sa place de titulaire. Il est effondré et parle de tout arrêter.`,
  ch:[{t:"Passer la soirée avec lui",fx:{moral:3,form:-2,seed:{ev:"mateRetour",d:[2,4]}},why:"Il te remercie. Il n'oubliera pas."},
      {t:"Lui conseiller de changer de club",fx:{moral:-1},why:"Il réfléchit. Tu perdras peut-être ton pote."},
      {t:"Rester concentré sur toi",fx:{lvl:1,moral:-3},why:"Tu te sens un peu égoïste."}]},
 {id:"mateRetour",seedOnly:true,cond:()=>true,txt:()=>`${MATE()}, que tu avais soutenu au plus dur, a relancé sa carrière. Il t'appelle : « Je te dois tout. Mon club cherche un joueur comme toi. »`,
  ch:[{t:"Être intéressé",fx:{flag:"forceDepart",moral:5},why:"Une offre arrivera cet été."},
      {t:"Le féliciter, simplement",fx:{moral:4},why:"Une amitié pour la vie."}]},
 {id:"jealousPaix",cond:()=>p.rel&&p.age>=22&&p.rel.trust>=55,txt:()=>`${JEAL()}, qui te jalousait depuis ton arrivée, vient s'asseoir à côté de toi dans le bus.`,
  ch:[{t:"Lui tendre la main",fx:{moral:4,trust:3},why:"Vous finissez la saison en duo redoutable."},
      {t:"Mettre tes écouteurs",fx:{moral:-1},why:"La guerre froide continue."}]}
);

/* ============ 24 nouveaux événements ============ */
EVENTS.push(
 {id:"dj",cond:()=>true,txt:()=>"Tes coéquipiers te nomment DJ officiel du vestiaire.",
  ch:[{t:"Envoyer du son qui fait vibrer",fx:{moral:4,rep:1},why:"Le vestiaire danse avant chaque match."},
      {t:"Refuser : trop de pression",fx:{moral:-1},why:"Quelqu'un d'autre s'en charge… mal."}]},
 {id:"tatouage",cond:()=>p.age>=18,txt:()=>`Tu envisages de te faire tatouer l'écusson ${duC(p.club.name)}.`,
  ch:[{t:"Le faire",fx:{rep:3,moral:3,flag:"tatoo"},why:"Les supporters t'adoptent pour de bon."},
      {t:"Un tatouage plus personnel",fx:{moral:2},why:"Un symbole qui te ressemble."},
      {t:"Aucun tatouage",fx:{},why:"Peau intacte."}]},
 {id:"streamer",cond:()=>p.rep>=20,txt:()=>"Un streameur célèbre t'invite en direct devant deux millions de spectateurs.",
  ch:[{t:"Y aller en mode décontracté",risk:{p:.6,good:{rep:5,moral:3,txt:"Tu es drôle, naturel. Le clip tourne partout."},bad:{rep:-4,txt:"Une blague sur ton club passe mal."}}},
      {t:"Décliner",fx:{form:1},why:"Tu restes dans ta bulle."}]},
 {id:"canicule",cond:()=>true,txt:()=>"Match en pleine canicule : 39 °C à l'ombre.",
  ch:[{t:"Gérer ton effort",fx:{form:2,play:-2},why:"Tu tiens, sans briller."},
      {t:"Tout donner quand même",risk:{p:()=>p.form>=65?.65:.4,good:{rep:3,trust:3,txt:"Tu cours plus que tout le monde. Le coach est bluffé."},bad:{form:-12,txt:"Coup de chaleur à la 70e."}}}]},
 {id:"neige",cond:()=>true,txt:()=>"La pelouse est recouverte de neige. Le ballon orange est de sortie.",
  ch:[{t:"Jouer simple",fx:{trust:2},why:"Sobre et efficace."},
      {t:"Tenter des gestes",risk:{p:.4,good:{rep:4,moral:3,txt:"Une reprise de volée dans la neige. Image de l'année."},bad:{moral:-3,txt:"Tu glisses, le public rit."}}}]},
 {id:"var",cond:()=>p.pos!=="GB",txt:()=>"La VAR annule ton but pour un hors-jeu d'un centimètre.",
  ch:[{t:"Applaudir et repartir",fx:{rep:2,moral:-1},why:"Ton fair-play est remarqué."},
      {t:"Exploser de colère",fx:{rep:-2,moral:2,trust:-3},why:"Carton jaune, et un coach agacé."}]},
 {id:"maillotFan",cond:()=>true,txt:()=>"Après une défaite, un jeune supporter en larmes te réclame ton maillot.",
  ch:[{t:"Lui offrir avec un mot",fx:{rep:4,moral:4},why:"La vidéo émeut tout le pays."},
      {t:"Rentrer directement au vestiaire",fx:{rep:-4,moral:-1},why:"Une vidéo te montre filer au vestiaire sans un regard. Elle tourne toute la nuit."}]},
 {id:"livre",cond:()=>true,txt:()=>"Ton préparateur te conseille un livre sur la préparation mentale des athlètes.",
  ch:[{t:"Le dévorer",fx:{moral:4,lvl:1},why:"Tu découvres la visualisation."},
      {t:"Le laisser sur la table de nuit",fx:{},why:"Un jour, peut-être."}]},
 {id:"yoga",cond:()=>p.age>=22,txt:()=>"Un coéquipier vétéran jure que le yoga a prolongé sa carrière de quatre ans.",
  ch:[{t:"Essayer",fx:{form:10,moral:2},why:"Ton dos te dit merci. Tu continueras chaque matin."},
      {t:"Se moquer gentiment",fx:{moral:3,form:-2},why:"Il rit avec toi. Ton dos, lui, ne rit pas."}]},
 {id:"grandmere",cond:()=>p.age<=26,txt:()=>"Ta grand-mère, qui t'a emmené à tes premiers entraînements, vient te voir jouer pour la première fois au stade.",
  ch:[{t:"Lui dédier le match",risk:{p:.55,good:{moral:10,moment:"Un but dédié à sa grand-mère",txt:"Tu marques et cours vers elle en tribune. Elle pleure de joie."},bad:{moral:3,txt:"Pas de but, mais elle est fière de toi quand même."}}},
      {t:"Rester concentré",fx:{moral:4},why:"Elle te serre fort après le match."}]},
 {id:"dette",cond:()=>p.club.str<=72&&p.age>=19,txt:()=>"Le club a des problèmes financiers. Les salaires sont versés avec deux mois de retard.",
  ch:[{t:"Patienter par solidarité",fx:{rep:3,money:()=>-Math.round(p.salary*.15)},why:"Les supporters ne l'oublieront pas."},
      {t:"Demander à partir",fx:{flag:"forceDepart",trust:-6},why:"Ton agent prospecte."},
      {t:"Faire grève avec les cadres",risk:{p:.5,good:{money:()=>Math.round(p.salary*.1),txt:"Le président trouve l'argent."},bad:{rep:-4,trust:-6,txt:"Bras de fer perdu."}}}]},
 {id:"brassardCause",cond:()=>p.rep>=15,txt:()=>"La ligue propose aux capitaines et cadres de porter un brassard pour une cause solidaire.",
  ch:[{t:"Le porter fièrement",fx:{rep:3,moral:2},why:"Ton geste est salué."},
      {t:"Organiser aussi une collecte",fx:{rep:5,money:-20,moral:3},why:"Tu entraînes tout le vestiaire."},
      {t:"Rester discret",fx:{},why:"Chacun son engagement."}]},
 {id:"jaquette",cond:()=>p.rep>=55,txt:()=>"L'éditeur du jeu vidéo « Ballon Légende » veut ton visage sur la jaquette.",
  ch:[{t:"Accepter",fx:{money:300,rep:5,moment:"Star de la jaquette de « Ballon Légende »"},why:"Tu te joues toi-même avec tes potes."},
      {t:"Refuser",fx:{},why:"Les enfants seront déçus."}]},
 {id:"drone",cond:()=>p.age>=18,txt:()=>"Un drone survole l'entraînement à la veille du derby. Espionnage ?",
  ch:[{t:"Prévenir le staff",fx:{trust:3},why:"Le coach change ses plans en secret."},
      {t:"Faire des gestes absurdes pour l'embrouiller",fx:{moral:4,rep:1},why:"Fou rire général. La vidéo fuite."}]},
 {id:"insomnie",cond:()=>true,txt:()=>"Impossible de dormir la veille d'un grand match. Il est 3 h du matin.",
  ch:[{t:"Revoir tes plus beaux buts",fx:{moral:5,form:-3},why:"Tu t'endors avec le sourire, très tard."},
      {t:"Faire une séance de respiration",fx:{form:5},why:"Le sommeil finit par venir."},
      {t:"Regarder ton téléphone",fx:{form:-8,moral:-3},why:"Un commentaire méchant, puis un autre. Tu arrives au stade les yeux rouges."}]},
 {id:"selfie",cond:()=>p.rep>=25,txt:()=>"Un supporter envahit le terrain en plein match… pour un selfie avec toi.",
  ch:[{t:"Poser avec le sourire",fx:{rep:3,trust:-2},why:"Carton jaune, mais l'image fait le tour du monde."},
      {t:"Le raccompagner aux stewards",fx:{trust:2},why:"Sobre et professionnel."}]},
 {id:"pubYaourt",cond:()=>p.rep>=30,txt:()=>"Une marque de yaourts te veut pour une publicité… où tu danses.",
  ch:[{t:"Danser sans retenue",risk:{p:.5,good:{money:120,rep:4,txt:"La pub devient culte."},bad:{money:120,rep:-3,txt:"Les mèmes ne s'arrêtent plus."}}},
      {t:"Refuser",fx:{},why:"Ta dignité est intacte."}]},
 {id:"centenaire",cond:()=>true,txt:()=>`${LeC(p.club.name)} fête son centenaire. Vous jouerez avec le maillot de ${p.year-100}.`,
  ch:[{t:"Faire honneur au maillot",risk:{p:.5,good:{rep:4,moral:5,moment:"Héros du match du centenaire",txt:"Tu es décisif. Ton nom rejoint l'histoire du club."},bad:{moral:-2,txt:"Défaite le soir de la fête."}}},
      {t:"Profiter du moment",fx:{moral:4},why:"Une soirée à part."}]},
 {id:"chant",cond:()=>p.rep>=20,txt:()=>"Les supporters ont inventé un chant à ton nom.",
  ch:[{t:"Aller le chanter avec eux",fx:{rep:3,moral:5},why:"Le virage explose de joie."},
      {t:"Les remercier sur les réseaux",fx:{rep:2,moral:3},why:"Tu restes humble."}]},
 {id:"prof",cond:()=>p.age>=20&&p.rep>=25,txt:()=>"Ton ancien professeur de sport, qui te disait que tu ne deviendrais jamais pro, est en tribune.",
  ch:[{t:"Lui offrir ton maillot après le match",fx:{rep:2,moral:4,moment:"Revanche élégante sur son ancien professeur"},why:"Il te serre la main, ému."},
      {t:"L'ignorer",fx:{moral:1},why:"Tu n'as rien à prouver."}]},
 {id:"academieVisite",cond:()=>p.age>=22,txt:()=>"Ton club formateur te demande de venir parler aux jeunes de l'académie.",
  ch:[{t:"Y passer une journée",fx:{moral:5,rep:2,form:-2},why:"Des dizaines de gamins te regardent comme un héros."},
      {t:"Envoyer une vidéo",fx:{rep:1},why:"Ils sont ravis quand même."}]},
 {id:"erreurRelance",cond:()=>p.pos==="DEF"||p.pos==="MIL",txt:()=>"Ta passe en retrait trop molle offre un but à l'adversaire.",
  ch:[{t:"Assumer face aux caméras",fx:{rep:2,moral:-3},why:"Ton honnêteté désarme les critiques."},
      {t:"Te racheter dans le match",risk:{p:.45,good:{moral:5,trust:3,txt:"Passe décisive à la 85e. Rédemption."},bad:{moral:-5,trust:-4,txt:"Tu sombres avec l'équipe."}}}]},
 {id:"voisins",cond:()=>p.money>=60,txt:()=>"Tes voisins organisent des fêtes tous les soirs. Tu dors mal.",
  ch:[{t:"Déménager",fx:{money:-40,form:4},why:"Le calme, enfin."},
      {t:"Les inviter au stade pour faire la paix",fx:{moral:3,form:2},why:"Ils baissent le son… et deviennent tes fans."}]},
 {id:"permis",cond:()=>p.age>=18&&p.age<=21,txt:()=>"Tu passes ton permis de conduire. Toute l'équipe le sait.",
  ch:[{t:"Réviser sérieusement",fx:{moral:2},why:"Reçu du premier coup !"},
      {t:"Y aller au talent",risk:{p:.35,good:{moral:5,rep:1,txt:"Reçu ! Coup de chance, et toute l'équipe applaudit."},bad:{moral:-2,rep:-1,txt:"Recalé. Tes coéquipiers ne te lâchent plus."}}}]}
);

/* ============ Des voix dans les événements de tous les jours ============ */
// Les événements génériques les plus fréquents parlent de tes gens quand ils existent : ton coach, ton capitaine, ton
// vétéran, ton meilleur pote, et les gens du centre de formation (ton proche, Vasseur, Nino). Sinon, le texte d'origine.
const coachN = ()=>esc(p.rel?.coach?.name||"Le coach");
const hasCrew = role=>typeof crewOn==="function"&&crewOn()&&!!crewGet(role);
const fromCentre = ()=>!!p.cf&&typeof T==="function";
/** @type {Record<string,()=>string|null>} */
const EV_PERSO = {
  coach:()=>p.rel?.coach?`${coachN()} arrête la séance d'un coup de sifflet. Devant tout le groupe : « Toi. Tu marches. Si tu veux te promener, il y a un parc derrière le stade. »${hasCrew("veteran")?` ${crewN("veteran")} baisse les yeux : il est passé par là, lui aussi.`:""}`:null,
  soiree:()=>p.rel?.mate?`${MATE()} t'envoie une adresse et trois emojis : grosse soirée chez un ami, la veille d'un match important. « Une heure, promis. Tout le monde y sera. »`:null,
  famille:()=>fromCentre()?T("Au téléphone, {par} répète que tout va bien. Trop souvent. C'est un voisin qui finit par te le dire : les factures, la santé, l'hiver qui n'en finit pas. {Pr} ne voulait pas t'inquiéter."):null,
  nutri:()=>hasCrew("veteran")?`Le nutritionniste du club pose ton plateau sur la balance et soupire. ${crewN("veteran")} ricane dans ton dos : « Bienvenue chez les grands. Dis adieu aux frites. » Son programme est strict : fini les fast-foods.`:null,
  bagarre:()=>p.rel?.mate?`Le ton monte dans le vestiaire, puis les poings partent : ${MATE()} et ${JEAL()} roulent par terre entre les bancs. Tout le monde se tourne vers toi.`:null,
  dj:()=>hasCrew("capitaine")?`${crewN("capitaine")} te tend l'enceinte du vestiaire, très solennel : « À partir d'aujourd'hui, c'est toi le DJ. Si on perd, c'est ta faute. »`:null,
  maillotFan:()=>fromCentre()&&p.cf.mem?.nino?"Après une défaite, un gamin en larmes t'attend près du car et te réclame ton maillot. Il a l'âge de Nino, le jour de l'essai, sous la pluie.":null,
  livre:()=>fromCentre()&&!(p.used||{}).cfCarnet?"Dans ton casier, un livre sur la préparation mentale des athlètes. Un post-it dépasse, à l'écriture penchée que tu connais par cœur : « Page 112. R. V. »":null,
  drone:()=>`Un drone survole l'entraînement à la veille du derby. ${coachN()} hurle vers le ciel en agitant sa casquette.${hasCrew("veteran")?` ${crewN("veteran")}, blasé : « Ils font ça tous les ans. »`:" Espionnage ?"}`,
  insomnie:()=>fromCentre()?T("3 h du matin, la veille d'un grand match. Impossible de dormir. L'écran de ton téléphone s'allume : « Tu dors pas, hein ? Moi non plus. » C'est {par}."):null
};
