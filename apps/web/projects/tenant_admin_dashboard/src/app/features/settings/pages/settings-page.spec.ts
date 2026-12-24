import { FormControl, FormGroup } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { API_BASE_URL } from 'shared/core';
import { CurrentTenant } from '../../../core/tenant/current-tenant';
import SettingsPage from './settings-page';

type SettingsForm = FormGroup<{ primaryColor: FormControl<string> }>;

const TENANT_ME = 'http://api/identity/tenants/me';

/** Unsigned JWT with the given claims, base64url-encoded like a real one. */
function fakeJwt(claims: object): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`;
}

const tenant = {
  name: 'Шатори Плус',
  primaryColor: '#1A237E',
  accentColor: '#FF6F00',
  errorColor: '#EB2E25',
  logoUrl: 'https://blob/logo.png',
  currency: 'RSD',
};

describe('SettingsPage', () => {
  let fixture: ComponentFixture<SettingsPage>;
  let backend: HttpTestingController;
  let el: HTMLElement;

  const button = (type: 'submit' | 'button', text: string) =>
    [...el.querySelectorAll<HTMLButtonElement>(`button[type="${type}"]`)].find((b) =>
      b.textContent?.includes(text),
    )!;
  const saveButton = () => button('submit', 'common.save');
  const nameInput = () => el.querySelector<HTMLInputElement>('input[formcontrolname="name"]')!;

  beforeEach(async () => {
    localStorage.setItem(
      'ba.tenantAdmin.accessToken',
      fakeJwt({ sub: 'u1', role: 'Owner', tenantId: 't1' }),
    );
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }));
    TestBed.configureTestingModule({
      imports: [
        SettingsPage,
        // Non-empty, or the field error pipe shows nothing.
        TranslocoTestingModule.forRoot({
          langs: { sr: { settings: { title: 'Подешавања' } } },
          translocoConfig: { availableLangs: ['sr'], defaultLang: 'sr' },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SettingsPage);
    el = fixture.nativeElement as HTMLElement;
    TestBed.tick();
    backend.expectOne(TENANT_ME).flush(tenant);
    await fixture.whenStable();
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  async function typeName(value: string) {
    nameInput().value = value;
    nameInput().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('loads the saved values and enables save only after a valid change', async () => {
    expect(nameInput().value).toBe('Шатори Плус');
    expect(saveButton().disabled).toBe(true);

    await typeName('   ');
    expect(saveButton().disabled).toBe(true);

    await typeName('Шатори');
    expect(saveButton().disabled).toBe(false);
  });

  it('saves the mapped request, then refreshes the current tenant', async () => {
    await typeName('  Шатори  ');
    button('button', 'settings.logo.remove').click();
    saveButton().click();
    await fixture.whenStable();
    expect(nameInput().disabled).toBe(true);

    const put = backend.expectOne((r) => r.method === 'PUT' && r.url === TENANT_ME);
    expect(put.request.body).toEqual({ ...tenant, name: 'Шатори', logoUrl: null });
    put.flush(null, { status: 204, statusText: 'No Content' });
    TestBed.tick();

    backend
      .expectOne((r) => r.method === 'GET' && r.url === TENANT_ME)
      .flush({ ...tenant, name: 'Шатори', logoUrl: null });
    await fixture.whenStable();
    expect(nameInput().disabled).toBe(false);
    expect(nameInput().value).toBe('Шатори');
    expect(saveButton().disabled).toBe(true);
  });

  it('shows the error of a saved color in an older format right away', async () => {
    TestBed.inject(CurrentTenant).resource.reload();
    TestBed.tick();
    backend.expectOne(TENANT_ME).flush({ ...tenant, primaryColor: '1A237E' });
    await fixture.whenStable();
    const primary = (fixture.componentInstance as unknown as { form: SettingsForm }).form.controls
      .primaryColor;
    expect(primary.touched).toBe(true);
    expect(primary.hasError('hexColor')).toBe(true);
    expect(el.querySelectorAll('mat-error').length).toBeGreaterThan(0);

    await typeName('Друго');
    button('button', 'common.cancel').click();
    await fixture.whenStable();
    expect(primary.touched).toBe(true);
  });

  it('uploads a picked logo and puts its URL into the request', async () => {
    const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['x'], 'logo.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));

    const upload = backend.expectOne('http://api/business/images');
    expect((upload.request.body as FormData).get('file')).toBe(file);
    upload.flush('https://blob/new.png');
    await fixture.whenStable();
    expect(el.querySelector<HTMLImageElement>('img.logo-preview')?.src).toBe(
      'https://blob/new.png',
    );

    saveButton().click();
    const put = backend.expectOne((r) => r.method === 'PUT' && r.url === TENANT_ME);
    expect(put.request.body.logoUrl).toBe('https://blob/new.png');
    put.flush(null, { status: 204, statusText: 'No Content' });
    TestBed.tick();
    backend.expectOne((r) => r.method === 'GET' && r.url === TENANT_ME).flush(tenant);
  });

  it('rejects a wrong file type without uploading', async () => {
    const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['x'], 'logo.gif', { type: 'image/gif' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    backend.expectNone('http://api/business/images');
    expect(el.querySelector('.logo-error')?.textContent).toContain('settings.logo.type');
    expect(saveButton().disabled).toBe(true);
  });

  it('puts the server validation errors on the fields', async () => {
    await typeName('Шатори');
    saveButton().click();
    backend
      .expectOne((r) => r.method === 'PUT' && r.url === TENANT_ME)
      .flush(
        { status: 400, errors: { Name: ['Name must be at most 200 characters'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    expect(el.querySelector('mat-error')?.textContent).toContain(
      'Name must be at most 200 characters',
    );
  });

  it('cancel goes back to the saved values', async () => {
    await typeName('Друго');
    button('button', 'common.cancel').click();
    await fixture.whenStable();
    expect(nameInput().value).toBe('Шатори Плус');
    expect(saveButton().disabled).toBe(true);
  });
});
