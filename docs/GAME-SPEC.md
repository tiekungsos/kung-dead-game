# Game spec: KRUNG DEAD

Filled in from `GAME-SPEC.template.md` of the NAKALITE game kit. Lines marked **(to fill)** need the real host.

## 1. Identity

| | |
|---|---|
| Name | KRUNG DEAD |
| Slug | `krung-dead` |
| Game client address | **(to fill)** `https://<service>.onrender.com/` or `https://<host>/games/krung-dead/`, always with the `/` at the end |
| Game server address | same process, WebSocket at `<game address>ws` |
| Team / contact | **(to fill)** |

## 2. Mode

- [x] **placement**
- [ ] time_only

## 3. Players

| | |
|---|---|
| Minimum | 2 |
| Maximum | 8 |
| Teams | No. Everyone helps with the same mission but is ranked alone |

## 4. How a match ends and how players are ranked

- Ends when the squad boards the last train, or after 15 minutes, or 30 seconds after the last player has gone.
- Ranking rule: most points wins. Points are for kills: drowned 50, runner 70, swimmer and climber 110, bloater 160, mimic 180, head shot x1.5, making the hunter kneel 300, elite boss 1500, hunter 2000.
- Ties: allowed, equal points share a place (1, 2, 2, 4).
- A player who leaves mid-match (Leave, or gone for 45 seconds and not back at the end) is ranked after everyone who stayed, and still appears in the result.
- A player who never connects: the match closes after 90 seconds, nothing is reported, nobody is paid.
- Shortest realistic match: about 180 seconds. Suggested "Shortest paid match": **120**.

## 5. Result numbers

| Field | What the game sends |
|---|---|
| score | points |
| ko | kills |
| xp | 0 |
| revives | 0 |
| hunts | bosses brought down |
| playtimeSec | seconds in the match, up to leaving |

## 6. Rewards (set by the platform team)

Base coins per player **(to fill)**. Shortest paid match: 120 seconds.

## 7. Server

- Node 22.18 or newer, one long-running process (Render Starter, Singapore). It serves the page and the WebSocket.
- Health check: `GET <game address>healthz` returns `200` `{"ok":true,"platform":"naka"}` (`standalone` when not joined to the platform).
- One instance only: matches live in memory.
- Undelivered results: `NAKA_PENDING_FILE`, a JSON file. It must be on a persistent disk.
- Seat order = roster order.

## 8. Checklist

- [x] token read from `#token=` and removed from the address bar
- [x] only roster players sit; the match starts by itself when everyone is in and ready, or 30 seconds after the last one has loaded
- [x] one result per match, every roster player listed once
- [x] result retried and kept across a restart
- [x] `ready`, `ended`, `leave` sent to the platform
- [x] runs inside a frame like the platform's: wide, narrow and upright phone sizes
- [x] tested locally against a stand-in platform (`npm run naka`, `npm test`)
- [x] works under a subfolder behind a proxy that strips the prefix, page and WebSocket (`npm run naka` opens it that way)
- [ ] tested once from the real staging lobby on the real host

## Known limit

Points, places, time and the end of the match are decided by the server, but the zombies themselves are moved by the
browser of one player (the leader). The server refuses claims that cannot be true (unknown or already dead zombie, too far
away, no shot fired, too many at once, mission steps skipped). A leader with a modified page could still invent believable
kills. Closing that gap means running the zombies on the server.
