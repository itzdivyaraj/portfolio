"""Reads Divya's public LeetCode numbers and writes them to leetcode.js.

GitHub runs this once a day (see workflows/leetcode.yml). If anything looks wrong it stops
without touching the file, so the site keeps showing the last good numbers.
"""
import datetime
import json
import pathlib
import time
import urllib.request

USER = "itzdivyaraj"
FILE = pathlib.Path(__file__).resolve().parent.parent / "leetcode.js"
START = "// Written by .github/leetcode.py once a day. Don't edit it by hand.\nwindow.LEETCODE = "
QUERY = """query($u: String!) { matchedUser(username: $u) {
  submitStatsGlobal { acSubmissionNum { difficulty count } }
  userCalendar { streak }
  tagProblemCounts { advanced { tagName problemsSolved } intermediate { tagName problemsSolved } fundamental { tagName problemsSolved } }
} }"""


def ask():
    request = urllib.request.Request(
        "https://leetcode.com/graphql",
        data=json.dumps({"query": QUERY, "variables": {"u": USER}}).encode(),
        headers={"Content-Type": "application/json", "Referer": "https://leetcode.com", "User-Agent": "Mozilla/5.0"},
    )
    for wait in (5, 20, None):
        try:
            with urllib.request.urlopen(request, timeout=30) as reply:
                return json.load(reply)
        except (OSError, ValueError) as error:
            if wait is None:
                raise SystemExit(f"LeetCode didn't answer properly: {error}")
            time.sleep(wait)


def read(answer, old, today):
    try:
        user = answer["data"]["matchedUser"]
        solved = {x["difficulty"]: int(x["count"]) for x in user["submitStatsGlobal"]["acSubmissionNum"]}
        tags = [(t["tagName"].capitalize(), int(t["problemsSolved"])) for group in user["tagProblemCounts"].values() for t in group]
        new = {
            "updated": f"{today.day} {today:%B %Y}",
            "easy": solved["Easy"], "medium": solved["Medium"], "hard": solved["Hard"],
            # LeetCode counts the streak per year, so keep the longest one seen.
            "streak": max(int(user["userCalendar"]["streak"]), old.get("streak", 0)),
            "topics": dict(sorted(tags, key=lambda t: -t[1])[:8]),
        }
    except (KeyError, TypeError, ValueError, AttributeError) as error:
        raise SystemExit(f"LeetCode's answer has changed shape: {error!r}")
    total = new["easy"] + new["medium"] + new["hard"]
    if not 0 < total < 5000 or total != solved.get("All") or not new["topics"]:
        raise SystemExit("LeetCode's numbers don't add up, so nothing was changed.")
    return new


def main(answer=None, today=None):
    today = today or (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=5, minutes=30)).date()
    text = FILE.read_text("utf-8") if FILE.exists() else ""
    old = json.loads(text[text.index("{"):text.rindex("}") + 1]) if "{" in text else {}
    new = read(answer or ask(), old, today)
    if old and {**old, "updated": ""} == {**new, "updated": ""}:
        age = today - datetime.datetime.strptime(old["updated"], "%d %B %Y").date()
        # Refresh monthly anyway: GitHub switches off daily jobs in a repo that's been quiet for 60 days.
        if age.days < 30:
            return print("No change")
    FILE.write_text(START + json.dumps(new, indent=2, ensure_ascii=False) + ";\n", "utf-8")
    print("Updated:", new["easy"] + new["medium"] + new["hard"], "solved")


if __name__ == "__main__":
    main()
