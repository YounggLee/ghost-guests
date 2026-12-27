"""data/venues.json과 web/으로 dist/를 만든다."""
import collections, html, json, pathlib, shutil

ROOT = pathlib.Path(__file__).parent


def page(template, data):
    venues = data["venues"]
    count = collections.Counter(v["region"] for v in venues)
    regions = "".join(f'<option value="{html.escape(r)}">{html.escape(r)}</option>' for r, _ in count.most_common())
    # 스크립트가 돌기 전에도 읽히는 목록. 검색 로봇과 느린 연결이 본다
    items = "".join(f'<li><a href="{html.escape(v["post"])}">{html.escape(v["name"])}</a> 보증 인원 {v["from"]}명부터</li>' for v in venues)
    # </script>가 자료에 섞여도 태그가 닫히지 않게 한다
    blob = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    fill = {"regions": regions, "venues": items, "weeks": f"{data['weeks'][0]} 주부터 {data['weeks'][-1]} 주까지", "data": blob}
    for key, value in fill.items():
        template = template.replace("{{" + key + "}}", value)
    return template


if __name__ == "__main__":
    out = ROOT / "dist"
    data = json.loads((ROOT / "data" / "venues.json").read_text())
    done = page((ROOT / "web" / "index.html").read_text(), data)  # 자료가 깨졌으면 여기서 멈춰 지난 dist를 남긴다
    shutil.copytree(ROOT / "web", out, dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.test.mjs"))
    (out / "index.html").write_text(done)
    print(f"dist/ 완성: 웨딩홀 {len(data['venues'])}곳")
