"""GenRank에 새 주 답변이 나왔으면 data/venues.json의 횟수와 측정 주를 더한다.

이미 확인한 홀이 자기 질문의 답변에 몇 번 나왔는지만 고친다. 식대와 보증 인원, 새로 나온 홀은 사람이 공식 문서를 확인한 뒤 넣는다.
"""
import json, pathlib

import gr

FILE = pathlib.Path(__file__).parent / "data" / "venues.json"
# 화면에 적은 "AI 서비스 6곳". 다른 서비스가 더해져도 횟수의 뜻이 바뀌지 않게 이 여섯만 센다
MODELS = {"claude-haiku-5.5", "gemini-3.5-flash-lite", "gpt-6-luna", "google-ai-overview", "naver-ai-mode", "naver-ai-overview"}


def add_week(data, week, results):
    """한 주의 답변을 더한 새 자료를 돌려준다. results는 {질문 slug: API 응답}이다. 빠진 답변이 있으면 멈춰 지난 자료를 남긴다."""
    answers = {}
    for slug, result in results.items():
        found = {r["model_id"].split("/")[-1]: r for r in result["responses"] if r["week_start"] == week and r["status"] != "failed"}
        if MODELS - set(found):
            raise ValueError(f"{week} {slug}: 답변이 없는 서비스 {sorted(MODELS - set(found))}")
        answers[slug] = [{e["name"] for e in found[m]["entities"]} for m in MODELS]
    venues = []
    for v in data["venues"]:
        # shortcut: 이름이 똑같을 때만 센다. AI가 다르게 부르기 시작하면 names에 그 이름을 더한다
        named = sum(bool(names & set(v["ai"]["names"])) for names in answers[v["ai"]["slug"]])
        # last는 가장 새 주 한 주의 [이름이 나온 답변 수, 답변 수]다. 화면이 "2026-12-27 주에는 6개 중 5개"처럼 매주 바뀌는 값을 보인다
        venues.append({**v, "ai": {**v["ai"], "named": v["ai"]["named"] + named, "answers": v["ai"]["answers"] + len(MODELS), "last": [named, len(MODELS)]}})
    return {**data, "weeks": data["weeks"] + [week], "venues": venues}


def new_weeks(data, runs):
    """측정이 끝났고 아직 더하지 않은 주. 횟수는 쌓기만 하므로 이미 더한 주가 다시 나오면 안 된다."""
    done, running = ({r["week_start"] for r in runs if r["status"] == s} for s in ("completed", "running"))
    return sorted(w for w in done - running if w > data["weeks"][-1])


if __name__ == "__main__":
    data = json.loads(FILE.read_text())
    weeks = new_weeks(data, gr.get("/runs", fresh=True, scope="regional", weeks=26)["runs"])
    slugs = sorted({v["ai"]["slug"] for v in data["venues"]})
    for week in weeks:
        try:
            data = add_week(data, week, {s: gr.get(f"/questions/{s}/results", fresh=True, week=week) for s in slugs})
            print(f"{week} 주를 더했다")
        except ValueError as e:  # 끝내 채워지지 않는 주 하나 때문에 뒤의 주까지 멈추지 않게 건너뛴다
            print("건너뜀:", e)
    if weeks and data["weeks"][-1] != weeks[-1]:
        raise SystemExit(f"가장 새 주 {weeks[-1]}를 더하지 못해 자료를 그대로 둔다")
    FILE.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    print("마지막 주:", data["weeks"][-1])
