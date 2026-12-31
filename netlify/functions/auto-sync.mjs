const DB_URL = ["https://", "toto-freinds-default-rtdb", ".firebaseio.com"].join("");

export const config = {
  schedule: "0 * * * *"
};

export default async function handler(req) {
  try {
    const stateRes = await fetch(`${DB_URL}/totoState.json`);
    const state = (await stateRes.json()) || {};

    const targetUrl = ["https://", "www.livegames.co.il", "/winner-16"].join("");
    const pageRes = await fetch(targetUrl, {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    const html = await pageRes.text();

    const roundMatch = html.match(/מחזור\s*(\d{5,7})/);
    const fetchedRound = roundMatch ? roundMatch[1] : null;

    const pairRegex = /<div[^>]*class="[^"]*team[^"]*"[^>]*>([^<]+)<\/div>/gi;
    const teamsFound = [];
    let m;
    while ((m = pairRegex.exec(html)) !== null && teamsFound.length < 32) {
      const clean = m[1].trim();
      if (clean) teamsFound.push(clean);
    }

    const parsedMatches = [];
    for (let i = 0; i < 16; i++) {
      const home = teamsFound[i * 2] || `קבוצה א' ${i + 1}`;
      const away = teamsFound[i * 2 + 1] || `קבוצה ב' ${i + 1}`;
      parsedMatches.push({
        num: i + 1,
        teams: `${home} - ${away}`,
        meta: "תוכניית ווינר",
        net: "-",
        yaron: "",
        sahar: "",
        shabi: "",
        majOverride: "",
        result: ""
      });
    }

    const now = Date.now();
    let updated = false;

    for (const mode of ["w16", "w14"]) {
      const count = mode === "w16" ? 16 : 14;
      const current = state[mode];
      const endMs = current && current.endTime ? new Date(current.endTime).getTime() : 0;
      const isExpired24h = endMs > 0 && now - endMs >= 24 * 60 * 60 * 1000;
      const isNewRoundAvailable = fetchedRound && current && current.round !== fetchedRound && isExpired24h;

      if (!current || isExpired24h || isNewRoundAvailable) {
        if (current && current.matches) {
          state.history = Array.isArray(state.history) ? state.history : [];
          state.history.unshift({
            id: `${now}-${mode}`,
            mode,
            title: mode === "w16" ? "ווינר 16 (סיום)" : "ווינר מחצית (14)",
            round: current.round,
            date: new Date().toLocaleDateString("he-IL"),
            totalGames: count,
            maxHits: null,
            matches: current.matches
          });
        }
        if (parsedMatches.length >= count) {
          state[mode] = {
            round: fetchedRound || String((parseInt(current?.round || "270101", 10)) + 1),
            endTime: new Date(now + 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
            matches: parsedMatches.slice(0, count)
          };
          updated = true;
        }
      }
    }

    if (updated) {
      await fetch(`${DB_URL}/totoState.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      });
    }

    return new Response(JSON.stringify({ ok: true, updated, fetchedRound }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: err.message }), { status: 500 });
  }
}
