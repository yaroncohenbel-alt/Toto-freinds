const DB_URL = ["https://", "toto-freinds-default-rtdb", ".firebaseio.com"].join("");

export const config = { schedule: "0 * * * *" };

const CURRENT_ROUND = "270101";
const CURRENT_GAMES = [
  { num: 1, teams: "הפועל תל אביב - מכבי תל אביב", meta: "04/01 20:30 • ליגת Winner", net: "X/2" },
  { num: 2, teams: "מכבי פתח תקווה - בית\"ר ירושלים", meta: "02/01 19:30 • ליגת Winner", net: "2" },
  { num: 3, teams: "הפועל ירושלים - עירוני טבריה", meta: "02/01 18:00 • ליגת Winner", net: "1/X" },
  { num: 4, teams: "בני סכנין - הפועל חיפה", meta: "02/01 18:00 • ליגת Winner", net: "1/X" },
  { num: 5, teams: "מכבי נתניה - הפועל רמת גן", meta: "02/01 17:30 • ליגת Winner", net: "1" },
  { num: 6, teams: "מ.ס. כפר קאסם - הפועל ראשון לציון", meta: "04/01 19:00 • לאומית", net: "1/X" },
  { num: 7, teams: "מ.ס קרית ים - הפועל כפר שלם", meta: "04/01 19:00 • לאומית", net: "X/2" },
  { num: 8, teams: "סנדרלנד - האל", meta: "02/01 17:00 • פרמייר ליג", net: "1" },
  { num: 9, teams: "בורנמות' - אסטון וילה", meta: "02/01 19:30 • פרמייר ליג", net: "X/2" },
  { num: 10, teams: "מלאגה - אלצ'ה", meta: "03/01 19:30 • לה ליגה", net: "X/2" },
  { num: 11, teams: "סלטה ויגו - דפורטיבו לה קורוניה", meta: "03/01 22:00 • לה ליגה", net: "1" },
  { num: 12, teams: "לבאנטה - ולנסיה", meta: "02/01 17:15 • לה ליגה", net: "X/2" },
  { num: 13, teams: "ויאריאל - סביליה", meta: "03/01 15:00 • לה ליגה", net: "1/X" },
  { num: 14, teams: "אודינזה - אטאלנטה", meta: "03/01 16:00 • סרייה א'", net: "2" },
  { num: 15, teams: "בולוניה - יובנטוס", meta: "03/01 21:45 • סרייה א'", net: "X/2" },
  { num: 16, teams: "ברסט - מארסיי", meta: "02/01 18:00 • ליגה צרפתית", net: "2" }
];

export default async function handler() {
  try {
    const stateRes = await fetch(`${DB_URL}/totoState.json`);
    const state = (await stateRes.json()) || {};

    const now = Date.now();
    let updated = false;

    for (const mode of ["w16", "w14"]) {
      const count = mode === "w16" ? 16 : 14;
      const cur = state[mode];
      const endMs = cur?.endTime ? new Date(cur.endTime).getTime() : 0;
      const expired = endMs > 0 && now - endMs >= 86400000;
      const isDummy = !cur || !cur.matches || cur.matches[0]?.teams?.includes("קבוצה א'");

      if (isDummy || expired) {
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
          round: CURRENT_ROUND,
          endTime: "2026-01-04T22:30",
          matches: CURRENT_GAMES.slice(0, count).map((g) => ({
            ...g,
            yaron: "",
            sahar: "",
            shabi: "",
            majOverride: "",
            result: ""
          }))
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

    return new Response(JSON.stringify({ ok: true, updated, round: CURRENT_ROUND }), { status: 200 });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: e.message }), { status: 500 });
  }
}
