export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=30');

  const leagues = [
    'isr.1',
    'eng.1', 'eng.2', 'eng.fa', 'eng.league_cup',
    'esp.1', 'esp.2', 'esp.copa_del_rey',
    'ita.1', 'ita.2', 'ita.coppa_italia',
    'ger.1', 'ger.2', 'ger.dfb_pokal',
    'fra.1', 'fra.2', 'fra.coupe_de_france',
    'uefa.champions', 'uefa.europa', 'uefa.europa.conf',
    'ned.1', 'por.1', 'bel.1', 'tur.1', 'sco.1', 'gre.1'
  ];

  const today = new Date();
  const yesterday = new Date(today.getTime() - 86400000);
  const formatDate = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
  const dateRange = `${formatDate(yesterday)}-${formatDate(today)}`;

  try {
    const requests = leagues.map(league =>
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard?dates=${dateRange}`)
        .then(r => r.ok ? r.json() : null)
        .catch(() => null)
    );

    const results = await Promise.all(requests);
    const matches = [];

    for (const data of results) {
      if (!data || !data.events) continue;
      for (const ev of data.events) {
        const comp = ev.competitions?.[0];
        if (!comp) continue;
        const home = comp.competitors?.find(c => c.homeAway === 'home');
        const away = comp.competitors?.find(c => c.homeAway === 'away');
        if (!home || !away) continue;

        const statusType = ev.status?.type?.state || 'pre';
        const completed = ev.status?.type?.completed || false;
        const clock = ev.status?.displayClock || '';
        const period = ev.status?.period || 0;
        const shortDetail = ev.status?.type?.shortDetail || '';

        const homeScore = parseInt(home.score ?? '0', 10);
        const awayScore = parseInt(away.score ?? '0', 10);

        const homeHt = home.linescores?.[0]?.value ?? null;
        const awayHt = away.linescores?.[0]?.value ?? null;

        matches.push({
          id: ev.id,
          homeName: home.team?.displayName || home.team?.name || '',
          homeShort: home.team?.shortDisplayName || '',
          awayName: away.team?.displayName || away.team?.name || '',
          awayShort: away.team?.shortDisplayName || '',
          homeScore,
          awayScore,
          homeHt: homeHt !== null ? parseInt(homeHt, 10) : null,
          awayHt: awayHt !== null ? parseInt(awayHt, 10) : null,
          state: statusType,
          completed,
          period,
          clock,
          detail: shortDetail
        });
      }
    }

    res.status(200).json({ updatedAt: Date.now(), matches });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch ESPN data', matches: [] });
  }
}
