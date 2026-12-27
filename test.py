import io, json, pathlib, tempfile, unittest, urllib.error
from unittest import mock

import build, gr


class Build(unittest.TestCase):
    def test_venue_text_cannot_break_the_page(self):
        venue = {"name": "</script><b>", "region": "대전", "post": "https://a/?x=1&y=2", "from": 100}
        page = build.page("<ul>{{venues}}</ul><script>{{data}}</script>", {"weeks": ["a", "b"], "venues": [venue]})
        self.assertEqual(page.count("</script>"), 1)
        self.assertNotIn("<b>", page)


class Api(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = pathlib.Path(tmp.name)
        (self.root / ".env").write_text("grk_a=b\n")
        for p in (mock.patch.object(gr, "ROOT", self.root), mock.patch.object(gr.time, "sleep")):
            p.start()
            self.addCleanup(p.stop)

    def reply(self, body, **headers):
        r = mock.MagicMock()
        r.__enter__.return_value = r
        r.read.return_value, r.headers = json.dumps(body).encode(), headers
        return r

    def test_key_raw_or_named(self):
        self.assertEqual(gr.key(), "grk_a=b")
        (self.root / ".env").write_text('GENRANK_API_KEY="grk_c"\n')
        self.assertEqual(gr.key(), "grk_c")

    def test_second_read_uses_saved_answer(self):
        with mock.patch.object(gr.urllib.request, "urlopen", return_value=self.reply({"n": 1})) as call:
            self.assertEqual(gr.get("/runs"), gr.get("/runs"))
        self.assertEqual(call.call_count, 1)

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
