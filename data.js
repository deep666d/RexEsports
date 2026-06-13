const REX_POINT_SYSTEM = {
  placement: { 1: 10, 2: 6, 3: 5, 4: 4, 5: 3, 6: 2, 7: 1, 8: 1 },
  kill: 1
};

const teamNames = [
  "Godlike Esports", "Team Apex Gaming", "Blitz Esports", "Iqoo Soul", "Velocity Vipers", "Iron Phantoms",
  "Skyline Strikers", "Apex Ronins", "Storm Ravens", "Titan Forge", "Blue Inferno", "Redline Fury",
  "Royal Circuit", "Omega Wolves", "Hydra Pulse", "Vanguard X", "Falcon Core", "Shadow Byte",
  "North Guard", "Phoenix Raid", "Arc Legion", "Rapid Ninjas", "Zero Mercy", "Galaxy Kings"
];

const firstTags = ["Rex", "Nova", "Ace", "Blaze", "Viper", "Ghost", "Sky", "Ronin", "Storm", "Titan", "Inferno", "Fury"];
const secondTags = ["Clutch", "Bolt", "Nerve", "Drift", "Scope", "Pixel", "Dash", "Venom", "Frost", "Rage", "Knock", "Flash"];

const logo = (name, a, b) => {
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="120" height="120" rx="24" fill="#07111f"/><path d="M12 84 44 16h32l32 68-22 20H34z" fill="url(#g)"/><path d="M33 82h54L70 36H50z" fill="#fff" opacity=".14"/><text x="60" y="74" text-anchor="middle" font-family="Arial Black,Arial" font-size="30" fill="#fff">${initials}</text></svg>`)}`;
};

const headshot = (name, a, b) => {
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="160" height="160" rx="34" fill="#0b1424"/><circle cx="80" cy="62" r="34" fill="url(#g)"/><path d="M30 150c8-38 28-58 50-58s42 20 50 58" fill="#fff" opacity=".16"/><text x="80" y="74" text-anchor="middle" font-family="Arial Black,Arial" font-size="28" fill="#fff">${initials}</text></svg>`)}`;
};

const palette = [
  ["#e7193f", "#1164ff"], ["#0b63ff", "#ef233c"], ["#d90429", "#38bdf8"], ["#1d4ed8", "#fb3640"]
];

const teams = teamNames.map((name, index) => {
  const colors = palette[index % palette.length];
  return {
    id: `team-${index + 1}`,
    name,
    logo: logo(name, colors[0], colors[1]),
    banner: `linear-gradient(120deg, ${colors[0]}, ${colors[1]})`,
    region: ["India", "South Asia", "SEA", "Global"][index % 4],
    movement: [3, 1, -1, 0, 2, -2][index % 6],
    seed: index + 1,
    achievements: [
      `${2025 + (index % 2)} Invitational Finalist`,
      `Rex Scrims Week ${index + 3} Champion`,
      `${index % 3 === 0 ? "LAN" : "Online"} Cup Top ${3 + (index % 4)}`
    ]
  };
});

const players = teams.flatMap((team, teamIndex) => Array.from({ length: 4 }, (_, playerIndex) => {
  const name = `${firstTags[(teamIndex + playerIndex) % firstTags.length]}${secondTags[(teamIndex * 2 + playerIndex) % secondTags.length]}`;
  const kills = 16 + ((teamIndex * 7 + playerIndex * 5) % 48);
  const matches = 6;
  return {
    id: `player-${teamIndex + 1}-${playerIndex + 1}`,
    name,
    role: ["IGL", "Assaulter", "Support", "Sniper"][playerIndex],
    teamId: team.id,
    photo: headshot(name, palette[teamIndex % palette.length][0], palette[teamIndex % palette.length][1]),
    kills,
    mvp: (teamIndex + playerIndex) % 5,
    kd: Number((kills / Math.max(1, matches * (1.6 + playerIndex / 4))).toFixed(2)),
    matches
  };
}));

const tournaments = [
  {
    id: "rex-pro-league",
    title: "BMPS 2026",
    status: "ongoing",
    prize: "Rs 25,00,000",
    format: "24 teams, 6 league matches, grand finals bracket",
    dates: "19 Jun - 21 Jun 2026",
    banner: "BMPS 2026"
  },
  {
    id: "rex-rising-cup",
    title: "Rex Rising Cup",
    status: "upcoming",
    prize: "Rs 7,50,000",
    format: "Open qualifiers into 16-team final lobby",
    dates: "05 Jul - 12 Jul 2026",
    banner: "Rising Cup"
  },
  {
    id: "rex-winter-clash",
    title: "Rex Winter Clash",
    status: "completed",
    prize: "Rs 12,00,000",
    format: "Invite-only league with finals day",
    dates: "08 Dec - 17 Dec 2025",
    banner: "Winter Clash"
  }
];

const maps = ["Erangel", "Miramar", "Sanhok", "Vikendi", "Livik", "Erangel"];

const makeResults = (matchIndex) => {
  const rotated = [...teams].sort((a, b) => ((a.seed * 11 + matchIndex * 7) % 29) - ((b.seed * 11 + matchIndex * 7) % 29));
  return rotated.map((team, i) => {
    const placement = i + 1;
    const kills = (team.seed * (matchIndex + 3) + i * 2) % 16;
    const placementPoints = REX_POINT_SYSTEM.placement[placement] || 0;
    return {
      teamId: team.id,
      placement,
      kills,
      placementPoints,
      total: placementPoints + kills
    };
  }).sort((a, b) => a.placement - b.placement);
};

const matches = Array.from({ length: 6 }, (_, index) => ({
  id: `match-${index + 1}`,
  number: index + 1,
  tournamentId: "rex-pro-league",
  map: maps[index],
  date: `2026-06-${String(13 + index).padStart(2, "0")}`,
  time: ["18:00", "19:00", "20:00", "18:30", "19:30", "20:30"][index],
  status: index < 4 ? "completed" : "upcoming",
  results: makeResults(index)
}));

const news = [
  ["Rex Pro League opens with a record-breaking Erangel finish", "Tournament", "A fierce final circle puts three favorites inside five points after match day one."],
  ["Nova Talons rebuild their roster around a faster drop strategy", "Teams", "The new rotation plan has already improved their early map control in scrims."],
  ["Five players to watch before the weekend Super Day", "Players", "Entry fraggers and IGLs are setting the pace across the first six maps."],
  ["RexEsports announces creator desk and Hindi watch party", "Community", "The broadcast expands with analyst segments, clips, and live fan voting."],
  ["Prize pool distribution confirmed for Pro League Finals", "Tournament", "Teams will compete across league points, MVP awards, and clutch bonuses."],
  ["How placement points are shaping the current meta", "Analysis", "Consistency is beating raw aggression for teams fighting around the top eight."]
].map(([title, category, excerpt], index) => ({
  id: `article-${index + 1}`,
  title,
  category,
  excerpt,
  date: `2026-06-${String(10 + index).padStart(2, "0")}`,
  image: logo(category, palette[index % palette.length][0], palette[index % palette.length][1]),
  body: `${excerpt} RexEsports analysts expect the table to stay volatile as teams adapt drop spots, vehicle routes, and late-game utility usage. The story to watch is whether disciplined teams can keep converting top-four placements while aggressive squads farm enough eliminations to close the gap.`
}));

window.REX_DATA = { pointSystem: REX_POINT_SYSTEM, teams, players, tournaments, matches, news };
