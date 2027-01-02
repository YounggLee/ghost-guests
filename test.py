import contextlib, io, json, pathlib, tempfile, unittest, urllib.error
from unittest import mock

import build, gr, update


class Site(unittest.TestCase):
    def data(self):
        def hall(name, region, seq, low, high, offers):
            return {"name": name, "region": region, "disclosed": "2026-09-29", "post": f"https://kca.example/read?boardSeq={seq}&a=1", "from": low, "to": high, "offers": offers,
                    "ai": {"slug": "wedding--daejeon", "question": "대전 웨딩홀 추천해 줘", "named": 8, "answers": 24}}
        return {"weeks": ["2026-11-29", "2026-12-20"], "venues": [
            hall("가 & 나 홀", "대전", 11, 200, 300, [{"room": "봄", "guarantee": 200, "meal": 78000}]),
            hall("다홀", "대전", 12, 200, 200, []),
            hall("라홀", "서울(강남외)", 13, 50, 50, [{"room": "", "guarantee": 50, "meal": 60000}]),
        ]}

    def test_venue_text_cannot_break_the_page(self):
        data = self.data()
        data["venues"][0]["name"] = "</script><b>"
        pages = build.site(data)
        for path, scripts in (("index.html", 3), ("region/대전.html", 3), ("hall/11.html", 3)):  # 머리, 자료, app.js
            self.assertEqual(pages[path].count("</script>"), scripts, path)
            self.assertNotIn("</script><b>", pages[path])

    def test_every_hall_and_region_gets_its_own_address(self):
        pages = build.site(self.data())
        self.assertEqual(sorted(pages), ["404.html", "hall/11.html", "hall/12.html", "hall/13.html", "index.html", "q/daejeon.html", "region/대전.html", "region/서울-강남외.html", "sitemap.xml"])

    def test_main_page_counts_come_from_the_data(self):
        pages = build.site(self.data())
        main = pages["index.html"]
        self.assertIn("보증 인원 200명인 홀", main)  # 가장 흔한 보증 인원
        self.assertIn("보증 인원 50명인 홀", pages["region/서울-강남외.html"])  # 지역 화면의 그림은 그 지역에서 가장 흔한 값으로 그린다
        self.assertIn('<b><span class="sr">', build.choices({"to": 200, "offers": [{"room": "가 봄", "guarantee": 100, "meal": 1}, {"room": "가 여름", "guarantee": 200, "meal": 1}]}))  # 묶음 이름을 줄마다 읽어 준다
        self.assertIn('class="pays">780만 원<', main)  # 하객 100명의 중앙값. 식대를 모르는 다홀은 세지 않는다
        # 찾은 것은 스크립트 없이도 읽힌다: 전체 3곳 중 하객 100명에 유령 하객이 없는 홀은 라홀 1곳
        self.assertIn('전체 3곳 중</span><span class="meter"><i id="free-bar" style="width:33%"></i></span><b><span id="free-n">1</span>곳</b>', main)
        self.assertIn("하객 100명이면 그 0곳 중 0곳, 전체 3곳 중 1곳에서 어느 조건으로도 유령 하객이 생기지 않습니다.", main)
        # 자주 나온 홀은 답변 10개 중 8개 이상에 이름이 나온 홀이다: 24/30은 들고 23/30은 들지 않는다. 막대는 그 무리에서 유령 하객이 없는 홀의 비율(반올림은 화면의 Math.round와 같게)
        halls = [{"from": 200, "to": 200, "ai": {"named": 24, "answers": 30}}, {"from": 50, "to": 100, "ai": {"named": 30, "answers": 30}}, {"from": 50, "to": 50, "ai": {"named": 23, "answers": 30}}, {"from": 80, "to": 150, "ai": {"named": 0, "answers": 0}}] + [{"from": 300, "to": 300, "ai": {"named": 1, "answers": 30}}] * 4
        self.assertEqual(build.often(halls, 100)[:2], ({"halls": 2, "free": 1, "width": 50}, {"halls": 8, "free": 2, "width": 25}))
        self.assertEqual(build.often(halls[:1] * 8 + halls[1:2], 100)[0], {"halls": 9, "free": 1, "width": 11})
        self.assertEqual(build.often([], 100)[0], {"halls": 0, "free": 0, "width": 0})
        # 예식장 화면의 첫 HTML에도 하객 100명 기준의 물어볼 말과 줄마다의 값이 들어 있다(web/calc.js와 같은 판정)
        self.assertEqual([build.fit(v, 100)["kind"] for v in ({"from": 50, "to": 100, "offers": []}, {"from": 80, "to": 150, "offers": []}, {"from": 150, "to": 150, "offers": []}, {"from": 150, "to": 200, "offers": [{"guarantee": 150, "meal": 1}]})], ["fits", "depends", "unknown", "pays"])
        self.assertIn("https://youngglee.github.io/ghost-guests/hall/11.html", pages["sitemap.xml"])
        self.assertIn("https://youngglee.github.io/ghost-guests/q/daejeon.html", pages["sitemap.xml"])
        self.assertIn("보증 인원 200명부터 · 2026-09-29 공개", main)  # 홀별 값에는 늘 공개일이 붙는다
        self.assertIn('data-place="대전"', main)  # 질문 속 동네 이름으로도 찾는다
        self.assertIn('href="region/서울-강남외.html"', main)

    def test_region_links_only_regions_that_have_halls(self):
        pages = build.site(self.data())
        main = pages["index.html"]
        self.assertIn('<a href="region/대전.html" data-name="대전" data-region="대전">', main)
        self.assertIn('<a href="../region/대전.html" data-name="대전" data-region="대전" aria-current="page">', pages["region/대전.html"])  # 지금 보는 지역을 알린다
        self.assertNotIn("region/제주도.html", main)
        self.assertIn("<title>서울 강남 외 웨딩홀 1곳", build.site(self.data())["region/서울-강남외.html"])  # 보이는 이름만 바꾸고 주소는 그대로 둔다
        self.assertIn('data-region="서울 강남 외 서울(강남외)"', main)  # 두 이름 모두로 찾는다
        data = self.data()
        data["venues"][0]["region"] = "평양"  # 이름을 정하지 않은 지역이 조용히 빠지지 않게 멈춘다
        with self.assertRaisesRegex(ValueError, "평양"):
            build.site(data)

    def test_pages_read_without_script_and_link_relatively(self):
        pages = build.site(self.data())
        hall, region = pages["hall/11.html"], pages["region/대전.html"]
        for text in ("가 &amp; 나 홀", "<span>200명</span><span>78,000원</span>", "2026-09-29", "출처: 한국소비자원 참가격", "boardSeq=11&amp;a=1",
                     "실제 계약할 때는 해당 예식장에 정확한 조건을 확인해야 합니다", "출처: GenRank.com", "https://www.genrank.com/ko-kr/q/wedding--daejeon", "AI에게 “대전 웨딩홀 추천해 줘”라고 물었더니", "답변 <span id=\"answers\">24</span>개 중"):
            self.assertIn(text, hall)
        self.assertIn("<title>가 &amp; 나 홀 보증 인원과 유령 하객 밥값 | 유령 하객</title>", hall)
        self.assertIn('href="../hall/12.html"', region)
        # 질문마다 열리는 화면: 그 질문의 답변에 나온 홀을 많이 나온 순으로, 답변에 나온 수와 함께. 예식장 화면에서 이어진다
        asked = pages["q/daejeon.html"]
        for text in ("<title>“대전 웨딩홀 추천해 줘” AI 답변에 나온 웨딩홀 | 유령 하객</title>", "공식 문서를 확인한 3곳 가운데 유령 하객 없는 곳 <b id=\"free-n\">1</b>곳", 'id="list" class="rows" data-base="ai"', "<strong>답변 24개 중 8개</strong>",
                     'href="https://www.genrank.com/ko-kr/q/wedding--daejeon"', 'href="../hall/13.html"', 'data-sort="ai" aria-pressed="false">AI 답변순</button>'):
            self.assertIn(text, asked)
        self.assertIn('<a href="../q/daejeon.html">같은 질문에 나온 다른 홀 2곳</a>', hall)
        # AI 답변순의 횟수 옆에는 출처 링크와 측정 주가 있다: 질문 화면은 처음부터 보이고, 지역 화면은 그 순서를 고를 때 보인다
        self.assertIn('<p id="ai-src" class="src">답변 횟수 출처: <a href="https://www.genrank.com/ko-kr/q/wedding--daejeon">GenRank.com</a>, 2026-11-29 주부터 2026-12-20 주까지 2번 측정</p>', asked)
        self.assertIn('<p id="ai-src" class="src" hidden>', region)
        self.assertIn('property="og:image" content="https://youngglee.github.io/ghost-guests/og/%EB%8C%80%EC%A0%84.jpg"', asked)  # 질문 화면도 그 지역의 공유 그림
        self.assertIn('id="list" class="rows" data-base="fit"', region)  # 순서 단추와 같은 속성(data-sort)을 쓰면 목록이 단추로 잡힌다
        # 공유 그림은 지역마다 다르고, 예식장 화면은 그 지역의 그림을 쓴다. 찍어 둔 그림이 없는 화면은 모두가 쓰는 그림
        self.assertIn('property="og:image" content="https://youngglee.github.io/ghost-guests/og/%EB%8C%80%EC%A0%84.jpg"', region)
        self.assertIn('property="og:image" content="https://youngglee.github.io/ghost-guests/og/%EB%8C%80%EC%A0%84.jpg"', hall)
        self.assertIn('property="og:image" content="https://youngglee.github.io/ghost-guests/og.jpg"', pages["index.html"])
        self.assertIn("각 조건의 식대는 문서에서 확인하지 못했습니다", pages["hall/12.html"])
        self.assertIn('식대 미확인</b><span>최대 300명</span>', hall)  # 식대를 모르는 300명 조건이 있어 범위로 나온다는 것을 알린다
        # GenRank 표시는 그 자료가 나온 페이지로 이어진다: 예식장은 질문, 지역은 그 지역의 질문들, 첫 화면은 웨딩홀 카테고리
        self.assertEqual(hall.count('href="https://www.genrank.com/ko-kr/q/wedding--daejeon"'), 2)
        self.assertIn('<a href="https://www.genrank.com/ko-kr/q/wedding--daejeon">대전</a>', region)
        self.assertIn('href="https://www.genrank.com/ko-kr/c/services-events-wedding"', pages["index.html"])
        # 다시 찾아올 이유: 예식장 화면의 저장 단추와 첫 화면의 저장한 예식장 자리. 이어서 하기: 전화번호를 찾을 지도 검색
        self.assertIn('id="save" class="btn btn--secondary" type="button" aria-pressed="false" data-seq="11" hidden', hall)
        self.assertIn('<section id="saved" class="saved js-only" aria-labelledby="saved-h">', pages["index.html"])
        self.assertIn('"seq": "11"', pages["index.html"])
        self.assertIn('href="https://map.kakao.com/link/search/%EB%8C%80%EC%A0%84%20', hall)
        for path, page in pages.items():  # 안 될 때 알리는 줄과 마지막 측정 주는 모든 화면의 첫 HTML에 있다
            if path == "sitemap.xml":
                continue
            for text in ('id="late"', 'id="failed"', 'id="stale" data-last="'):
                self.assertIn(text, page)
        for page in (hall, region):  # 하위 폴더에 올려도 깨지지 않게 사이트 안 링크는 모두 상대 경로다
            self.assertNotRegex(page, r'(href|src)="/')

    def test_conditions_are_grouped_by_shared_words_without_rewriting(self):
        offers = [{"room": r} for r in ("가홀 (기본 150명 조건)", "가홀 (기본 300명 조건)", "나홀")]
        self.assertEqual(build.grouped(offers), [("가홀", [(0, "(기본 150명 조건)"), (1, "(기본 300명 조건)")]), ("", [(2, "나홀")])])
        self.assertEqual(build.grouped([{"room": "봄"}, {"room": "봄 성수기"}]), [("", [(0, "봄"), (1, "봄 성수기")])])  # 이름이 통째로 겹치면 나누지 않는다
        self.assertEqual(build.grouped([{"room": "봄 1월 비수기"}, {"room": "봄 1월 성수기"}]), [("봄 1월", [(0, "비수기"), (1, "성수기")])])
        self.assertNotIn("2026-09-29 공개", build.site(self.data())["region/대전.html"].split('id="list"')[1].split("</ul>")[0])  # 목록에는 공개일을 적지 않는다

    def test_missing_page_uses_the_deploy_folder(self):
        self.assertIn('href="/ghost-guests/index.html"', build.site(self.data(), "/ghost-guests/")["404.html"])
        self.assertIn('href="/ghost-guests/index.html"', build.site(self.data(), "/ghost-guests")["404.html"])

    def test_empty_data_still_builds_a_page_that_says_so(self):
        pages = build.site({"weeks": [], "venues": []})
        self.assertEqual(sorted(pages), ["404.html", "index.html", "sitemap.xml"])
        self.assertIn("지금은 보여 줄 예식장이 없습니다", pages["index.html"])

    def test_two_halls_cannot_share_an_address(self):
        data = self.data()
        data["venues"][1]["post"] = data["venues"][0]["post"]
        with self.assertRaises(ValueError):
            build.site(data)

    def test_minimum_needs_the_price_of_the_lowest_guarantee(self):
        data = self.data()
        data["venues"][0]["from"] = 150  # 150명 조건의 식대를 모르면 200명 조건의 금액은 최소가 아니다
        with self.assertRaises(ValueError):
            build.site(data)

    def test_glyphs_missing_from_the_font_are_reported(self):
        self.assertEqual(build.uncovered({"a.html": "<p>빈 의자 값 abc</p>"}, "빈의자"), ["값"])


class Update(unittest.TestCase):
    def setUp(self):
        self.data = {"weeks": ["2026-12-20"], "venues": [{"name": "가홀", "from": 200, "ai": {"slug": "q", "names": ["가홀", "가 홀"], "named": 8, "answers": 24}}]}

    def reply(self, *named, week="2026-12-27", status="ok"):
        """여섯 서비스 가운데 앞에서부터 차례로 이 이름을 말한 답변."""
        names = list(named) + [None] * (6 - len(named))
        return {"q": {"responses": [{"model_id": f"x/{m}", "week_start": week, "status": status, "entities": [{"name": n}] if n else []} for m, n in zip(sorted(update.MODELS), names)]}}

    def test_new_week_adds_only_the_counts(self):
        reply = self.reply("가홀", "가 홀", "다른 홀")
        reply["q"]["responses"].append({"model_id": "x/new-service", "week_start": "2026-12-27", "status": "ok", "entities": [{"name": "가홀"}]})  # 여섯 곳 밖은 세지 않는다
        new = update.add_week(self.data, "2026-12-27", reply)
        self.assertEqual(new["weeks"], ["2026-12-20", "2026-12-27"])
        self.assertEqual((new["venues"][0]["ai"]["named"], new["venues"][0]["ai"]["answers"], new["venues"][0]["from"]), (10, 30, 200))
        self.assertEqual(new["venues"][0]["ai"]["last"], [2, 6])  # 그 주 한 주의 값은 따로 남긴다
        self.assertEqual(self.data["venues"][0]["ai"]["named"], 8)

    def test_incomplete_week_stops(self):
        short = self.reply("가홀")
        short["q"]["responses"].pop()
        for reply in (short, self.reply("가홀", week="2026-12-20"), self.reply("가홀", status="failed")):
            with self.assertRaises(ValueError):
                update.add_week(self.data, "2026-12-27", reply)


    def test_only_finished_weeks_after_the_last_one_are_new(self):
        runs = [{"week_start": w, "status": s} for w, s in (("2027-01-10", "completed"), ("2027-01-03", "failed"), ("2027-01-03", "completed"), ("2027-01-17", "running"), ("2026-12-20", "completed"), ("2026-12-13", "completed"))]
        self.assertEqual(update.new_weeks(self.data, runs), ["2027-01-03", "2027-01-10"])  # 이미 더한 12-20은 다시 나오지 않는다

    def run_update(self, bad_week):
        """두 주가 새로 나왔고 그중 한 주의 답변이 빠졌을 때 갱신을 돌린 뒤의 자료."""
        def get(path, week=None, **_):
            if path == "/runs":
                return {"runs": [{"week_start": w, "status": "completed"} for w in ("2026-12-27", "2027-01-03")]}
            return self.reply("가홀", week=week, status="failed" if week == bad_week else "ok")["q"]
        with tempfile.TemporaryDirectory() as tmp:
            folder = pathlib.Path(tmp)
            (folder / "data").mkdir()
            (folder / "data" / "venues.json").write_text(json.dumps(self.data))
            code = pathlib.Path(update.__file__).read_text()
            with mock.patch.object(gr, "get", side_effect=get), contextlib.redirect_stdout(io.StringIO()):
                try:
                    exec(compile(code, "update.py", "exec"), {"__name__": "__main__", "__file__": str(folder / "update.py")})
                    failed = False
                except SystemExit:
                    failed = True
            return failed, json.loads((folder / "data" / "venues.json").read_text())["weeks"]

    def test_broken_old_week_is_skipped_but_broken_newest_week_fails(self):
        self.assertEqual(self.run_update("2026-12-27"), (False, ["2026-12-20", "2027-01-03"]))
        self.assertEqual(self.run_update("2027-01-03"), (True, ["2026-12-20"]))


class Api(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = pathlib.Path(tmp.name)
        (self.root / ".env").write_text("grk_a=b\n")
        for p in (mock.patch.dict(gr.os.environ), mock.patch.object(gr, "ROOT", self.root), mock.patch.object(gr.time, "sleep")):
            p.start()
            self.addCleanup(p.stop)
        gr.os.environ.pop("GENRANK_API_KEY", None)

    def reply(self, body, **headers):
        r = mock.MagicMock()
        r.__enter__.return_value = r
        r.read.return_value, r.headers = json.dumps(body).encode(), headers
        return r

    def test_key_raw_or_named(self):
        self.assertEqual(gr.key(), "grk_a=b")
        (self.root / ".env").write_text('GENRANK_API_KEY="grk_c"\n')
        self.assertEqual(gr.key(), "grk_c")

    def test_key_from_the_environment_comes_first(self):
        gr.os.environ["GENRANK_API_KEY"] = "grk_env\n"
        self.assertEqual(gr.key(), "grk_env")

    def test_second_read_uses_saved_answer(self):
        with mock.patch.object(gr.urllib.request, "urlopen", return_value=self.reply({"n": 1})) as call:
            self.assertEqual(gr.get("/runs"), gr.get("/runs"))
        self.assertEqual(call.call_count, 1)

    def test_fresh_read_asks_again(self):
        with mock.patch.object(gr.urllib.request, "urlopen", side_effect=[self.reply({"n": 1}), self.reply({"n": 2})]):
            gr.get("/runs")
            self.assertEqual(gr.get("/runs", fresh=True), {"n": 2})

    def test_stale_answer_is_not_saved(self):
        with mock.patch.object(gr.urllib.request, "urlopen", return_value=self.reply({"n": 1}, **{"X-GenRank-Stale": "t"})):
            gr.get("/runs")
        self.assertFalse((self.root / "data").exists())

    def test_non_json_answer_is_not_saved(self):
        bad, good = self.reply({}), self.reply({"n": 1})
        bad.read.return_value = b"<html>login</html>"
        with mock.patch.object(gr.urllib.request, "urlopen", side_effect=[bad, good]):
            with self.assertRaises(json.JSONDecodeError):
                gr.get("/runs")
            self.assertEqual(gr.get("/runs"), {"n": 1})

    def test_only_minute_limit_is_retried_once(self):
        for wait, calls in (("6", 2), ("60", 2), ("61", 1)):
            def limited(*_, **__):
                raise urllib.error.HTTPError("u", 429, "", {"Retry-After": wait}, io.BytesIO(b"{}"))
            with self.subTest(wait), mock.patch.object(gr.urllib.request, "urlopen", side_effect=limited) as call:
                with self.assertRaises(SystemExit):
                    gr.get("/runs")
                self.assertEqual(call.call_count, calls)


if __name__ == "__main__":
    unittest.main()
