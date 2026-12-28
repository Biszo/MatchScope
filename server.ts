import { createServer } from "node:http";

const leagues = {
    "eng.1": "Premier League",
    "esp.1": "LaLiga",
    "ita.1": "Serie A",
    "ger.1": "Bundesliga",
    "fra.1": "Ligue 1"
};

function dashboard() {
    const leagues = {
        "eng.1": "Premier League",
        "esp.1": "LaLiga",
        "ita.1": "Serie A",
        "ger.1": "Bundesliga",
        "fra.1": "Ligue 1"
    };

    const $ = id => document.getElementById(id);
    let league = "eng.1";
    let page = "Overview";
    let standings = [];
    let matches = [];
    let requestNumber = 0;

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function dateValue(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return y + "-" + m + "-" + d;
    }

    function formatDate(date) {
        return new Date(date).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit"
        });
    }

    async function getData(kind, extra = {}) {
        const params = new URLSearchParams({
            league,
            kind,
            ...extra
        });

        const response = await fetch("/data?" + params);

        if (!response.ok) {
            throw new Error("Sports feed unavailable");
        }

        return response.json();
    }

    function stat(row, name) {
        return Number(
            row?.stats?.find(s => s.name === name)?.value || 0
        );
    }

    function getTeams(match) {
        const competitors =
            match.competitions?.[0]?.competitors || [];

        return [
            competitors.find(c => c.homeAway === "home")?.team,
            competitors.find(c => c.homeAway === "away")?.team
        ];
    }

    function predict(home, away) {
        const strength = team => {
            const row = standings.find(
                r => r.team?.id === team?.id
            );

            const games = stat(row, "gamesPlayed");

            if (!games) return null;

            return (stat(row, "points") + 3) /
                (games * 3 + 6);
        };

        const h = strength(home);
        const a = strength(away);

        if (h === null || a === null) return null;

        const difference = (h - a) * 2 + 0.2;
        const draw = Math.round(
            28 * Math.exp(-Math.abs(difference) * 0.65)
        );

        const homeWin = Math.round(
            (100 - draw) / (1 + Math.exp(-difference * 2))
        );

        return [homeWin, draw, 100 - homeWin - draw];
    }

    function crest(team) {
        if (team?.logo || team?.logos?.[0]?.href) {
            const img = element("img");
            img.src = team.logo || team.logos[0].href;
            img.alt = "";
            img.className = "crest";
            return img;
        }

        return element(
            "div",
            team?.abbreviation || "?",
            "crest placeholder"
        );
    }

    function showModal(title) {
        $("modalTitle").textContent = title;
        $("modalContent").replaceChildren();

        if (!$("modal").open) {
            $("modal").showModal();
        }
    }

    function matchCard(match, featured = false) {
        const [home, away] = getTeams(match);

        if (!home || !away) {
            return element("div", "Match details unavailable");
        }

        const card = element(
            "article",
            undefined,
            featured ? "card featured" : "card"
        );

        card.append(
            element(
                "div",
                featured ? "FEATURED PREDICTION" : "MATCH",
                "tag"
            )
        );

        card.append(
            element("p", formatDate(match.date), "muted")
        );

        const teams = element("div", undefined, "teams");

        for (const team of [home, away]) {
            const box = element("div", undefined, "team");
            box.append(
                crest(team),
                element("strong", team.displayName)
            );

            teams.append(box);

            if (team === home) {
                teams.append(element("span", "VS", "versus"));
            }
        }

        card.append(teams);

        const state = match.status?.type?.state;

        if (state === "pre") {
            const prediction = predict(home, away);

            if (prediction) {
                const [h, d, a] = prediction;
                const bar = element("div", undefined, "bar");

                for (const [value, color] of [
                    [h, "#a5ef60"],
                    [d, "#8293a8"],
                    [a, "#70b9ff"]
                ]) {
                    const part = element("div");
                    part.style.width = value + "%";
                    part.style.background = color;
                    bar.append(part);
                }

                card.append(
                    element("h3", "Result probabilities"),
                    bar,
                    element(
                        "p",
                        "Home " + h + "%  ·  Draw " + d +
                        "%  ·  Away " + a + "%",
                        "muted"
                    )
                );
            } else {
                card.append(
                    element("p", "Prediction unavailable", "muted")
                );
            }
        } else {
            const competitors =
                match.competitions?.[0]?.competitors || [];

            const h = competitors.find(
                c => c.homeAway === "home"
            );

            const a = competitors.find(
                c => c.homeAway === "away"
            );

            card.append(
                element(
                    "h3",
                    (h?.score ?? "–") + " : " + (a?.score ?? "–")
                ),
                element(
                    "p",
                    match.status?.type?.shortDetail || "Result",
                    "muted"
                )
            );
        }

        const actions = element("div", undefined, "actions");

        for (const team of [home, away]) {
            const button = element(
                "button",
                team.displayName + " squad"
            );

            button.onclick = () => showSquad(team.id);
            actions.append(button);
        }

        card.append(actions);
        return card;
    }

    async function showSquad(id) {
        showModal("Team squad");
        $("modalContent").append(element("p", "Loading…"));

        try {
            const data = await getData("roster", { team: id });

            $("modalTitle").textContent =
                data.team?.displayName || "Team squad";

            $("modalContent").replaceChildren();

            for (const player of data.athletes || []) {
                const row = element("div", undefined, "player");

                row.append(
                    element("strong", player.displayName),
                    element(
                        "p",
                        (player.position?.displayName || "Player") +
                        (player.age ? " · Age " + player.age : ""),
                        "muted"
                    )
                );

                $("modalContent").append(row);
            }

            if (!data.athletes?.length) {
                $("modalContent").append(
                    element("p", "Squad information unavailable.")
                );
            }
        } catch {
            $("modalContent").replaceChildren(
                element("p", "Could not load squad.")
            );
        }
    }

    function renderTable() {
        const table = element("div", undefined, "card");
        const rows = [...standings].sort(
            (a, b) => stat(b, "points") - stat(a, "points")
        );

        table.append(element("h2", "League standings"));

        rows.forEach((row, index) => {
            const line = element("div", undefined, "tableRow");

            line.append(
                element("span", String(index + 1), "muted"),
                crest(row.team),
                element("strong", row.team.displayName),
                element("span", stat(row, "gamesPlayed") + " P"),
                element("strong", stat(row, "points") + " pts")
            );

            line.onclick = () => showSquad(row.team.id);
            line.tabIndex = 0;
            line.setAttribute("role", "button");
            line.onkeydown = event => {
                if (event.key === "Enter") showSquad(row.team.id);
            };

            table.append(line);
        });

        if (!rows.length) {
            table.append(element("p", "No standings available."));
        }

        $("content").append(table);
    }

    function renderNews(articles) {
        $("content").append(element("h2", "Latest updates"));

        const grid = element("div", undefined, "grid");

        for (const article of articles.slice(0, 12)) {
            const card = element("article", undefined, "card");

            if (article.images?.[0]?.url) {
                const img = element("img");
                img.src = article.images[0].url;
                img.alt = "";
                img.className = "newsImage";
                card.append(img);
            }

            card.append(
                element("div", "FOOTBALL NEWS", "tag"),
                element("h3", article.headline),
                element("p", article.description || "", "muted")
            );

            if (article.published) {
                card.append(
                    element("p", formatDate(article.published), "muted")
                );
            }

            const url = article.links?.web?.href;

            if (url && url.startsWith("https://")) {
                const link = element("a", "Read full story →");
                link.href = url;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                card.append(link);
            }

            grid.append(card);
        }

        if (!articles.length) {
            grid.append(element("p", "No news available."));
        }

        $("content").append(grid);
    }

    async function load() {
        const currentRequest = ++requestNumber;
        const content = $("content");

        $("heading").textContent =
            page === "Overview" ? "Match overview" : page;

        $("status").textContent = "Updating…";

        const previousScroll = window.scrollY;

        try {
            const tasks = [getData("standings")];

            if (page === "Overview" || page === "Fixtures") {
                const date = page === "Fixtures"
                    ? $("date").value.replaceAll("-", "")
                    : "";

                tasks.push(getData("scoreboard", { date }));
            }

            if (page === "Overview" || page === "News & players") {
                tasks.push(getData("news"));
            }

            const results = await Promise.all(tasks);

            if (currentRequest !== requestNumber) return;

            standings = (results[0].children || [])
                .flatMap(group => group.standings?.entries || []);

            content.replaceChildren();

            if (page === "Overview" || page === "Fixtures") {
                matches = results[1].events || [];

                const upcoming = matches
                    .filter(m => m.status?.type?.state === "pre")
                    .sort((a, b) => new Date(a.date) - new Date(b.date));

                if (page === "Overview" && upcoming.length) {
                    content.append(matchCard(upcoming[0], true));
                }

                content.append(
                    element(
                        "h2",
                        page === "Overview" ? "Match schedule" : "Fixtures"
                    )
                );

                const grid = element("div", undefined, "grid");

                const visible = page === "Overview"
                    ? matches.filter(m => m.id !== upcoming[0]?.id)
                    : matches;

                visible.forEach(m => grid.append(matchCard(m)));

                if (!visible.length) {
                    grid.append(
                        element("p", "No additional matches found.", "muted")
                    );
                }

                content.append(grid);
            }

            if (page === "Standings") renderTable();

            if (page === "Overview") {
                renderNews(results[2]?.articles || []);
            }

            if (page === "News & players") {
                renderNews(results[1]?.articles || []);
            }

            $("status").textContent =
                "Updated " + new Date().toLocaleTimeString();

            window.scrollTo(0, previousScroll);
        } catch {
            if (currentRequest !== requestNumber) return;

            $("status").textContent = "Feed unavailable";

            content.replaceChildren(
                element(
                    "div",
                    "Could not load the sports data. Check your internet connection and try Refresh.",
                    "card"
                )
            );
        }
    }

    for (const [id, name] of Object.entries(leagues)) {
        const option = element("option", name);
        option.value = id;
        $("league").append(option);
    }

    $("league").onchange = () => {
        league = $("league").value;
        load();
    };

    document.querySelectorAll("[data-page]").forEach(button => {
        button.onclick = () => {
            page = button.dataset.page;

            document.querySelectorAll("[data-page]").forEach(b => {
                b.classList.toggle("active", b === button);
            });

            $("date").hidden = page !== "Fixtures";
            window.scrollTo(0, 0);
            load();
        };
    });

    $("date").value = dateValue(new Date());
    $("date").onchange = load;
    $("refresh").onclick = load;
    $("close").onclick = () => $("modal").close();

    setInterval(() => {
        if (!document.hidden && !$("modal").open) load();
    }, 60000);

    load();
}

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport"
content="width=device-width, initial-scale=1">
<title>MatchScope</title>

<style>
* {
  box-sizing: border-box;
}

:root {
  --bg: #0c121a;
  --panel: #151f2b;
  --border: #293746;
  --text: #eef4fa;
  --muted: #9aabbd;
  --green: #55aaff;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: Arial, sans-serif;
}

header {
  padding: 20px 5%;
  background: #111923;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  flex-wrap: wrap;
}

.logo {
  font-size: 29px;
  font-weight: 800;
  letter-spacing: -1.5px;
}

.logo span, .tag {
  color: var(--green);
}

nav {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

button, select, input {
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 9px;
  padding: 10px 13px;
}

button {
  cursor: pointer;
}

button:hover, button.active {
  color: var(--green);
  border-color: var(--green);
}

main {
  max-width: 1200px;
  margin: auto;
  padding: 32px 5%;
}

h1 {
  font-size: clamp(34px, 6vw, 58px);
  letter-spacing: -2.5px;
  margin: 10px 0;
}

h2 {
  margin: 30px 0 16px;
}

h3 {
  margin: 15px 0 10px;
}

.tag {
  font-size: 11px;
  font-weight: bold;
  letter-spacing: 1.8px;
}

.muted {
  color: var(--muted);
  line-height: 1.5;
}

.toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  margin: 22px 0;
}

#status {
  color: var(--green);
  font-size: 12px;
}

.card {
  border: 1px solid var(--border);
  background: var(--panel);
  border-radius: 16px;
  padding: 20px;
  overflow: hidden;
}

.featured {
  background: radial-gradient(
    ellipse at top,
    #294936,
    #172721 65%,
    #14211d
  );
  border-color: #405b40;
  padding: 26px;
}

.teams {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 10px;
  margin: 24px 0;
  text-align: center;
}

.team {
  display: grid;
  justify-items: center;
  gap: 9px;
  font-size: 18px;
}

.crest {
  width: 58px;
  height: 58px;
  object-fit: contain;
}

.placeholder {
  display: grid;
  place-items: center;
  background: #314457;
  border-radius: 50%;
}

.versus {
  color: var(--muted);
  font-weight: bold;
}

.bar {
  display: flex;
  height: 10px;
  border-radius: 10px;
  overflow: hidden;
}

.grid {
  display: grid;
  grid-template-columns: repeat(
    auto-fit, minmax(260px, 1fr)
  );
  gap: 15px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.actions button {
  font-size: 12px;
}

.tableRow, .player {
  padding: 13px 0;
  border-bottom: 1px solid var(--border);
}

.tableRow {
  display: flex;
  gap: 12px;
  align-items: center;
  cursor: pointer;
}

.tableRow .crest {
  width: 28px;
  height: 28px;
}

.tableRow strong:first-of-type {
  flex: 1;
}

.newsImage {
  width: 100%;
  height: 160px;
  object-fit: cover;
  border-radius: 10px;
  margin-bottom: 12px;
}

a {
  color: var(--green);
}

dialog {
  width: min(550px, 94vw);
  max-height: 85vh;
  background: var(--panel);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 22px;
}

dialog::backdrop {
  background: #0009;
}

#close {
  float: right;
}

footer {
  padding: 22px 5%;
  color: var(--muted);
  font-size: 12px;
  border-top: 1px solid var(--border);
  margin-top: 30px;
}

[hidden] {
  display: none !important;
}

@media (max-width: 600px) {
  main {
    padding: 20px 14px;
  }

  header {
    padding: 15px;
  }

  .teams .crest {
    width: 40px;
    height: 40px;
  }

  .team {
    font-size: 15px;
  }

  .card {
    padding: 15px;
  }
}
</style>
</head>

<body>
<header>
  <div class="logo">Football<span>Pulse</span></div>

  <nav>
    <button class="active" data-page="Overview">Overview</button>
    <button data-page="Fixtures">Fixtures</button>
    <button data-page="Standings">Standings</button>
    <button data-page="News & players">News & players</button>
  </nav>
</header>

<main>
  <div class="tag">FOOTBALL INTELLIGENCE</div>
  <h1 id="heading">Match overview</h1>

  <p class="muted">
    Football predictions, fixtures and player updates.
  </p>

  <div class="toolbar">
    <select id="league" aria-label="Competition"></select>
    <input type="date" id="date" hidden>
    <button id="refresh">Refresh</button>
    <span id="status">Connecting…</span>
  </div>

  <section id="content"></section>
</main>

<dialog id="modal">
  <button id="close">Close</button>
  <h2 id="modalTitle">Team squad</h2>
  <div id="modalContent"></div>
</dialog>

<footer>
  FootballPulse · Sports data via ESPN ·
  Predictions are estimates.
</footer>

<script>
(${dashboard.toString()})();
</script>
</body>
</html>`;

createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");

    if (url.pathname === "/") {
        res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8"
        });

        res.end(html);
        return;
    }

    if (url.pathname === "/data") {
        const league =
            url.searchParams.get("league") || "eng.1";

        const kind =
            url.searchParams.get("kind") || "scoreboard";

        if (
            !Object.hasOwn(leagues, league) ||
            !["scoreboard", "standings", "news", "roster"].includes(kind)
        ) {
            res.writeHead(400).end("Invalid request");
            return;
        }

        let source;

        if (kind === "standings") {
            source =
                "https://site.api.espn.com/apis/v2/sports/soccer/" +
                league + "/standings";
        } else {
            source =
                "https://site.api.espn.com/apis/site/v2/sports/soccer/" +
                league + "/" + kind;
        }

        if (kind === "scoreboard") {
            const date = url.searchParams.get("date");

            if (date && /^\d{8}$/.test(date)) {
                source += "?dates=" + date;
            }
        }

        if (kind === "roster") {
            const team = url.searchParams.get("team");

            if (!team || !/^\d+$/.test(team)) {
                res.writeHead(400).end("Invalid team");
                return;
            }

            source =
                "https://site.api.espn.com/apis/site/v2/sports/soccer/" +
                league + "/teams/" + team + "/roster";
        }

        try {
            const response = await fetch(source, {
                signal: AbortSignal.timeout(15000)
            });

            if (!response.ok) {
                throw new Error("Feed unavailable");
            }

            const data = await response.text();

            res.writeHead(200, {
                "Content-Type": "application/json; charset=utf-8"
            });

            res.end(data);
        } catch {
            res.writeHead(502).end(
                JSON.stringify({ error: "Sports feed unavailable" })
            );
        }

        return;
    }

    res.writeHead(404).end("Page not found");
}).listen(
    Number(process.env.PORT || 8000),
    "0.0.0.0",
    () => {
        console.log(
            "FootballPulse running on port " +
            (process.env.PORT || 8000)
        );
    }
);
