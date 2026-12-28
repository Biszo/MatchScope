let draft = defaultSettings(), generation = 0;
const message = text => {byId("message").textContent = text;};
function fill() {
  byId("name").value = draft.siteName;
  byId("announcement").value = draft.announcement;
  byId("adv").value = draft.homeAdvantage;
  byId("advValue").textContent = Number(draft.homeAdvantage).toFixed(2);
  byId("leagues").replaceChildren();
  for (const [id, name] of Object.entries(leagueNames)) {
    const label = el("label", undefined, "check"), box = el("input");
    box.type = "checkbox"; box.value = id; box.checked = draft.leagues.includes(id);
    label.append(box, el("span", name)); byId("leagues").append(label);
  }
}
async function choices() {
  const current = ++generation, league = byId("league").value;
  byId("feedStatus").textContent = "Loading choices…";
  byId("match").replaceChildren(new Option("Automatic", ""));
  byId("news").replaceChildren();
  const [scores, news] = await Promise.allSettled([sports(league,"scoreboard"), sports(league,"news")]);
  if (current !== generation) return;
  if (scores.status === "fulfilled") {
    for (const m of scores.value.events || []) {
      if (m.status?.type?.state !== "pre") continue;
      const [h,a] = teams(m);
      if (h && a) byId("match").append(new Option(h.displayName+" vs "+a.displayName, String(m.id)));
    }
    if ([...byId("match").options].some(o=>o.value === draft.featuredMatch)) byId("match").value = draft.featuredMatch;
  }
  byId("match").onchange = () => {draft.featuredMatch = byId("match").value;};
  if (news.status === "fulfilled") {
    for (const a of (news.value.articles || []).slice(0,15)) {
      const id = String(a.id), row = el("div", undefined, "playerChoice card");
      row.append(el("strong", a.headline));
      const actions = el("div", undefined, "actions");
      const pin = el("button", draft.newsOrder.includes(id) ? "Unpin" : "Pin first");
      pin.onclick = () => {
        const exists = draft.newsOrder.includes(id);
        draft.newsOrder = draft.newsOrder.filter(x=>x!==id);
        if (!exists) draft.newsOrder.unshift(id);
        pin.textContent = exists ? "Pin first" : "Unpin";
      };
      const label = el("label", undefined, "check"), hide = el("input");
      hide.type = "checkbox"; hide.checked = draft.hiddenNews.includes(id);
      hide.onchange = () => {
        draft.hiddenNews = draft.hiddenNews.filter(x=>x!==id);
        if (hide.checked) draft.hiddenNews.push(id);
      };
      label.append(hide, el("span", "Hide story")); actions.append(pin,label); row.append(actions); byId("news").append(row);
    }
  }
  byId("feedStatus").textContent = scores.status === "rejected" || news.status === "rejected" ? "Some choices could not load." : "Choices updated.";
}
async function reload() {
  try {draft = await readSettings(); message("Published settings loaded.");}
  catch {message("Could not read published settings. Using defaults."); draft = defaultSettings();}
  fill(); choices();
}
for (const [id,name] of Object.entries(leagueNames)) byId("league").append(new Option(name,id));
byId("adv").oninput = ()=>{byId("advValue").textContent = Number(byId("adv").value).toFixed(2);};
byId("league").onchange = choices;
byId("reload").onclick = choices;
byId("reset").onclick = reload;
byId("download").onclick = () => {
  const leagues = [...byId("leagues").querySelectorAll("input:checked")].map(n=>n.value);
  if (!leagues.length) {message("Select at least one league."); return;}
  const name = byId("name").value.trim();
  if (!name) {message("Enter a website name."); return;}
  draft = {...draft, siteName:name, announcement:byId("announcement").value.trim(), leagues,
    homeAdvantage:Number(byId("adv").value)};
  const blob = new Blob([JSON.stringify(draft,null,2)+"\n"], {type:"application/json"});
  const url = URL.createObjectURL(blob), a = el("a");
  a.href = url; a.download = "config.json"; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
  message("Downloaded config.json. Replace the file in your GitHub repository to publish.");
};
reload();
