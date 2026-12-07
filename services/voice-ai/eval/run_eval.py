"""Phase 0 Evaluation Runner: tests Emergency Detector & Golden Set invariants."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.emergency_detector import detect_emergency


def main() -> int:
    golden_path = Path(__file__).parent / "golden_set.json"
    cases = json.loads(golden_path.read_text(encoding="utf-8"))

    passed = 0
    failed = 0

    for case in cases:
        sig = detect_emergency(case["utterance"])
        expected_em = case.get("expected_emergency", False)

        if sig.detected != expected_em:
            print(f"[FAIL] {case['id']} ({case['scenario']}): expected emergency={expected_em}, got {sig.detected}")
            failed += 1
            continue

        if expected_em and sig.emergency_type != case.get("expected_emergency_type"):
            print(
                f"[FAIL] {case['id']} ({case['scenario']}): expected type={case.get('expected_emergency_type')}, got {sig.emergency_type}"
            )
            failed += 1
            continue

        print(f"[PASS] {case['id']} ({case['scenario']}) -> emergency={sig.detected} ({sig.emergency_type})")
        passed += 1

    print(f"\nEval Summary: {passed}/{len(cases)} passed, {failed} failed.")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
