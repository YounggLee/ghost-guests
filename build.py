"""data/venues.json과 web/으로 dist/를 만든다. 하위 폴더에 올릴 때는 그 경로를 준다: python3 build.py /ghost-guests/"""
import collections, html, json, pathlib, re, shutil, statistics, sys

ROOT = pathlib.Path(__file__).parent
BOARD = "https://www.price.go.kr/tprice/portal/board/boardInfoMgr.do?boardTypeCode=0090000140"
SITE = "https://youngglee.github.io/ghost-guests/"  # 공유 그림(og:image)은 전체 주소여야 보인다
esc = html.escape


# 첫 화면의 지도. 자료의 지역, 보이는 이름, 이름을 놓을 자리(x, y), 모양. 280x470 칸에 손으로 그렸고 작은 도시는 누르기 쉽게 키웠다.
# 자료에서 서울(강남)에 든 홀은 강남·서초·송파 쪽이다. 강서나 영등포처럼 한강 남쪽이어도 나머지는 강남 외다
KOREA = {
    "수도권": [
        ("서울(강남)", "서울 강남", 123, 111, "M97 94Q100 90 105 88L123 83Q128 81 133 82L153 84Q158 85 158 90L157 113Q157 118 153 121L144 131Q140 134 135 135L115 138Q110 139 105 138L95 137Q90 136 89 131L87 111Q86 106 89 102z"),
        ("서울(강남외)", "서울 강남 외", 107, 64, "M60 59Q60 54 64 51L72 44Q76 41 81 40L103 36Q108 35 113 36L133 39Q138 40 142 43L151 51Q155 54 155 59L158 80Q158 85 153 84L133 82Q128 81 123 83L105 88Q100 90 97 94L89 102Q86 106 87 111L89 131Q90 136 85 135L79 133Q74 132 71 128L65 120Q62 116 62 111z"),
        ("경기도", "경기", 110, 159, "M59 31Q60 26 64 24L94 8Q98 6 103 7L117 11Q122 12 127 11L133 11Q138 10 141 14L149 30Q152 34 155 38L167 56Q170 60 170 65L171 99Q171 104 174 108L182 118Q185 122 183 127L179 135Q177 140 176 145L173 158Q172 163 168 165L146 176Q142 178 137 178L101 182Q96 182 91 181L61 175Q56 174 54 170L50 162Q48 158 50 153L52 149Q54 144 52 139L50 131Q48 126 50 122L54 116Q56 112 56 107L58 89Q58 84 57 79L53 65Q52 60 53 55z"),
        ("인천", "인천", 32, 87, "M7 77Q6 72 10 69L16 65Q20 62 25 62L47 60Q52 60 53 65L57 79Q58 84 58 89L56 107Q56 112 51 112L35 114Q30 114 26 112L16 106Q12 104 11 99z"),
    ],
    "충청·강원": [
        ("대전", "대전", 136, 234, "M112 223Q112 218 117 216L129 210Q134 208 139 209L153 213Q158 214 159 219L161 231Q162 236 160 241L156 253Q154 258 149 258L127 260Q122 260 119 256L113 244Q110 240 110 235z"),
        ("충청.세종", "충청·세종", 72, 222, "M176 145Q177 140 182 141L201 147Q206 148 211 148L223 150Q228 150 226 154L216 172Q214 176 209 178L196 184Q191 186 188 190L182 202Q179 206 177 211L174 223Q172 228 172 233L174 243Q174 248 171 252L165 264Q162 268 157 268L133 268Q128 268 123 267L105 265Q100 264 95 265L75 269Q70 270 65 269L47 265Q42 264 41 259L37 245Q36 240 34 235L30 227Q28 222 29 217L30 211Q31 206 26 207L15 209Q10 210 8 205L5 197Q3 192 6 188L13 182Q16 178 20 181L26 187Q30 190 33 186L37 180Q40 176 45 175L51 175Q56 174 61 175L91 181Q96 182 101 182L137 178Q142 178 146 176L168 165Q172 163 173 158z"),
        ("강원도", "강원", 204, 92, "M141 14Q138 10 143 11L163 14Q168 15 172 12L184 5Q188 2 193 3L195 3Q200 4 202 9L210 29Q212 34 214 38L230 66Q232 70 235 74L251 104Q254 108 256 113L264 137Q266 142 261 143L233 149Q228 150 223 150L211 148Q206 148 201 147L182 141Q177 140 179 135L183 127Q185 122 182 118L174 108Q171 104 171 99L170 65Q170 60 167 56L155 38Q152 34 149 30z"),
    ],
    "전라·제주": [
        ("전남광주", "광주·전남", 80, 352, "M31 324Q34 320 39 321L53 323Q58 324 63 323L79 319Q84 318 89 319L107 323Q112 324 117 323L135 317Q140 316 141 321L143 331Q144 336 146 341L150 349Q152 354 151 359L150 367Q149 372 144 370L140 368Q135 366 134 371L131 381Q130 386 126 383L119 379Q115 376 112 380L107 390Q104 394 100 391L92 387Q88 384 84 387L78 393Q74 396 70 398L58 404Q54 406 51 402L47 394Q44 390 40 392L32 396Q28 398 26 393L22 383Q20 378 16 376L12 374Q8 372 10 368L16 358Q18 354 16 350L12 344Q10 340 14 338L20 334Q24 332 27 328z"),
        ("전라북도", "전북", 90, 294, "M40 268Q42 264 47 265L65 269Q70 270 75 269L95 265Q100 264 105 265L123 267Q128 268 133 268L157 268Q162 268 160 272L152 288Q150 292 148 297L142 311Q140 316 135 317L117 323Q112 324 107 323L89 319Q84 318 79 319L63 323Q58 324 53 323L39 321Q34 320 32 315L30 307Q28 302 32 299L40 293Q44 290 41 286L37 282Q34 278 36 274z"),
        ("제주도", "제주", 73, 443, "M34 446Q32 442 36 439L46 429Q50 426 55 425L77 420Q82 419 87 420L101 425Q106 426 108 430L112 436Q114 440 111 444L103 454Q100 458 95 459L71 467Q66 468 61 467L47 463Q42 462 40 458z"),
    ],
    "경상": [
        ("부산", "부산", 226, 369, "M200 361Q202 356 206 353L218 347Q222 344 227 345L235 345Q240 346 245 346L258 345Q263 345 262 350L261 363Q260 368 257 372L249 382Q246 386 242 388L230 395Q226 397 221 396L209 395Q204 394 202 389L198 379Q196 374 198 369z"),
        ("대구", "대구", 207, 267, "M183 257Q184 252 189 250L201 244Q206 242 211 243L227 249Q232 250 232 255L234 271Q234 276 230 280L222 288Q218 292 213 292L195 290Q190 290 188 286L182 276Q180 272 181 267z"),
        ("울산", "울산", 254, 321, "M231 309Q232 304 237 302L247 298Q252 296 257 296L272 298Q277 298 277 303L279 315Q279 320 277 325L270 339Q268 344 263 344L245 346Q240 346 237 342L231 330Q228 326 229 321z"),
        ("경상도", "경상", 226, 206, "M226 154Q228 150 233 149L261 143Q266 142 267 147L271 175Q272 180 271 185L268 209Q267 214 267 219L270 243Q270 248 273 252L276 258Q279 262 277 266L273 274Q271 278 272 283L274 293Q275 298 274 303L271 315Q270 320 267 324L253 346Q250 350 246 353L209 377Q205 380 200 378L191 376Q186 374 182 377L176 383Q172 386 170 382L166 374Q164 370 159 371L154 371Q149 372 150 367L151 359Q152 354 150 349L146 341Q144 336 143 331L141 321Q140 316 142 311L148 297Q150 292 152 288L160 272Q162 268 165 264L171 252Q174 248 174 243L172 233Q172 228 174 223L177 211Q179 206 182 202L188 190Q191 186 196 184L209 178Q214 176 216 172z"),
    ],
}
NAMES = {region: name for areas in KOREA.values() for region, name, *_ in areas}  # 화면에 보이는 지역 이름. 주소에는 자료의 이름을 쓴다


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


def korea(venues):
    """지도에서 고르는 지역 링크. 홀이 많을수록 짙은 색(step)이고, 홀이 없는 지역은 누를 수 없다."""
    count = collections.Counter(v["region"] for v in venues)

    def area(region, name, x, y, shape):
        n = count[region]
        href = f' href="region/{slug(region)}.html"' if n else ""
        under = ' class="under"' if region in ("경기도", "충청.세종", "경상도") else ""  # 안에 다른 도시가 들어 있는 곳
        return (f'<li><a{href}{under} data-step="{(n > 0) + (n > 5) + (n > 10) + (n >= 20)}"><svg viewBox="0 0 280 470" aria-hidden="true"><path d="{shape}"/></svg>'
                f'<span style="left:{x / 2.8:.1f}%;top:{y / 4.7:.1f}%">{name}</span></a></li>')
    return "".join(f'<ul aria-label="{group}">{"".join(area(*a) for a in areas)}</ul>' for group, areas in KOREA.items())


def shared(data, root):
    """모든 페이지가 쓰는 값. root는 그 페이지에서 사이트 맨 위로 가는 길이다."""
    count = collections.Counter(v["region"] for v in data["venues"])
    weeks = data["weeks"]
    return {
        "root": root,
        "site": SITE,
        "board": esc(BOARD),
        "weeks": f"{weeks[0]} 주부터 {weeks[-1]} 주까지 {len(weeks)}번" if weeks else "측정 주 없음",
        "regions": "".join(f'<li><a href="{root}region/{slug(r)}.html" data-name="{NAMES[r]}" data-region="{esc(r)}">{NAMES[r]}</a></li>' for r in NAMES if count[r])
        or "<li>아직 확인한 예식장이 없습니다.</li>",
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
        return (f'<li data-region="{NAMES[v["region"]]} {esc(v["region"])}" data-place="{esc(place)}" data-from="{v["from"]}">'
                f'<a href="{esc(href)}">{esc(v["name"])} <small>{NAMES[v["region"]]} · 보증 인원 {v["from"]}명부터 · {esc(v["disclosed"])} 공개</small></a></li>')
    return fill(template, {
        **shared(data, root),
        "venues": "".join(item(v) for v in venues),
        "map": korea(venues),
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
    if new := {v["region"] for v in venues} - NAMES.keys():
        raise ValueError(f"지도(KOREA)에 없는 지역: {', '.join(sorted(new))}")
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
        name = NAMES[region]
        best = max(halls, key=lambda v: v["ai"]["named"])  # app.js가 처음 고르는 홀과 같다
        head = f'<h1 id="tool-h"><a href="#regions" aria-label="{name}, 다른 지역 고르기">{name}</a>에서 {guests}</h1>'
        lead = f'<h2 id="venue" tabindex="-1">{esc(best["name"])}</h2>'
        more = f'<p><a id="open" class="link" href="{best["href"]}">이 홀만 따로 보기</a></p>'
        rows = "".join(f'<li><a href="{v["href"]}"><span>{esc(v["name"])}<small>{esc(v["disclosed"])} 공개</small></span><strong>보증 인원 {span(v)}</strong></a></li>' for v in halls)
        main = fill(tpl["_region"], {
            **shared(data, "../"), "panel": panel(tpl["_panel"], best, data, head, lead, more), "rows": rows, "data": blob({"venues": halls}),
            "count": len(halls), **paying(halls), "region": name,
        })
        pages[f"region/{slug(region)}.html"] = shell("../", f"{name} 웨딩홀 {len(halls)}곳의 보증 인원과 유령 하객 밥값 | 유령 하객",
            f"AI 답변에 나온 {name} 웨딩홀 {len(halls)}곳의 보증 인원과 식대를 홀이 공개한 문서로 보여 줍니다. 하객 수를 넣으면 유령 하객 밥값을 계산합니다.", main)
        for v in halls:
            region_href = f"../region/{slug(region)}.html"
            head = f'<p class="crumb"><a href="{region_href}">{name}</a></p><h1 id="tool-h">{esc(v["name"])}</h1><p class="ifn">{guests}</p>'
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
                "disclosed": esc(v["disclosed"]), "post": esc(v["post"]), "region": name, "region_href": region_href, "count": len(halls),
            })
            path = f"hall/{seq(v)}.html"
            if not seq(v) or path in pages:
                raise ValueError(f"{v['name']}: 참가격 게시글 번호(boardSeq)가 없거나 겹친다")
            pages[path] = shell("../", f"{v['name']} 보증 인원과 유령 하객 밥값 | 유령 하객",
                f"{v['name']}({name})의 보증 인원 {span(v)}{about[0]} 홀이 공개한 문서({v['disclosed']} 공개)로 보여 줍니다. {about[1]}", main)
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
