/* Ascenseur Zéro — noyau : hash, décodage, drapeaux, score */
(function () {
  // ---------- SHA-256 (pur JS, fonctionne aussi en file://) ----------
  function sha256Bytes(bytes) {
    const K = new Uint32Array([
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
    const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const l = bytes.length, bitLen = l * 8;
    const n = ((l + 9 + 63) >> 6) << 6;
    const m = new Uint8Array(n); m.set(bytes); m[l] = 0x80;
    const dv = new DataView(m.buffer);
    dv.setUint32(n - 4, bitLen >>> 0); dv.setUint32(n - 8, Math.floor(bitLen / 4294967296));
    const W = new Uint32Array(64);
    const r = (x, k) => (x >>> k) | (x << (32 - k));
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = r(W[i-15],7) ^ r(W[i-15],18) ^ (W[i-15] >>> 3);
        const s1 = r(W[i-2],17) ^ r(W[i-2],19) ^ (W[i-2] >>> 10);
        W[i] = (W[i-16] + s0 + W[i-7] + s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = r(e,6) ^ r(e,11) ^ r(e,25);
        const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
        const S0 = r(a,2) ^ r(a,13) ^ r(a,22);
        const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0]+=a; H[1]+=b; H[2]+=c; H[3]+=d; H[4]+=e; H[5]+=f; H[6]+=g; H[7]+=h;
    }
    const out = new Uint8Array(32);
    const ov = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) ov.setUint32(i * 4, H[i]);
    return out;
  }
  const enc = s => new TextEncoder().encode(s);
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
  const sha = s => hex(sha256Bytes(enc(s)));

  // ---------- décodage des révélations ----------
  function rv(s) {
    const raw = atob(s.split("").reverse().join(""));
    const k = "Z3N1TH";
    let o = "";
    for (let i = 0; i < raw.length; i++) o += String.fromCharCode(raw.charCodeAt(i) ^ k.charCodeAt(i % k.length));
    return o;
  }
  // déchiffre une révélation protégée par le secret trouvé par le joueur
  function unlock(name, secret) {
    if (sha(secret) !== D.chk[name]) return null;
    const k = sha256Bytes(enc("k:" + secret));
    const c = D.kx[name].match(/../g).map(h => parseInt(h, 16));
    return String.fromCharCode(...c.map((x, i) => x ^ k[i % 32]));
  }

  // ---------- stockage ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem("az_" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("az_" + k, JSON.stringify(v)); } catch (e) {} }
  };

  // ---------- challenges ----------
  const CHAPTERS = [
    { n: 1, name: "Le Hall", pts: 50 },
    { n: 2, name: "La GTB", pts: 100 },
    { n: 3, name: "La Machinerie", pts: 150 },
    { n: 4, name: "Badges & Caméras", pts: 200 },
    { n: 5, name: "Le 31e étage", pts: 250 },
  ];
  const CH = [
    // Chapitre 1
    [1, 1, "Code source du hall", "La borne d'accueil du rez-de-chaussée a été développée à la va-vite. Les développeurs oublient toujours quelque chose.", "Le navigateur sait montrer ce que la page ne montre pas."],
    [2, 1, "Les robots n'entrent pas", "Le site principal de la tour indique aux moteurs de recherche où ne pas aller. C'est justement là qu'il faut aller.", "Un fichier texte bien connu, à la racine de zenith.local. Le terminal sait faire des requêtes HTTP."],
    [3, 1, "Badge visiteur", "On t'a remis un badge visiteur à l'accueil. Regarde-le de plus près.", "Des lettres, des chiffres, et parfois un « = » à la fin…"],
    [4, 1, "Portail captif", "Le Wi-Fi invité demande un code d'accès. Personne ne te l'a donné.", "Où est faite la vérification ? Côté serveur… ou côté client ?"],
    [5, 1, "L'annuaire des occupants", "L'annuaire liste toutes les sociétés, étage par étage. Un étage manque à l'appel.", "La recherche parle directement à une base de données. Une apostrophe change tout."],
    // Chapitre 2
    [6, 2, "Identifiants d'usine", "La GTB (gestion technique du bâtiment) Domotiq protège son interface par un mot de passe. A-t-il seulement été changé ?", "Les manuels d'installation traînent souvent sur les partages."],
    [7, 2, "Étage interdit", "Le tableau de bord de la GTB ne propose pas tous les étages. L'URL, elle, n'a pas de liste déroulante.", "IDOR : la ressource change quand on change l'identifiant."],
    [8, 2, "Promotion express", "Ton compte GTB a le rôle « technicien ». Certaines fonctions sont réservées aux ingénieurs.", "Qui décide de ton rôle : le serveur, ou une donnée stockée dans ton navigateur ?"],
    [9, 2, "BACnet bavard", "Les automates du bâtiment parlent BACnet, sans authentification. L'un d'eux a une description bizarre.", "bacnet scan, puis bacnet read. La description n'est pas du texte… pas encore."],
    [10, 2, "Capteurs bavards", "Les capteurs de température du 31 remontent des valeurs brutes qui n'ont rien de températures.", "Des nombres entre 48 et 125… une table bien connue."],
    // Chapitre 3
    [11, 3, "Mode pompier", "La cabine B n'a pas de bouton 31. Pourtant, elle s'y arrête la nuit. Le constructeur a peut-être laissé une porte dérobée.", "Les notes de version du contrôleur HLX-9000 en disent trop."],
    [12, 3, "Trajets nocturnes", "Le contrôleur journalise chaque trajet. Un technicien y a laissé un commentaire… à sa façon.", "César aimait décaler les lettres. De 13, par exemple."],
    [13, 3, "Firmware", "Le firmware du contrôleur est disponible dans tes documents. Tout firmware contient du texte lisible.", "strings. Puis lire à l'envers ce qui semble à l'envers."],
    [14, 3, "Bus CAN", "La cabine et le contrôleur discutent sur un bus CAN. Une trame revient en boucle avec un identifiant qui rappelle quelque chose.", "candump, puis convertir les octets hexadécimaux en ASCII."],
    [15, 3, "Téléphone d'urgence", "Le téléphone de la cabine a enregistré un dernier appel : une suite de touches. Le drapeau est ZENITH{mot_en_minuscules}.", "Les vieux téléphones écrivaient des SMS en appuyant plusieurs fois sur la même touche."],
    // Chapitre 4
    [16, 4, "Le code PIN de Nadir", "L'export de la base des badges contient des empreintes de codes PIN. Celui du mystérieux occupant du 31 est faible. Le drapeau est ZENITH{pin_en_clair}.", "Une liste de mots du métier, un outil de cassage… le terminal a ce qu'il faut."],
    [17, 4, "Clone de badge", "Les lecteurs RFID de la tour ne vérifient que l'UID du badge. Et tu sais quel badge monte au 31.", "L'UID apparaît dans les journaux du contrôleur d'ascenseur."],
    [18, 4, "Métadonnées", "La caméra CAM-31A n'a officiellement jamais existé. Ses images, si.", "Regarde le champ « Commentaire ». Un alphabet de 32 caractères…"],
    [19, 4, "La boucle", "Le flux de la caméra du palier B tourne en boucle depuis des semaines. Une image n'est pas comme les autres.", "Compare les empreintes des images."],
    [20, 4, "Message chiffré", "Un message adressé à Nadir traîne dans la messagerie de maintenance. Chiffré, mais à l'ancienne.", "Chiffrement polyalphabétique. La clé ? Le nom de celui qui a construit les ascenseurs."],
    // Chapitre 5
    [21, 5, "Règlement intérieur", "Le règlement de l'étage technique est affiché dans la messagerie. Il dit plus que ce qu'il dit. Le drapeau est ZENITH{mot_en_minuscules}.", "Lis-le verticalement."],
    [22, 5, "Connexion au 31", "Le serveur du 31e étage accepte SSH. Il te manque juste le mot de passe de Nadir.", "Tu l'as peut-être déjà déchiffré."],
    [23, 5, "Vers root", "Nadir peut lancer une seule commande en root. Une seule suffit.", "sudo -l. Puis GTFOBins : certains lecteurs de fichiers savent lancer un shell."],
    [24, 5, "Ordre final", "Le fichier d'ordres du Liftier est chiffré. Mal.", "XOR sur un octet. Lequel ? Pense à l'étage."],
    [25, 5, "Ascenseur Zéro", "Arrête le Liftier avant que la cabine B ne monte une dernière fois. Utilise la console de sécurité.", "Le code d'arrêt est dans l'ordre final."],
  ];

  const solved = new Set(store.get("solved", []));
  function points(id) { return CHAPTERS[CH[id - 1][1] - 1].pts; }
  function score() { let s = 0; solved.forEach(id => s += points(id)); return s; }
  function maxScore() { return CH.reduce((s, c) => s + CHAPTERS[c[1] - 1].pts, 0); }
  function submit(id, flag) {
    if (sha(flag.trim()) === D.flagHashes[id]) {
      solved.add(id); store.set("solved", [...solved]);
      return true;
    }
    return false;
  }
  function reset() { solved.clear(); store.set("solved", []); store.set("state", {}); }

  window.AZ = { sha, rv, unlock, store, CHAPTERS, CH, solved, points, score, maxScore, submit, reset };
})();
