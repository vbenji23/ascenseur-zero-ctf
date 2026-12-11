/* Ascenseur Zéro — navigation et tableau des drapeaux */
(function () {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const views = {}; const built = {};

  function updateScore() {
    document.querySelector("#score").textContent = `${AZ.score()} / ${AZ.maxScore()} pts`;
    document.querySelector("#count").textContent = `${AZ.solved.size}/25`;
    const fl = Math.round(AZ.solved.size / 25 * 48);
    document.querySelector("#hdr-floor").textContent = String(fl).padStart(2, "0");
    const bar = document.querySelector("#progress i"); if (bar) bar.style.width = (AZ.solved.size / 25 * 100) + "%";
  }

  function flags(root) {
    root.innerHTML = AZ.CHAPTERS.map(ch => `<section class="chap"><h2><span class="chap-n">CH.${ch.n}</span> ${ch.name} <small>${ch.pts} pts / drapeau</small></h2>
      <div class="chals">${AZ.CH.filter(c => c[1] === ch.n).map(c => `
        <div class="chal ${AZ.solved.has(c[0]) ? "done" : ""}" data-id="${c[0]}">
          <div class="chal-h"><span class="chal-id">#${String(c[0]).padStart(2, "0")}</span><b>${esc(c[2])}</b><span class="chal-st">${AZ.solved.has(c[0]) ? "✔ validé" : ""}</span></div>
          <p>${esc(c[3])}</p>
          <details><summary>Indice</summary><p>${esc(c[4])}</p></details>
          <form class="row"><input name="f" class="mono" placeholder="ZENITH{...}" aria-label="Drapeau ${c[0]}"><button class="btn sm">Valider</button></form>
          <p class="out"></p></div>`).join("")}</div></section>`).join("");
    root.addEventListener("submit", e => {
      e.preventDefault();
      const card = e.target.closest(".chal"), id = +card.dataset.id, o = card.querySelector(".out");
      if (AZ.submit(id, e.target.f.value)) {
        card.classList.add("done"); card.querySelector(".chal-st").textContent = "✔ validé";
        o.textContent = `Drapeau validé : +${AZ.points(id)} pts`; o.className = "out ok"; updateScore();
        if (AZ.solved.size === 25) o.textContent += " — Tour Zénith reprise. Bravo !";
      } else { o.textContent = "Mauvais drapeau."; o.className = "out bad"; }
    });
  }

  function mission(root) {
    root.innerHTML = `<div class="mission">
      <div class="hero"><div class="tower" aria-hidden="true">${Array.from({ length: 48 }, (_, i) => `<i class="${47 - i === 30 ? "ghost" : ""}"></i>`).join("")}</div>
      <div><p class="kicker">Audit de sécurité · Tour Zénith · 48 étages</p>
      <h1>Ascenseur Zéro</h1>
      <p class="lead">Depuis trois semaines, la cabine B monte chaque nuit à 03h13 vers un étage qui n'existe sur aucun plan : <b>le 31</b>. Ni la GTB ni le PC sécurité ne voient rien. Les agents parlent d'un « Liftier ».</p>
      <p>Tu es l'auditeur mandaté par Zénith Immobilier. Remonte la tour étage par étage : la borne du hall, la gestion technique du bâtiment, la machinerie des ascenseurs, les badges et les caméras… jusqu'au 31.</p>
      <ul class="facts"><li><b>25</b> drapeaux</li><li><b>5</b> chapitres</li><li>Format <span class="mono">ZENITH{...}</span></li><li>Tout se joue dans ce navigateur</li></ul>
      <button class="btn" data-go="flags">Voir les drapeaux</button> <button class="btn ghost" data-go="term">Ouvrir le terminal</button></div></div>
      <div class="card"><h3>Règles</h3><ul>
        <li>Le périmètre est entièrement fictif : <span class="mono">*.zenith.local</span> et <span class="mono">10.31.0.0/24</span> n'existent que dans ce jeu.</li>
        <li>Lire le code source du dépôt GitHub, c'est tricher : les drapeaux y sont chiffrés de toute façon.</li>
        <li>Outils externes autorisés et conseillés : CyberChef, un décodeur Base32/Base64, une table ASCII.</li>
        <li>Ta progression est enregistrée dans ce navigateur.</li></ul>
        <button class="btn sm ghost" data-go="reset">Réinitialiser la progression</button></div></div>`;
  }

  const APPS = [
    ["mission", "🏢", "Mission", mission],
    ["flags", "🚩", "Drapeaux", flags],
    ["term", "⌨", "Terminal", r => { built.t = makeTerminal(r); }],
    ["web", "🌐", "Navigateur", window.APPS.browser],
    ["cabin", "🛗", "Cabine B", window.APPS.cabin],
    ["badge", "🪪", "Badges", window.APPS.badges],
    ["cam", "📹", "Caméras", window.APPS.cameras],
    ["mail", "✉", "Messagerie", window.APPS.mail],
    ["final", "⏻", "Console finale", window.APPS.finalConsole],
  ];

  function show(id) {
    if (id === "reset") { if (confirm("Effacer toute ta progression ?")) { AZ.reset(); location.reload(); } return; }
    document.querySelectorAll(".nav button").forEach(b => b.classList.toggle("on", b.dataset.app === id));
    document.querySelectorAll(".view").forEach(v => v.hidden = v.dataset.app !== id);
    const v = views[id];
    if (!v.dataset.built) { APPS.find(a => a[0] === id)[3](v); v.dataset.built = 1; }
    if (id === "term" && built.t) built.t.focus();
    try { history.replaceState(null, "", "#" + id); } catch (e) {}
  }

  window.addEventListener("DOMContentLoaded", () => {
    const nav = document.querySelector(".nav"), main = document.querySelector("main");
    APPS.forEach(([id, ic, name]) => {
      nav.insertAdjacentHTML("beforeend", `<button data-app="${id}"><span class="ic" aria-hidden="true">${ic}</span>${name}</button>`);
      const v = document.createElement("section"); v.className = "view view-" + id; v.dataset.app = id; v.hidden = true;
      main.appendChild(v); views[id] = v;
    });
    nav.addEventListener("click", e => { const b = e.target.closest("[data-app]"); if (b) show(b.dataset.app); });
    main.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) show(b.dataset.go); });
    updateScore();
    const h = location.hash.slice(1);
    show(APPS.some(a => a[0] === h) ? h : "mission");
  });
})();
