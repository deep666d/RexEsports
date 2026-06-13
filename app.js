(() => {
const source = window.REX_DATA;
const app = document.querySelector("#app");
const nav = document.querySelector("[data-nav]");
const navToggle = document.querySelector("[data-nav-toggle]");
const themeToggle = document.querySelector("[data-theme-toggle]");
const DATA_KEY = "rexesports-dynamic-data-v1";
const ADMIN_KEY = "rexesports-admin-demo";
const MAX_LOBBY_TEAMS = 16;

let adminState = JSON.parse(localStorage.getItem(ADMIN_KEY) || "{\"loggedIn\":false}");
let db = loadDb();

function loadDb() {
  const saved = localStorage.getItem(DATA_KEY);
  if (saved) {
    try {
      return normalizeDb(JSON.parse(saved));
    } catch {
      localStorage.removeItem(DATA_KEY);
    }
  }
  const firstTournament = source.tournaments[0];
  const stages = [
    { id: "stage-round-1", tournamentId: firstTournament.id, name: "Round 1", type: "round", order: 1, teamLimit: 24, rule: "Top teams qualify manually after all group matches." },
    { id: "stage-grand-final", tournamentId: firstTournament.id, name: "Grand Finals", type: "grand-final", order: 2, teamLimit: 16, rule: "Final lobby for the championship." }
  ];
  const groups = [
    { id: "group-a", tournamentId: firstTournament.id, stageId: "stage-round-1", name: "Group A" },
    { id: "group-b", tournamentId: firstTournament.id, stageId: "stage-round-1", name: "Group B" }
  ];
  const days = [
    { id: "day-1", tournamentId: firstTournament.id, stageId: "stage-round-1", name: "Day 1", date: "2026-06-13" },
    { id: "day-2", tournamentId: firstTournament.id, stageId: "stage-round-1", name: "Day 2", date: "2026-06-14" },
    { id: "final-day", tournamentId: firstTournament.id, stageId: "stage-grand-final", name: "Final Day", date: "2026-06-20" }
  ];
  const tournamentTeams = source.teams.map((team, index) => ({
    tournamentId: firstTournament.id,
    teamId: team.id,
    stageId: index < 12 ? "stage-round-1" : "stage-round-1",
    groupId: index < 12 ? "group-a" : "group-b",
    status: "Playing"
  }));
  const matches = source.matches.map((match, index) => ({
    id: match.id,
    tournamentId: match.tournamentId,
    stageId: index < 4 ? "stage-round-1" : "stage-grand-final",
    groupId: index % 2 === 0 ? "group-a" : "group-b",
    dayId: index < 2 ? "day-1" : index < 4 ? "day-2" : "final-day",
    number: match.number,
    map: match.map,
    date: match.date,
    time: match.time,
    status: match.status,
    teams: match.results.slice(0, MAX_LOBBY_TEAMS).map((row) => row.teamId)
  }));
  const matchResults = source.matches.flatMap((match) => match.results.slice(0, MAX_LOBBY_TEAMS).map((row) => ({
    matchId: match.id,
    teamId: row.teamId,
    placement: row.placement,
    kills: row.kills
  })));
  return normalizeDb({
    pointSystem: source.pointSystem,
    tournaments: source.tournaments,
    stages,
    groups,
    days,
    teams: source.teams,
    tournamentTeams,
    players: source.players,
    matches,
    matchResults,
    news: source.news
  });
}

function normalizeDb(data) {
  const copy = {
    pointSystem: data.pointSystem || source.pointSystem,
    tournaments: data.tournaments || [],
    stages: data.stages || [],
    groups: data.groups || [],
    days: data.days || [],
    teams: data.teams || [],
    tournamentTeams: data.tournamentTeams || [],
    players: data.players || [],
    matches: data.matches || [],
    matchResults: data.matchResults || [],
    news: data.news || []
  };
  return copy;
}

function saveDb() {
  localStorage.setItem(DATA_KEY, JSON.stringify(db));
}

const id = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const esc = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" }[char]));
const team = (teamId) => db.teams.find((item) => item.id === teamId);
const tournament = (tournamentId) => db.tournaments.find((item) => item.id === tournamentId) || db.tournaments[0];
const stage = (stageId) => db.stages.find((item) => item.id === stageId);
const group = (groupId) => db.groups.find((item) => item.id === groupId);
const day = (dayId) => db.days.find((item) => item.id === dayId);
const placePoints = (place) => db.pointSystem.placement[place] || 0;
const activeTournamentId = () => new URLSearchParams((location.hash.split("?")[1] || "")).get("t") || db.tournaments[0]?.id || "";
const logoFallback = (name) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="22" fill="#07111f"/><path d="M12 86 42 18h36l30 68-24 18H36z" fill="#e7193f"/><path d="M36 86h48L68 40H52z" fill="#1164ff"/><text x="60" y="76" text-anchor="middle" font-family="Arial Black,Arial" font-size="28" fill="#fff">${name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</text></svg>`)}`;
const photoFallback = (name) => logoFallback(name);

function fmtDate(date, time = "") {
  if (!date) return "TBA";
  return new Date(`${date}T${time || "00:00"}`).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: time ? "2-digit" : undefined,
    minute: time ? "2-digit" : undefined
  });
}

function resultFor(matchId, teamId) {
  return db.matchResults.find((row) => row.matchId === matchId && row.teamId === teamId);
}

function resultTotals(row) {
  const placementPoints = placePoints(Number(row.placement));
  const kills = Number(row.kills) || 0;
  return { placementPoints, kills, total: placementPoints + kills };
}

function standings(filters = {}) {
  const filteredMatches = db.matches.filter((match) => {
    if (filters.tournamentId && match.tournamentId !== filters.tournamentId) return false;
    if (filters.stageId && match.stageId !== filters.stageId) return false;
    if (filters.groupId && match.groupId !== filters.groupId) return false;
    if (filters.dayId && match.dayId !== filters.dayId) return false;
    return match.status === "completed";
  });
  const matchIds = new Set(filteredMatches.map((match) => match.id));
  const eligibleTeamIds = new Set();
  if (filters.tournamentId) {
    db.tournamentTeams.filter((entry) => entry.tournamentId === filters.tournamentId).forEach((entry) => eligibleTeamIds.add(entry.teamId));
  } else {
    db.teams.forEach((item) => eligibleTeamIds.add(item.id));
  }
  filteredMatches.forEach((match) => match.teams.forEach((teamId) => eligibleTeamIds.add(teamId)));
  return [...eligibleTeamIds].map((teamId) => {
    const t = team(teamId);
    const rows = db.matchResults.filter((row) => row.teamId === teamId && matchIds.has(row.matchId));
    const totals = rows.map(resultTotals);
    return {
      ...t,
      id: teamId,
      name: t?.name || "Unknown Team",
      logo: t?.logo || logoFallback("UT"),
      played: rows.length,
      wwcd: rows.filter((row) => Number(row.placement) === 1).length,
      kills: totals.reduce((sum, row) => sum + row.kills, 0),
      placementPoints: totals.reduce((sum, row) => sum + row.placementPoints, 0),
      total: totals.reduce((sum, row) => sum + row.total, 0),
      status: db.tournamentTeams.find((entry) => entry.tournamentId === filters.tournamentId && entry.teamId === teamId)?.status || "Playing"
    };
  }).sort((a, b) => b.total - a.total || b.kills - a.kills || a.name.localeCompare(b.name)).map((item, index) => ({ ...item, rank: index + 1 }));
}

function topPlayers() {
  return [...db.players].sort((a, b) => (b.kills || 0) - (a.kills || 0) || a.name.localeCompare(b.name));
}

function page(title, kicker, body) {
  return `
    <section class="page-hero reveal">
      <div>
        <p class="kicker">${esc(kicker)}</p>
        <h1>${esc(title)}</h1>
      </div>
      <div class="hero-grid" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
    </section>
    ${body}`;
}

function stat(label, value) {
  return `<div class="stat"><strong>${value}</strong><span>${esc(label)}</span></div>`;
}

function teamBadge(item) {
  if (!item) return "";
  return `<span class="team-badge"><img src="${item.logo || logoFallback(item.name)}" alt="${esc(item.name)} logo"><span>${esc(item.name)}</span></span>`;
}

function playerBadge(player) {
  return `<span class="team-badge"><img src="${player.photo || photoFallback(player.name)}" alt="${esc(player.name)} photo"><span>${esc(player.name)}</span></span>`;
}

function table(headers, rows, className = "") {
  return `
    <div class="table-wrap ${className}">
      <table>
        <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${Array.isArray(rows) ? rows.join("") : rows}</tbody>
      </table>
    </div>`;
}

function tournamentSelect(selected, route) {
  return `<select data-route-select="${route}">${db.tournaments.map((item) => `<option value="${item.id}" ${item.id === selected ? "selected" : ""}>${esc(item.title)}</option>`).join("")}</select>`;
}

function matchCard(match) {
  return `<a class="card match-card" href="#/match/${match.id}">
    <span class="pill ${match.status}">${esc(match.status)}</span>
    <h3>Match ${match.number}</h3>
    <p>${esc(match.map)} • ${esc(stage(match.stageId)?.name || "Stage")} • ${esc(group(match.groupId)?.name || "No Group")}</p>
    <strong>${fmtDate(match.date, match.time)}</strong>
  </a>`;
}

function newsCard(article) {
  return `<a class="card news-card" href="#/article/${article.id}">
    <img src="${article.image || logoFallback(article.category)}" alt="${esc(article.category)} visual">
    <span class="pill">${esc(article.category)}</span>
    <h3>${esc(article.title)}</h3>
    <p>${esc(article.excerpt)}</p>
  </a>`;
}

function home() {
  const t = tournament(activeTournamentId());
  const board = standings({ tournamentId: t.id });
  const upcoming = db.matches.filter((match) => match.tournamentId === t.id).slice(0, 3);
  app.innerHTML = `
    <section class="hero reveal">
      <div class="hero-copy">
        <p class="kicker">BGMI Tournament Command Center</p>
        <h1>RexEsports Pro League is live.</h1>
        <p>Manage tournaments, match schedules, results, standings, teams, players, and esports news from a single admin-powered hub.</p>
        <div class="hero-actions">
          <a class="btn primary" href="#/leaderboard?t=${t.id}">View Point Table</a>
          <a class="btn ghost" href="#/schedule?t=${t.id}">Match Schedule</a>
        </div>
      </div>
      <div class="hero-stage" aria-label="Featured tournament visual">
        <div class="stage-card">
          <span class="live-dot">Live</span>
          <h2>${esc(t.title)}</h2>
          <p>${db.tournamentTeams.filter((entry) => entry.tournamentId === t.id).length} Teams • ${db.matches.filter((match) => match.tournamentId === t.id).length} Matches • ${esc(t.prize)}</p>
          <div class="versus">
            <img src="${board[0]?.logo || logoFallback("RX")}" alt="Top team logo">
            <strong>VS</strong>
            <img src="${board[1]?.logo || logoFallback("RX")}" alt="Second team logo">
          </div>
        </div>
      </div>
    </section>
    <section class="section split">
      <div>
        <div class="section-head"><p class="kicker">Featured Tournament</p><h2>${esc(t.title)}</h2></div>
        <div class="tournament-feature">
          ${stat("Prize Pool", esc(t.prize))}
          ${stat("Teams", db.tournamentTeams.filter((entry) => entry.tournamentId === t.id).length)}
          ${stat("Matches", db.matches.filter((match) => match.tournamentId === t.id).length)}
          ${stat("Format", esc(t.format))}
        </div>
      </div>
      <div>
        <div class="section-head"><p class="kicker">Live Preview</p><h2>Point Table</h2></div>
        ${table(["Rank", "Team", "MP", "WWCD", "Kills", "Pts"], board.slice(0, 6).map((item) => `<tr><td>#${item.rank}</td><td>${teamBadge(item)}</td><td>${item.played}</td><td>${item.wwcd}</td><td>${item.kills}</td><td><strong>${item.total}</strong></td></tr>`))}
      </div>
    </section>
    <section class="section">
      <div class="section-head"><p class="kicker">Next Lobbies</p><h2>Upcoming Matches</h2><a href="#/schedule?t=${t.id}">Full schedule</a></div>
      <div class="card-grid three">${upcoming.map(matchCard).join("")}</div>
    </section>
    <section class="section split">
      <div>
        <div class="section-head"><p class="kicker">Teams</p><h2>Top Rankings</h2></div>
        ${table(["Rank", "Team", "Status", "Total"], board.slice(0, 6).map((item) => `<tr><td>#${item.rank}</td><td>${teamBadge(item)}</td><td>${esc(item.status)}</td><td><strong>${item.total}</strong></td></tr>`))}
      </div>
      <div>
        <div class="section-head"><p class="kicker">Players</p><h2>Player Profiles</h2></div>
        ${table(["Rank", "Player", "Team", "Role"], topPlayers().slice(0, 6).map((player, index) => `<tr><td>#${index + 1}</td><td>${playerBadge(player)}</td><td>${esc(team(player.teamId)?.name || "Free Agent")}</td><td>${esc(player.role)}</td></tr>`))}
      </div>
    </section>
    <section class="section">
      <div class="section-head"><p class="kicker">Newsroom</p><h2>Latest News</h2><a href="#/news">All news</a></div>
      <div class="card-grid three">${db.news.slice(0, 3).map(newsCard).join("")}</div>
    </section>
    <section class="section sponsors">
      <p class="kicker">Official Partners</p>
      <div><span>REDCORE</span><span>BLUEPIXEL</span><span>HYPERX ARENA</span><span>REX FUEL</span><span>STREAMMAX</span></div>
    </section>`;
}

function tournamentsPage(status = "ongoing") {
  const filtered = db.tournaments.filter((item) => item.status === status);
  app.innerHTML = page("Tournaments", "Events", `
    <div class="tabs">${["ongoing", "upcoming", "completed"].map((tab) => `<a class="${tab === status ? "active" : ""}" href="#/tournaments/${tab}">${tab}</a>`).join("")}</div>
    <section class="section card-grid">${filtered.map((item) => `
      <a class="card tournament-card" href="#/tournament/${item.id}">
        <div class="banner-art"><span>${esc(item.banner || item.title)}</span></div>
        <span class="pill ${item.status}">${esc(item.status)}</span>
        <h2>${esc(item.title)}</h2>
        <div class="mini-stats">${stat("Prize pool", esc(item.prize))}${stat("Dates", esc(item.dates))}${stat("Format", esc(item.format))}</div>
        ${table(["Stage", "Groups", "Matches"], db.stages.filter((s) => s.tournamentId === item.id).map((s) => `<tr><td>${esc(s.name)}</td><td>${db.groups.filter((g) => g.stageId === s.id).length}</td><td>${db.matches.filter((m) => m.stageId === s.id).length}</td></tr>`))}
      </a>`).join("")}</section>`);
}

function tournamentDetailPage(tournamentId) {
  const t = tournament(tournamentId);
  const tournamentStages = db.stages.filter((item) => item.tournamentId === t.id).sort((a, b) => a.order - b.order);
  const tournamentMatches = db.matches.filter((match) => match.tournamentId === t.id).sort((a, b) => a.date.localeCompare(b.date) || Number(a.number) - Number(b.number));
  const tournamentTeams = db.tournamentTeams.filter((entry) => entry.tournamentId === t.id);
  const board = standings({ tournamentId: t.id });
  const finalStageIds = tournamentStages.filter((item) => /final/i.test(`${item.name} ${item.type}`)).map((item) => item.id);
  const finalTeamIds = new Set([
    ...tournamentTeams.filter((entry) => ["Direct Grand Final", "Champion"].includes(entry.status)).map((entry) => entry.teamId),
    ...db.matches.filter((match) => match.tournamentId === t.id && finalStageIds.includes(match.stageId)).flatMap((match) => match.teams)
  ]);
  const finalsTeams = [...finalTeamIds].map((teamId) => board.find((entry) => entry.id === teamId) || team(teamId)).filter(Boolean).slice(0, 16);
  const mvp = tournamentMvp(t.id, board);
  const igl = tournamentIgl(t.id, board);
  app.innerHTML = page(t.title, "Tournament Detail", `
    <section class="section tournament-detail-nav">
      <a class="btn primary" href="#/leaderboard?t=${t.id}">Overall Points</a>
      <a class="btn ghost" href="#/schedule?t=${t.id}">Schedule</a>
      <a class="btn ghost" href="#/teams?t=${t.id}">Teams</a>
      <a class="btn ghost" href="#/admin/results?t=${t.id}">Admin Results</a>
    </section>
    <section class="section">
      <div class="tournament-feature">
        ${stat("Prize Pool", esc(t.prize))}
        ${stat("Format", esc(t.format))}
        ${stat("Dates", esc(t.dates))}
        ${stat("Teams", tournamentTeams.length)}
      </div>
    </section>
    <section class="section split">
      <div>
        <div class="section-head"><p class="kicker">Roadmap</p><h2>Stages & Groups</h2></div>
        ${table(["Stage", "Type", "Groups", "Days", "Rule"], tournamentStages.map((item) => `<tr><td>${esc(item.name)}</td><td>${esc(item.type)}</td><td>${db.groups.filter((g) => g.stageId === item.id).map((g) => esc(g.name)).join(", ") || "No groups"}</td><td>${db.days.filter((d) => d.stageId === item.id).map((d) => esc(d.name)).join(", ") || "No days"}</td><td>${esc(item.rule || "Manual qualification")}</td></tr>`))}
      </div>
      <div>
        <div class="section-head"><p class="kicker">Spotlights</p><h2>Awards</h2></div>
        <div class="spotlight-grid">
          ${spotlightCard("Tournament MVP", mvp?.name || "To be announced", mvp ? team(mvp.teamId)?.name || "Player profile" : "Update after finals", mvp?.photo || logoFallback("MVP"))}
          ${spotlightCard("Best IGL", igl?.name || "To be announced", igl ? team(igl.teamId)?.name || "Leader profile" : "Update manually later", igl?.photo || logoFallback("IGL"))}
        </div>
      </div>
    </section>
    <section class="section">
      <div class="section-head"><p class="kicker">Final Lobby</p><h2>Finals Teams</h2></div>
      <div class="card-grid four">${finalsTeams.length ? finalsTeams.map((item) => `<a class="card team-card" href="#/team/${item.id}?t=${t.id}"><img src="${item.logo || logoFallback(item.name)}" alt="${esc(item.name)} logo"><h3>${esc(item.name)}</h3><p>${esc(item.status || "Finalist")}</p><div class="mini-row"><span>${item.total || 0} pts</span><span>${item.wwcd || 0} WWCD</span></div></a>`).join("") : `<article class="card"><h3>No finals teams yet</h3><p>Mark teams as Direct Grand Final or create final-stage matches to populate this section.</p></article>`}</div>
    </section>
    <section class="section">
      <div class="section-head"><p class="kicker">Overall</p><h2>${esc(t.title)} Point Table</h2></div>
      ${table(["Rank", "Team", "MP", "WWCD", "Kills", "Place Pts", "Total", "Status"], board.map((item) => `<tr><td>#${item.rank}</td><td>${teamBadge(item)}</td><td>${item.played}</td><td>${item.wwcd}</td><td>${item.kills}</td><td>${item.placementPoints}</td><td><strong>${item.total}</strong></td><td>${esc(item.status)}</td></tr>`))}
    </section>
    <section class="section">
      <div class="section-head"><p class="kicker">Match Wise</p><h2>Point Tables</h2></div>
      <div class="match-points-list">${tournamentMatches.map((match) => matchWiseTable(match)).join("")}</div>
    </section>`);
}

function tournamentMvp(tournamentId, board) {
  const teamIds = new Set(db.tournamentTeams.filter((entry) => entry.tournamentId === tournamentId).map((entry) => entry.teamId));
  const topTeamIds = new Set(board.slice(0, 6).map((item) => item.id));
  return [...db.players].filter((player) => teamIds.has(player.teamId)).sort((a, b) => {
    const teamBonus = (topTeamIds.has(b.teamId) ? 50 : 0) - (topTeamIds.has(a.teamId) ? 50 : 0);
    return teamBonus || (b.kills || 0) - (a.kills || 0) || (b.mvp || 0) - (a.mvp || 0);
  })[0];
}

function tournamentIgl(tournamentId, board) {
  const topTeamIds = board.map((item) => item.id);
  return topTeamIds.map((teamId) => db.players.find((player) => player.teamId === teamId && /igl/i.test(player.role || ""))).find(Boolean);
}

function spotlightCard(label, title, subtitle, image) {
  return `<article class="spotlight-card"><img src="${image}" alt="${esc(title)}"><div><p class="kicker">${esc(label)}</p><h3>${esc(title)}</h3><span>${esc(subtitle)}</span></div></article>`;
}

function matchWiseTable(match) {
  const rows = match.teams.map((teamId) => {
    const row = resultFor(match.id, teamId) || { placement: "-", kills: 0 };
    const totals = resultTotals(row);
    return { teamId, row, totals };
  }).sort((a, b) => Number(a.row.placement || 99) - Number(b.row.placement || 99));
  return `<article class="match-points-card">
    <div class="section-head"><p class="kicker">Match ${match.number}</p><h3>${esc(match.map)} • ${esc(stage(match.stageId)?.name || "Stage")} • ${esc(group(match.groupId)?.name || "All Groups")}</h3><a href="#/match/${match.id}">Full result</a></div>
    ${table(["Place", "Team", "Kills", "Place Pts", "Total"], rows.map(({ teamId, row, totals }) => `<tr><td>${esc(row.placement)}</td><td>${teamBadge(team(teamId))}</td><td>${totals.kills}</td><td>${totals.placementPoints}</td><td><strong>${totals.total}</strong></td></tr>`))}
  </article>`;
}

function schedulePage() {
  const t = tournament(activeTournamentId());
  const schedule = db.matches.filter((match) => match.tournamentId === t.id).sort((a, b) => a.date.localeCompare(b.date) || Number(a.number) - Number(b.number));
  app.innerHTML = page("Match Schedule", "Fixtures", `
    <section class="section">
      <div class="toolbar">${tournamentSelect(t.id, "schedule")}<span>Each BGMI/PUBG lobby supports up to ${MAX_LOBBY_TEAMS} teams.</span></div>
      <div class="card-grid three">${schedule.map(matchCard).join("")}</div>
    </section>`);
}

function matchResultsPage(matchId) {
  const match = db.matches.find((item) => item.id === matchId) || db.matches[0];
  const rows = match.teams.map((teamId) => {
    const row = resultFor(match.id, teamId) || { placement: "-", kills: 0 };
    const totals = resultTotals(row);
    return `<tr><td>${esc(row.placement)}</td><td>${teamBadge(team(teamId))}</td><td>${totals.kills}</td><td>${totals.placementPoints}</td><td><strong>${totals.total}</strong></td></tr>`;
  });
  app.innerHTML = page(`Match ${match.number} Results`, `${match.map} • ${fmtDate(match.date, match.time)}`, `
    <section class="section">
      <div class="score-strip">${stat("Tournament", esc(tournament(match.tournamentId).title))}${stat("Stage", esc(stage(match.stageId)?.name || "Stage"))}${stat("Group", esc(group(match.groupId)?.name || "No Group"))}${stat("Status", esc(match.status))}${stat("Kill Value", "1 point")}</div>
      ${table(["Placement", "Team", "Kills", "Placement Points", "Total Points"], rows)}
    </section>`);
}

function leaderboardPage(query = "") {
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  const t = tournament(params.get("t") || activeTournamentId());
  const filters = { tournamentId: t.id, stageId: params.get("stage") || "", groupId: params.get("group") || "", dayId: params.get("day") || "" };
  const board = standings(filters).filter((item) => item.name.toLowerCase().includes(query.toLowerCase()) || item.status.toLowerCase().includes(query.toLowerCase()));
  const stageOptions = db.stages.filter((item) => item.tournamentId === t.id);
  const groupOptions = db.groups.filter((item) => !filters.stageId || item.stageId === filters.stageId);
  const dayOptions = db.days.filter((item) => !filters.stageId || item.stageId === filters.stageId);
  app.innerHTML = page("Overall Point Table", "Leaderboard", `
    <section class="section">
      <div class="toolbar filter-toolbar">
        ${tournamentSelect(t.id, "leaderboard")}
        <select data-filter="stage"><option value="">Tournament Overall</option>${stageOptions.map((item) => `<option value="${item.id}" ${item.id === filters.stageId ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select>
        <select data-filter="group"><option value="">All Groups</option>${groupOptions.map((item) => `<option value="${item.id}" ${item.id === filters.groupId ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select>
        <select data-filter="day"><option value="">All Days</option>${dayOptions.map((item) => `<option value="${item.id}" ${item.id === filters.dayId ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select>
        <input type="search" data-search-route="leaderboard" value="${esc(query)}" placeholder="Search or filter teams">
      </div>
      ${table(["Rank", "Team", "MP", "WWCD", "Kills", "Place Pts", "Total", "Status"], board.map((item) => `<tr><td><span class="rank">#${item.rank}</span></td><td>${teamBadge(item)}</td><td>${item.played}</td><td>${item.wwcd}</td><td>${item.kills}</td><td>${item.placementPoints}</td><td><strong>${item.total}</strong></td><td>${esc(item.status)}</td></tr>`), "leaderboard-table")}
    </section>`);
}

function teamsPage(query = "") {
  const t = tournament(activeTournamentId());
  const board = standings({ tournamentId: t.id });
  const filtered = board.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()) || (item.region || "").toLowerCase().includes(query.toLowerCase()));
  app.innerHTML = page("Teams", "Rankings", `
    <section class="section">
      <div class="toolbar">${tournamentSelect(t.id, "teams")}<input type="search" data-search-route="teams" value="${esc(query)}" placeholder="Search teams"></div>
      <div class="card-grid four">${filtered.map((item) => `<a class="card team-card" href="#/team/${item.id}?t=${t.id}">
        <img src="${item.logo || logoFallback(item.name)}" alt="${esc(item.name)} logo">
        <h3>${esc(item.name)}</h3>
        <p>${esc(item.region || "Global")} • ${esc(item.status)}</p>
        <div class="mini-row"><span>#${item.rank}</span><span>${item.total} pts</span><span>${item.wwcd} WWCD</span></div>
      </a>`).join("")}</div>
    </section>`);
}

function teamProfilePage(teamId) {
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  const t = tournament(params.get("t") || activeTournamentId());
  const item = standings({ tournamentId: t.id }).find((entry) => entry.id === teamId) || standings({ tournamentId: t.id })[0];
  const roster = db.players.filter((player) => player.teamId === item.id);
  const history = db.matches.filter((match) => match.tournamentId === t.id && match.teams.includes(item.id)).map((match) => ({ match, row: resultFor(match.id, item.id) })).filter((entry) => entry.row);
  app.innerHTML = `
    <section class="team-profile-hero reveal" style="background:${item.banner || "linear-gradient(120deg,#e7193f,#1164ff)"}">
      <img src="${item.logo || logoFallback(item.name)}" alt="${esc(item.name)} logo">
      <div><p class="kicker">Team Profile</p><h1>${esc(item.name)}</h1><p>${esc(t.title)} • Ranking #${item.rank} • ${esc(item.status)}</p></div>
    </section>
    <section class="section"><div class="score-strip">${stat("Total Points", item.total)}${stat("WWCD", item.wwcd)}${stat("Kills", item.kills)}${stat("Matches", item.played)}${stat("Placement Points", item.placementPoints)}</div></section>
    <section class="section split">
      <div><div class="section-head"><p class="kicker">Recent Form</p><h2>Performance Chart</h2></div><div class="chart">${history.map(({ row }) => `<span style="height:${Math.max(12, resultTotals(row).total * 5)}px" title="${resultTotals(row).total} points"></span>`).join("")}</div></div>
      <div><div class="section-head"><p class="kicker">Achievements</p><h2>Trophy Room</h2></div><div class="timeline">${(item.achievements || ["Tournament participant"]).map((entry) => `<p>${esc(entry)}</p>`).join("")}</div></div>
    </section>
    <section class="section"><div class="section-head"><p class="kicker">Roster</p><h2>Players</h2></div><div class="card-grid four">${roster.map(playerProfileCard).join("")}</div></section>
    <section class="section"><div class="section-head"><p class="kicker">History</p><h2>Match Results</h2></div>${table(["Match", "Stage", "Group", "Placement", "Kills", "Total"], history.map(({ match, row }) => `<tr><td><a href="#/match/${match.id}">Match ${match.number}</a></td><td>${esc(stage(match.stageId)?.name || "")}</td><td>${esc(group(match.groupId)?.name || "")}</td><td>${row.placement}</td><td>${row.kills}</td><td><strong>${resultTotals(row).total}</strong></td></tr>`))}</section>`;
}

function playerProfileCard(player) {
  return `<a class="card player-card" href="#/player/${player.id}">
    <img src="${player.photo || photoFallback(player.name)}" alt="${esc(player.name)} photo">
    <h3>${esc(player.name)}</h3>
    <p>${esc(player.role || "Player")} • ${esc(team(player.teamId)?.name || "Free Agent")}</p>
    <div class="mini-row"><span>Profile</span><span>${esc(player.matches || 0)} matches</span></div>
  </a>`;
}

function playersPage(query = "") {
  const filtered = topPlayers().filter((player) => player.name.toLowerCase().includes(query.toLowerCase()) || (team(player.teamId)?.name || "").toLowerCase().includes(query.toLowerCase()));
  app.innerHTML = page("Players", "Profiles", `
    <section class="section">
      <div class="toolbar"><input type="search" data-search-route="players" value="${esc(query)}" placeholder="Search players or teams"><span>Player kill stats are skipped for Phase 1.</span></div>
      <div class="card-grid four">${filtered.map(playerProfileCard).join("")}</div>
    </section>`);
}

function playerPage(playerId) {
  const player = db.players.find((item) => item.id === playerId) || db.players[0];
  const t = team(player.teamId);
  app.innerHTML = page(player.name, `${player.role || "Player"} • ${t?.name || "Free Agent"}`, `
    <section class="section split profile-split">
      <div class="player-portrait"><img src="${player.photo || photoFallback(player.name)}" alt="${esc(player.name)} photo"></div>
      <div class="score-strip vertical">${stat("Role", esc(player.role || "Player"))}${stat("Team", t ? `<a href="#/team/${t.id}">${esc(t.name)}</a>` : "Free Agent")}${stat("Matches", player.matches || 0)}${stat("Profile Mode", "Basic")}</div>
    </section>`);
}

function newsPage(category = "All") {
  const categories = ["All", ...new Set(db.news.map((article) => article.category))];
  const filtered = category === "All" ? db.news : db.news.filter((article) => article.category === category);
  app.innerHTML = page("News", "Esports Desk", `
    <div class="tabs">${categories.map((item) => `<a class="${item === category ? "active" : ""}" href="#/news/${encodeURIComponent(item)}">${esc(item)}</a>`).join("")}</div>
    <section class="section featured-news">${db.news[0] ? newsCard(db.news[0]) : ""}</section>
    <section class="section card-grid three">${filtered.map(newsCard).join("")}</section>`);
}

function articlePage(articleId) {
  const article = db.news.find((item) => item.id === articleId) || db.news[0];
  app.innerHTML = page(article.title, `${article.category} • ${fmtDate(article.date)}`, `
    <article class="section article">
      <img src="${article.image || logoFallback(article.category)}" alt="${esc(article.category)} visual">
      <p>${esc(article.body || article.excerpt)}</p>
      <p>${esc(article.excerpt)}</p>
    </article>`);
}

function adminPage(section = "overview") {
  if (!adminState.loggedIn) {
    app.innerHTML = page("Admin Login", "Secure Demo", `
      <section class="section admin-login">
        <form data-login>
          <label>Email<input type="email" value="admin@rexesports.com" required></label>
          <label>Password<input type="password" value="rexadmin" required></label>
          <button class="btn primary" type="submit">Login</button>
          <p>Demo credentials are prefilled. This Phase 1 version stores data locally in your browser.</p>
        </form>
      </section>`);
    return;
  }
  const sections = ["overview", "tournaments", "roadmap", "teams", "players", "schedules", "results", "point-tables", "news", "backup"];
  app.innerHTML = page("Admin Dashboard", "Control Room", `
    <section class="section admin-grid">
      <aside class="admin-menu">${sections.map((item) => `<a class="${item === section ? "active" : ""}" href="#/admin/${item}">${item.replace("-", " ")}</a>`).join("")}<button class="btn ghost" data-logout>Logout</button></aside>
      <div class="admin-panel">${adminSection(section)}</div>
    </section>`);
}

function adminSection(section) {
  const t = tournament(activeTournamentId());
  const overview = `<div class="score-strip">${stat("Tournaments", db.tournaments.length)}${stat("Teams", db.teams.length)}${stat("Players", db.players.length)}${stat("Matches", db.matches.length)}${stat("Results", db.matchResults.length)}</div>`;
  if (section === "overview") {
    return `${overview}<h2>Local Admin Prototype</h2><p class="muted">Use this dashboard to test tournament setup, scheduling, match results, and standings before moving to Supabase/Firebase later.</p>`;
  }
  if (section === "tournaments") return adminTournaments();
  if (section === "roadmap") return adminRoadmap(t);
  if (section === "teams") return adminTeams(t);
  if (section === "players") return adminPlayers();
  if (section === "schedules") return adminSchedules(t);
  if (section === "results") return adminResults(t);
  if (section === "point-tables") return adminPointTables(t);
  if (section === "news") return adminNews();
  if (section === "backup") return adminBackup();
  return overview;
}

function adminTournaments() {
  return `<h2>Manage Tournaments</h2>
    <form class="admin-form" data-admin-action="add-tournament">
      <label>Tournament Name<input name="title" required placeholder="Rex BGMI Cup"></label>
      <label>Status<select name="status"><option value="ongoing">Ongoing</option><option value="upcoming">Upcoming</option><option value="completed">Completed</option></select></label>
      <label>Prize Pool<input name="prize" placeholder="Rs 10,00,000"></label>
      <label>Format<input name="format" placeholder="Round 1, Semis, Grand Finals"></label>
      <label>Dates<input name="dates" placeholder="13 Jun - 28 Jun 2026"></label>
      <label>Banner Text<input name="banner" placeholder="BGMI Cup"></label>
      <button class="btn primary" type="submit">Add Tournament</button>
    </form>
    ${table(["Tournament", "Status", "Prize", "Format", "Open"], db.tournaments.map((item) => `<tr><td>${esc(item.title)}</td><td>${esc(item.status)}</td><td>${esc(item.prize)}</td><td>${esc(item.format)}</td><td><a href="#/tournament/${item.id}">Details</a></td></tr>`))}`;
}

function adminRoadmap(t) {
  const stages = db.stages.filter((item) => item.tournamentId === t.id).sort((a, b) => a.order - b.order);
  return `<h2>Roadmap, Stages, Groups, Days</h2>
    <div class="toolbar">${tournamentSelect(t.id, "admin/roadmap")}</div>
    <form class="admin-form compact" data-admin-action="add-stage">
      <input type="hidden" name="tournamentId" value="${t.id}">
      <label>Stage Name<input name="name" required placeholder="Round 1"></label>
      <label>Type<select name="type"><option value="round">Round</option><option value="semifinal">Semifinal</option><option value="final">Final</option><option value="grand-final">Grand Final</option></select></label>
      <label>Team Limit<input name="teamLimit" type="number" value="16"></label>
      <label>Rule Text<input name="rule" placeholder="Manual qualification after standings"></label>
      <button class="btn primary" type="submit">Add Stage</button>
    </form>
    <form class="admin-form compact" data-admin-action="add-group">
      <input type="hidden" name="tournamentId" value="${t.id}">
      <label>Stage<select name="stageId" required>${stages.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <label>Group Name<input name="name" required placeholder="Group A"></label>
      <button class="btn primary" type="submit">Add Group</button>
    </form>
    <form class="admin-form compact" data-admin-action="add-day">
      <input type="hidden" name="tournamentId" value="${t.id}">
      <label>Stage<select name="stageId" required>${stages.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <label>Day Name<input name="name" required placeholder="Day 1"></label>
      <label>Date<input name="date" type="date" required></label>
      <button class="btn primary" type="submit">Add Day</button>
    </form>
    ${table(["Stage", "Type", "Team Limit", "Groups", "Days", "Rule"], stages.map((item) => `<tr><td>${esc(item.name)}</td><td>${esc(item.type)}</td><td>${item.teamLimit}</td><td>${db.groups.filter((g) => g.stageId === item.id).map((g) => esc(g.name)).join(", ")}</td><td>${db.days.filter((d) => d.stageId === item.id).map((d) => esc(d.name)).join(", ")}</td><td>${esc(item.rule || "")}</td></tr>`))}`;
}

function adminTeams(t) {
  const entries = db.tournamentTeams.filter((entry) => entry.tournamentId === t.id);
  const stages = db.stages.filter((item) => item.tournamentId === t.id);
  const groups = db.groups.filter((item) => item.tournamentId === t.id);
  return `<h2>Manage Teams</h2>
    <div class="toolbar">${tournamentSelect(t.id, "admin/teams")}<span>Bulk paste one team per line.</span></div>
    <form class="admin-form compact" data-admin-action="add-team">
      <input type="hidden" name="tournamentId" value="${t.id}">
      <label>Team Name<input name="name" required placeholder="Team Name"></label>
      <label>Region<input name="region" placeholder="India"></label>
      <label>Logo URL Later<input name="logo" placeholder="Optional image URL"></label>
      <label>Stage<select name="stageId">${stages.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <label>Group<select name="groupId"><option value="">No Group</option>${groups.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <button class="btn primary" type="submit">Add Team</button>
    </form>
    <form class="admin-form" data-admin-action="bulk-teams">
      <input type="hidden" name="tournamentId" value="${t.id}">
      <label>Bulk Team Names<textarea name="names" placeholder="Team One&#10;Team Two&#10;Team Three"></textarea></label>
      <label>Stage<select name="stageId">${stages.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <label>Group<select name="groupId"><option value="">No Group</option>${groups.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <button class="btn primary" type="submit">Bulk Add Teams</button>
    </form>
    ${table(["Team", "Stage", "Group", "Status"], entries.map((entry) => {
      const item = team(entry.teamId);
      return `<tr><td>${teamBadge(item)}</td><td>${esc(stage(entry.stageId)?.name || "")}</td><td>${esc(group(entry.groupId)?.name || "")}</td><td><select data-status-team="${entry.teamId}" data-status-tournament="${t.id}">${["Playing", "Qualified", "Direct Grand Final", "Eliminated", "Champion"].map((status) => `<option ${entry.status === status ? "selected" : ""}>${status}</option>`).join("")}</select></td></tr>`;
    }))}`;
}

function adminPlayers() {
  return `<h2>Manage Players</h2>
    <form class="admin-form compact" data-admin-action="add-player">
      <label>Player Name<input name="name" required placeholder="Player Tag"></label>
      <label>Team<select name="teamId">${db.teams.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <label>Role<input name="role" placeholder="IGL / Assaulter / Support"></label>
      <label>Photo URL Later<input name="photo" placeholder="Optional image URL"></label>
      <button class="btn primary" type="submit">Add Player</button>
    </form>
    ${table(["Player", "Team", "Role"], db.players.map((player) => `<tr><td>${playerBadge(player)}</td><td>${esc(team(player.teamId)?.name || "")}</td><td>${esc(player.role || "")}</td></tr>`))}`;
}

function adminSchedules(t) {
  const stages = db.stages.filter((item) => item.tournamentId === t.id);
  const groups = db.groups.filter((item) => item.tournamentId === t.id);
  const days = db.days.filter((item) => item.tournamentId === t.id);
  const entries = db.tournamentTeams.filter((entry) => entry.tournamentId === t.id && entry.status !== "Eliminated");
  return `<h2>Manage Schedules</h2>
    <div class="toolbar">${tournamentSelect(t.id, "admin/schedules")}<span>Select up to ${MAX_LOBBY_TEAMS} teams for one lobby.</span></div>
    <form class="admin-form" data-admin-action="add-match">
      <input type="hidden" name="tournamentId" value="${t.id}">
      <label>Match Number<input name="number" type="number" required value="${db.matches.filter((m) => m.tournamentId === t.id).length + 1}"></label>
      <label>Stage<select name="stageId" required>${stages.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <label>Group<select name="groupId"><option value="">No Group</option>${groups.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <label>Day<select name="dayId"><option value="">No Day</option>${days.map((item) => `<option value="${item.id}">${esc(item.name)}</option>`).join("")}</select></label>
      <label>Map<input name="map" required placeholder="Erangel"></label>
      <label>Date<input name="date" type="date" required></label>
      <label>Time<input name="time" type="time" required></label>
      <label>Status<select name="status"><option value="upcoming">Upcoming</option><option value="completed">Completed</option></select></label>
      <label>Lobby Teams<select name="teams" multiple size="10">${entries.map((entry) => `<option value="${entry.teamId}">${esc(team(entry.teamId)?.name || "")} (${esc(group(entry.groupId)?.name || "No Group")})</option>`).join("")}</select></label>
      <button class="btn primary" type="submit">Add Match</button>
    </form>
    ${table(["Match", "Stage", "Group", "Day", "Teams", "Status"], db.matches.filter((m) => m.tournamentId === t.id).map((m) => `<tr><td><a href="#/match/${m.id}">Match ${m.number}</a></td><td>${esc(stage(m.stageId)?.name || "")}</td><td>${esc(group(m.groupId)?.name || "")}</td><td>${esc(day(m.dayId)?.name || "")}</td><td>${m.teams.length}</td><td>${esc(m.status)}</td></tr>`))}`;
}

function adminResults(t) {
  const selectedMatchId = new URLSearchParams(location.hash.split("?")[1] || "").get("match") || db.matches.find((match) => match.tournamentId === t.id)?.id || "";
  const match = db.matches.find((item) => item.id === selectedMatchId);
  return `<h2>Manage Match Results</h2>
    <div class="toolbar">${tournamentSelect(t.id, "admin/results")}<select data-match-select>${db.matches.filter((m) => m.tournamentId === t.id).map((m) => `<option value="${m.id}" ${m.id === selectedMatchId ? "selected" : ""}>Match ${m.number} - ${esc(m.map)}</option>`).join("")}</select></div>
    ${match ? `<form data-admin-action="save-results">
      <input type="hidden" name="matchId" value="${match.id}">
      ${table(["Team", "Placement", "Kills", "Auto Total"], match.teams.map((teamId) => {
        const row = resultFor(match.id, teamId) || { placement: "", kills: 0 };
        const totals = resultTotals(row);
        return `<tr><td>${teamBadge(team(teamId))}</td><td><input name="placement-${teamId}" type="number" min="1" max="${MAX_LOBBY_TEAMS}" value="${esc(row.placement)}"></td><td><input name="kills-${teamId}" type="number" min="0" value="${esc(row.kills)}"></td><td>${totals.total}</td></tr>`;
      }))}
      <button class="btn primary" type="submit">Save Results And Recalculate</button>
    </form>` : `<p class="muted">Create a match first.</p>`}`;
}

function adminPointTables(t) {
  return `<h2>Point Tables</h2>
    <div class="toolbar">${tournamentSelect(t.id, "admin/point-tables")}<a class="btn ghost" href="#/leaderboard?t=${t.id}">Open Public Table</a></div>
    ${table(["Rank", "Team", "MP", "WWCD", "Kills", "Place Pts", "Total", "Status"], standings({ tournamentId: t.id }).map((item) => `<tr><td>#${item.rank}</td><td>${teamBadge(item)}</td><td>${item.played}</td><td>${item.wwcd}</td><td>${item.kills}</td><td>${item.placementPoints}</td><td><strong>${item.total}</strong></td><td>${esc(item.status)}</td></tr>`))}`;
}

function adminNews() {
  return `<h2>Manage News</h2>
    <form class="admin-form" data-admin-action="add-news">
      <label>Title<input name="title" required></label>
      <label>Category<input name="category" value="Tournament"></label>
      <label>Date<input name="date" type="date"></label>
      <label>Excerpt<textarea name="excerpt"></textarea></label>
      <button class="btn primary" type="submit">Add News</button>
    </form>
    ${table(["Title", "Category", "Date"], db.news.map((article) => `<tr><td>${esc(article.title)}</td><td>${esc(article.category)}</td><td>${esc(article.date)}</td></tr>`))}`;
}

function adminBackup() {
  return `<h2>Backup And Restore</h2>
    <div class="admin-actions">
      <button class="btn primary" data-export-json>Export JSON Backup</button>
      <button class="btn ghost" data-reset-demo>Reset Demo Data</button>
    </div>
    <form class="admin-form" data-admin-action="import-json">
      <label>Paste JSON Backup<textarea name="json" placeholder="Paste exported JSON here"></textarea></label>
      <button class="btn primary" type="submit">Import JSON</button>
    </form>
    <textarea class="backup-output" data-backup-output readonly placeholder="Exported JSON will appear here"></textarea>`;
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function handleAdminSubmit(event) {
  const form = event.target.closest("[data-admin-action]");
  if (!form) return;
  event.preventDefault();
  const action = form.dataset.adminAction;
  const data = formData(form);
  if (action === "add-tournament") {
    const tournamentId = id("tournament");
    db.tournaments.push({ id: tournamentId, title: data.title, status: data.status, prize: data.prize || "TBA", format: data.format || "Custom", dates: data.dates || "TBA", banner: data.banner || data.title });
  }
  if (action === "add-stage") {
    db.stages.push({ id: id("stage"), tournamentId: data.tournamentId, name: data.name, type: data.type, order: db.stages.filter((item) => item.tournamentId === data.tournamentId).length + 1, teamLimit: Number(data.teamLimit) || 16, rule: data.rule || "" });
  }
  if (action === "add-group") db.groups.push({ id: id("group"), tournamentId: data.tournamentId, stageId: data.stageId, name: data.name });
  if (action === "add-day") db.days.push({ id: id("day"), tournamentId: data.tournamentId, stageId: data.stageId, name: data.name, date: data.date });
  if (action === "add-team") addTeam(data);
  if (action === "bulk-teams") data.names.split(/\r?\n/).map((name) => name.trim()).filter(Boolean).forEach((name) => addTeam({ ...data, name }));
  if (action === "add-player") db.players.push({ id: id("player"), name: data.name, teamId: data.teamId, role: data.role || "Player", photo: data.photo || photoFallback(data.name), matches: 0, kills: 0, mvp: 0, kd: 0 });
  if (action === "add-match") {
    const selectedTeams = [...form.querySelector('[name="teams"]').selectedOptions].map((option) => option.value).slice(0, MAX_LOBBY_TEAMS);
    db.matches.push({ id: id("match"), tournamentId: data.tournamentId, stageId: data.stageId, groupId: data.groupId, dayId: data.dayId, number: Number(data.number), map: data.map, date: data.date, time: data.time, status: data.status, teams: selectedTeams });
  }
  if (action === "save-results") {
    const match = db.matches.find((item) => item.id === data.matchId);
    db.matchResults = db.matchResults.filter((row) => row.matchId !== data.matchId);
    match.teams.forEach((teamId) => {
      const placement = Number(data[`placement-${teamId}`]);
      const kills = Number(data[`kills-${teamId}`]) || 0;
      if (placement) db.matchResults.push({ matchId: data.matchId, teamId, placement, kills });
    });
    match.status = "completed";
  }
  if (action === "add-news") {
    db.news.unshift({ id: id("article"), title: data.title, category: data.category || "Tournament", date: data.date || new Date().toISOString().slice(0, 10), excerpt: data.excerpt || "", body: data.excerpt || "", image: logoFallback(data.category || "News") });
  }
  if (action === "import-json") {
    try {
      db = normalizeDb(JSON.parse(data.json));
    } catch {
      alert("Invalid JSON backup.");
      return;
    }
  }
  saveDb();
  route();
}

function addTeam(data) {
  const teamId = id("team");
  db.teams.push({ id: teamId, name: data.name, logo: data.logo || logoFallback(data.name), banner: "linear-gradient(120deg,#e7193f,#1164ff)", region: data.region || "India", movement: 0, achievements: [] });
  db.tournamentTeams.push({ tournamentId: data.tournamentId, teamId, stageId: data.stageId || "", groupId: data.groupId || "", status: "Playing" });
}

function route() {
  nav.classList.remove("open");
  const [hashPath, hashQuery = ""] = location.hash.split("?");
  const params = new URLSearchParams(hashQuery);
  const parts = hashPath.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [root, itemId] = parts;
  document.querySelectorAll(".main-nav a").forEach((link) => link.classList.toggle("active", link.getAttribute("href") === `#/${root || ""}` || (!root && link.getAttribute("href") === "#/")));
  if (!root) home();
  else if (root === "tournaments") tournamentsPage(itemId || "ongoing");
  else if (root === "tournament") tournamentDetailPage(itemId);
  else if (root === "schedule") schedulePage();
  else if (root === "match") matchResultsPage(itemId);
  else if (root === "leaderboard") leaderboardPage(params.get("q") || "");
  else if (root === "teams") teamsPage(params.get("q") || "");
  else if (root === "team") teamProfilePage(itemId);
  else if (root === "players") playersPage(params.get("q") || "");
  else if (root === "player") playerPage(itemId);
  else if (root === "news") newsPage(decodeURIComponent(itemId || "All"));
  else if (root === "article") articlePage(itemId);
  else if (root === "admin") adminPage(itemId || "overview");
  else home();
  reveal();
  app.focus({ preventScroll: true });
}

function reveal() {
  document.querySelectorAll(".section, .card, .page-hero, .hero").forEach((el, index) => {
    el.classList.add("reveal");
    el.style.animationDelay = `${Math.min(index * 45, 300)}ms`;
  });
}

navToggle.addEventListener("click", () => nav.classList.toggle("open"));
themeToggle.addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  localStorage.setItem("rex-theme", dark ? "dark" : "light");
});

document.addEventListener("input", (event) => {
  const input = event.target.closest("[data-search-route]");
  if (!input) return;
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  params.set("q", input.value);
  params.set("t", params.get("t") || activeTournamentId());
  location.hash = `#/${input.dataset.searchRoute}?${params.toString()}`;
});

document.addEventListener("change", (event) => {
  const routeSelect = event.target.closest("[data-route-select]");
  if (routeSelect) {
    location.hash = `#/${routeSelect.dataset.routeSelect}?t=${routeSelect.value}`;
    return;
  }
  const filter = event.target.closest("[data-filter]");
  if (filter) {
    const params = new URLSearchParams(location.hash.split("?")[1] || "");
    params.set("t", params.get("t") || activeTournamentId());
    if (filter.value) params.set(filter.dataset.filter, filter.value);
    else params.delete(filter.dataset.filter);
    location.hash = `#/leaderboard?${params.toString()}`;
    return;
  }
  const matchSelect = event.target.closest("[data-match-select]");
  if (matchSelect) {
    location.hash = `#/admin/results?t=${activeTournamentId()}&match=${matchSelect.value}`;
    return;
  }
  const statusSelect = event.target.closest("[data-status-team]");
  if (statusSelect) {
    const entry = db.tournamentTeams.find((item) => item.tournamentId === statusSelect.dataset.statusTournament && item.teamId === statusSelect.dataset.statusTeam);
    if (entry) {
      entry.status = statusSelect.value;
      saveDb();
    }
  }
});

document.addEventListener("submit", (event) => {
  if (event.target.matches("[data-login]")) {
    event.preventDefault();
    adminState.loggedIn = true;
    localStorage.setItem(ADMIN_KEY, JSON.stringify(adminState));
    location.hash = "#/admin/overview";
    return;
  }
  handleAdminSubmit(event);
});

document.addEventListener("click", (event) => {
  if (event.target.matches("[data-logout]")) {
    adminState.loggedIn = false;
    localStorage.setItem(ADMIN_KEY, JSON.stringify(adminState));
    route();
  }
  if (event.target.matches("[data-export-json]")) {
    document.querySelector("[data-backup-output]").value = JSON.stringify(db, null, 2);
  }
  if (event.target.matches("[data-reset-demo]")) {
    if (confirm("Reset all local RexEsports data to demo data?")) {
      localStorage.removeItem(DATA_KEY);
      db = loadDb();
      route();
    }
  }
});

document.documentElement.dataset.theme = localStorage.getItem("rex-theme") || "dark";
window.addEventListener("hashchange", route);
route();
})();
