"""GenRank API 읽기. 응답을 data/에 저장하고 다시 쓴다. 키는 환경 변수 GENRANK_API_KEY나 .env(값만 또는 이름=값)에서 읽는다."""
import hashlib, json, os, pathlib, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).parent
BASE = "https://www.genrank.com/api/v2"
last = {"t": 0.0, "gap": 6.1}


def key():
    raw = os.environ.get("GENRANK_API_KEY") or (ROOT / ".env").read_text()
    raw = raw.strip().splitlines()[0]
    return (raw if raw.startswith("grk_") else raw.split("=", 1)[-1]).strip().strip("\"'")


def get(path, retry=True, fresh=False, **params):
    q = urllib.parse.urlencode(sorted({"language": "ko", **params}.items()))
    name = hashlib.sha1(f"{path}?{q}".encode()).hexdigest()[:16]
    f = ROOT / "data" / f"{path.strip('/').replace('/', '_')[:80]}_{name}.json"
    # 저장본은 만료가 없다. 바뀌는 값은 fresh=True로 부른다
    if f.exists() and not fresh:
        return json.loads(f.read_text())
    time.sleep(max(0, last["t"] + last["gap"] - time.time()))
    req = urllib.request.Request(f"{BASE}{path}?{q}", headers={"Authorization": f"Bearer {key()}", "User-Agent": "contest-entry/0.1"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body, h = r.read(), {k.lower(): v for k, v in r.headers.items()}
    except urllib.error.HTTPError as e:
        wait = int(e.headers.get("Retry-After") or 0)
        # 하루·월 한도 소진은 대기 시간이 길다. 분당 한도만 한 번 기다린다
        if e.code == 429 and retry and 0 < wait <= 60:
            time.sleep(wait + 1)
            return get(path, retry=False, fresh=fresh, **params)
        sys.exit(f"HTTP {e.code} {path}: {e.read()[:300]!r}")
    finally:
        last["t"] = time.time()
    data = json.loads(body)
    last["gap"] = 60 / int(h.get("x-ratelimit-limit", 10)) + 1
    if "x-genrank-stale" in h:
        print("stale, 저장 안 함:", path, h["x-genrank-stale"])
    else:
        f.parent.mkdir(exist_ok=True)
        f.write_text(body.decode())
    return data
