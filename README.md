# 빈 의자 값

AI가 알려 준 웨딩홀 중 우리 하객 수에 맞는 곳을 고르게 돕는 서비스. 하객이 보증 인원보다 적을 때 안 온 하객 몫으로 내는 돈을 보여 준다. 지금은 기획을 확정하고 자료를 확인한 단계이며 화면은 아직 없다.

기획과 근거: [docs/decision.md](docs/decision.md)

## 실행

Python 3(3.15에서 확인), 설치할 패키지 없음.

```bash
python3 test.py
python3 seat.py 100   # 확인된 홀 자료(data/halls.json)가 있어야 한다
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
