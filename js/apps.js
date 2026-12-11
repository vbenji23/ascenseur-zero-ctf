/* Ascenseur Zéro — applications (navigateur, cabine, badges, caméras, messagerie, console) */
(function () {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const st = AZ.store.get("state", {});
  const save = () => AZ.store.set("state", st);

  // ================= NAVIGATEUR =================
  const OCCUPANTS = [
    [0, "Accueil Zénith"], [1, "Brasserie Le Palier"], [2, "Crèche Les Petits Pas"], [5, "Cabinet Dentaire Orée"],
    [8, "Lumen Avocats"], [12, "Cabinet Orée Conseil"], [15, "Nimbus Assurances"], [18, "Studio Kairos"],
    [22, "Datavolt"], [27, "Hexaprint"], [30, "Atelier Vertigo"], [32, "Groupe Altis"], [36, "Banque Méridienne"],
    [40, "Pixel & Fils"], [44, "Club Panorama"], [47, "Zénith Immobilier (direction)"], [48, "Terrasse panoramique"]
  ];

  function browser(root) {
    root.innerHTML = `<div class="bw">
      <div class="bw-bar">
        <button class="btn sm" data-b="back" aria-label="Retour">←</button>
        <input class="bw-url" spellcheck="false" aria-label="Adresse">
        <button class="btn sm" data-b="go">Aller</button>
        <button class="btn sm ghost" data-b="src">Code source</button>
        <button class="btn sm ghost" data-b="dev">Outils dev</button>
      </div>
      <div class="bw-marks">
        ${["borne.zenith.local", "wifi.zenith.local", "annuaire.zenith.local", "gtb.zenith.local", "hlx.zenith.local/changelog"].map(u => `<button class="mark" data-u="${u}">${u}</button>`).join("")}
      </div>
      <div class="bw-view"></div>
      <div class="bw-dev" hidden></div>
    </div>`;
    const urlIn = root.querySelector(".bw-url"), view = root.querySelector(".bw-view"), dev = root.querySelector(".bw-dev");
    let cur = "", hist = [], srcMode = false;

    function cookie() { return st.cookieRole || "technicien"; }

    const PAGES = {
      "borne.zenith.local": {
        html: () => `<div class="pg borne"><h2>Bienvenue à la Tour Zénith</h2>
          <p>48 étages · 1 200 occupants · 6 ascenseurs Helix Lifts</p>
          <div class="borne-grid"><div>☕ Brasserie — Ét. 1</div><div>🅿 Parking — Ét. -1 à -4</div><div>🛗 Ascenseurs — Hall Nord</div><div>ℹ Annuaire — annuaire.zenith.local</div></div>
          <p class="muted">Écran tactile hors service. Merci de vous adresser à l'accueil.</p></div>`,
        src: () => `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>Borne accueil — Tour Zénith</title>
  <link rel="stylesheet" href="/static/borne.css">
</head>
<body>
  <h2>Bienvenue à la Tour Zénith</h2>
  <!-- TODO (Kévin) : retirer avant la mise en prod !!! -->
  <!-- jeton de debug : ${AZ.rv(D.rv.f1)} -->
  <!-- la cabine B fait encore des siennes la nuit, voir avec Helix -->
  <div class="borne-grid">…</div>
  <script src="/static/borne.js"></script>
</body>
</html>`
      },
      "wifi.zenith.local": {
        html: () => `<div class="pg wifi"><h2>📶 Zénith-Invités</h2>
          <p>Saisissez le code d'accès remis par l'accueil.</p>
          <form class="row" data-f="wifi"><input name="code" placeholder="Code d'accès" aria-label="Code d'accès"><button class="btn">Se connecter</button></form>
          <p class="out" data-o="wifi">${st.wifi ? esc(st.wifi) : ""}</p></div>`,
        src: () => `<!doctype html>
<html lang="fr">
<body>
  <h2>Zénith-Invités</h2>
  <form id="f"><input id="code"><button>Se connecter</button></form>
  <script>
    // Vérification rapide côté client (le serveur est trop lent)
    const attendu = "EZ-0384";
    document.getElementById("f").onsubmit = (e) => {
      e.preventDefault();
      const code = document.getElementById("code").value;
      if (code.split("").reverse().join("") === attendu) {
        afficherJeton();   // le jeton d'accès est déchiffré avec le code
      } else {
        alert("Code invalide");
      }
    };
  </script>
</body>
</html>`
      },
      "annuaire.zenith.local": {
        html: () => `<div class="pg"><h2>Annuaire des occupants</h2>
          <form class="row" data-f="annu"><input name="q" placeholder="Nom de société" aria-label="Recherche"><button class="btn">Rechercher</button></form>
          <p class="muted mono" data-o="sql"></p>
          <table class="tbl"><thead><tr><th>Étage</th><th>Occupant</th></tr></thead><tbody data-o="annu">
          ${OCCUPANTS.map(o => `<tr><td>${o[0]}</td><td>${esc(o[1])}</td></tr>`).join("")}</tbody></table></div>`,
        src: () => `<!-- annuaire.php -->
<?php
  $q = $_GET['q'];
  $sql = "SELECT etage, nom FROM occupants WHERE visible = 1 AND nom LIKE '%" . $q . "%'";
  // TODO : requête préparée
?>`
      },
      "hlx.zenith.local/changelog": {
        html: () => `<div class="pg"><h2>HLX-9000 — Notes de version</h2>
          <h3>v4.2.1</h3><ul><li>Correction du nivelage au palier 0.</li><li>Le mode service n'est plus documenté dans le manuel utilisateur (demande client).</li></ul>
          <h3>v4.2.0</h3><ul><li>Ajout du masquage d'étages (<code>floor_hidden</code>) : un étage masqué n'a plus de bouton en cabine.</li>
          <li>Mode pompier accessible depuis le panneau cabine : appuyer sur le premier chiffre de l'étage cible, puis le second, puis ALARME, puis à nouveau les deux chiffres. Pratique pour les étages masqués.</li></ul>
          <h3>v4.1.7</h3><ul><li>Interface CAN : identifiant de trame dédié à chaque étage (0x3xF).</li></ul></div>`
      },
    };

    function gtbLogin() {
      return `<div class="pg gtb"><h2>Domotiq BMS</h2><p class="muted">Gestion technique du bâtiment — Tour Zénith</p>
        <form class="col" data-f="gtb"><input name="u" placeholder="Utilisateur" aria-label="Utilisateur"><input name="p" type="password" placeholder="Mot de passe" aria-label="Mot de passe"><button class="btn">Connexion</button></form>
        <p class="out" data-o="gtb"></p></div>`;
    }
    function gtbDash() {
      const floors = []; for (let i = 0; i <= 48; i++) if (i !== 31) floors.push(i);
      const ing = st.cookieOk ? `<div class="card ok"><b>Fonctions ingénieur débloquées.</b><br>Jeton : <span class="mono">${esc(st.cookieOk)}</span></div>` :
        cookie() === "ingenieur" ? "" : `<div class="card muted">🔒 Réglages avancés : réservés au rôle « ingenieur ». Ton rôle : <b>${esc(cookie())}</b></div>`;
      return `<div class="pg gtb"><h2>Domotiq BMS — Tableau de bord</h2>
        <div class="card warn">⚠ Le mot de passe par défaut est toujours actif. ${st.gtb ? `Jeton de session : <span class="mono">${esc(st.gtb)}</span>` : ""}</div>
        ${ing}
        <p>Choisir un étage : ${floors.map(f => `<button class="chip" data-floor="${f}">${f}</button>`).join("")}</p></div>`;
    }
    function gtbFloor(id) {
      if (id === "31") {
        const fl = AZ.unlock("etage", "31");
        return `<div class="pg gtb"><h2>Étage 31 — NADIR (non référencé)</h2>
          <div class="card warn">Cet étage n'apparaît dans aucune liste. Note d'exploitation : <span class="mono">${esc(fl)}</span></div>
          <h3>Capteurs de température — valeurs brutes</h3>
          <table class="tbl"><thead><tr><th>Capteur</th><th>Brut</th></tr></thead><tbody>
          ${D.sensorRaw.map((v, i) => `<tr><td>T31-${String(i + 1).padStart(2, "0")}</td><td class="mono">${v}</td></tr>`).join("")}</tbody></table></div>`;
      }
      const n = parseInt(id, 10);
      if (isNaN(n) || n < -4 || n > 48) return `<div class="pg"><h2>404</h2><p>Étage inconnu.</p></div>`;
      const t = (19 + ((n * 7) % 5) * 0.5).toFixed(1);
      return `<div class="pg gtb"><h2>Étage ${n}</h2><p>Température moyenne : ${t} °C · Ventilation : AUTO · Éclairage : ${n % 3 ? "ON" : "VEILLE"}</p>
        <p class="muted">URL de cette vue : gtb.zenith.local/etage?id=${n}</p></div>`;
    }

    function render(u, push = true) {
      u = (u || "").trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
      if (push && cur) hist.push(cur);
      cur = u; urlIn.value = u; srcMode = false;
      let html;
      if (u === "zenith.local/maintenance-7f3a" || u === "zenith.local" || u === "zenith.local/robots.txt") {
        html = `<div class="pg"><p class="muted">Ce site est très simple : le terminal (curl) suffit.</p></div>`;
      } else if (PAGES[u]) html = PAGES[u].html();
      else if (u === "gtb.zenith.local") html = st.gtbIn ? gtbDash() : gtbLogin();
      else if (u.startsWith("gtb.zenith.local/etage")) {
        const m = u.match(/[?&]id=([^&]*)/);
        html = !st.gtbIn ? gtbLogin() : gtbFloor(m ? decodeURIComponent(m[1]) : "");
      } else html = `<div class="pg"><h2>Impossible d'atteindre ce site</h2><p class="muted">${esc(u)} — DNS_PROBE_FINISHED_NXDOMAIN</p></div>`;
      view.innerHTML = html;
      renderDev();
    }
    function showSrc() {
      const base = cur.split("?")[0];
      let s = PAGES[base] && PAGES[base].src ? PAGES[base].src() : "<!-- rien d'intéressant dans le code source de cette page -->";
      if (base.startsWith("gtb.zenith.local")) s = `<!-- Domotiq BMS 3.8 -->\n<script>\n  // le rôle est lu depuis le cookie "role"\n  if (getCookie("role") === "ingenieur") afficherReglagesAvances();\n</script>`;
      srcMode = !srcMode;
      if (srcMode) view.innerHTML = `<pre class="src">${esc(s)}</pre>`; else render(cur, false);
    }
    function renderDev() {
      if (!cur.startsWith("gtb.zenith.local") || !st.gtbIn) { dev.innerHTML = `<p class="muted">Aucun cookie pour ce domaine.</p>`; return; }
      dev.innerHTML = `<h4>Cookies — gtb.zenith.local</h4>
        <table class="tbl"><tr><th>Nom</th><th>Valeur</th><th></th></tr>
        <tr><td class="mono">session</td><td class="mono">a8f3…91c2</td><td></td></tr>
        <tr><td class="mono">role</td><td><input class="ck" value="${esc(cookie())}" aria-label="Valeur du cookie role"></td><td><button class="btn sm" data-b="ck">Enregistrer</button></td></tr></table>`;
    }

    root.addEventListener("click", e => {
      const b = e.target.closest("[data-b],[data-u],[data-floor]");
      if (!b) return;
      if (b.dataset.u) return render(b.dataset.u);
      if (b.dataset.floor) return render("gtb.zenith.local/etage?id=" + b.dataset.floor);
      const k = b.dataset.b;
      if (k === "go") render(urlIn.value);
      if (k === "back" && hist.length) render(hist.pop(), false);
      if (k === "src") showSrc();
      if (k === "dev") dev.hidden = !dev.hidden;
      if (k === "ck") {
        st.cookieRole = dev.querySelector(".ck").value.trim(); save();
        const r = AZ.unlock("cookie", st.cookieRole);
        if (r) { st.cookieOk = r; save(); }
        render(cur, false);
      }
    });
    urlIn.addEventListener("keydown", e => { if (e.key === "Enter") render(urlIn.value); });
    root.addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target, t = f.dataset.f;
      if (t === "wifi") {
        const r = AZ.unlock("wifi", f.code.value.trim());
        const o = view.querySelector('[data-o="wifi"]');
        if (r) { st.wifi = "Connecté ! Jeton d'accès : " + r; save(); o.textContent = st.wifi; o.className = "out ok"; }
        else { o.textContent = "Code invalide."; o.className = "out bad"; }
      }
      if (t === "annu") {
        const q = f.q.value;
        view.querySelector('[data-o="sql"]').textContent = `SELECT etage, nom FROM occupants WHERE visible = 1 AND nom LIKE '%${q}%'`;
        const body = view.querySelector('[data-o="annu"]');
        const quotes = (q.match(/'/g) || []).length;
        if (/'\s*(or|\|\|)\s*('?\w*'?\s*=\s*'?\w*|1|true)/i.test(q) || /'\s*or\s+.+--/i.test(q)) {
          const all = OCCUPANTS.concat([[31, "[NON PUBLIÉ] NADIR — " + AZ.rv(D.rv.f5)]]).sort((x, y) => x[0] - y[0]);
          body.innerHTML = all.map(o => `<tr${o[0] === 31 ? ' class="hl"' : ""}><td>${o[0]}</td><td>${esc(o[1])}</td></tr>`).join("");
        } else if (quotes % 2 === 1) {
          body.innerHTML = `<tr><td colspan="2" class="bad mono">SQL error: You have an error in your SQL syntax near '${esc(q)}%'</td></tr>`;
        } else {
          const r = OCCUPANTS.filter(o => o[1].toLowerCase().includes(q.toLowerCase()));
          body.innerHTML = r.map(o => `<tr><td>${o[0]}</td><td>${esc(o[1])}</td></tr>`).join("") || `<tr><td colspan="2" class="muted">Aucun résultat.</td></tr>`;
        }
      }
      if (t === "gtb") {
        const r = AZ.unlock("gtb", f.u.value.trim() + ":" + f.p.value);
        if (r) { st.gtbIn = true; st.gtb = r; save(); render("gtb.zenith.local", false); }
        else view.querySelector('[data-o="gtb"]').textContent = "Identifiants incorrects.";
      }
    });
    render("borne.zenith.local", false);
  }

  // ================= CABINE =================
  function cabin(root) {
    const btns = [];
    for (let i = 48; i >= 0; i--) btns.push(i);
    root.innerHTML = `<div class="cabin">
      <div class="cabin-panel">
        <div class="lcd" aria-live="polite"><span class="lcd-arrow">▲</span><span class="lcd-floor">00</span></div>
        <div class="cabin-btns">${btns.map(f => f === 31 ? `<span class="cb blank" aria-hidden="true"></span>` : `<button class="cb" data-k="${f}">${f}</button>`).join("")}</div>
        <div class="cabin-row"><button class="cb wide" data-k="OUVRIR">◀▶</button><button class="cb wide" data-k="FERMER">▶◀</button><button class="cb wide alarm" data-k="ALARME">🔔</button></div>
        <p class="tiny">HELIX LIFTS · HLX-9000 · Cabine B · 630 kg · 8 pers.</p>
      </div>
      <div class="cabin-side">
        <div class="card"><h3>Écran de diagnostic</h3><pre class="cabin-log mono"></pre></div>
        <div class="card"><h3>📞 Téléphone d'urgence</h3><p class="muted">Dernier appel enregistré : 11/12 03:14, durée 0:41, aucun interlocuteur.</p>
          <button class="btn sm" data-k="PHONE">Rejouer l'enregistrement</button><pre class="phone mono"></pre></div>
      </div></div>`;
    const lcd = root.querySelector(".lcd-floor"), log = root.querySelector(".cabin-log");
    let seq = [];
    const say = t => { log.textContent = (t + "\n" + log.textContent).split("\n").slice(0, 8).join("\n"); };
    root.addEventListener("click", e => {
      const b = e.target.closest("[data-k]"); if (!b) return;
      const k = b.dataset.k;
      if (k === "PHONE") {
        root.querySelector(".phone").textContent = "[bip] [bip]\nTouches composées :\n555 444 333 8 444 33 777\n[raccroché]";
        return;
      }
      seq.push(k); seq = seq.slice(-5);
      b.classList.add("lit"); setTimeout(() => b.classList.remove("lit"), 400);
      const r = AZ.unlock("panel", seq.join("-"));
      if (r) {
        lcd.textContent = "31"; say("MODE POMPIER ACTIVÉ — destination 31"); say("Code d'intervention : " + r);
        st.panel = r; save(); seq = []; return;
      }
      if (/^\d+$/.test(k)) { say("Appel cabine : étage " + k); lcd.textContent = String(k).padStart(2, "0"); }
      else say(k === "ALARME" ? "Alarme : appel du centre de télésurveillance… pas de réponse." : "Porte : " + k.toLowerCase());
    });
    if (st.panel) say("Code d'intervention : " + st.panel);
  }

  // ================= BADGES =================
  function badges(root) {
    root.innerHTML = `<div class="grid2">
      <div class="badge-card">
        <div class="badge-top">TOUR ZÉNITH<span>VISITEUR</span></div>
        <div class="badge-body"><div class="badge-photo">?</div><div><b>Invité audit</b><br>Valable le 11/12/2026<br>Accès : Hall, Ét. 0</div></div>
        <div class="badge-data mono">data: ${D.b64badge}</div>
      </div>
      <div class="card"><h3>Proxmark — émulateur de badge</h3>
        <p class="muted">Les lecteurs de la tour (HID 125 kHz) ne lisent que l'UID. Saisis un UID (8 caractères hexadécimaux) et présente-le au lecteur du palier 31.</p>
        <form class="row" data-f="uid"><input name="uid" placeholder="ex : 04A1B2C3" class="mono" aria-label="UID"><button class="btn">Émuler</button></form>
        <p class="out" data-o="uid">${st.uid ? "Porte du palier 31 : OUVERTE — " + esc(st.uid) : ""}</p></div></div>`;
    root.addEventListener("submit", e => {
      e.preventDefault();
      const v = e.target.uid.value.replace(/[^0-9a-f]/gi, "").toUpperCase();
      const o = root.querySelector('[data-o="uid"]');
      const r = AZ.unlock("uid", v);
      if (r) { st.uid = r; save(); o.textContent = "Porte du palier 31 : OUVERTE — " + r; o.className = "out ok"; }
      else { o.textContent = v.length === 8 ? "Lecteur : badge " + v + " non autorisé au palier 31." : "UID invalide (8 caractères hexadécimaux)."; o.className = "out bad"; }
    });
  }

  // ================= CAMÉRAS =================
  function cameras(root) {
    const frames = [];
    for (let i = 300; i <= 324; i += 2) frames.push(String(i).padStart(4, "0"));
    if (!frames.includes("0313")) frames.splice(7, 0, "0313");
    const sum = f => f === "0313" ? "e3b1c0de9a7f" : "4f2a91c0d7e3";
    root.innerHTML = `<div class="grid2">
      <div class="card"><h3>CAM-31A <span class="tag">non inventoriée</span></h3>
        <div class="cam-img"><span>REC ● 03:13:07</span><div class="cam-scene"></div></div>
        <button class="btn sm" data-c="meta">Voir les métadonnées</button><pre class="mono meta"></pre></div>
      <div class="card"><h3>CAM-B-PALIER — flux en boucle</h3>
        <p class="muted">Images extraites de l'enregistreur. Empreinte tronquée affichée sous chaque image.</p>
        <div class="frames">${frames.map(f => `<button class="frame" data-fr="${f}"><span>frame_${f}</span><small class="mono">${sum(f)}</small></button>`).join("")}</div>
        <p class="out" data-o="fr"></p></div></div>`;
    root.addEventListener("click", e => {
      const m = e.target.closest('[data-c="meta"]');
      if (m) root.querySelector(".meta").textContent =
`Fabricant       : Vigilo
Modèle          : VG-4K Dôme
Horodatage      : 2026:12:11 03:13:07
Résolution      : 3840x2160
GPS             : (vide)
Commentaire     : ${D.b32cam}`;
      const fr = e.target.closest("[data-fr]");
      if (fr) {
        const o = root.querySelector('[data-o="fr"]');
        o.textContent = fr.dataset.fr === "0313"
          ? "frame_0313 : on distingue un reflet dans la porte de la cabine… un papier collé : " + AZ.rv(D.rv.f19)
          : `frame_${fr.dataset.fr} : palier vide, porte fermée.`;
      }
    });
  }

  // ================= MESSAGERIE =================
  function mail(root) {
    const regl = ["Merci de signaler toute anomalie au PC sécurité.", "Aucun badge ne doit être prêté, même entre collègues.",
      "Chaque intervention en gaine est consignée au registre.", "Hors des heures ouvrées, l'étage technique est fermé.",
      "Il est interdit de bloquer les portes palières.", "Nul ne pénètre en cuvette sans consignation électrique.",
      "En cas d'alarme, rejoindre le point de rassemblement.", "Respecter la charge maximale indiquée en cabine.",
      "Interdiction de fumer dans les locaux techniques.", "Escaliers de secours : toujours dégagés."];
    const MSGS = [
      { from: "PC Sécurité", sub: "Cabine B — encore", body: "La cabine B est encore montée cette nuit à 03h13. Le panneau affichait 31. On n'a pas de 31. Quelqu'un chez Helix peut nous expliquer ?" },
      { from: "Helix Lifts", sub: "RE: Cabine B — encore", body: "Bonjour, nos équipes n'interviennent jamais la nuit. Le contrôleur HLX-9000 est conforme. Cordialement, le service client Helix." },
      { from: "inconnu@nadir31", sub: "pour N.", body: D.vig },
      { from: "Facility Management", sub: "📌 Règlement intérieur — étage technique", body: regl.join("\n") },
      { from: "Direction", sub: "Audit", body: "Un auditeur est sur site aujourd'hui. Donnez-lui accès à tout ce qu'il demande. Et trouvez-moi ce Liftier." },
    ];
    root.innerHTML = `<div class="mail"><ul class="mail-list">${MSGS.map((m, i) => `<li><button data-m="${i}"><b>${esc(m.from)}</b><span>${esc(m.sub)}</span></button></li>`).join("")}</ul>
      <article class="mail-body"><p class="muted">Sélectionne un message.</p></article></div>`;
    root.addEventListener("click", e => {
      const b = e.target.closest("[data-m]"); if (!b) return;
      root.querySelectorAll("[data-m]").forEach(x => x.classList.toggle("on", x === b));
      const m = MSGS[+b.dataset.m];
      root.querySelector(".mail-body").innerHTML = `<h3>${esc(m.sub)}</h3><p class="muted">De : ${esc(m.from)}</p><pre class="mail-text">${esc(m.body)}</pre>`;
    });
  }

  // ================= CONSOLE FINALE =================
  function finalConsole(root) {
    root.innerHTML = `<div class="final">
      <div class="lcd big"><span class="lcd-arrow">▲</span><span class="lcd-floor">${st.final ? "00" : "31"}</span></div>
      <h2>Console de sécurité — Cabine B</h2>
      <p class="muted">La cabine B est programmée pour monter au 31 à 03:13. Saisis le code d'arrêt d'urgence du Liftier.</p>
      <form class="row" data-f="final"><input name="c" class="mono" placeholder="CODE ARRÊT" aria-label="Code d'arrêt"><button class="btn danger">Arrêter</button></form>
      <p class="out ${st.final ? "ok" : ""}" data-o="final">${st.final ? "Cabine B immobilisée. " + esc(st.final) : ""}</p></div>`;
    root.addEventListener("submit", e => {
      e.preventDefault();
      const r = AZ.unlock("final", e.target.c.value.trim().toUpperCase());
      const o = root.querySelector('[data-o="final"]');
      if (r) { st.final = r; save(); o.textContent = "Cabine B immobilisée. Le Liftier est démasqué. " + r; o.className = "out ok"; root.querySelector(".lcd-floor").textContent = "00"; }
      else { o.textContent = "Code refusé. La cabine reste programmée."; o.className = "out bad"; }
    });
  }

  window.APPS = { browser, cabin, badges, cameras, mail, finalConsole };
})();
