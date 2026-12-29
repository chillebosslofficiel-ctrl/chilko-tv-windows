# Chilko TV — Windows

Application Electron plein écran pour lancer vos plateformes de streaming et contrôler le PC avec une télécommande web locale.

## Démarrage

```powershell
npm install
npm start
```

L’application ouvre un serveur HTTP et WebSocket sur le port `8787` (modifiable avec `CHILKO_PORT`). Scannez le QR code « Télécommande » avec l’iPhone; la page de télécommande est servie directement par le PC.

Le PC et l’iPhone doivent être sur le **même Wi-Fi** (ou le même partage de connexion). Autorisez le port **8787** du serveur dans le pare-feu Windows sur les réseaux privés. Les raccourcis personnalisés sont conservés dans le stockage local du lanceur. Utilisez Échap pour revenir du lecteur à l’accueil.

Les pages de plateformes sont ouvertes dans une fenêtre plein écran dédiée. Les disponibilités et connexions aux services restent soumises aux comptes et conditions de chaque plateforme.

## Générer l’application Windows portable

```powershell
npm run build:win
```

Le paquet portable `.zip` est produit dans `release/`; exécutez `Chilko TV.exe` dans le dossier extrait.

## Licence

MIT — voir [LICENSE](LICENSE).
