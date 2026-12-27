# 유령 하객

AI가 알려 준 웨딩홀 중 우리 하객 수에 맞는 곳을 고르게 돕는 서비스. 하객이 보증 인원보다 적을 때 모자란 인원(유령 하객)만큼 내는 식대를 보여 준다. 첫 화면, 지역 화면, 예식장 화면까지 만들었고 아직 배포하지 않았다.

기획과 근거: [docs/decision.md](docs/decision.md)

## 실행

Python 3(3.9와 3.15에서 확인), Node(테스트에만 씀). 설치할 패키지 없음.

```bash
python3 test.py && node web/calc.test.mjs && node web/lib.test.mjs
python3 build.py      # 확인된 홀 자료(data/venues.json)가 있어야 한다
python3 -m http.server 8000 -d dist
```

GitHub Pages처럼 하위 폴더에 올릴 때는 그 경로를 준다. 없는 주소 화면(404.html)만 이 경로를 쓰고, 나머지 링크는 모두 상대 경로다.

```bash
python3 build.py /ghost-guests/
```

GenRank API는 저장소 바로 아래 `.env`에 키를 넣고 쓴다. 키, 받은 답변, 공식 문서 원본은 올리지 않는다.

```python
import gr
gr.get("/questions/services-events-wedding--daejeon/results", week="2026-12-20")
```

## 화면과 주소

| 주소 | 내용 |
|---|---|
| `index.html` | 무엇을 하는 서비스인지, 예식장 검색, 지역 고르기. 숫자는 빌드할 때 자료에서 센다 |
| `region/<지역 이름>.html` | 그 지역의 홀 목록. 유령 하객 밥값이 적은 순이나 식대 합계가 적은 순(`?sort=total`)으로 본다 |
| `hall/<번호>.html` | 홀 하나의 결과와 문서에 적힌 조건. 번호는 참가격 게시글 주소의 boardSeq다 |
| `404.html` | 없는 주소 |

하객 수는 `?guests=120`처럼 주소에 담겨 화면을 옮겨도 이어진다. 30~400을 벗어나면 그 안으로 맞춘다. 스크립트를 끄면 하객 수를 바꿔 계산할 수 없다. 첫 화면에는 하객 100명 기준 값이, 다른 화면에는 홀이 공개한 조건과 출처가 보인다.

## 파일

- `build.py`: 자료와 `web/_*.html` 틀로 화면을 만든다. `web/`의 나머지 파일은 그대로 `dist/`에 복사한다
- `web/calc.js`: 홀 하나가 하객 수에 맞는지 정하는 계산. `web/lib.js`: 검색, 정렬, 주소의 하객 수. `web/app.js`: 화면
- `web/hall.js`: 예식장 그림. 그림 파일이나 라이브러리 없이 canvas로 그린다. 하객과 유령 하객 수는 계산 결과와 같고, 지폐 수는 금액과 관계없는 움직임이다. 기기에서 움직임 줄이기를 켰으면 멈춘 그림을 보여 준다
- 테스트: `test.py`(빌드와 API), `web/calc.test.mjs`, `web/lib.test.mjs`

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

- 출처: [GenRank.com](https://www.genrank.com) API v2. `/regions`, `/questions/{slug}/results`, `/questions/results`
- 한국소비자원 참가격, 예식장 중요정보 공개

조사, 코드, 디자인에 Claude Code를 썼다. 디자인은 [taste-skill](https://github.com/Leonxlnx/taste-skill) 2.5.1의 절차와 검사를 따랐고, 그 스킬의 파일은 싣지 않았다.
