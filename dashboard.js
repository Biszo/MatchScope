let settings = defaultSettings(), page = "Overview", table = [], request = 0;
function predict(home, away) {
  const strength = team => {
    const row = table.find(r => r.team?.id === team?.id);
    const games = stat(row, "gamesPlayed");
    return games ? (stat(row, "points")+3)/(games*3+6) : null;
  };
  const h = strength(home), a = strength(away);
  if (h === null || a === null) return null;
  const diff = (h-a)*2 + Number(settings.homeAdvantage);
  const draw = Math.round(28*Math.exp(-Math.abs(diff)*0.65));
  const win = Math.round((100-draw)/(1+Math.exp(-diff*2)));
  return [win, draw, 100-win-draw];
}
async function squad(id) {
  const league = byId("league").value;
  byId("modalTitle").textContent = "Team squad";
  byId("players").replaceChildren(el("p", "Loading…"));
  if (!byId("modal").open) byId("modal").showModal();
  try {
    const d = await sports(league, "roster", {team:id});
    byId("modalTitle").textContent = d.team?.displayName || "Team squad";
    byId("players").replaceChildren();
    for (const p of d.athletes || []) {
      const row = el("div", undefined, "row");
      row.append(el("strong", p.displayName), el("small", p.position?.displayName || "Player"));
      byId("players").append(row);
    }
    if (!d.athletes?.length) byId("players").append(el("p", "Squad unavailable."));
  } catch { byId("players").replaceChildren(el("p", "Could not load squad.")); }
}
function teamButton(t) {
  const b = el("button", t.displayName+" squad");
  b.onclick = () => squad(t.id);
  return b;
}
function matchCard(m, featured = false) {
  const [home, away] = teams(m);
  if (!home || !away) return el("div", "Match unavailable");
  const card = el("article", undefined, "card"+(featured ? " featured" : ""));
  card.append(el("div", featured ? "FEATURED PREDICTION" : "MATCH", "tag"),
    el("p", new Date(m.date).toLocaleString(), "muted"));
  const pair = el("div", undefined, "teams");
  for (const t of [home, away]) {
    const box = el("div", undefined, "team");
    box.append(crest(t), el("span", t.displayName)); pair.append(box);
    if (t === home) pair.append(el("span", "VS", "muted"));
  }
  card.append(pair);
  if (m.status?.type?.state === "pre") {
    const p = predict(home, away);
    if (p) {
      const bar = el("div", undefined, "bar");
      p.forEach((n,i) => {
        const part = el("div"); part.style.width = n+"%";
        part.style.background = ["#a5ef60","#8293a8","#70b9ff"][i]; bar.append(part);
      });
      card.append(el("b", "Result probabilities"), bar,
        el("small", "Home "+p[0]+"% · Draw "+p[1]+"% · Away "+p[2]+"%"));
    } else card.append(el("small", "Prediction unavailable"));
  } else {
    const c = m.competitions?.[0]?.competitors || [];
    card.append(el("h3", (c.find(t=>t.homeAway==="home")?.score ?? "–")+" : "+(c.find(t=>t.homeAway==="away")?.score ?? "–")),
      el("small", m.status?.type?.shortDetail || "Result"));
  }
  const actions = el("div", undefined, "toolbar");
  actions.append(teamButton(home), teamButton(away)); card.append(actions); return card;
}
function showNews(articles) {
  const order = settings.newsOrder || [], hidden = settings.hiddenNews || [];
  const rank = a => {const i = order.indexOf(String(a.id)); return i < 0 ? 100000 : i;};
  const visible = articles.filter(a => !hidden.includes(String(a.id))).sort((a,b)=>rank(a)-rank(b));
  byId("content").append(el("h2", "Latest updates"));
  const grid = el("div", undefined, "grid");
  for (const a of visible.slice(0,12)) {
    const card = el("article", undefined, "card");
    if (a.images?.[0]?.url) {
      const img = el("img", undefined, "news"); img.src = a.images[0].url; img.alt = ""; card.append(img);
    }
    card.append(el("h3", a.headline), el("p", a.description || "", "muted"));
    if (a.links?.web?.href?.startsWith("https://")) {
      const link = el("a", "Read story →"); link.href = a.links.web.href; link.target = "_blank"; link.rel = "noopener noreferrer"; card.append(link);
    }
    grid.append(card);
  }
  if (!visible.length) grid.append(el("p", "No news available."));
  byId("content").append(grid);
}
async function load() {
  const current = ++request, league = byId("league").value, content = byId("content");
  if (!league) return;
  byId("status").textContent = "Updating…";
  const kinds = page === "Overview" ? ["standings","scoreboard","news"] :
    page === "Fixtures" ? ["standings","scoreboard"] : page === "Standings" ? ["standings"] : ["news"];
  const result = await Promise.allSettled(kinds.map(k => sports(league, k,
    k === "scoreboard" && page === "Fixtures" ? {date:byId("date").value.replaceAll("-","")} : {})));
  if (current !== request) return;
  const feeds = Object.fromEntries(kinds.map((k,i)=>[k,result[i].status === "fulfilled" ? result[i].value : null]));
  table = standingsFrom(feeds.standings); content.replaceChildren();
  if (result.some(r=>r.status === "rejected")) content.append(el("p", "Some sports data is unavailable. Try Refresh.", "notice"));
  if (feeds.scoreboard) {
    const matches = feeds.scoreboard.events || [];
    const first = page === "Overview" ? matches.find(m => String(m.id) === settings.featuredMatch && m.status?.type?.state === "pre")
      || matches.find(m => m.status?.type?.state === "pre") : null;
    if (first) content.append(matchCard(first, true));
    content.append(el("h2", "Match schedule"));
    const grid = el("div", undefined, "grid");
    matches.filter(m=>m !== first).forEach(m=>grid.append(matchCard(m)));
    if (!matches.length) grid.append(el("p", "No matches found for this date."));
    content.append(grid);
  }
  if (page === "Standings" && feeds.standings) {
    const card = el("div", undefined, "card");
    [...table].sort((a,b)=>stat(b,"points")-stat(a,"points")).forEach((r,i)=>{
      const row = el("div", undefined, "row");
      row.append(el("span", i+1), crest(r.team), el("strong", r.team.displayName), el("span", stat(r,"points")+" pts"), teamButton(r.team));
      card.append(row);
    });
    content.append(card);
  }
  if (feeds.news) showNews(feeds.news.articles || []);
  byId("status").textContent = result.some(r=>r.status === "rejected") ? "Feed incomplete" : "Updated "+new Date().toLocaleTimeString();
}
async function start() {
  try { settings = await readSettings(); } catch { /* Use defaults if settings cannot be loaded. */ }
  byId("brand").textContent = settings.siteName;
  document.title = settings.siteName;
  if (settings.announcement) {
    byId("notice").textContent = settings.announcement; byId("notice").hidden = false;
  }
  const available = (settings.leagues || []).filter(k=>Object.hasOwn(leagueNames,k));
  for (const k of (available.length ? available : Object.keys(leagueNames))) {
    const opt = el("option", leagueNames[k]); opt.value = k; byId("league").append(opt);
  }
  byId("date").value = today(); byId("date").onchange = load;
  byId("league").onchange = load; byId("refresh").onclick = load;
  byId("close").onclick = ()=>byId("modal").close();
  document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>{
    page = b.dataset.page;
    document.querySelectorAll("[data-page]").forEach(x=>x.classList.toggle("active",x===b));
    byId("title").textContent = page === "Overview" ? "Match overview" : page;
    byId("date").hidden = page !== "Fixtures"; load();
  });
  setInterval(()=>{if(!document.hidden && !byId("modal").open) load();},60000);
  load();
}
start();
