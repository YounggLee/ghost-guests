"""하객이 보증 인원보다 적을 때 안 온 하객 몫으로 내는 식대를 계산한다."""
import json, pathlib, statistics, sys

HALLS = pathlib.Path(__file__).parent / "data" / "halls.json"


def empty_seat_cost(guests, guarantee, meal):
    return max(0, guarantee - guests) * meal


def summary(halls, guests):
    costs = [c for h in halls if (c := empty_seat_cost(guests, h["guarantee"], h["meal"]))]
    return {"halls": len(halls), "paying": len(costs), "median": statistics.median(costs) if costs else 0}


if __name__ == "__main__":
    if len(sys.argv) != 2 or not sys.argv[1].isdigit():
        sys.exit("사용법: python3 seat.py <예상 하객 수>")
    if not HALLS.exists():
        sys.exit(f"{HALLS}가 없다. 이용 조건을 확인하기 전이라 저장소에 올리지 않았다(docs/decision.md).")
    s = summary(json.loads(HALLS.read_text()), int(sys.argv[1]))
    print(f"웨딩홀 {s['halls']}곳 중 {s['paying']}곳에서 빈 의자 값 발생, 중앙값 {s['median']:,.0f}원")
