# 🛗 Ascenseur Zéro — CTF

> Depuis trois semaines, la cabine B de la Tour Zénith monte chaque nuit à 03h13 vers un étage qui n'existe sur aucun plan : **le 31**.

CTF jouable entièrement dans le navigateur, sur le thème de la **sécurité d'un gratte-ciel intelligent** : borne d'accueil, Wi-Fi invité, gestion technique du bâtiment (GTB / BACnet), contrôleur d'ascenseurs, bus CAN, badges RFID, caméras de surveillance… jusqu'au mystérieux 31e étage.

## Jouer

- En ligne : activer GitHub Pages sur la branche `main` du dépôt, puis ouvrir l'URL fournie.   https://vbenji23.github.io/ascenseur-zero-ctf/
- En local : ouvrir `index.html` dans un navigateur, sans serveur ni installation.

## Contenu

| Chapitre | Thème | Drapeaux | Points |
|---|---|---|---|
| 1 | Le Hall : reconnaissance web | 5 | 50 chacun |
| 2 | La GTB : gestion technique du bâtiment | 5 | 100 chacun |
| 3 | La Machinerie : contrôleur d'ascenseur, firmware, CAN | 5 | 150 chacun |
| 4 | Badges & Caméras : RFID, vidéosurveillance, crypto | 5 | 200 chacun |
| 5 | Le 31e étage : SSH, élévation de privilèges, final | 5 | 250 chacun |

**25 drapeaux · 3 750 points** · format `ZENITH{...}`

Outils intégrés : terminal simulé, navigateur avec code source et outils de développement, panneau de cabine, émulateur de badge, visionneuse de caméras, messagerie de maintenance.

Outils externes conseillés : [CyberChef](https://gchq.github.io/CyberChef/), une table ASCII et un peu de patience.

## Règles

- Tout est fictif : la Tour Zénith, ses occupants, `*.zenith.local` et `10.31.0.0/24` n'existent que dans ce jeu.
- Les drapeaux sont vérifiés par empreinte SHA-256 et les révélations sont chiffrées : lire le code source ne t'apprendra pas grand-chose.
- La progression est enregistrée dans le navigateur (localStorage).

## Structure

```
index.html      page du jeu
style.css       styles
js/data.js      données chiffrées du jeu
js/core.js      SHA-256, déchiffrement, drapeaux, score
js/terminal.js  terminal simulé
js/apps.js      navigateur, cabine, badges, caméras, messagerie, console
js/main.js      navigation et tableau des drapeaux
```

---

Projet réalisé par Benjamin Vincenti, étudiant en cybersécurité à Guardia Cybersecurity School.
