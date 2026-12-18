---
paths:
  - "apps/mobile/test/**"
---

# Mobile tests

The worked example is `test/core/features/clients/cubits/clients_cubit_test.dart`. Copy its shape.

- `flutter_test` + `mocktail`. No other test packages without asking.
- `test/` mirrors `lib/`: a cubit at `lib/core/features/x/cubits/y/y_cubit.dart` is tested at `test/core/features/x/cubits/y_cubit_test.dart`.
- Cubits are the main test target: every cubit takes its API service as an optional constructor parameter
  (`XCubit({XApiService? xApiService})`) — inject a `class _MockXApiService extends Mock implements XApiService {}`.
  A new cubit must keep that shape so it is testable.
- Stub with `when(() => api.method()).thenAnswer((_) async => ApiResponse.completed(...))` / `ApiResponse.error('...')`.
- State classes are not `Equatable`: assert on fields (`cubit.state.currentState`, `cubit.state.errorMessage`), not whole states.
- Cover per cubit action: success, error, and any client-side logic (filtering, validation, derived getters).
- Widget tests only when the task is about widget behaviour (not for every page).
- Made-up data only.
- Generated localizations are not committed: run `fvm flutter gen-l10n` once before `fvm flutter test` on a fresh checkout,
  otherwise compilation fails on `app_localizations.dart`.
- Run from `apps/mobile`: `fvm flutter test`. Fix failures; report the final pass/fail counts.
- Test only what the change adds or fixes.
