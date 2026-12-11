# CLAUDE.md : py-showcase (pyramidal.be)

Le site de la société Pyramidal. Lire d'abord `README.md` (organisation, la scène du haut de page, règles, déploiement).

- **Public visé** : hôpitaux, acteurs de la santé, partenaires. Ton sobre et précis, pas de superlatifs. Le design peut se permettre plus que le contenu : le haut de page est le moment fort, le reste reste épuré.
- **Sources des contenus** : `src/data/site.ts`, repris d'ez-link.be (`../EZ Link/el-showcase/src/data/site.ts`) et des cartes de visite (`../supports/sources/cards.py`). Ne rien affirmer que ces sources ne disent pas.
- **Charte** : `../brand/README.md`. La scène se régénère (`pnpm scene`), les logos se recopient ; jamais de retouche à la main.
- **Vérifier visuellement** après un changement, y compris le haut de page animé : Chrome sans interface fait tourner WebGL 2 (`--use-angle=metal`) ; un rendu à 390 px de large passe par `setViewport`.
- **Git** : `main` déploiera en production à chaque push (une fois le déploiement en place). Aucun push sans accord explicite.
