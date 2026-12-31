const DB_URL = ["https://", "toto-freinds-default-rtdb", ".firebaseio.com"].join("");

export const config = { schedule: "0 * * * *" };

function cleanHtml(str) {
  return str.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

export default async function handler() {
  try {
    const stateRes = await fetch(`${DB_URL}/totoState.json`);
    const state = (await stateRes.json()) || {};
    const target = ["https://", "m.livegames.co.il", "/winner-16"].join("");
    const res = await fetch(target, { headers: { "User-Agent": "Mozilla/5.0" } });
    const text = cleanHtml(await res.text());

    const roundMatch = text.match(/מחזור\s*[:\-]?\s*(\d{5,7})/);
    const fetchedRound = roundMatch ? roundMatch[1] : null;
    const parsed = [];
    const rx = /\b([1-9]|1[0-6])\s*(\d{2}\/\d{2}\s+\d{2}:\d{2})\s*([א-ת0-9"'\.\s]{2,26}?)\s*-\s*([א-ת0-9"'\.\s]{2,26}?)(?=\s*(?:\b(?:[2-9]|1[0-6])\s*\d{2}\/\d{2}|ללוח|טוטו|ישראל|אנגליה|ספרד|איטליה|צרפת|$))/g;

    let m;
    while ((m = rx.exec(text)) !== null && parsed.length < 16) {
      parsed.push({
        num: parsed.length + 1,
        teams: `${m[3].trim()} - ${m[4].trim()}`,
        meta: m[2].trim(),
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
      const cur = state[mode];
      const endMs = cur?.endTime ? new Date(cur.endTime).getTime() : 0;
      const expired = endMs > 0 && now - endMs >= 86400000;
      const isDummy = !cur || !cur.matches || cur.matches[0]?.teams?.includes("קבוצה א'");

      if ((isDummy || expired) && parsed.length >= count) {
        if (cur?.matches && !isDummy) {
          state.history = Array.isArray(state.history) ? state.history : [];
          state.history.unshift({
            id: `${now}-${mode}`,
            mode,
            title: mode === "w16" ? "ווינר 16 (סיום)" : "ווינר מחצית (14)",
            round: cur.round,
            date: new Date().toLocaleDateString("he-IL"),
            totalGames: count,
            maxHits: null,
            matches: cur.matches
          });
        }
        state[mode] = {
          round: fetchedRound || "270101",
          endTime: new Date(now + 345600000).toISOString().slice(0, 16),
          matches: parsed.slice(0, count)
        };
        updated = true;
      }
    }

    if (updated) {
      await fetch(`${DB_URL}/totoState.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      });
    }
    return new Response(JSON.stringify({ ok: true, updated, found: parsed.length, fetchedRound }), { status: 200 });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: e.message }), { status: 500 });
  }
}
