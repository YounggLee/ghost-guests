"""data/venues.json과 web/으로 dist/를 만든다. 하위 폴더에 올릴 때는 그 경로를 준다: python3 build.py /ghost-guests/"""
import collections, html, json, pathlib, re, shutil, statistics, sys, urllib.parse

ROOT = pathlib.Path(__file__).parent
BOARD = "https://www.price.go.kr/tprice/portal/board/boardInfoMgr.do?boardTypeCode=0090000140"
SITE = "https://youngglee.github.io/ghost-guests/"  # 공유 그림(og:image)은 전체 주소여야 보인다
# 자료가 나온 GenRank.com 페이지: 웨딩홀 카테고리와 질문. 화면의 GenRank 표시는 모두 이 둘 중 하나로 이어진다
CATEGORY = "https://www.genrank.com/ko-kr/c/services-events-wedding"
QUESTION = "https://www.genrank.com/ko-kr/q/"
# 카카오맵의 장소 검색 링크. 전화번호는 자료에 없어, 찾을 곳으로 잇는다. 찾는 말은 홀 이름이고, 이름이 짧으면 질문의 동네 이름을 앞에 붙인다.
# 2027-01-02에 146곳을 모두 열어 봤다: 동네 이름을 붙이면 나오지 않는 곳(PLAIN)은 이름만 넣고, 이름으로는 나오지 않는 곳(UNLISTED)은 링크를 달지 않는다
LOOKUP = "https://map.kakao.com/link/search/"
PLAIN = {"라붐웨딩홀", "라온웨딩홀", "더링크호텔"}
UNLISTED = {"보코 서울 강남 웨딩홀", "세코 컨벤션 웨딩", "그랜드머큐어앰배서더창원 웨딩"}
esc = html.escape


# 자료의 지역 이름과 화면에 보이는 이름. 화면에는 이 순서로 나온다. 자료에 없던 지역을 넣으려면 여기에 먼저 더한다.
# 자료에서 서울(강남)에 든 홀은 강남·서초·송파 쪽이다. 강서나 영등포처럼 한강 남쪽이어도 나머지는 강남 외다
NAMES = {
    "서울(강남)": "서울 강남", "서울(강남외)": "서울 강남 외", "경기도": "경기", "인천": "인천",
    "대전": "대전", "충청.세종": "충청·세종", "강원도": "강원",
    "전남광주": "광주·전남", "전라북도": "전북", "제주도": "제주",
    "부산": "부산", "대구": "대구", "울산": "울산", "경상도": "경상",
}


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


def grouped(offers):
    """조건 이름을 '홀'과 '그 안의 조건'으로 나눈다. 이름을 고쳐 쓰지 않고, 앞에서부터 겹치는 낱말만 묶음 이름으로 올린다.
    [(묶음 이름, [(조건 번호, 남은 이름)])]을 돌려준다. 묶을 것이 없으면 묶음 이름이 비고 남은 이름이 원래 이름이다."""
    def shared_words(names):
        words, k = [n.split() for n in names], 0
        while all(len(w) > k for w in words) and len({w[k] for w in words}) == 1:
            k += 1
        return 0 if len(names) < 2 or any(len(w) == k for w in words) else k  # 한 이름이 통째로 겹치면 나누지 않는다
    names = [(i, o["room"]) for i, o in enumerate(offers)]
    groups = [names]
    if not shared_words([n for _, n in names]):  # 모두가 겹치는 말이 없으면 첫 낱말이 같은 것끼리 묶는다
        first = {}
        for i, n in names:
            first.setdefault(n.split()[0] if n.split() else "", []).append((i, n))
        groups = list(first.values())
    out = []
    for group in groups:
        k, words = shared_words([n for _, n in group]), group[0][1].split()
        while k and " ".join(words[:k]).count("(") != " ".join(words[:k]).count(")"):  # 괄호 안에서 끊지 않는다
            k -= 1
        out.append((" ".join(group[0][1].split()[:k]), [(i, " ".join(n.split()[k:])) for i, n in group]))
    return out


def unpriced(venue):
    """문서에 적힌 가장 높은 보증 인원의 식대를 모르는 홀인가."""
    return bool(venue["offers"]) and venue["to"] > max(o["guarantee"] for o in venue["offers"])


def choices(venue):
    """예식장 화면의 홀과 조건 표. 한 줄이 조건 하나이고, 스크립트가 켜지면 한 줄을 골라 그 조건으로 계산한다."""
    out, titled = '<div class="offers__h"><span></span><span>보증 인원</span><span>1인 식대</span><span class="js-only">유령 하객 밥값</span></div>', False
    for title, items in grouped(venue["offers"]):
        out += f"<h3>{esc(title)}</h3>" if title else ""
        for at, (i, name) in enumerate(items):
            o = venue["offers"][i]
            apart = ' class="apart"' if titled and not title and not at else ""  # 앞 묶음에 딸린 줄로 보이지 않게 띄운다
            sr = f'<span class="sr">{esc(title)} </span>' if title else ""  # 묶음 이름을 화면 읽기 프로그램도 줄마다 읽게 한다
            # 마지막 칸은 하객 100명 기준 값으로 채워 두고, 스크립트가 하객 수에 맞춰 다시 적는다
            state = ("pays", f"최소 {won((o['guarantee'] - 100) * o['meal'])}") if o["guarantee"] > 100 else ("fits", "유령 하객 없음")
            out += (f'<label{apart}><input class="js-only" type="radio" name="offer" value="{i}"><b>{sr}{esc(name) or "조건 구분 없음"}</b>'
                    f'<span>{o["guarantee"]}명</span><span>{o["meal"]:,}원</span><strong class="js-only {state[0]}">{state[1]}</strong></label>')
        titled = bool(title)
    if unpriced(venue):  # 문서에는 더 높은 보증 인원이 있는데 그 식대를 모른다. 금액 없이 유령 하객 수만 볼 수 있는 줄이고, 번호는 조건 수와 같다
        out += (f'<label class="rest{" apart" if titled else ""}"><input class="js-only" type="radio" name="offer" value="{len(venue["offers"])}"><b>식대 미확인</b>'
                f'<span>최대 {venue["to"]}명</span><span>-</span><strong class="js-only {"unknown" if venue["to"] > 100 else "fits"}">{"유령 하객 최대 %d명" % (venue["to"] - 100) if venue["to"] > 100 else "유령 하객 없음"}</strong></label>')
    return f'<div class="offers">{out}</div>'


def won(x):
    return f"{x // 10000:,}만 원"


def fit(venue, n):
    """web/calc.js의 fit과 같은 판정. 스크립트가 돌기 전의 첫 HTML에 하객 100명 기준 값을 넣는 데만 쓰고, 화면 검증(sweep.mjs)이 둘을 견준다."""
    offers = venue.get("offers", [])
    total = min((max(n, o["guarantee"]) * o["meal"] for o in offers), default=None)
    kind = "fits" if venue["to"] <= n else "depends" if venue["from"] <= n else "pays" if offers else "unknown"
    return {"kind": kind, "total": total}


def ask(kind, n):
    """예식장에 전화해서 물어볼 말. web/app.js의 ask와 같은 말이어야 한다."""
    if kind == "fits":
        return f"하객이 {n}명 정도인데요, 저희가 원하는 날짜에는 보증 인원이 몇 명인가요?"
    if kind == "depends":
        return f"하객이 {n}명 정도인데요, 보증 인원 {n}명 이하로 예약할 수 있는 홀이나 시간대가 있나요?"
    return f"하객이 {n}명 정도인데요, 보증 인원을 {n}명으로 낮출 수 있나요? 안 되면 가장 적게는 몇 명까지 가능한가요?"


def often(venues, n):
    """찾은 것: AI 답변에 자주 나온 홀(답변 10개 중 8개 이상) 가운데 하객 n명에 유령 하객이 없는 홀이 몇 곳인지 전체와 견준다.
    app.js의 renderExample과 같은 값, 같은 말이어야 한다."""
    def group(halls):
        halls = list(halls)
        free = sum(v["to"] <= n for v in halls)
        return {"halls": len(halls), "free": free, "width": int(100 * free / len(halls) + .5) if halls else 0}
    top, whole = group(v for v in venues if 0 < v["ai"]["answers"] * 4 <= v["ai"]["named"] * 5), group(venues)
    of = (f"답변 10개 중 8개 이상에 이름이 나온 홀을 자주 나온 홀로 셌습니다. 하객 {n}명이면 그 {top['halls']}곳 중 {top['free']}곳, "
          f"전체 {whole['halls']}곳 중 {whole['free']}곳에서 어느 조건으로도 유령 하객이 생기지 않습니다.")
    return top, whole, of


def qpath(s):
    """질문 화면의 주소. slug의 마지막 부분(지역)만 쓴다: services-events-wedding--seoul-mapo → q/seoul-mapo.html"""
    return f"q/{s.split('--')[-1]}.html"


def lookup(venue):
    """지도에서 찾을 말."""
    name, place = venue["name"], venue["ai"]["question"].split(" 웨딩홀")[0]
    short = len(name.replace(" ", "")) <= 5 and place not in name and name not in PLAIN
    return f"{place} {name}" if short else name


def shared(data, root, here=None, genrank=CATEGORY):
    """모든 페이지가 쓰는 값. root는 그 페이지에서 사이트 맨 위로 가는 길, here는 지금 보는 지역, genrank는 그 화면의 자료가 나온 GenRank.com 페이지다."""
    venues, weeks = data["venues"], data["weeks"]
    count = collections.Counter(v["region"] for v in venues)
    pool = [v for v in venues if v["region"] == here] or venues  # 지역 화면의 그림은 그 지역 홀들로 정한다
    mode = (collections.Counter(v["from"] for v in pool).most_common(1) or [(0, 0)])[0][0]  # 가장 많은 홀이 적은 보증 인원
    current = ' aria-current="page"'
    return {
        "root": root,
        "site": SITE,
        "board": esc(BOARD),
        "weeks": f"{weeks[0]} 주부터 {weeks[-1]} 주까지 {len(weeks)}번" if weeks else "측정 주 없음",
        "last": weeks[-1] if weeks else "",  # 마지막 측정 주. app.js가 오늘과 견줘 갱신이 밀렸는지 알린다
        "genrank": esc(genrank),
        "regions": "".join(f'<li><a href="{root}region/{slug(r)}.html" data-name="{NAMES[r]}" data-region="{esc(r)}"{current if r == here else ""}>{NAMES[r]}</a></li>' for r in NAMES if count[r])
        or "<li>아직 확인한 예식장이 없습니다.</li>",
        # 예식장 그림: 홀을 고르기 전에는 가장 흔한 보증 인원으로 그린다
        "mode": mode, "tag": f"보증 인원 {mode}명인 홀", "example": f' data-guarantee="{mode}"',
    }


def page(template, data, root=""):
    """첫 화면. 숫자는 모두 자료에서 센다."""
    venues, common = data["venues"], shared(data, root)
    # 하객 100명일 때 홀마다 내는 가장 적은 유령 하객 밥값. 하객 수를 바꾸면 app.js가 같은 방법(calc.js)으로 다시 센다
    lost = [min((o["guarantee"] - 100) * o["meal"] for o in v["offers"]) for v in venues if v["from"] > 100 and v.get("offers")]
    # 스크립트가 돌기 전에도 읽히는 목록. 검색 로봇과 느린 연결이 보고, 검색도 이 목록에서 찾는다
    def item(v):
        place = v["ai"]["question"].split(" 웨딩홀")[0] if "ai" in v else ""  # "서초 웨딩홀 추천해 줘"의 동네 이름
        href = f"{root}hall/{seq(v)}.html" if seq(v) else v["post"]
        return (f'<li data-region="{NAMES[v["region"]]} {esc(v["region"])}" data-place="{esc(place)}">'
                f'<a href="{esc(href)}">{esc(v["name"])} <small>{NAMES[v["region"]]} · 보증 인원 {v["from"]}명부터 · {esc(v["disclosed"])} 공개</small></a></li>')
    top, whole, free_of = often(venues, 100)
    return fill(template, {
        **common,
        "venues": "".join(item(v) for v in venues),
        "total": len(venues),
        "often": top["halls"], "often_free": top["free"], "often_width": top["width"],
        "free": whole["free"], "free_width": whole["width"], "free_of": free_of,
        # 금액을 누르면 펼쳐지는 설명. app.js의 renderExample과 같은 말이어야 한다
        "loss_of": f"모든 조건에서 유령 하객이 생기고 식대를 확인한 {'홀이 1곳뿐입니다' if len(lost) == 1 else f'{len(lost)}곳의 값입니다' if lost else '홀이 없습니다'}.",
        "median": f"{int(statistics.median(lost)) // 10000:,}만 원" if lost else "해당 없음",
        "terms": blob([{"seq": seq(v), "name": v["name"], "from": v["from"], "to": v["to"], "named": v["ai"]["named"], "answers": v["ai"]["answers"], "last": v["ai"].get("last"), "offers": [{"guarantee": o["guarantee"], "meal": o["meal"]} for o in v.get("offers", [])]} for v in venues]),
        "empty": max(0, common["mode"] - 100),
    })


def site(data, base="/"):
    """주소마다 HTML을 만들어 돌려준다. 예식장 주소는 hall/<boardSeq>.html, 지역 주소는 region/<지역 이름>.html, 질문 주소는 q/<질문의 지역>.html이다."""
    base = base.rstrip("/") + "/"
    tpl = {p.stem: p.read_text() for p in (ROOT / "web").glob("_*.html")}
    for name in tpl:  # 여러 화면이 같이 쓰는 조각(하객 수, 예식장 그림, 이름 목록)을 끼운다
        for part in ("guests", "stage", "names"):
            tpl[name] = tpl[name].replace("{{%s}}" % part, tpl["_" + part])
    venues = data["venues"]
    if new := {v["region"] for v in venues} - NAMES.keys():
        raise ValueError(f"build.py의 NAMES에 없는 지역: {', '.join(sorted(new))}")

    def shell(root, title, description, main, genrank=CATEGORY, path="", og="og.jpg"):
        # path는 사이트 안의 주소. 하객 수가 붙은 주소(?guests=)도 검색엔진에는 이 한 주소로 알린다. og는 그 화면의 공유 그림
        return fill(tpl["_shell"], {**shared(data, root, genrank=genrank), "title": esc(title), "description": esc(description), "main": main, "url": esc(SITE + urllib.parse.quote(path)), "og": esc(urllib.parse.quote(og))})

    pages = {
        "index.html": shell("", "유령 하객: 우리 하객 수에 맞는 웨딩홀", "AI 답변에 나온 웨딩홀이 우리 하객 수에 맞는지 봅니다. 오지 않았는데 밥값은 내야 하는 유령 하객이 몇 명인지, 그 밥값이 얼마인지 홀이 공개한 문서로 계산합니다.",
                            page(tpl["_main"], data) if venues else tpl["_empty"]),
        "404.html": shell(base, "없는 주소입니다 | 유령 하객", "찾는 주소가 없습니다. 첫 화면에서 예식장 이름이나 지역으로 다시 찾을 수 있습니다.", fill(tpl["_404"], {"root": base}), path="404.html"),
    }
    by_region = collections.defaultdict(list)
    for v in venues:
        if v["offers"] and min(o["guarantee"] for o in v["offers"]) != v["from"]:
            raise ValueError(f"{v['name']}: 가장 낮은 보증 인원의 식대가 없어 '최소' 금액을 말할 수 없다")
        by_region[v["region"]].append({**v, "href": f"../hall/{seq(v)}.html"})
    for region, halls in by_region.items():
        name = NAMES[region]
        region_href = f"../region/{slug(region)}.html"
        picture = f"og/{slug(region)}.jpg"  # 지역마다 찍어 둔 공유 그림(.claude/skills/verify/og.mjs). 없으면 모두가 쓰는 그림
        picture = picture if (ROOT / "web" / picture).exists() else "og.jpg"
        rows = "".join(f'<li><a href="{v["href"]}"><span>{esc(v["name"])}</span><strong>보증 인원 {span(v)}</strong></a></li>' for v in halls)
        days = sorted({v["disclosed"] for v in halls})  # 목록에는 공개일을 줄마다 적지 않고 범위만 알린다
        # 이 지역의 홀이 나온 질문들. 동네 이름을 눌러 그 질문의 GenRank.com 페이지로 간다
        asked = {v["ai"]["slug"]: v["ai"]["question"].split(" 웨딩홀")[0] for v in halls if "ai" in v}
        links = ", ".join(f'<a href="{QUESTION}{esc(s)}">{esc(place)}</a>' for s, place in asked.items())
        main = fill(tpl["_region"], {**shared(data, "../", region), "asked": links + " " if links else "", "head": f"{name} 웨딩홀 {len(halls)}곳", "fact": "이 가운데", "sort": "fit", "src_hidden": " hidden", "free": sum(v["to"] <= 100 for v in halls), "rows": rows, "dates": esc(days[0] if len(days) == 1 else f"{days[0]}~{days[-1]}"), "data": blob({"venues": halls})})
        pages[f"region/{slug(region)}.html"] = shell("../", f"{name} 웨딩홀 {len(halls)}곳의 보증 인원과 유령 하객 수 | 유령 하객",
            f"AI 답변에 나온 {name} 웨딩홀 {len(halls)}곳의 보증 인원을 홀이 공개한 문서로 보여 줍니다. 하객 수를 넣으면 홀마다 유령 하객이 몇 명인지 보여 줍니다.", main, path=f"region/{slug(region)}.html", og=picture)
        for v in halls:
            offers = v["offers"]
            if offers:
                table = choices(v)
            else:
                table = f"<p>문서에 적힌 보증 인원은 {span(v)}입니다. 각 조건의 식대는 문서에서 확인하지 못했습니다.</p>"
            same_hall = any(title for title, _ in grouped(offers))  # 한 홀에 조건이 여럿이면 왜 다른지 알린다
            about = ("과 1인 식대를", "하객 수를 넣으면 유령 하객 밥값을 계산합니다.") if offers else ("을", "식대는 확인하지 못해 금액은 계산하지 않습니다.")
            ai, first = v["ai"], fit(v, 100)
            others = sum(o["ai"]["slug"] == ai["slug"] for o in venues) - 1  # 같은 질문의 답변에 나온 다른 홀
            main = fill(tpl["_hall"], {
                **shared(data, "../"), "tag": esc(v["name"]), "example": "", "name": esc(v["name"]), "span": span(v), "offers": table, "data": blob({"venues": [v]}),
                # 제목의 "고르기"는 스크립트가 있을 때만 보인다. 없으면 고를 수 없다
                "pick_h": '홀과 조건<span class="js-only"> 고르기</span>' if len(offers) + unpriced(v) > 1 else "문서에 적힌 조건", "pick_one": "" if len(offers) + unpriced(v) > 1 else " pick--one",
                "pick_why": "<p>같은 홀이라도 시기나 계약 조건에 따라 보증 인원과 식대가 다릅니다.</p>" if same_hall else "",
                "disclosed": esc(v["disclosed"]), "post": esc(v["post"]), "region": name, "region_href": region_href, "count": len(halls),
                "answers": ai["answers"], "named": ai["named"], "share": round(100 * ai["named"] / ai["answers"]) if ai["answers"] else 0,
                "genrank": esc(QUESTION + ai["slug"]), "question": esc(ai["question"]), "seq": seq(v),
                # 스크립트가 돌기 전에도 읽히게 하객 100명 기준의 물어볼 말과 식대 합계를 넣어 둔다
                "ask": ask(first["kind"], 100), "total": f"확인한 식대 중 최소 {won(first['total'])}" if first["total"] else "문서에서 확인하지 못했습니다",
                # 가장 새 주 한 주의 값. 매주 바뀐다
                "recent": f'<span class="aiq__q">{data["weeks"][-1]} 주에는 {ai["last"][1]}개\u00a0중\u00a0{ai["last"][0]}개</span>' if ai.get("last") else "",
                "also": f'<p class="also"><a href="../{qpath(ai["slug"])}">같은 질문에 나온 다른 홀 {others}곳</a></p>' if others else "",
                # 결과를 보고 바로 할 일: 지도에서 전화번호를 찾아 건다
                "go": "" if v["name"] in UNLISTED else f'<a class="btn btn--primary" href="{esc(LOOKUP + urllib.parse.quote(lookup(v), safe=""))}" target="_blank" rel="noopener"><svg class="ic" aria-hidden="true"><use href="#i-phone"/></svg>지도에서 전화·위치 보기<span class="sr"> (새 창)</span></a> ',
            })
            path = f"hall/{seq(v)}.html"
            if not seq(v) or path in pages:
                raise ValueError(f"{v['name']}: 참가격 게시글 번호(boardSeq)가 없거나 겹친다")
            pages[path] = shell("../", f"{v['name']} 보증 인원과 유령 하객 밥값 | 유령 하객",
                f"{v['name']}({name})의 보증 인원 {span(v)}{about[0]} 홀이 공개한 문서({v['disclosed']} 공개)로 보여 줍니다. {about[1]}", main, QUESTION + ai["slug"], path, picture)
    # 질문마다 열리는 화면: 그 질문의 AI 답변에 이름이 나온 홀을 많이 나온 순으로. 지역 화면과 같은 틀을 쓴다
    by_question = collections.defaultdict(list)
    for halls in by_region.values():
        for v in halls:
            by_question[v["ai"]["slug"]].append(v)
    for s, halls in by_question.items():
        halls.sort(key=lambda v: -v["ai"]["named"] / (v["ai"]["answers"] or 1))
        question, path = halls[0]["ai"]["question"], qpath(s)
        picture = f"og/{slug(halls[0]['region'])}.jpg"  # 한 질문의 홀은 모두 같은 지역이라 그 지역의 공유 그림을 쓴다
        picture = picture if (ROOT / "web" / picture).exists() else "og.jpg"
        if path in pages:
            raise ValueError(f"{s}: 질문 화면의 주소가 겹친다")
        rows = "".join(f'<li><a href="{v["href"]}"><span>{esc(v["name"])}</span><strong>답변 {v["ai"]["answers"]}개 중 {v["ai"]["named"]}개</strong></a></li>' for v in halls)
        days = sorted({v["disclosed"] for v in halls})
        main = fill(tpl["_region"], {**shared(data, "../", genrank=QUESTION + s), "asked": f'<a href="{QUESTION}{esc(s)}">{esc(question.split(" 웨딩홀")[0])}</a> ',
                                     "head": f"“{esc(question)}” AI 답변에 나온 홀", "fact": f"공식 문서를 확인한 {len(halls)}곳 가운데", "sort": "ai", "src_hidden": "", "free": sum(v["to"] <= 100 for v in halls), "rows": rows,
                                     "dates": esc(days[0] if len(days) == 1 else f"{days[0]}~{days[-1]}"), "data": blob({"venues": halls})})
        pages[path] = shell("../", f"“{question}” AI 답변에 나온 웨딩홀 | 유령 하객",
            f"AI에게 “{question}”라고 물었을 때 답변에 이름이 나온 웨딩홀 가운데 공식 문서를 확인한 {len(halls)}곳입니다. 답변에 나온 횟수와 보증 인원, 하객 수에 따른 유령 하객 수를 보여 줍니다.", main, QUESTION + s, path, picture)
    # 검색엔진에 알릴 주소 목록. 없는 주소 화면은 뺀다
    pages["sitemap.xml"] = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                            + "".join(f"<url><loc>{esc(SITE + urllib.parse.quote('' if p == 'index.html' else p))}</loc></url>\n" for p in pages if p != "404.html") + "</urlset>\n")
    return pages


def uncovered(pages, glyphs):
    """실은 글꼴에 없는 글자. 이런 글자는 기기 글꼴로 보인다."""
    return sorted({c for text in pages.values() for c in text if ord(c) > 126 and not c.isspace()} - set(glyphs))


if __name__ == "__main__":
    out = ROOT / "dist"
    data = json.loads((ROOT / "data" / "venues.json").read_text())
    pages = site(data, sys.argv[1] if len(sys.argv) > 1 else "/")  # 자료가 깨졌으면 여기서 멈춰 지난 dist를 남긴다
    for old in ("region", "hall", "q"):  # 자료에서 빠진 홀의 페이지가 남지 않게 한다
        shutil.rmtree(out / old, ignore_errors=True)
    shutil.copytree(ROOT / "web", out, dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.test.mjs", "_*", "*.py", "glyphs.txt"))
    for path, text in pages.items():
        (out / path).parent.mkdir(parents=True, exist_ok=True)
        (out / path).write_text(text)
    # 스크립트의 주석은 화면에 나오지 않으니 세지 않는다(web/fonts/subset.py도 같은 식으로 뺀다)
    missing = uncovered({**pages, **{p.name: re.sub(r"(^|\s)//.*", "", p.read_text(), flags=re.M) for p in (ROOT / "web").glob("*.js")}}, (ROOT / "web" / "fonts" / "glyphs.txt").read_text())
    if missing:
        print(f"글꼴에 없는 글자 {len(missing)}개: {''.join(missing)}\n  기기 글꼴로 보인다. README의 '글꼴'대로 다시 만들면 된다")
    print(f"dist/ 완성: 웨딩홀 {len(data['venues'])}곳, 페이지 {len(pages)}개")
