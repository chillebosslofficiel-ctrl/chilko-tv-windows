# Chilko TV — Windows

Application Electron plein écran pour lancer vos plateformes de streaming et contrôler le PC avec une télécommande web locale.

## Démarrage

```powershell
npm install
npm start
```

L’application ouvre un serveur HTTP et WebSocket sur le port `8787` (modifiable avec `CHILKO_PORT`). Scannez le QR code « Télécommande » avec l’iPhone; la page de télécommande est servie directement par le PC. Les plateformes sont intégrées dans la fenêtre unique; utilisez **Échap**, **Retour** ou **Accueil** pour revenir au lanceur. Les commandes directionnelles sont de vrais événements clavier et la saisie distante est insérée dans le champ actif.

Le PC et l’iPhone doivent être sur le **même Wi-Fi** (ou le même partage de connexion). Autorisez le port **8787** du serveur dans le pare-feu Windows sur les réseaux privés. Les raccourcis personnalisés sont conservés dans le stockage local du lanceur et ouvrent leurs pages HTTPS dans le lecteur intégré.

Les favicons des plateformes sont conservés localement dans `renderer/assets/logos` et `remote/assets/logos`. Pour les actualiser depuis le service Google Favicon, exécutez `npm run logos`.

## Installer et mettre à jour

```powershell
npm run build:win
```

`release/` contient le programme d’installation Windows **NSIS** (installation par utilisateur, requise pour les mises à jour intégrées) ainsi qu’un ZIP portable. Une version installée vérifie les GitHub Releases au démarrage. Une mise à jour bloque le lanceur, affiche les notes et le progrès, puis redémarre automatiquement l’application après installation. Les mises à jour automatiques nécessitent une connexion Internet et une installation avec le programme NSIS; la version ZIP portable ne se met pas à jour automatiquement.

Pour créer une nouvelle release depuis `main`, après avoir commité les changements :

```powershell
npm run release -- patch
# ou : npm run release -- minor
```

La commande incrémente la version, crée un commit et un tag annoté, puis pousse la branche et le tag. GitHub Actions compile NSIS/ZIP, publie la Release et ses fichiers `latest.yml`/`.blockmap` utilisés par `electron-updater`.

Les disponibilités et connexions aux services restent soumises aux comptes et conditions de chaque plateforme.

## Licence

MIT — voir [LICENSE](LICENSE).

## Ecosystème et versions

- Application Windows : `1.0.2` avant la prochaine release publiée; `1.0.3` sera créée après le commit de cette mise à jour.
- Télécommande iPhone : `1.0.1`.
- Chilko TV Studio : `1.0.0`.
- Le Studio se lance avec `npm run studio`, gère le catalogue local `games/catalog.json`, les thèmes dynamiques et les versions Patch/Mineure/Majeure.
