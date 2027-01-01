# 유령 하객

AI가 알려 준 웨딩홀 중 우리 하객 수에 맞는 곳을 고르게 돕는 서비스. 하객이 보증 인원보다 적을 때 모자란 인원(유령 하객)만큼 내는 식대를 보여 준다.

**바로 보기: https://youngglee.github.io/ghost-guests/** (휴대폰과 PC)

기획과 근거: [docs/decision.md](docs/decision.md)

## 실행

Python 3(3.9와 3.15에서 확인), Node(테스트에만 씀). 설치할 패키지 없음.

```bash
python3 test.py && node web/calc.test.mjs && node web/lib.test.mjs
python3 build.py      # data/venues.json으로 dist/를 만든다
python3 -m http.server 8000 -d dist
```

GitHub Pages처럼 하위 폴더에 올릴 때는 그 경로를 준다. 없는 주소 화면(404.html)만 이 경로를 쓰고, 나머지 링크는 모두 상대 경로다.

```bash
python3 build.py /ghost-guests/
```

GenRank API는 저장소 바로 아래 `.env`나 환경 변수 `GENRANK_API_KEY`의 키로 쓴다. 키, 받은 답변, 공식 문서 원본은 올리지 않는다.

```python
import gr
gr.get("/questions/services-events-wedding--daejeon/results", week="2026-12-20")
```

## 매주 갱신

GitHub Actions(`.github/workflows/site.yml`)가 월요일 아침마다 `update.py`를 돌린다. 월요일에 실패하면 화요일과 수요일에 다시 해 본다.

1. `/runs`에서 새 주 측정이 끝났는지 본다
2. 끝났으면 홀이 나온 질문들의 `/questions/{slug}/results`를 읽어, 홀마다 답변에 나온 횟수를 `data/venues.json`에 더한다
3. 테스트하고 화면을 다시 만들어 배포한다

가장 새 주의 답변이 하나라도 빠졌거나 요청이 실패하면 멈추고, 지난주 화면이 그대로 남는다. 그 앞의 주가 끝내 채워지지 않으면 건너뛰고, 화면에는 실제로 더한 횟수를 "5번 측정"처럼 적는다. 새로 나온 홀, 식대, 보증 인원은 자동으로 바꾸지 않는다. 사람이 공식 문서를 확인한 뒤 넣는다.

## 화면과 주소

| 주소 | 내용 | GenRank.com 링크 |
|---|---|---|
| `index.html` | 하객 수를 넣어 보는 계산기, 찾은 것 한 줄, 예식장 검색, 지역 고르기. 숫자는 빌드할 때 자료에서 센다 | 출처 줄과 아래 출처 칸 → 웨딩홀 카테고리 `/ko-kr/c/services-events-wedding` |
| `region/<지역 이름>.html` | 그 지역의 홀 목록. 유령 하객이 적은 순이나 식대 합계가 적은 순(`?sort=total`)으로 본다 | 출처 줄의 동네 이름 → 그 지역 홀이 나온 질문 `/ko-kr/q/<slug>` |
| `hall/<번호>.html` | 홀 하나의 결과와 문서에 적힌 조건. 번호는 참가격 게시글 주소의 boardSeq다 | AI 답변 칸과 아래 출처 칸 → 그 홀이 나온 질문 `/ko-kr/q/<slug>` |
| `404.html` | 없는 주소 | |

GenRank 자료가 보이는 자리에는 측정 주("2026-11-29 주부터 2026-12-27 주까지 5번 측정")를 함께 적는다. 링크 주소는 `build.py`의 `CATEGORY`, `QUESTION`에서 만든다.

하객 수는 `?guests=120`처럼 주소에 담겨 화면을 옮겨도 이어진다. 30~300을 벗어나면 그 안으로 맞춘다. 예식장 화면에서 고른 조건은 `?offer=2`처럼 주소에 담겨, 공유한 주소에서도 같은 조건이 보인다. 스크립트를 끄면 하객 수를 바꿔 계산할 수 없다. 첫 화면에는 하객 100명 기준 값이, 다른 화면에는 홀이 공개한 조건과 출처가 보인다.

## 찾은 것

AI 답변에 이름이 나오고 공식 문서를 확인한 146곳(`data/venues.json`, 2026-11-29 주부터 2026-12-27 주까지 5번 측정)으로 센 값이다. 첫 화면의 "AI 답변에 나온 146곳 중 유령 하객 없는 홀 16곳" 줄과 그 말풍선이 같은 값을 하객 수에 맞춰 다시 센다.

| 하객 수 | 어느 조건으로도 유령 하객이 없는 홀 | 어느 조건으로도 유령 하객이 생기는 홀 | 그런 홀이 AI 답변에 나온 횟수 |
|---|---|---|---|
| 100명 | 146곳 중 16곳 | 112곳 | 2,050번 중 1,692번 |
| 150명 | 43곳 | 71곳 | 1,132번 |
| 200명 | 82곳 | 15곳 | 259번 |

하객 100명이면 AI 답변에 나온 횟수의 열에 여덟은 유령 하객 밥값을 피할 수 없는 홀이다. 서울 강남 20곳 가운데 하객 100명에게 유령 하객이 없는 홀은 한 곳도 없다.

```bash
node --input-type=module -e 'import{readFileSync}from"fs";const v=JSON.parse(readFileSync("data/venues.json")).venues,said=(h)=>h.reduce((a,x)=>a+x.ai.named,0);for(const n of[100,150,200])console.log(n,v.filter(x=>x.to<=n).length,v.filter(x=>x.from>n).length,said(v.filter(x=>x.from>n)),"/",said(v))'
```

## 안 될 때 화면에 나오는 말

이 사이트는 열려 있는 동안 API를 부르지 않는다. 실제로 늦거나 실패할 수 있는 것은 스크립트 파일과 매주 갱신이고, 그때마다 화면이 알린다. 문구는 모든 화면의 첫 HTML(`web/_shell.html`, `web/_stage.html`)에 숨겨 두고 필요할 때만 보인다.

| 상황 | 화면 |
|---|---|
| 검색 결과가 없음 | "찾은 곳이 없습니다." "공식 문서를 확인한 홀만 나옵니다. 이름을 줄여 써 보거나 아래 지역에서 골라 보세요." |
| 계산기(`app.js`)가 3초 넘게 늦음 | "연결이 느려 계산기를 불러오는 중입니다." 하객 수 칸은 흐려지고, 오면 사라진다 |
| 계산기를 받지 못함(요청 실패, 파일이 섞임, 오류) | "계산기를 불러오지 못했습니다. 하객 수를 바꿀 수 없습니다." [다시 시도] 단추. 화면은 스크립트 없이 읽히는 모양으로 돌아간다 |
| 그림(`hall.js`)이 3초 넘게 늦음 | 빈 그림 칸에 "그림을 불러오는 중입니다." |
| 그림을 받지 못함 | 그림 칸을 숨긴다. 계산과 검색은 그대로 된다 |
| GenRank 새 주 측정을 받지 못함(API 오류, 측정 지연, 갱신 실패) | 마지막 측정 주에서 11일이 지나면 출처 옆에 "그 뒤 주의 측정은 아직 받지 못했습니다." 화면에는 지난주까지의 횟수가 남는다 |
| 식대를 확인하지 못한 홀과 조건 | "식대 미확인", "문서에서 확인하지 못했습니다". 금액을 지어내지 않는다 |
| 주소 복사가 막힘 | "복사하지 못했습니다. 이 주소를 보내 주세요: …" |
| 없는 주소 | "없는 주소입니다"와 예식장 찾기로 가는 링크 |

늦을 때와 못 받을 때는 `.claude/skills/verify/flows.mjs`의 "버티는지" 단계가 요청을 붙잡거나 막아서 확인한다.

## 파일

- `build.py`: 자료와 `web/_*.html` 틀로 화면을 만든다. `web/`의 나머지 파일은 그대로 `dist/`에 복사한다
- 화면에 보이는 지역 이름과 순서는 `build.py`의 `NAMES`에 있다. 자료에 없던 지역을 넣으려면 여기에 먼저 더한다
- `update.py`: 새 주 답변의 횟수를 자료에 더한다. `gr.py`: GenRank API를 읽는다
- `web/calc.js`: 홀 하나가 하객 수에 맞는지 정하는 계산. `web/lib.js`: 검색, 정렬, 주소의 하객 수. `web/app.js`: 화면
- `web/hall.js`: 예식장 그림. 그림 파일이나 라이브러리 없이 canvas로 그린다. 하객과 유령 하객 수는 계산 결과와 같고, 지폐 수는 금액과 관계없는 움직임이다. 기기에서 움직임 줄이기를 켰으면 멈춘 그림을 보여 준다
- `web/og.jpg`: 링크를 공유할 때 보이는 그림. 원본은 `web/_og.html`이다
- 테스트: `test.py`(빌드, 갱신, API), `web/calc.test.mjs`, `web/lib.test.mjs`

## 글꼴

글꼴을 포함해 바깥 서버에 요청하지 않는다. 두 글꼴 모두 SIL Open Font License 1.1이고 라이선스 전문은 `web/fonts/OFL-*.txt`에 있다.

| 파일 | 원본 | 담은 글자 |
|---|---|---|
| `web/fonts/ghost-guests-400.woff2`, `ghost-guests-500.woff2` | [Pretendard](https://github.com/orioncactus/pretendard) 1.3.9 Regular, Medium | 화면에 쓰는 한글과 문장 부호만. Pretendard는 이름이 예약돼 있어 고친 글꼴에는 Ghost Guests Sans라는 이름을 붙였다 |
| `web/fonts/geist.woff2` | [Geist](https://github.com/vercel/geist-font) 1.3.1 | 숫자와 로마자, 굵기 400~600 |

홀 이름이나 문구가 바뀌어 글꼴에 없는 글자가 생기면 `build.py`가 그 글자를 알려 준다. 그 글자는 기기 글꼴로 보인다. 글꼴을 다시 만들 때만 fonttools가 필요하다.

```bash
pip install fonttools brotli
python3 build.py && python3 web/fonts/subset.py Pretendard-Regular.otf Pretendard-Medium.otf Geist-Variable.woff2
```

## 자료

- 출처: [GenRank.com](https://www.genrank.com) API v2. `/regions`, `/runs`, `/questions/{slug}/results`, `/questions/results`
- 출처: 한국소비자원 [참가격 중요정보 공개(예식장)](https://www.price.go.kr/tprice/portal/board/boardInfoMgr.do?boardTypeCode=0090000140). 홀마다 공개일을 적었다
- `data/venues.json`: 화면에 나오는 값만 담았다. 홀 이름, 지역, 보증 인원, 식대, 공개일, 게시글 주소, 그 홀이 나온 질문과 횟수다. 답변 원문은 없다

조사, 코드, 디자인에 Claude Code를 썼다. 디자인은 [taste-skill](https://github.com/Leonxlnx/taste-skill) 2.5.1의 절차와 검사를 따랐고, 그 스킬의 파일은 싣지 않았다.
