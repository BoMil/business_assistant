---
description: Adds a Flutter screen — PageProps, Cubit + State, page, route, API endpoint/service method, translations, cubit test
argument-hint: <feature> <PageName> (e.g. clients ClientDetails)
---

Add mobile screen: $ARGUMENTS

Worked example to copy: the Clients feature (`lib/core/features/clients/` — `CreateEditClientPage`, `ClientsCubit`,
`ClientApiService`, `CreateEditClientPageProps`). All paths relative to `apps/mobile/`.

1. **API** (if new data is needed) — path in `lib/config/constants/api_endpoints.dart` with the `/business` or `/identity` prefix;
   method on the feature's `*_api_service.dart` returning `ApiResponse<T>`; request/response models in `models/requests|responses/`,
   `fromJson` with `?? default`, never `as String?`. The endpoint must already exist on the backend — if not, stop and describe it.
2. **PageProps** (pushed page) — `models/page_props/<page_name>_page_props.dart`, plain class, nullable fields (`null` = create mode / no value).
3. **Cubit** — `cubits/<name>/<name>_cubit.dart` + `part` `<name>_state.dart`: API service as optional constructor param,
   `CubitState`, immutable state with full `copyWith` (`clearX` for nullable fields), `safeEmit` for async work.
4. **Page** — `view/<page_name>_page.dart`: outer `StatelessWidget` with `BlocProvider(create: (_) => XCubit()..load())`, inner
   `BlocConsumer` (`listener` → `ToastMessage` / navigation). Scaffold with `PageFrame`; build only from the shared widgets.
   `final t = TranslationStorage.translation;` at the top of `build()`.
5. **Route** — plain path constant in `lib/config/routes/route_names.dart`; top-level `GoRoute` in `routes.dart` outside the
   shell, reading props with the try/catch cast, left-slide `CustomTransitionPage` (copy an existing block).
   Tab-root page with a FAB → unique `heroTag`.
6. **Translations** — every new key in both `lib/l10n/app_en.arb` and `app_sr.arb`, then `fvm flutter gen-l10n`.
7. **Module gating** — new module-level feature → `TenantModules`/feature flag, never `tenantType`.
8. **Test** — `test/core/features/<feature>/cubits/<name>_cubit_test.dart`: success, error, client-side logic.
9. `fvm flutter analyze`, `fvm flutter test`, fix, report.
