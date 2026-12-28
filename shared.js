const leagueNames = {"eng.1":"Premier League","esp.1":"LaLiga","ita.1":"Serie A","ger.1":"Bundesliga","fra.1":"Ligue 1"};
const byId = id => document.getElementById(id);
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
async function sports(league, kind, extra = {}) {
  const r = await fetch("/api/data?" + new URLSearchParams({league, kind, ...extra}));
  if (!r.ok) throw new Error("Sports feed unavailable");
  return r.json();
}
function crest(team) {
  const url = team?.logo || team?.logos?.[0]?.href;
  if (!url) return el("span", team?.abbreviation || "");
  const n = el("img", undefined, "crest");
  n.src = url; n.alt = ""; return n;
}
function stat(row, key) {
  return Number(row?.stats?.find(s => s.name === key)?.value || 0);
}
function standingsFrom(d) {
  return (d?.children || []).flatMap(g => g.standings?.entries || []);
}
function teams(match) {
  const c = match.competitions?.[0]?.competitors || [];
  return [c.find(t => t.homeAway === "home")?.team, c.find(t => t.homeAway === "away")?.team];
}
function defaultSettings() {
  return {siteName:"MatchScope", announcement:"", leagues:Object.keys(leagueNames), featuredMatch:"", homeAdvantage:0.2, newsOrder:[], hiddenNews:[]};
}
async function readSettings() {
  const r = await fetch("/config.json", {cache:"no-store"});
  if (!r.ok) throw new Error("Settings unavailable");
  return {...defaultSettings(), ...await r.json()};
}
function today() {
  const d = new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
}
