// Trajectoire · Le niveau de l'adversaire dans les mini-jeux
// Chaque mini-jeu reçoit skill (ton niveau) et foe (celui d'en face), de 0 à 1. Ta précision dépend de toi, les réflexes du
// gardien et l'allonge des défenseurs dépendent d'eux. Sans foe, l'adversaire est réglé sur ton niveau.
const Foe = (() => {
  const cl = v => Math.max(0, Math.min(1, v));
  // ce qu'un adversaire te laisse : 1 pour un débutant, 0 pour une légende
  const ease = o => o.foe == null ? cl(o.skill ?? .5) : cl(1 - o.foe);
  // le duel entre vous deux, en un seul chiffre (les versions en 2D et les résultats simulés)
  const even = o => (cl(o.skill ?? .5) + ease(o)) / 2;
  const NAMES = ["Amateur", "Semi-pro", "Pro", "International", "Classe mondiale"];
  const rank = foe => Math.min(4, Math.floor(cl(foe) * 5));
  // le niveau d'une équipe, d'après sa force (de 44 pour un petit club à 92 pour les meilleurs) ; au centre, il monte avec les saisons
  function of(opp) {
    if (p.centre) return .15 + (p.centre.season || 0) * .07;
    return Math.min(.95, clamp(((opp?.str ?? p.club.str) - 44) / 48, .08, .92) + (p.hard ? .08 : 0));
  }
  return { ease, even, rank, of, name: foe => NAMES[rank(foe)] };
})();
