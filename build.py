"""data/venues.json과 web/으로 dist/를 만든다. 하위 폴더에 올릴 때는 그 경로를 준다: python3 build.py /ghost-guests/"""
import collections, html, json, pathlib, re, shutil, statistics, sys

ROOT = pathlib.Path(__file__).parent
BOARD = "https://www.price.go.kr/tprice/portal/board/boardInfoMgr.do?boardTypeCode=0090000140"
esc = html.escape


def fill(template, values):
    """{{이름}} 자리를 한 번에 채운다. 채운 글 속의 {{ }}는 다시 채우지 않고, 모르는 이름이 있으면 멈춘다."""
    return re.sub(r"\{\{(\w+)\}\}", lambda m: str(values[m.group(1)]), template)


def blob(value):
    # </script>가 자료에 섞여도 태그가 닫히지 않게 한다
    return json.dumps(value, ensure_ascii=False).replace("<", "\\u003c")


def seq(venue):
    """예식장 주소로 쓰는 숫자. 참가격 게시글 주소의 boardSeq다."""
    found = re.search(r"boardSeq=(\d+)", venue["post"])
    return found and found.group(1)


def slug(region):
    return re.sub(r"\W+", "-", region).strip("-")


def span(venue):
    return f"{venue['from']}명" if venue["from"] == venue["to"] else f"{venue['from']}~{venue['to']}명"


def paying(venues):
    """하객 100명이면 모든 조건에서 유령 하객이 생기는 홀의 수와, 두 안내 문장 가운데 숨길 것."""
    pays = sum(v["from"] > 100 for v in venues)
    return {"pays": pays, "some": "" if pays else " hidden", "none": " hidden" if pays else ""}


def shared(data, root):
    """모든 페이지가 쓰는 값. root는 그 페이지에서 사이트 맨 위로 가는 길이다."""
    count = collections.Counter(v["region"] for v in data["venues"])
    weeks = data["weeks"]
    return {
        "root": root,
        "board": esc(BOARD),
        "weeks": f"{weeks[0]} 주부터 {weeks[-1]} 주까지" if weeks else "측정 주 없음",
        "regions": "".join(f'<li><a href="{root}region/{slug(r)}.html" data-name="{esc(r)}">{esc(r)} <small>{n}곳</small></a></li>' for r, n in count.most_common())
        or "<li>아직 확인한 예식장이 없습니다.</li>",
        "options": "".join(f'<option value="{root}region/{slug(r)}.html">{esc(r)} · {n}곳</option>' for r, n in count.most_common()),
    }


def page(template, data, root=""):
    """첫 화면. 숫자는 모두 자료에서 센다."""
    venues = data["venues"]
    asked = [v["ai"]["question"] for v in venues if "ai" in v]
    mode, mode_n = (collections.Counter(v["from"] for v in venues).most_common(1) or [(0, 0)])[0]
    # 하객 100명일 때 홀마다 내는 가장 적은 유령 하객 밥값. 하객 수를 바꾸면 app.js가 같은 방법(calc.js)으로 다시 센다
    lost = [min((o["guarantee"] - 100) * o["meal"] for o in v["offers"]) for v in venues if v["from"] > 100 and v.get("offers")]
    # 스크립트가 돌기 전에도 읽히는 목록. 검색 로봇과 느린 연결이 보고, 검색도 이 목록에서 찾는다
    def item(v):
        place = v["ai"]["question"].split(" 웨딩홀")[0] if "ai" in v else ""  # "서초 웨딩홀 추천해 줘"의 동네 이름
        href = f"{root}hall/{seq(v)}.html" if seq(v) else v["post"]
        return (f'<li data-region="{esc(v["region"])}" data-place="{esc(place)}" data-from="{v["from"]}">'
                f'<a href="{esc(href)}">{esc(v["name"])} <small>{esc(v["region"])} · 보증 인원 {v["from"]}명부터 · {esc(v["disclosed"])} 공개</small></a></li>')
    return fill(template, {
        **shared(data, root),
        "venues": "".join(item(v) for v in venues),
        "total": len(venues),
        "priced": sum(bool(v.get("offers")) for v in venues),
        **paying(venues),
        "loss_of": "유령 하객 밥값 (해당하는 홀 1곳)" if len(lost) == 1 else f"식대를 확인한 {len(lost)}곳의 유령 하객 밥값 중앙값" if lost else "유령 하객 밥값",
        "median": f"{int(statistics.median(lost)) // 10000:,}만 원" if lost else "해당 없음",
        "terms": blob([{"from": v["from"], "to": v["to"], "offers": [{"guarantee": o["guarantee"], "meal": o["meal"]} for o in v["offers"]]} for v in venues if v.get("offers")]),
        "mode": mode,
        "mode_n": mode_n,
        "empty": max(0, mode - 100),
        "questions": len(set(asked)),
        "example": esc(asked[0]) if asked else "",
    })


def panel(template, venue, data, head, lead="", more=""):
    """홀 하나의 결과 자리. 하객 수에 따라 바뀌는 글은 app.js가 채운다."""
    return fill(template, {
        **shared(data, "../"),
        "head": head, "lead": lead, "open": more,
        "span": span(venue), "post": esc(venue["post"]), "disclosed": esc(venue["disclosed"]),
        "answers": venue["ai"]["answers"], "named": venue["ai"]["named"],
        "slug": esc(venue["ai"]["slug"]), "question": esc(venue["ai"]["question"]),
    })


def site(data, base="/"):
    """주소마다 HTML을 만들어 돌려준다. 예식장 주소는 hall/<boardSeq>.html, 지역 주소는 region/<지역 이름>.html이다."""
    base = base.rstrip("/") + "/"
    tpl = {p.stem: p.read_text() for p in (ROOT / "web").glob("_*.html")}
    venues = data["venues"]
    guests = '<span class="keep"><label for="guests">하객이</label> <input id="guests" type="number" inputmode="numeric" min="30" max="400" value="100" aria-label="예상 하객 수">명이면,</span> <span class="keep">유령 하객 밥값은</span> <span class="keep">얼마일까요?</span>'

    def shell(root, title, description, main, names=""):
        return fill(tpl["_shell"], {**shared(data, root), "title": esc(title), "description": esc(description), "main": main, "names": names})

    pages = {
        "index.html": shell("", "유령 하객: 우리 하객 수에 맞는 웨딩홀", "AI 답변에 나온 웨딩홀이 우리 하객 수에 맞는지 봅니다. 오지 않았는데 밥값은 내야 하는 유령 하객이 몇 명인지, 그 밥값이 얼마인지 홀이 공개한 문서로 계산합니다.",
                            page(tpl["_main"], data) if venues else tpl["_empty"], page(tpl["_names"], data) if venues else ""),
        "404.html": shell(base, "없는 주소입니다 | 유령 하객", "찾는 주소가 없습니다. 첫 화면에서 예식장 이름이나 지역으로 다시 찾을 수 있습니다.", fill(tpl["_404"], {"root": base})),
    }
    by_region = collections.defaultdict(list)
    for v in venues:
        if v["offers"] and min(o["guarantee"] for o in v["offers"]) != v["from"]:
            raise ValueError(f"{v['name']}: 가장 낮은 보증 인원의 식대가 없어 '최소' 금액을 말할 수 없다")
        by_region[v["region"]].append({**v, "href": f"../hall/{seq(v)}.html"})
    for region, halls in by_region.items():
        best = max(halls, key=lambda v: v["ai"]["named"])  # app.js가 처음 고르는 홀과 같다
        head = f'<h1 id="tool-h"><a href="#regions" aria-label="{esc(region)}, 다른 지역 고르기">{esc(region)}</a>에서 {guests}</h1>'
        lead = f'<h2 id="venue" tabindex="-1">{esc(best["name"])}</h2>'
        more = f'<p><a id="open" class="link" href="{best["href"]}">이 홀만 따로 보기</a></p>'
        rows = "".join(f'<li><a href="{v["href"]}"><span>{esc(v["name"])}<small>{esc(v["disclosed"])} 공개</small></span><strong>보증 인원 {span(v)}</strong></a></li>' for v in halls)
        main = fill(tpl["_region"], {
            **shared(data, "../"), "panel": panel(tpl["_panel"], best, data, head, lead, more), "rows": rows, "data": blob({"venues": halls}),
            "count": len(halls), **paying(halls), "region": esc(region),
        })
        if f"region/{slug(region)}.html" in pages:
            raise ValueError(f"{region}: 다른 지역과 주소가 겹친다")
        pages[f"region/{slug(region)}.html"] = shell("../", f"{region} 웨딩홀 {len(halls)}곳의 보증 인원과 유령 하객 밥값 | 유령 하객",
            f"AI 답변에 나온 {region} 웨딩홀 {len(halls)}곳의 보증 인원과 식대를 홀이 공개한 문서로 보여 줍니다. 하객 수를 넣으면 유령 하객 밥값을 계산합니다.", main)
        for v in halls:
            region_href = f"../region/{slug(region)}.html"
            head = f'<p class="crumb"><a href="{region_href}">{esc(region)}</a></p><h1 id="tool-h">{esc(v["name"])}</h1><p class="ifn">{guests}</p>'
            offers = "".join(
                f'<tr data-guarantee="{o["guarantee"]}"><th scope="row">{esc(o["room"]) or "조건 구분 없음"}</th><td>{o["guarantee"]}명</td><td>{o["meal"]:,}원</td><td class="js-only"></td></tr>' for o in v["offers"])
            table = (f'<table id="offers"><thead><tr><th scope="col">홀이나 시간대</th><th scope="col">보증 인원</th><th scope="col">1인 식대</th>'
                     f'<th scope="col" class="js-only">하객 <span class="n">100</span>명이면 유령 하객</th></tr></thead><tbody>{offers}</tbody></table>'
                     if offers else f"<p>문서에 적힌 보증 인원은 {span(v)}입니다. 각 조건의 식대는 문서에서 확인하지 못했습니다.</p>")
            if offers and {min(o["guarantee"] for o in v["offers"]), max(o["guarantee"] for o in v["offers"])} != {v["from"], v["to"]}:
                table += f"<p>표에는 식대를 확인한 조건만 있습니다. 문서에 적힌 보증 인원은 {span(v)}입니다.</p>"
            about = ("과 1인 식대를", "하객 수를 넣으면 유령 하객 밥값을 계산합니다.") if offers else ("을", "식대는 확인하지 못해 금액은 계산하지 않습니다.")
            main = fill(tpl["_hall"], {
                **shared(data, "../"), "panel": panel(tpl["_panel"], v, data, head), "offers": table, "data": blob({"venues": [v]}),
                "disclosed": esc(v["disclosed"]), "post": esc(v["post"]), "region": esc(region), "region_href": region_href, "count": len(halls),
            })
            path = f"hall/{seq(v)}.html"
            if not seq(v) or path in pages:
                raise ValueError(f"{v['name']}: 참가격 게시글 번호(boardSeq)가 없거나 겹친다")
            pages[path] = shell("../", f"{v['name']} 보증 인원과 유령 하객 밥값 | 유령 하객",
                f"{v['name']}({region})의 보증 인원 {span(v)}{about[0]} 홀이 공개한 문서({v['disclosed']} 공개)로 보여 줍니다. {about[1]}", main)
    return pages


def uncovered(pages, glyphs):
    """실은 글꼴에 없는 글자. 이런 글자는 기기 글꼴로 보인다."""
    return sorted({c for text in pages.values() for c in text if ord(c) > 126 and not c.isspace()} - set(glyphs))


if __name__ == "__main__":
    out = ROOT / "dist"
    data = json.loads((ROOT / "data" / "venues.json").read_text())
    pages = site(data, sys.argv[1] if len(sys.argv) > 1 else "/")  # 자료가 깨졌으면 여기서 멈춰 지난 dist를 남긴다
    for old in ("region", "hall"):  # 자료에서 빠진 홀의 페이지가 남지 않게 한다
        shutil.rmtree(out / old, ignore_errors=True)
    shutil.copytree(ROOT / "web", out, dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.test.mjs", "_*", "*.py", "glyphs.txt"))
    for path, text in pages.items():
        (out / path).parent.mkdir(parents=True, exist_ok=True)
        (out / path).write_text(text)
    missing = uncovered({**pages, **{p.name: p.read_text() for p in (ROOT / "web").glob("*.js")}}, (ROOT / "web" / "fonts" / "glyphs.txt").read_text())
    if missing:
        print(f"글꼴에 없는 글자 {len(missing)}개: {''.join(missing)}\n  기기 글꼴로 보인다. README의 '글꼴'대로 다시 만들면 된다")
    print(f"dist/ 완성: 웨딩홀 {len(data['venues'])}곳, 페이지 {len(pages)}개")
