/* Ascenseur Zéro — terminal simulé */
(function () {
  const WORDS = ["cabine","gaine","treuil","poulie","palier","parachute","limiteur","contrepoids","machinerie",
    "cuvette","amortisseur","guide","coulisseau","variateur","manoeuvre","nivelage","seuil","linteau","operateur",
    "verrouillage","serrure","cable","tambour","frein","moteur","armoire","tableau","bouton","alarme","interphone",
    "ventilation","eclairage","plafonnier","miroir","main-courante","plinthe","porte","vantail","faisceau","cellule"];

  const fwStrings = () => [
    "HLX-9000 bootloader v2.3", "Copyright (c) Helix Lifts SA", "/dev/mtdblock2", "init: starting can0",
    "can0: bitrate 125000", "door_ctrl: timeout", "overload: 630kg", "ERR_SAFETY_CHAIN", "mode=NORMAL",
    "mode=INSPECTION", "mode=POMPIER", "floor_table: 0-48", "floor_hidden: 31", "service_user=helix",
    "debug_uart=disabled", "watchdog: armed", D.revFw, "landing_call_queue", "car_call_queue",
    "dispatch: nearest_car", "fw_sig: 3a9f...e1c0 (UNVERIFIED)", "GCC: (GNU) 9.3.0", ".text", ".rodata", ".bss"
  ];

  const LOCAL = {
    "/home/pentest/mission.txt":
`ORDRE DE MISSION — Audit Tour Zénith
Client : Zénith Immobilier (gestionnaire de la tour, 48 étages)
Périmètre : tout ce qui est joignable sur 10.31.0.0/24 et *.zenith.local

Contexte : depuis trois semaines, la cabine B s'arrête la nuit à un
étage qui n'existe pas sur les plans : le 31. Les agents de sécurité
parlent d'un « Liftier ». La direction veut savoir qui, comment, et
surtout l'arrêter.

Tes documents récupérés sur le partage technique sont dans /docs.
Bonne chance.`,
    "/docs/manuel_installation_domotiq.txt":
`DOMOTIQ BMS — Guide d'installation rapide (rév. 2019)
------------------------------------------------------
1. Brancher l'unité centrale sur le réseau technique.
2. Accéder à l'interface web (gtb.zenith.local).
3. Identifiants par défaut :
     utilisateur : admin
     mot de passe : Domotiq2019!
4. IMPORTANT : changer le mot de passe à la première connexion.
5. Le port BACnet/IP (47808/udp) est ouvert sans authentification
   pour faciliter la mise en service.`,
    "/docs/vocabulaire_ascensoriste.txt": WORDS.join("\n"),
    "/docs/badges_export.csv":
`id;uid;titulaire;etage;pin_sha256
1001;04A1B2C3;Accueil Zénith;0;${AZ.sha("accueil2024")}
1002;04A1B2C4;Sécurité PC;0;${AZ.sha("Securite#PC!88")}
1003;0B77E2A1;Cabinet Orée;12;${AZ.sha("Oree*Conseil_2023")}
1004;0B77E2A9;Helix Lifts (maint.);-1;${AZ.sha("helix-maint-7741")}
1005;7A310013;M. NADIR;31;${D.nadirHash}
1006;0C10FFEE;Zénith Immobilier;47;${AZ.sha("Z3n1th-Direction")}`,
    "/docs/firmware_hlx.bin": null,
    "/var/log/hlx/trips.log":
`# HLX-9000 — journal des trajets cabine B
2026-12-08 22:41:07 B  0 -> 18  badge=0B77E2A1
2026-12-08 23:02:51 B 18 ->  0  badge=0B77E2A1
2026-12-09 03:13:00 B  0 -> 31  badge=7A310013  MODE=POMPIER
2026-12-09 03:47:12 B 31 ->  0  badge=7A310013  MODE=POMPIER
2026-12-09 07:58:30 B  0 -> 47  badge=0C10FFEE
2026-12-10 03:13:00 B  0 -> 31  badge=7A310013  MODE=POMPIER
2026-12-10 03:51:44 B 31 ->  0  badge=7A310013  MODE=POMPIER
# note technicien : je ne signe pas ça en clair -> ${D.rot12}
2026-12-11 03:13:00 B  0 -> 31  badge=7A310013  MODE=POMPIER`,
  };

  const REMOTE_USER = {
    "/home/nadir/.flag": "__SSHFLAG__",
    "/home/nadir/journal.txt":
`J-3. Personne ne regarde jamais le 31. Les plans s'arrêtent à 30 puis
reprennent à 32 : un étage technique, oublié de tout le monde.
J-2. Le contrôleur obéit au mode pompier. La GTB ne voit rien.
J-1. Les ordres finaux sont dans /root. Même moi je n'y ai pas accès
sans passer par less. Pratique, l'admin.`,
    "/var/log/lift.log": "[lift] cabine B : position 0\n[lift] cabine B : appel 31 programmé 03:13",
  };
  const REMOTE_ROOT = {
    "/root/flag.txt": "__ROOTFLAG__",
    "/root/note.txt": "Ordre final chiffré. Clé à un octet : l'étage, en hexadécimal. Facile à retenir.",
    "/root/ordre_final.enc": null,
  };

  function xxd(hexstr) {
    const b = hexstr.match(/../g);
    const lines = [];
    for (let i = 0; i < b.length; i += 16) {
      const chunk = b.slice(i, i + 16);
      const groups = [];
      for (let j = 0; j < chunk.length; j += 2) groups.push(chunk.slice(j, j + 2).join(""));
      const ascii = chunk.map(h => { const c = parseInt(h, 16); return c >= 32 && c < 127 ? String.fromCharCode(c) : "."; }).join("");
      lines.push(i.toString(16).padStart(8, "0") + ": " + groups.join(" ").padEnd(40) + "  " + ascii);
    }
    return lines.join("\n");
  }

  function makeTerminal(root) {
    root.innerHTML = `<div class="term-out" aria-live="polite"></div>
      <div class="term-line"><span class="term-ps"></span><input class="term-in" autocomplete="off" spellcheck="false" aria-label="Commande"></div>`;
    const out = root.querySelector(".term-out"), inp = root.querySelector(".term-in"), ps = root.querySelector(".term-ps");
    let cwd = "/home/pentest", mode = "local", awaiting = null, sshTries = 0, sshSecret = null;
    const hist = []; let hi = 0;

    const fs = () => mode === "local" ? LOCAL : mode === "nadir" ? REMOTE_USER : Object.assign({}, REMOTE_USER, REMOTE_ROOT);
    const prompt = () => {
      if (awaiting === "pass") return "mot de passe : ";
      if (awaiting === "less") return ":";
      if (mode === "local") return `pentest@kali:${cwd.replace("/home/pentest", "~")}$ `;
      if (mode === "nadir") return `nadir@nadir31:${cwd.replace("/home/nadir", "~")}$ `;
      return `root@nadir31:${cwd}# `;
    };
    const print = (t, cls) => { const d = document.createElement("div"); if (cls) d.className = cls; d.textContent = t; out.appendChild(d); root.scrollTop = root.scrollHeight; out.scrollTop = out.scrollHeight; };
    const refresh = () => { ps.textContent = prompt(); inp.type = awaiting === "pass" ? "password" : "text"; };

    function resolve(p) {
      if (!p) return cwd;
      if (p === "~") return mode === "local" ? "/home/pentest" : mode === "nadir" ? "/home/nadir" : "/root";
      p = p.replace(/^~/, mode === "local" ? "/home/pentest" : "/home/nadir");
      const parts = (p.startsWith("/") ? p : cwd + "/" + p).split("/");
      const st = [];
      for (const x of parts) { if (!x || x === ".") continue; if (x === "..") st.pop(); else st.push(x); }
      return "/" + st.join("/");
    }
    function list(dir, all) {
      const f = fs(); const pre = dir === "/" ? "/" : dir + "/"; const s = new Set();
      Object.keys(f).forEach(k => { if (k.startsWith(pre)) { const n = k.slice(pre.length).split("/")[0]; if (all || !n.startsWith(".")) s.add(n); } });
      return [...s].sort();
    }
    const isDir = d => d === "/" || Object.keys(fs()).some(k => k.startsWith(d + "/"));
    const exists = p => p in fs();

    function readFile(p) {
      const f = fs();
      if (!(p in f)) return null;
      const v = f[p];
      if (v === "__SSHFLAG__") return AZ.unlock("ssh", sshSecret) || "";
      if (v === "__ROOTFLAG__") return AZ.rv(D.rv.f23);
      return v;
    }

    function curl(url) {
      if (!url) return "curl: tente : curl zenith.local";
      url = url.replace(/^https?:\/\//, "").replace(/\/+$/, "/");
      const u = url.replace(/\/$/, "");
      if (u === "zenith.local") return `<!doctype html>\n<title>Tour Zénith</title>\n<h1>Tour Zénith — 48 étages au cœur du quartier Orée</h1>\n<p>Accueil : borne.zenith.local · Annuaire : annuaire.zenith.local</p>`;
      if (u === "zenith.local/robots.txt") return "User-agent: *\nDisallow: /maintenance-7f3a/\nDisallow: /plans/etage-31/   # supprimé, ne plus indexer";
      if (u === "zenith.local/maintenance-7f3a") return `<!doctype html>\n<h1>Espace maintenance — accès réservé</h1>\n<p>Jeton d'intervention : ${AZ.rv(D.rv.f2)}</p>`;
      if (u === "zenith.local/plans/etage-31") return "HTTP/1.1 410 Gone — Ce plan a été retiré.";
      if (/^(borne|wifi|annuaire|gtb|hlx)\.zenith\.local/.test(u)) return "Cette application utilise beaucoup de JavaScript : ouvre-la plutôt dans le Navigateur.";
      return `curl: (6) Could not resolve host: ${url.split("/")[0]}`;
    }

    function nmap(t) {
      if (!t) return "Usage : nmap <cible>   (ex : nmap 10.31.0.0/24)";
      return `Starting Nmap 7.94 ( https://nmap.org )
Nmap scan report for zenith.local (10.31.0.2)
80/tcp    open  http      nginx
Nmap scan report for gtb.zenith.local (10.31.0.10)
80/tcp    open  http      Domotiq BMS
47808/udp open  bacnet    BACnet/IP
Nmap scan report for hlx.zenith.local (10.31.0.20)
80/tcp    open  http      HLX-9000 web
Nmap scan report for can-gw.zenith.local (10.31.0.21)
29536/tcp open  can-gw    (interface can0 exposée)
Nmap scan report for nadir31 (10.31.0.1)
22/tcp    open  ssh       OpenSSH 8.9p1
Nmap done: 256 IP addresses (5 hosts up)`;
    }

    function bacnet(a) {
      if (a[0] === "scan") return `Device  Adresse        Nom
1001    10.31.0.10     CTA-Toiture
1201    10.31.0.10     Ventilo-convecteurs Ét.12
2001    10.31.0.10     Éclairage Hall
3101    10.31.0.10     ???
4701    10.31.0.10     Chaufferie Ét.47
Astuce : bacnet read <device> [object-name|description|present-value]`;
      if (a[0] === "read") {
        const dev = a[1], prop = a[2] || "object-name";
        const db = {
          "1001": { "object-name": "CTA-Toiture", "description": "Centrale de traitement d'air", "present-value": "18.5" },
          "1201": { "object-name": "VC-E12", "description": "Ventilo-convecteurs plateau Orée", "present-value": "21.0" },
          "2001": { "object-name": "ECL-HALL", "description": "Éclairage hall et parvis", "present-value": "ON" },
          "3101": { "object-name": "NADIR-31", "description": D.bacnetHex, "present-value": "19.0" },
          "4701": { "object-name": "CHAUF-47", "description": "Chaudières gaz", "present-value": "65.0" },
        };
        if (!db[dev]) return "bacnet: device inconnu";
        return `${dev}.${prop} = ${db[dev][prop] ?? "propriété inconnue"}`;
      }
      return "Usage : bacnet scan | bacnet read <device> [object-name|description|present-value]";
    }

    function candump() {
      const noise = ["100   [2]  00 12", "2A0   [4]  01 00 00 1F", "100   [2]  00 12", "180   [1]  03", "2A0   [4]  01 00 00 20"];
      const lines = [];
      D.can.forEach((c, i) => {
        lines.push("  can0  " + noise[i % noise.length]);
        lines.push(`  can0  31F   [${D.canLen[i]}]  ${c}`);
      });
      lines.push("  can0  100   [2]  00 12", "  can0  2A0   [4]  01 00 00 21", "^C");
      return lines.join("\n");
    }

    function john(args) {
      const wl = (args.find(a => a.startsWith("--wordlist=")) || "").split("=")[1];
      const file = args.find(a => !a.startsWith("-"));
      if (!wl || !file) return "Usage : john --wordlist=<liste> <fichier>";
      const wp = resolve(wl), fp = resolve(file);
      const w = readFile(wp), f = readFile(fp);
      if (w === null || w === undefined) return "john: liste introuvable : " + wl;
      if (f === null || f === undefined) return "john: fichier introuvable : " + file;
      const hashes = f.match(/[0-9a-f]{64}/g) || [];
      if (!hashes.length) return "No password hashes loaded";
      const res = [`Loaded ${hashes.length} password hashes (Raw-SHA256)`];
      let n = 0;
      w.split("\n").forEach(word => {
        const h = AZ.sha(word.trim());
        const line = f.split("\n").find(l => l.includes(h));
        if (line) { res.push(`${word.trim().padEnd(18)} (${line.split(";")[2]})`); n++; }
      });
      res.push(`${n}g 0:00:00:00 DONE — ${hashes.length - n} hash(es) non cassé(s)`);
      return res.join("\n");
    }

    function run(line) {
      const raw = line;
      const a = line.trim().split(/\s+/); const cmd = a.shift();
      if (!cmd) return;
      if (cmd === "help") return print(
`Commandes : ls [-a] · cd · cat · pwd · whoami · id · clear · echo
           curl <url> · nmap <cible> · bacnet scan|read · candump can0
           strings <fichier> · xxd <fichier> · base64 -d <texte>
           john --wordlist=<liste> <fichier> · ssh <user>@<hôte> · sudo · exit`);
      if (cmd === "clear") { out.innerHTML = ""; return; }
      if (cmd === "pwd") return print(cwd);
      if (cmd === "whoami") return print(mode === "local" ? "pentest" : mode);
      if (cmd === "id") return print(mode === "root" ? "uid=0(root) gid=0(root) groups=0(root)" : mode === "nadir" ? "uid=1031(nadir) gid=1031(nadir) groups=1031(nadir)" : "uid=1000(pentest) gid=1000(pentest)");
      if (cmd === "echo") return print(a.join(" "));
      if (cmd === "ls") {
        const all = a.includes("-a") || a.includes("-la") || a.includes("-al");
        const p = resolve(a.filter(x => !x.startsWith("-"))[0]);
        if (exists(p)) return print(p.split("/").pop());
        if (!isDir(p)) return print(`ls: impossible d'accéder à '${p}': Aucun fichier ou dossier de ce type`);
        return print(list(p, all).join("  ") || "");
      }
      if (cmd === "cd") {
        const p = resolve(a[0] || "~");
        if (!isDir(p)) return print(`cd: ${a[0]}: Aucun dossier de ce type`);
        cwd = p; return;
      }
      if (cmd === "cat") {
        if (!a[0]) return print("cat: opérande manquant");
        const p = resolve(a[0]);
        if (p === "/docs/firmware_hlx.bin") return print("\u007fELF\u0001\u0001\u0001\u0000\u0000\u0000…  (fichier binaire — essaie strings)");
        if (p === "/root/ordre_final.enc") return print("qcuc…ÿ\u0011 (données illisibles — essaie xxd)");
        if (mode === "nadir" && p.startsWith("/root")) return print(`cat: ${a[0]}: Permission non accordée`);
        const c = readFile(p);
        if (c === null || c === undefined) return print(isDir(p) ? `cat: ${a[0]}: est un dossier` : `cat: ${a[0]}: Aucun fichier ou dossier de ce type`);
        return print(c);
      }
      if (cmd === "strings") {
        const p = resolve(a[0]);
        if (p !== "/docs/firmware_hlx.bin") return print(exists(p) ? readFile(p) : "strings: fichier introuvable");
        return print(fwStrings().join("\n"));
      }
      if (cmd === "xxd") {
        const p = resolve(a[0]);
        if (p === "/root/ordre_final.enc" && mode === "root") return print(xxd(D.ordreHex));
        if (p === "/root/ordre_final.enc") return print("xxd: Permission non accordée");
        const c = readFile(p);
        if (c === null || c === undefined) return print("xxd: fichier introuvable");
        return print(xxd(Array.from(new TextEncoder().encode(c), b => b.toString(16).padStart(2, "0")).join("")));
      }
      if (cmd === "base64") {
        if (a[0] !== "-d" || !a[1]) return print("Usage : base64 -d <texte>");
        try { return print(decodeURIComponent(escape(atob(a[1])))); } catch (e) { return print("base64: entrée invalide"); }
      }
      if (cmd === "curl") return print(curl(a.filter(x => !x.startsWith("-"))[0]));
      if (cmd === "nmap") return print(nmap(a.filter(x => !x.startsWith("-"))[0]));
      if (cmd === "bacnet") return print(bacnet(a));
      if (cmd === "candump") return print(a[0] === "can0" ? candump() : "Usage : candump can0");
      if (cmd === "john") return print(john(a));
      if (cmd === "ssh") {
        if (mode !== "local") return print("ssh: tu es déjà connecté.");
        const t = a[0] || "";
        if (!/^nadir@(10\.31\.0\.1|nadir31)$/.test(t)) return print(t ? `ssh: connect to host ${t.split("@")[1] || t}: Connection refused` : "Usage : ssh <user>@<hôte>");
        print("nadir@10.31.0.1's password:");
        awaiting = "pass"; sshTries = 0; return;
      }
      if (cmd === "sudo") {
        if (mode === "local") return print("pentest n'apparaît pas dans le fichier sudoers. Cet incident sera signalé.");
        if (mode === "root") return print("Tu es déjà root.");
        if (a[0] === "-l") return print(`L'utilisateur nadir peut utiliser les commandes suivantes sur nadir31 :
    (root) NOPASSWD: /usr/bin/less /var/log/lift.log`);
        if (a[0] === "less" || a[0] === "/usr/bin/less") {
          if (resolve(a[1]) !== "/var/log/lift.log") return print("Désolé, l'utilisateur nadir n'est pas autorisé à exécuter cette commande en tant que root.");
          print(REMOTE_USER["/var/log/lift.log"]); print("(END)  — q pour quitter");
          awaiting = "less"; return;
        }
        return print("Désolé, l'utilisateur nadir n'est pas autorisé à exécuter cette commande en tant que root.");
      }
      if (cmd === "exit" || cmd === "logout") {
        if (mode === "root") { mode = "nadir"; cwd = "/home/nadir"; return print("exit"); }
        if (mode === "nadir") { mode = "local"; cwd = "/home/pentest"; return print("Connection to 10.31.0.1 closed."); }
        return print("Il n'y a nulle part où sortir. Continue l'audit.");
      }
      print(`${cmd}: commande introuvable (tape help)`);
    }

    function handle(v) {
      if (awaiting === "pass") {
        print(prompt());
        if (AZ.sha(v) === D.chk.ssh) {
          awaiting = null; mode = "nadir"; cwd = "/home/nadir"; sshSecret = v;
          print("Welcome to nadir31 — étage technique 31\nLast login: Thu Dec 11 03:13:02 2026 from 10.31.0.20");
        } else if (++sshTries >= 3) { awaiting = null; print("nadir@10.31.0.1: Permission denied (publickey,password)."); }
        else print("Permission denied, please try again.\nnadir@10.31.0.1's password:");
        return;
      }
      if (awaiting === "less") {
        print(":" + v);
        const t = v.trim();
        if (t === "q") { awaiting = null; return; }
        if (/^!\s*(\/bin\/)?(ba)?sh$/.test(t)) { awaiting = null; mode = "root"; cwd = "/root"; print("# (shell lancé depuis less, avec les droits de root)"); return; }
        print("(END)"); return;
      }
      print(prompt() + v, "term-echo");
      run(v);
    }

    inp.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        const v = inp.value; inp.value = "";
        if (awaiting !== "pass" && v.trim()) { hist.push(v); hi = hist.length; }
        handle(v); refresh();
      } else if (e.key === "ArrowUp" && awaiting !== "pass") { if (hi > 0) inp.value = hist[--hi]; e.preventDefault(); }
      else if (e.key === "ArrowDown" && awaiting !== "pass") { inp.value = hi < hist.length - 1 ? hist[++hi] : ""; hi = Math.min(hi + 1, hist.length); e.preventDefault(); }
    });
    root.addEventListener("click", () => inp.focus());
    print("Kali GNU/Linux — poste d'audit. Tape « help » pour la liste des commandes.\nCommence par lire ~/mission.txt.");
    refresh();
    return { focus: () => inp.focus() };
  }

  window.makeTerminal = makeTerminal;
})();
