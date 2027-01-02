---
name: verify
description: 유령 하객 사이트를 헤드리스 Chrome으로 실제로 눌러 보며 확인한다. 화면이나 app.js, build.py를 바꾼 뒤에 쓴다.
---

# 화면 검증

테스트(`test.py`, `*.test.mjs`)는 CI가 돌린다. 여기서는 화면을 연다.

## 띄우기

- 배포된 것: `https://youngglee.github.io/ghost-guests/`
- 로컬: `python3 build.py / && python3 -m http.server 8000 --bind 127.0.0.1 -d dist` (파일로 열면 모듈 스크립트가 안 돈다)

## 몰기

Node 22 이상과 Chrome만 있으면 된다. `cdp.mjs`가 CDP로 실제 마우스·키보드를 보낸다.

```bash
cd .claude/skills/verify && OUT=$(mktemp -d) && mkdir $OUT/shots
git show a7b9cbc:web/lib.js > $OUT/old-lib.js         # 파일이 섞였을 때를 흉내 낼 예전 lib.js(byEmpty가 없던 때)
node flows.mjs "<주소, 끝에 />" $OUT $OUT/old-lib.js   # 61단계, 약 2분. 결과는 $OUT/flows.json, 그림은 $OUT/shots
node sweep.mjs "<주소>" $OUT 0 2 & node sweep.mjs "<주소>" $OUT 1 2 & wait   # 모든 지역·예식장 화면, 약 2분
```

`flows.mjs`의 기대값(528만 원, 345만 원, 서울 강남 20곳 등)은 2026-12 자료 기준이다. 자료가 바뀌면 값을 고친다.

## 볼 만한 흐름

- 하객 수: +/-, 바로 고르는 숫자, 막대 키보드, 숫자 입력, 범위 밖 값
- 검색: 한글 조합 입력, 화살표, Esc, Enter
- 지역과 질문(`q/`): 탭 세 개, 하객 수를 바꿨을 때 줄 순서, 주소의 `guests`와 `sort`
- 예식장: 지도 단추와 같은 질문에 나온 다른 홀, 처음부터 골라져 보이는 줄 누르기, 다른 줄, 키보드 화살표, 식대 미확인 줄, `offer`가 이상한 주소
- 휴대폰 390과 320 폭: 옆으로 넘침, 그림과 머리가 따라 올라가는지, 아래 하객 수 막대
- 버티는지: 스크립트 끔, 예전 lib.js가 섞임, hall.js 막힘, 움직임 줄이기, 없는 주소

## 걸리는 곳

- 묶음이 있는 홀(보타닉파크웨딩)은 표의 줄 순서와 조건 번호가 다르다. 줄의 `input.value`로 조건을 찾는다
- 공유 창은 손가락으로 쓰는 기기에서만 연다. 헤드리스 Chrome에서는 공유 창이 뜨지 않고 끝나지도 않아, 실제 기기에서만 볼 수 있다. PC 폭에서는 주소 복사라 클립보드로 확인된다
- 캐시된 스크립트는 Fetch 가로채기를 건너뛴다. `Network.setCacheDisabled`를 먼저 켠다
- `#all a`에는 출처 링크가 하나 섞여 있다. 예식장 링크는 `#all .names a`다
- 예외는 `flows.mjs`의 한 단계에서만 정상이다: "예전 lib.js가 섞였을 때"의 SyntaxError, "없는 주소"의 404
- "없는 주소" 단계는 배포된 주소에서만 확인된다. 로컬 서버(`http.server`)는 사이트의 404 화면을 쓰지 않아 건너뛴다
- 실패가 하나라도 있으면 두 스크립트 모두 0이 아닌 값으로 끝난다
