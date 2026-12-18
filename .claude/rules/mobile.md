---
paths:
  - "apps/mobile/**"
---

## Mobile — Flutter app (`apps/mobile`)

**Always run Flutter/Dart commands via `fvm`** (`fvm flutter ...`, `fvm dart ...`), never the bare global `flutter` — the global SDK is a different, incompatible version. Confirmed via `.fvmrc`/`.fvm/fvm_config.json` (pinned to 3.41.9).

### Reuse existing widgets — don't recreate them

| Widget | Path | Use for |
|---|---|---|
| `PageFrame` | `lib/core/shared/pages/page_frame/page_frame.dart` | The scaffold for every screen. `headerActionIcon: Icons.close` for modal-like pushed pages; `isHeaderVisible: false` + `pageHeader:` for tab-root pages. |
| `CardFrame` | `lib/core/shared/widgets/cards/card_frame.dart` | White rounded panel, optional `headerSectionTtitle` (typo is existing/intentional). Grouping form sections, stat blocks. |
| `SelectableItem` | `lib/core/shared/widgets/cards/selectable_item.dart` | Tappable list row — bottom-sheet pickers, settings lists. |
| `PrimaryInputField` | `lib/core/shared/widgets/input_fields/primary_input_field.dart` | The standard text/number input. `showValidationError: false` when a `CardFrame` header already labels the field. `minContainerHeight: 0` to collapse reserved error space. `isCurrency: true` restricts to digits/`.`/`,`. |
| `InputLabel` | `lib/core/shared/widgets/input_fields/input_label.dart` | Styled section/field label text. |
| `TextSearch` | `lib/core/shared/widgets/input_fields/text_search.dart` | Debounced (500ms) search box. |
| `NumberStepperInputField` | `lib/core/shared/widgets/input_fields/number_stepper_input_field.dart` | Quantity input with +/− stepper. |
| `LocationInputField` | `lib/core/shared/widgets/input_fields/location_input_field.dart` | Google Places address search (needs `Environment.googlePlacesApiKey`). |
| `DateInputField` / `DateInputTimeSelection` | `lib/core/shared/widgets/input_fields/date_input/` | Themed date/datetime pickers. |
| `LoadedImage` | `lib/core/shared/widgets/images/loaded_image.dart` | Any remote image (product photos, logos, avatars) — never use raw `Image.network`/`CachedNetworkImage` directly. Pass `alternativeWidget` for a no-image placeholder. |
| `ButtonWithLoadingState` | `lib/core/shared/widgets/buttons/button_with_loading_state.dart` | Primary submit/save button tied to a Cubit's async action (`loading: state.isSaving`). |
| `CustomOutlinedButton` | `lib/core/shared/widgets/buttons/custom_outlined_button.dart` | Secondary/outlined/destructive actions, or the base if you don't need the loading wrapper. |
| `SwitchButton` | `lib/core/shared/widgets/buttons/switch_button.dart` | On/off toggles. |
| `CustomCheckbox` | `lib/core/shared/widgets/checkboxes/custom_checkbox.dart` | Multi-select / checkbox lists. |
| `SelectionBottomModal` | `lib/core/shared/widgets/modals/selection_bottom_modal.dart` | "Select client"/"Add product" single-choice bottom sheets, backed by `BaseDropdownItem`. |

### State management — Cubit

- One feature = `<feature>_cubit.dart` (has `part '<feature>_state.dart';`) + `<feature>_state.dart` (starts `part of '<feature>_cubit.dart';`).
- `CubitState` enum (`lib/core/shared/enums/cubit_state.dart`): `{ loading, loaded, error, initial }`.
- State classes: plain immutable class, `currentState` field + `errorMessage` + full `copyWith`. For nullable fields, use the `clearX: bool` idiom to distinguish "leave unchanged" from "explicitly set to null" (see `clearSalePrice`, `clearError`).
- View: outer `StatelessWidget` does `BlocProvider(create: (_) => XCubit()..loadX(), child: _XPageContent())`; inner widget uses `BlocConsumer` (`listenWhen` for toast/navigation side effects via `listener`, `builder` for UI).
- Success/error surfaces via `ToastMessage().showSuccessToast/showErrorToast` (`lib/core/utils/toast_message.dart`) — not inline banners.
- If a cubit does async work that might resolve after the widget is disposed, use the `safeEmit` extension (`lib/core/utils/safe_emit_cubit_extension.dart`) instead of `emit` directly.

### API service pattern

- One Dio singleton via `AppInterceptor()` (`lib/core/utils/api/app_interceptor.dart`): `.dio`, pointed at the API Gateway (`Environment.serverAddress`) — the app never talks to Identity/Business directly. It auto-injects the Bearer token and handles 401-refresh-retry.
- Every service method returns `ApiResponse<T>` (`lib/core/utils/api/api_response.dart`: `loading`/`completed`/`error` factory constructors).
- Service class shape (see `lib/core/features/inventory/api_services/asset_api_service.dart`):
  ```dart
  class AssetApiService {
    final Dio dio;
    AssetApiService({Dio? dio}) : dio = dio ?? AppInterceptor().dio;

    Future<ApiResponse<X>> doThing() async {
      try {
        final response = await dio.get(APIEndpoints.thing);
        return ApiResponse.completed(...);
      } on DioException catch (e) {
        return ApiResponse.error(_messageFor(e));
      } catch (e) {
        return ApiResponse.error('Something went wrong. Please try again.');
      }
    }
  }
  ```
- All relative paths are centralized in `lib/config/constants/api_endpoints.dart` on `APIEndpoints` — never inline a path string in a service. Every path starts with `/identity` or `/business` — that's what the Gateway uses to route the request to the right microservice (see "API Gateway" above). Adding an endpoint to an existing service is just a new `APIEndpoints` entry with the right prefix; nothing else needs to change on the mobile side.

### Translations

- Source: `lib/l10n/app_en.arb` / `app_sr.arb` (ARB, camelCase keys). Add a key to **both** files.
- Codegen via `l10n.yaml` (repo root) + `flutter: generate: true` in `pubspec.yaml` — regenerate with `fvm flutter pub get` or `fvm flutter gen-l10n` after adding a key. Generated `app_localizations*.dart` files are not committed.
- Access anywhere (Cubits, validators, widgets — no `BuildContext` needed): `TranslationStorage.translation.someKey` (`lib/config/translations/translation_storage.dart`). Convention in widgets: `final t = TranslationStorage.translation;` at the top of `build()`. Don't use the generated `AppLocalizations.of(context)` directly — always go through `TranslationStorage`.

### Theming

- `ThemeColor` (`ThemeExtension`, `lib/theme/theme_color.dart`) holds semantic slots (`primaryBackground`, `primaryText`, `brandPrimary`, etc.). Access via `context.colors.x` (extension in `lib/theme/get_theme_color.dart`) — prefer this over hardcoding colors.
- `AppColors` — static, tenant-branded (`String.fromEnvironment('PRIMARY_COLOR', ...)` etc., set via `--dart-define-from-file`), plus fixed neutrals.
- `InputStyles.primaryInputDecoration(...)` (`lib/theme/input_styles.dart`) is the single source of input field decoration (borders, fill, focus color) — any new text-input-like widget should build its decoration through this, not a bespoke `InputDecoration`.

### Routing

- `lib/config/routes/route_names.dart` — path constants + parameterized-route builders.
- `lib/config/routes/routes.dart` — singleton `GoRouter` (don't rebuild it, resets nav history). Full-screen pushed pages (create/edit forms) are top-level `GoRoute`s outside the bottom-nav shell, using a consistent `CustomTransitionPage` left-slide transition — copy that block for new pushed pages.
- `StatefulShellRoute.indexedStack` wraps bottom-nav tabs — **it keeps every tab's widget tree alive simultaneously**. Tab switches always go through `BottomNavigationCubit.changeScreen()`, never `navigationShell.goBranch()` directly.
- **Hero-tag gotcha**: because all tabs stay alive, two tabs each having a `FloatingActionButton` with Flutter's default hero tag causes a "multiple heroes share the same tag" crash. Every per-tab FAB must set an explicit unique `heroTag` (e.g. `'inventoryFab'`, `'eventsFab'`). Any new tab-root page with a FAB needs its own unique tag.
- **PageProps navigation convention**: every pushed create/edit/detail page (Events, Inventory, Clients) takes its data via a `<Page>PageProps` object passed through GoRouter's `extra`, not a path (`/:id`) or query parameter — mirrors `/Users/boki/Zepp/ZEPP.FluterMobileAppNew`'s `models/page_props/*PageProps` pattern. Define a plain props class per page (in `<feature>/models/page_props/`), e.g. `CreateEditEventPageProps({eventId, initialClientId})`, `CreateEditAssetPageProps({assetId})`, `CreateEditClientPageProps({clientId})`, `ClientEventsPageProps({clientId, clientName})` — `null`/absent fields mean create mode or "no value passed". Navigate with `context.push(RouteNames.x, extra: XPageProps(...))`; the page widget takes a single nullable `pageProps` constructor field and reads its way through (`pageProps?.assetId`, etc.). In `routes.dart`, every such route reads it back with the try/catch cast below — never a bare `state.extra as X` (an uncaught type mismatch there crashes navigation):
  ```dart
  GoRoute(
    path: RouteNames.editClientPage,
    pageBuilder: (context, state) {
      CreateEditClientPageProps? pageProps;
      try {
        pageProps = state.extra as CreateEditClientPageProps?;
      } catch (e) {
        debugPrint('No data in the route extra params');
      }
      return CustomTransitionPage<void>(key: state.pageKey, child: CreateEditClientPage(pageProps: pageProps), ...);
    },
  ),
  ```
  `RouteNames` only holds plain static path strings for these routes (no `.../:id` segments, no path-builder helper functions) — copy this shape for any new pushed page.

### Multi-tenant / white-label

- `TenantConfig` (`lib/config/tenant/tenant_config.dart`) — build-time tenant identity (`tenantId`, `appName`, `currency`, `logoPath`, `tenantType`).
- `TenantType` (`rental`/`farming`) only seeds which modules a tenant gets **by default at creation time on the backend** — it does not gate anything at runtime in the app.
- `TenantModules` (`bool.fromEnvironment('MODULE_EVENTS'|'MODULE_INVENTORY'|'MODULE_CLIENTS')`) is what actually drives which bottom-nav tabs/features exist, independent of `TenantType`. **Gate new tenant-aware features through a new `TenantModules`/`FeatureFlags` boolean, not by branching on `tenantType` directly.**
- All of the above are compile-time constants from `--dart-define-from-file=.env/<tenant>.<environment>.json` — one JSON file per tenant × environment.
- Tenant-branded assets live at `assets/tenants/<tenantId>/{logo.svg, app_icon.png, splash_logo.png}` — reference them the way `TenantConfig.logoPath` does, never hardcode a path.

