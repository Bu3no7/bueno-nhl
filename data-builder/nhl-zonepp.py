#!/usr/bin/env python3
"""Build data/nhl-zonepp.json — Zone+PP tag list for the NHL player
card Milestones fold (Alex, 2026-12-16).

Runs ~/workspace/logo-work/zone_pp_candidates.py for today
(America/Phoenix) and republishes just the tag-pass player ids as a
small sidecar the page can fetch: {date, builtAt, players: {pid: 1}}.
The tag variant on the card is shown separately, never baked into
the headline probability.

Fail-soft: any failure exits non-zero WITHOUT touching the existing
sidecar, so the card simply shows no tag pill that day.
"""
import json
import os
import subprocess
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

SITE = os.path.expanduser("~/workspace/nhl-goal-model-site")
OUT = os.path.join(SITE, "data", "nhl-zonepp.json")
SCRIPT = os.path.expanduser("~/workspace/logo-work/zone_pp_candidates.py")


def main():
    date = datetime.now(ZoneInfo("America/Phoenix")).strftime("%Y-%m-%d")
    cand = os.path.expanduser(
        f"~/workspace/logo-work/cards-{date}/zone-pp-candidates-{date}.json")
    r = subprocess.run([sys.executable, SCRIPT, date],
                       capture_output=True, text=True, timeout=900)
    if r.returncode != 0 or not os.path.exists(cand):
        print(f"nhl-zonepp: candidate run failed rc={r.returncode} "
              f"{(r.stderr or r.stdout)[-300:]}", file=sys.stderr)
        return 1
    with open(cand) as f:
        doc = json.load(f)
    if doc.get("date") != date:
        print(f"nhl-zonepp: stale candidates {doc.get('date')} != {date}",
              file=sys.stderr)
        return 1
    players = {str(c["pid"]): 1 for c in doc.get("candidates", [])
               if c.get("tagPass") and c.get("pid")}
    if not players:
        print("nhl-zonepp: zero tag-pass players, keeping old sidecar",
              file=sys.stderr)
        return 1
    out = {
        "date": date,
        "builtAt": datetime.now(ZoneInfo("America/Phoenix")).isoformat(),
        "rule": doc.get("rule"),
        "players": players,
    }
    tmp = OUT + ".tmp"
    with open(tmp, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    os.replace(tmp, OUT)
    print(f"nhl-zonepp {date}: {len(players)} tag-pass players -> {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
