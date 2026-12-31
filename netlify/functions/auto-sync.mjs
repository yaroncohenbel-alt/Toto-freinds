const DB_URL = ["https://", "toto-freinds-default-rtdb", ".firebaseio.com"].join("");

export const config = {
  schedule: "0 * * * *"
};

function cleanHtml(str) {
  return str
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export default async function handler(req) {
  try {
    const stateRes = await fetch(`${DB_URL}/totoState.json`);
    const state = (await stateRes.json()) || {};

    const teleUrl = ["https://", "m.telesport.co.il", "/winner-16"].join("");
    const pageRes = await fetch(teleUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36",
        "Accept-Language": "he-IL,he;q=0.9"
      }
    });
    const html = await pageRes.text();
    const text = cleanHtml(html);

    const roundMatch = text.match(/מחזור\s*[:\-]?\s*(\d{5,7})/);
    const fetchedRound = roundMatch ? roundMatch[1] : null;

    const parsedMatches = [];
    const gameRegex = /\b([1-9]|1[0-6])\s*(\d{2}\/\d{2}\s+\d{2}:\d{2})\s+([א-ת0-9"'\.\s]{2,28}?)\s*-\s*([א-ת0-9"'\.\s]{2,28}?)(?=\s*(?:\?|\d+\s*-\s*\d+|\b(?:[2-9]|1[0-6])\s*\d{2}\/\d{2}|ישראל|אנגליה|ספרד|איטליה|צרפת|גרמניה|בלגיה|פורטוגל|הולנד|$))/g;

    let m;
    while ((m = gameRegex.exec(text)) !== null && parsedMatches.length < 16) {
      const home = m[3].trim();
      const away = m[4].trim();
      if (home.length >= 2 && away.length >= 2) {
        parsedMatches.push({
          num: parsedMatches.length + 1,
          teams: `${home} - ${away}`,
          meta: m[2].trim(),
          net: "-",
          yaron: "",
          sahar: "",
          shabi: "",
          majOverride: "",
          result: ""
        });
      }
    }

    const now = Date.now();
    let updated = false;

    for (const mode of ["w16", "w14"]) {
      const count = mode === "w16" ? 16 : 14;
      const current = state[mode];
      const endMs = current && current.endTime ? new Date(current.endTime).getTime() : 0;
      const isExpired24h = endMs > 0 && now - endMs >= 24 * 60 * 60 * 1000;
      const isDummy = !current || !current.matches || current.matches[0]?.teams?.includes("קבוצה א'");
      const isNewRoundAvailable = fetchedRound && current && current.round !== fetchedRound && isExpired24h;

      if (isDummy || isExpired24h || isNewRoundAvailable) {
        if (current && current.matches && !isDummy) {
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
            round: fetchedRound || current?.round || "270101",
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

    return new Response(JSON.stringify({ ok: true, updated, found: parsedMatches.length, fetchedRound }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: err.message }), { status: 500 });
  }
}
