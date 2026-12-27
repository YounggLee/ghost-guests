# 빈 의자 값

AI가 알려 준 웨딩홀 중 우리 하객 수에 맞는 곳을 고르게 돕는 서비스. 하객이 보증 인원보다 적을 때 빈자리만큼 내는 식대(빈 의자 값)를 보여 준다. 첫 화면까지 만들었고 아직 배포하지 않았다.

기획과 근거: [docs/decision.md](docs/decision.md)

## 실행

Python 3(3.15에서 확인), 설치할 패키지 없음.

```bash
python3 test.py && node web/calc.test.mjs
python3 build.py      # 확인된 홀 자료(data/venues.json)가 있어야 한다
python3 -m http.server 8000 -d dist
```

GenRank API는 저장소 바로 아래 `.env`에 키를 넣고 쓴다. 키, 받은 답변, 공식 문서 원본은 올리지 않는다.

```python
import gr
gr.get("/questions/services-events-wedding--daejeon/results", week="2026-12-20")
```

## 자료

- 출처: [GenRank.com](https://www.genrank.com) API v2. `/regions`, `/questions/{slug}/results`, `/questions/results`
- 한국소비자원 참가격, 예식장 중요정보 공개

조사와 코드에 Claude Code를 썼다.
