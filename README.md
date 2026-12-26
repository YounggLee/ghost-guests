# 빈 의자 값

예상 하객 수를 넣으면, 웨딩홀마다 안 온 하객 몫으로 얼마를 내게 되는지 알려 주는 서비스. 지금은 기획을 확정하고 자료를 확인한 단계이며 화면은 아직 없다.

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
gr.get("/questions/services-events-wedding--daejeon/results")
```

## 자료

- 출처: [GenRank.com](https://www.genrank.com) API v2. `/regions`, `/questions/{slug}/results`, `/questions/results`
- 한국소비자원 참가격, 예식장 중요정보 공개

조사와 코드에 Claude Code를 썼다.
