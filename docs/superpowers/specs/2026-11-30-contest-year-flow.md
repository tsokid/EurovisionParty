# The contest year: flow spec and state diagrams (Track 1)

**Status:** describes the system as built (30 Nov 2026), read from the live database functions and the admin code. It is the Track 1 deliverable the roadmap listed as "never written". Nothing here is new behaviour; where a Track 1 question is still open, it says so.

Two state machines run side by side:

1. **The contest year** (`contests.stage`): what the public site shows for a year. Moved by the owner in **Contests**.
2. **The game night** (`contests.game_phase`, copied to every room of that year as `rooms.phase`): what the players see. Moved by the owner's phase buttons and by **Ολοκλήρωση**.

---

## 1. The contest year

```mermaid
stateDiagram-v2
    [*] --> upcoming: create_contest (Contests → New year)
    upcoming --> current: start_contest («Έναρξη»)
    current --> finalized: finalize_contest («Ολοκλήρωση», game night)
    finalized --> archived: archive_contest («Αρχειοθέτηση»)
    archived --> finalized: unarchive_contest («Αναίρεση αρχειοθέτησης»)
```

| Stage | Public site | Allowed next | Guard (SQL is authoritative; the admin offers only legal buttons) |
|---|---|---|---|
| `upcoming` | Hub page for the year (`/eurovision-{year}`), not the featured contest until started | `start` | Refused while another year is `current` or `finalized` (one live year at a time) |
| `current` | Featured contest: hub, schedule, semi-finals, songs; game rooms play this year | `finalize` | — |
| `finalized` | Results on the hub; game rooms show final results | `archive` | Finalize needs at least one `final_place` and a results job |
| `archived` | Archive page (`/past-contests/eurovision-{year}-{city}`), indexable from the moment of archiving; the hub 301s to it | `unarchive` | Only the latest archived year, and only with no live year. `city_slug` is frozen (it is in the URL) |

Facts per year are edited in **Contests → details** at any stage: city (EN and, since 111, EL with its «στο/στη…» phrase), host, the three dates, indexable. Entries are edited in **Contests → entries**. Nothing reaches the site until a **Publish** (Contests: «Μόνο διαγωνισμοί»).

## 2. The game night

```mermaid
stateDiagram-v2
    [*] --> lobby: room created
    lobby --> pre_night: room joins the night
    pre_night --> predictions_open: «Άνοιγμα προβλέψεων»
    predictions_open --> voting_live: «Κλείσιμο προβλέψεων» (picks lock)
    predictions_open --> pre_night: «↺ Πίσω, πριν τις προβλέψεις»
    voting_live --> pre_night: «↺ Πίσω, πριν τις προβλέψεις»
    voting_live --> final: «Ολοκλήρωση {year}» (finalize_contest)
    final --> [*]
```

- `set_game_phase(year, phase)` (super admin only) stores the year's phase and flips **every room of that year** in one statement, with one notification per active player. It accepts `pre_night`, `predictions_open` and `voting_live`; `final` comes only from Finalize.
- A room takes its year when it is created: `rooms.year` defaults to `live_contest_year()`, which is the newest year whose finalists all have an artist and a song, else the `current`/`finalized` year, else the newest non-archived year.
- `finalize_contest` (current → finalized) scores every room of the year (set-based, 108), computes the winners, then locks the results. **It cannot be undone.**
- `reset_contest` («↺ Επαναφορά ολοκλήρωσης», test runs only) is refused once the year is `finalized` or `archived`. It clears the game line-up and results, rooms' scores (or the rooms), and puts the year back to `pre_night`. The public data is never touched.

Trivia, duels and sudden death run inside any phase from `pre_night` on; the server serves, times and scores every question (099).

## 3. The year from the owner's seat (Track 1's eight steps, as built)

| # | Step | How today | Where |
|---|---|---|---|
| 1 | New contest | Contests → New year (city, slug, host, dates) → `upcoming` | `create_contest` |
| 2 | Participants | Parser (cron `parser-tick`, off since 068 until the line-up is out) writes the line-up straight to the game data under write rule C; manual entry stays possible | Parser συμμετοχών; Contests → entries |
| 3 | Testing | Test room in April: open/close predictions, «Δοκιμή των parser (2025)» (no write), «↺ Επαναφορά ολοκλήρωσης». Nothing reaches the public pages (tests never publish) | Runbook §A |
| 4 | Night of | Owner drives the phases (§2); results parser on schedule, manual ranking as fallback | Runbook §B–C, §E |
| 5 | Finalizing | «Ολοκλήρωση {year}» once; then «Αντιγραφή αποτελεσμάτων στα δημόσια» and Publish «Μόνο διαγωνισμοί» | Runbook §D |
| 6 | Closing | `finalized` = results locked; rooms show final results | — |
| 7 | Archiving | «Αρχειοθέτηση» → archive page, indexable; hub 301s to it | Contests |
| 8 | Next contest | Back to 1. Between contests, new rooms keep playing the latest contest (owner decision, 24 Nov) | `live_contest_year()` |

## 4. Track 1 open questions

| Question | Answer |
|---|---|
| Who tests, and with what results? | The owner, in test rooms with the 2025 parser dry run and a manual ranking; reset afterwards (runbook §A, April) |
| What must stay hidden while testing? | Everything public: tests never publish, and the game data is separate from the public contest data |
| Is "close" the same moment as "archive"? | No. Finalize closes the results (night of); Archive moves the year to the archive pages (owner's choice of day) |
| What do players see between contests? | The latest contest (owner decision, 24 Nov) |

**Still open (owner):** the predictions input mode, after the friends test (roadmap backlog).
