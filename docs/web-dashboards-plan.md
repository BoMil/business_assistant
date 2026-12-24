# Web dashboards — plan i status

Zamenjuje raniji `super-admin-dashboard-plan.md`. Dva Angular projekta u jednom workspace-u (`apps/web/`):

- `super_admin_dashboard` — vlasnik platforme: pregled, kreiranje, izmena i deaktivacija tenanata.
- `tenant_admin_dashboard` — Owner/Admin jednog tenanta: korisnici, podešavanja tenanta, CRUD entiteta, statistika.

## Odluke (potvrđeno 2026-12-22)

| Tema | Odluka |
|---|---|
| UI | Angular Material (M3) + sopstveni design tokeni (CSS varijable), ECharts (`ngx-echarts`) za grafike |
| Angular stil | Standalone, zoneless, signali, `OnPush`, `@if/@for/@defer`, lazy rute preko `loadComponent`/`loadChildren` (bez NgModule-a) |
| Deljeni kod | Angular library `projects/shared` (core: auth/interceptori/config, api: klijenti + DTO, ui: shell i komponente) |
| Jezik | Srpski (primarni) + engleski, runtime promena jezika (Transloco), kao na mobilnoj |
| Tenant rezolucija | Jedan deploy portala za sve tenante; tenant se čita iz JWT-a (`tenantId` claim), boje se primenjuju posle logina kao CSS varijable |
| Super admin login | Jedan nalog iz konfiguracije (`SuperAdmin:Email` / `SuperAdmin:PasswordHash`), JWT sa `role=SuperAdmin` bez `tenantId`, bez refresh tokena |
| Brisanje tenanta | Soft delete — deaktivacija (`IsActive=false`), login blokiran, podaci ostaju; postoji i reaktivacija |
| Brisanje korisnika | Deaktivacija + opoziv refresh tokena. Owner se ne može deaktivirati |
| Promena role | Samo Owner |
| Super admin token | Poseban rok važenja `SuperAdmin:TokenExpiryMinutes` (podrazumevano 480 = 8h), bez refresh-a |
| Deaktivacija i postojeći tokeni | v1: deaktivacija blokira login i refresh, ali već izdat access token važi do isteka — prihvaćeno, poznato ograničenje |
| Greške sa servera | v1: prikazuje se engleski `title` iz ProblemDetails; kasnije kodovi grešaka koje klijenti prevode |
| Firebase config endpoint | `PUT /tenants/{slug}/firebase-config` štiti samo `SuperAdmin` policy (CI API ključ više ne važi za njega) |
| Brending i mobilna | Izmena boja/loga na webu ne menja mobilnu do sledećeg build-a — prihvaćeno |

## Formula za novac (isto kao "Укупан биланс" na mobilnoj)

Po transakciji (`Transaction`, svi tipovi; filter `types`), otkazani (`IsCancelled`) se ne računaju, event pripada periodu po `From`:

- **Vrednost opreme** = Σ `TransactionAsset.Quantity × Price`
- **Naplaćeno klijentu (prihod)** = vrednost opreme + Σ troškova sa `IsIncludedInTotalCost = true`
- **Troškovi** = Σ svih `TransactionCost.Cost` (i uključenih i dodatnih)
- **Neto** = prihod − troškovi = vrednost opreme − Σ troškova sa `IsIncludedInTotalCost = false`

## Faze

### Faza 0 — Temelj
- `.claude/rules/web.md`, agenti `web-dev` / `web-reviewer`.
- `projects/shared` library, `projects/tenant_admin_dashboard` aplikacija.
- Material + ECharts + Transloco, design tokeni (light/dark), app shell (sidebar, topbar), env config (API base URL = Gateway).
- Backend: CORS na Gateway-u (dozvoljeni origin-i iz konfiguracije).

### Faza 1 — Super admin
- Backend (Identity): `POST /auth/super-admin/login`, `GET /tenants`, `GET /tenants/{id}`, `PUT /tenants/{id}` (ime, boje, logo, valuta, moduli, feature flags), `POST /tenants/{id}/deactivate` + `/activate`, `GET /tenants/{id}/users`, `POST /tenants/{id}/users`. `POST /tenants/register` → `RequireAuthorization("SuperAdmin")`. Login deaktiviranog tenanta se odbija.
- UI: login, dashboard (broj tenanata, aktivni/neaktivni, korisnici), lista tenanata, wizard za kreiranje (podaci → brending sa preview-om → moduli → owner → opciono Firebase config), detalj/izmena.

### Faza 2 — Tenant portal: auth i korisnici
- Backend (Identity): policy `TenantAdmin` (Owner/Admin), `GET /users`, `GET /users/{id}`, `POST /users/{id}/deactivate` i `/activate`, `PUT /users/{id}/role` (samo Owner), `GET /tenants/me` (brending portala). Pravila: niko ne deaktivira sebe niti menja svoju rolu; Admin ne dira Owner-a; poslednji aktivni Owner ne može biti deaktiviran ni spušten; samo Owner pravi Owner-a. Uloga pozivaoca se čita iz baze, ne iz tokena. Poznato v1: istovremena deaktivacija dva Owner-a može ostaviti 0 Owner-a (race).
- Poznato v1 (tokeni tenant portala): access + refresh token (60 dana) u `localStorage` — XSS bi značio preuzimanje naloga. Pre deploya weba: strogi CSP (`script-src 'self'`) na statičkom hostu. Backlog (backend): detekcija ponovne upotrebe refresh tokena, endpoint za logout koji opoziva refresh token, kasnije httpOnly SameSite cookie.
- UI: login, refresh token, guard po roli (Member nema pristup portalu), lista/detalj/dodavanje/deaktivacija korisnika.

### Faza 3 — Statistika (prioritet)
- Backend (Business), agregacija u SQL-u: `GET /statistics/events/summary?from&to` (prihod, troškovi, neto, broj eventova, otkazani, poređenje sa prethodnim periodom), `GET /statistics/events/timeseries?from&to&groupBy=day|week|month`, `GET /statistics/assets?from&to` (po proizvodu: broj iznajmljivanja, količina, prihod, prihod po kategoriji). Iskorišćenost vs stock odložena — zahteva računanje istovremeno izdatih komada kroz vreme.
- UI: filter perioda (presets + custom, u URL query parametrima), KPI kartice sa trendom, prihod/troškovi/neto po periodu, donut po kategoriji, top proizvodi.
- Dorada (2026-12-23, odluke korisnika):
  - Statistika nije vezana za Rental: svi endpointi primaju `types` (ponovljeni parametar, npr. `types=Rental&types=Sale`); bez njega se računaju svi tipovi transakcija. Izbor tipa u UI-u samo kad tenant ima više tipova.
  - Stranica ima tabove (u URL-u): **Pregled** (KPI sa trendom + grafik kroz vreme), **Događaji** (po uzoru na korisnikov primer: naplaćeno sa iznosom samo sredstava, troškovi uračunati/neuračunati, neto, samo završeni; mesečni horizontalni stubići naplaćeno/neto; tabela svih događaja sa filterom statusa Svi/Završeni/U toku/Predstojeći/Otkazani i kolonama datum, status, sredstva, troškovi pojedinačno, naplaćeno, troškovi ukupno, neto), **Proizvodi** (donut po kategoriji + tabela).
  - Novi endpoint `GET /statistics/transactions?from&to&types` (redovi po transakciji sa statusom i pojedinačnim troškovima); summary dobija sredstva, uračunate/neuračunate troškove i blok samo završenih.
  - Svaka transakcija ima datum: `From` je datum transakcije za sve tipove, `To` samo za tipove koji traju (Rental). Obaveznost `From` za ostale tipove uvodi se kad se ti tipovi prave.
  - „Prihod" se u UI-u zove „Naplaćeno", kao na mobilnoj.

### Faza 4 — CRUD entiteta
- Proizvodi + kategorije, eventovi (tabela + kalendar), klijenti. Backend uglavnom postoji; verovatno fali paginirana/filtrirana lista eventova.

### Faza 5 — Podešavanja tenanta
- Backend: `PUT /tenants/me` (ime, boje, logo upload u blob, valuta) — samo Owner/Admin.
- UI: forma sa live preview-om brendinga.

### Odluke Faze 4 (2026-12-24)
- Lokacija (događaj i klijent) na webu: Google Maps + Places, kao mobilna. Poseban web API ključ ograničen na domene portala (HTTP referrer), ne commit-uje se (repo je javan).
- Brisanje klijenta sa događajima je dozvoljeno: UI prvo upozori koliko događaja ima, posle brisanja događaji ostaju bez klijenta.
- Brisanje kategorije: proizvodi ostaju bez kategorije.
- Proizvod mora imati bar jednu cenu (iznajmljivanje ili prodaja), kao na mobilnoj — provera na webu.

## Dorade za kasnije (backlog)

Poznate stavke koje nisu urađene, sa razlogom. Kad se neka uradi, obriši je odavde.

**Backend**
- Greške sa servera su na engleskom (npr. „Not enough stock for 'X'…" pri čuvanju događaja). Za prevod na webu i mobilnoj backend treba da vraća kod greške, a klijenti da ga prevode.
- Otpremljena slika ostaje u blob skladištu kad korisnik odustane od forme ili promeni sliku — nema endpointa za brisanje slike ni čišćenja.
- Kalendar i lista transakcija klijenta za svaki red posebno traže ime klijenta (N+1); ispraviti ako postane sporo.
- `GET /tenants/me` vraća 500 za super admin token.

**Web (tenant portal)**
- Stranice modula koje tenant nema su sakrivene iz menija, ali se otvaraju direktnim linkom (`/inventory`, `/clients`, `/events`). Dodati guard po modulu.
- Pri izmeni proizvoda kategorija izgleda prazno dok se lista kategorija ne učita; ako učitavanje padne, nema poruke.
- Kalendar (datepicker): neke oznake su na engleskom, a ručno ukucan datum u srpskom formatu se ne prepoznaje.
- Grafici u super admin dashboardu nemaju preveden opis za čitače ekrana.
- Grafici trepere pri promeni perioda; oznaka nedelje na x-osi izgleda isto kao oznaka dana.
- Google mapa je uvek svetla, i u tamnoj temi.

## Status

- [x] Faza 0 (2026-12-22) — shared lib, tenant_admin_dashboard, Material+ECharts+Transloco, tema, shell, strict mode, CORS na Gateway-u. Prod `apiBaseUrl` i `Cors__AllowedOrigins__N` u Bicep-u se podešavaju pri prvom deployu weba. Tenant portal u produkciji traži i `maps-config.json` (web ključ ograničen na prod domen + pravi Map ID), koji se dostavlja pri deployu — prod build ga namerno ne kopira iz `public/`.
- [~] Faza 1 (2026-12-22) — backend + UI gotovi i review-ovani; čeka: Identity integracioni testovi (Docker), smoke test protiv pravog backenda, SuperAdmin__* u Bicep/compose pre deploya
- [~] Faza 2 (2026-12-23) — backend + tenant portal (login/refresh, guard, brending, korisnici) gotovi i review-ovani; čeka: Identity integracioni testovi (Docker), smoke test protiv pravog backenda
- [~] Faza 3 (2026-12-23) — Business statistika (summary, timeseries, assets, transactions, types; svi tipovi, filter `types`) + stranica Statistika sa tabovima Pregled / Događaji / Proizvodi, gotovi i review-ovani; Business i Identity unit + integracioni testovi prolaze; čeka: provera u browseru protiv pravog backenda (rebuild business-api image-a) i ispravka boje Master Rent na `#1A237E`
- [~] Faza 4 (2026-12-24) — backend: provera da kategorija/klijent/proizvod pripadaju tenantu (404), filteri na `GET /transactions` (from, to, status, types, clientId), `clientName` u TransactionDto, by-date-range normalizuje UTC; web: Inventar (proizvodi sa slikom + kategorije), Klijenti (lista, detalj, upozorenje pri brisanju), Događaji (tabela, kalendar, detalj, forma), lokacija preko Google Maps/Places (ključ u gitignored `maps-config.json`), zajednički kod u `core/`; sve review-ovano i ispravljeno, Business unit + integracioni i web testovi prolaze; čeka: provera u browseru protiv pravog backenda i sa pravim web Maps ključem
- [~] Faza 5 (2026-12-24) — backend: `PUT /tenants/me` (TenantAdmin, ponovna provera pozivaoca u bazi; ime, boje, logo, valuta), validacije u super admin izmeni i kreiranju tenanta (dužine po bazi, logo samo http/https, valuta `^[A-Z]{3}$`, null valuta → 400); web: stranica Podešavanja sa pregledom brendinga uživo, zajednički `lib-color-field` u `shared/ui` (ispravlja desinhronizaciju palete u super adminu), inline provere dužine i linka u super admin formama, `TenantsApi` premešten u super admin `core/`; sve review-ovano i ispravljeno, Identity 128 unit + 84 integracionih, web shared 29 / tenant 201 / super admin 43; čeka: provera u browseru (posebno da li native birač boje ostaje otvoren u Chrome/Firefox/Safari)
