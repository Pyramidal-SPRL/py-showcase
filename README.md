# pyramidal.be

Le site de la société Pyramidal : une seule page (ce que fait Pyramidal, quelques repères, l'équipe, le contact) et les mentions légales. Site statique en français, construit avec [Astro](https://astro.build), servi par nginx.

Il remplacera le site actuel (Plesk). L'espace client `my.pyramidal.be` (`../py-mypyramidal`) n'est pas concerné.

## Démarrer

```sh
pnpm install
pnpm dev        # http://127.0.0.1:4322
pnpm check      # types et gabarits
pnpm build      # site statique dans dist/
pnpm scene      # régénère la scène du haut de page (voir plus bas)
```

## Organisation

| Chemin | Contenu |
|---|---|
| `src/pages/` | `index` (la page), `legal-notice`, `404`, `sitemap.xml` |
| `src/components/` | `Hero` (le haut de page), `Wordmark` (le nom, lettre par lettre), en-tête, pied de page |
| `src/scripts/glow.ts` | Le moteur de la scène du haut de page (WebGL 2) |
| `src/scripts/` | Aussi : l'en-tête qui se pose après le haut de page, l'apparition des blocs au défilement |
| `src/data/site.ts` | Coordonnées, logiciels EZ, repères, équipe : tout ce que le site affirme |
| `src/data/scene.json`, `src/assets/scene/` | La scène, générée par `scripts/build_scene.py` (ne pas modifier à la main) |
| `src/assets/brand/` | Le nom « pyramidal » (`pyramidal-wordmark-dark.svg`), copié sans modification depuis `../brand/logo/` |
| `public/brand/` | Logos Pyramidal et EZ Link, trame de la charte, `pyramidal-logo.js` (le composant `<pyramidal-logo>` de `../motion/web/`), copiés sans modification |
| `src/middleware.ts` | Typographie française (espaces insécables avant `:` `;` `!` `?`), comme sur ez-link.be |

## Le haut de page : « la lueur »

C'est le recto des cartes de visite (`../supports/`, piste `glow`) en plein écran et en temps réel : la trame sombre en léger relief, le symbole lumineux qui éclaire les carreaux voisins. La caméra regarde à la verticale, comme sur la carte : chaque pixel trouve sa surface sans lancer de rayon, puis reçoit l'éclairage de la carte (lumière principale et ombre douce, occlusion, fibres du papier, lumières et émission du symbole, halo, vignette, grain).

- **Les formes sont exactes** : `scripts/build_scene.py` reprend `scene.pattern` des cartes (trame de `../brand/sources/elements.py`, symbole de `../motion/sources/logo.json`) et en tire des champs de distance (`trame.png`, `symbol.png`) et le halo (`halo.png`), 35 Ko en tout. Pour changer la trame ou le symbole, modifier la charte puis relancer `pnpm scene` (environnement Python de `../brand/sources`).
- **Le cadrage** suit l'écran : la trame reste ancrée dans le coin bas droit, le symbole se place à droite du texte sur un écran large, sous le texte sur un téléphone (`FRAME` dans `glow.ts`).
- **Le mouvement** : la trame sort de l'ombre et le symbole s'allume pendant que le nom monte lettre par lettre (mêmes temps et mêmes courbes que le logo animé), puis le slogan mot par mot. La souris porte une lumière douce ; le symbole bat une fois quand elle l'atteint.
- **La sobriété** : le rendu ne tourne que quand quelque chose bouge et que le haut de page est à l'écran ; la résolution baisse d'elle-même sur un processeur graphique lent. Avec « réduire les animations », une image fixe de la scène. Sans WebGL 2, la même image en fichier (`src/assets/hero-still.jpg`, capture de la scène).

## Règles

- Les mêmes que pour ez-link.be : rien ne vient d'ailleurs (CSP `script-src 'self'`, pas de cookie, pas de mesure d'audience, pas de formulaire) ; la charte de `../brand/` ; pas de filets ; peu de texte, rien de répété ; pas de prix.
- **Ne rien affirmer sans source** : coordonnées et chiffres viennent de `src/data/site.ts` (repris d'ez-link.be), l'équipe des cartes de visite (`../supports/sources/cards.py`). Un seul téléphone, celui de la société.
- Les logos ne se retouchent pas, la trame et le symbole non plus : on recopie ou on régénère.
- Le code, les routes et les noms de fichiers sont en anglais ; seuls les textes affichés sont en français.

## Déploiement

Même chaîne que ez-link.be (voir `../EZ Link/el-showcase/README.md`) : chaque push sur `main` lance [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), qui construit l'image Docker, la pousse sur GHCR (`ghcr.io/pyramidal-sprl/py-showcase`) et appelle le webhook de Dokploy (secret `DOKPLOY_DEPLOY_WEBHOOK`).

En ligne depuis le 11/12/2026 :

- **Dokploy** : application « Pyramidal Website » du projet Pyramidal (production). Source Docker `ghcr.io/pyramidal-sprl/py-showcase:latest`, Registry URL `ghcr.io` sans identifiants, Autodeploy actif. Domaines `pyramidal.be` et `www.pyramidal.be`, port 8080, HTTPS Let's Encrypt. Si un domaine sert le certificat par défaut de Traefik, passer son fournisseur de certificat à None, enregistrer, puis le remettre sur Let's Encrypt.
- **Cloudflare** (zone pyramidal.be, SSL « Full ») : seul l'enregistrement A de `pyramidal.be` a changé, vers 51.68.66.234 (proxied). `www` et `ftp` sont des CNAME vers l'apex et suivent. Retour arrière : remettre l'A de l'apex sur 51.68.72.197 (l'ancien Plesk, qui sert toujours `my.pyramidal.be`). La messagerie (MX, SPF, DKIM, autoconfig) est chez Infomaniak et ne dépend pas de l'apex.
- **Dépôt** : `Pyramidal-SPRL/py-showcase` (public). L'ancien site Laravel est conservé sur la branche `legacy`.

Ne toucher à aucun autre enregistrement de la zone (`my.pyramidal.be`, messagerie).

Vérifier l'image en local : `docker build -t py-showcase . && docker run --rm -p 8080:8080 py-showcase`, puis http://127.0.0.1:8080.
