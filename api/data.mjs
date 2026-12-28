const leagues = new Set([
  "eng.1", "esp.1", "ita.1", "ger.1", "fra.1"
]);

export default async function handler(req, res) {
  const url = new URL(req.url, "https://localhost");
  const league = url.searchParams.get("league") || "eng.1";
  const kind = url.searchParams.get("kind") || "scoreboard";

  if (!leagues.has(league) ||
      !["scoreboard","standings","news","roster"].includes(kind)) {
    return res.status(400).json({error:"Invalid request"});
  }

  let source = kind === "standings"
    ? "https://site.api.espn.com/apis/v2/sports/soccer/" +
      league + "/standings"
    : "https://site.api.espn.com/apis/site/v2/sports/soccer/" +
      league + "/" + kind;

  if (kind === "scoreboard") {
    const date = url.searchParams.get("date");
    if (date && /^\d{8}$/.test(date)) {
      source += "?dates=" + date;
    }
  }

  if (kind === "roster") {
    const team = url.searchParams.get("team");
    if (!team || !/^\d+$/.test(team)) {
      return res.status(400).json({error:"Invalid team"});
    }
    source = "https://site.api.espn.com/apis/site/v2/sports/soccer/" +
      league + "/teams/" + team + "/roster";
  }

  try {
    const response = await fetch(source, {
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error("Feed unavailable");
    const data = await response.json();
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({error:"Sports feed unavailable"});
  }
}
