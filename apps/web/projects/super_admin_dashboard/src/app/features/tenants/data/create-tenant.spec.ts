import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL } from 'shared/core';
import { CreateTenantFlow, TenantDraft } from './create-tenant';

const URL = 'http://api/identity/tenants';

function draft(overrides: Partial<TenantDraft> = {}): TenantDraft {
  return {
    register: {
      tenantName: 'Acme',
      slug: 'acme',
      primaryColor: '#111111',
      accentColor: '#222222',
      errorColor: '#333333',
      type: 'Rental',
      ownerFirstName: 'Ana',
      ownerLastName: 'Anić',
      ownerEmail: 'ana@acme.rs',
      ownerPhoneNumber: '060123',
      ownerPassword: 'password1',
      currency: 'EUR',
    },
    modules: { events: true, inventory: true, clients: true },
    featureFlags: { themeChange: true, language: true },
    firebase: null,
    ...overrides,
  };
}

describe('CreateTenantFlow', () => {
  let flow: CreateTenantFlow;
  let backend: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    flow = TestBed.inject(CreateTenantFlow);
    backend = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => backend.verify());

  /** Lets the awaited request chain reach the next request. */
  const tick = () => new Promise((resolve) => setTimeout(resolve));

  function flushRegister(): void {
    const req = backend.expectOne(`${URL}/register`);
    expect(req.request.method).toBe('POST');
    req.flush({ tenantId: 't1', ownerId: 'o1' }, { status: 201, statusText: 'Created' });
  }

  it('only registers when modules and flags match the type defaults', async () => {
    const done = flow.submit(draft());
    flushRegister();
    await done;

    expect(navigate).toHaveBeenCalledWith(['/tenants', 't1'], {
      replaceUrl: true,
      state: {
        unfinished: [],
        modules: { events: true, inventory: true, clients: true },
        featureFlags: { themeChange: true, language: true },
      },
    });
  });

  it('registers, then PUTs the settings when modules differ from the defaults', async () => {
    const done = flow.submit(draft({ modules: { events: false, inventory: true, clients: true } }));
    flushRegister();
    await tick();
    const put = backend.expectOne(`${URL}/t1`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({
      name: 'Acme',
      primaryColor: '#111111',
      accentColor: '#222222',
      errorColor: '#333333',
      logoUrl: null,
      currency: 'EUR',
      modules: { events: false, inventory: true, clients: true },
      featureFlags: { themeChange: true, language: true },
    });
    put.flush(null, { status: 204, statusText: 'No Content' });
    await done;

    expect(navigate).toHaveBeenCalledWith(['/tenants', 't1'], {
      replaceUrl: true,
      state: expect.objectContaining({ unfinished: [] }),
    });
  });

  it('PUTs the settings when a feature flag differs from the default', async () => {
    const done = flow.submit(draft({ featureFlags: { themeChange: false, language: true } }));
    flushRegister();
    await tick();
    backend.expectOne(`${URL}/t1`).flush(null, { status: 204, statusText: 'No Content' });
    await done;
  });

  it('sends the Firebase config by slug when given', async () => {
    const firebase = {
      androidApiKey: 'k',
      androidAppId: 'a',
      projectId: 'p',
      messagingSenderId: 'm',
      storageBucket: 's',
      serviceAccountJson: '{}',
    };
    const done = flow.submit(draft({ firebase }));
    flushRegister();
    await tick();
    const put = backend.expectOne(`${URL}/acme/firebase-config`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(firebase);
    put.flush(null, { status: 204, statusText: 'No Content' });
    await done;
  });

  it('opens the detail page with the unfinished parts when follow-ups fail, without re-registering', async () => {
    const done = flow.submit(
      draft({
        modules: { events: false, inventory: true, clients: false },
        firebase: {
          androidApiKey: 'k',
          androidAppId: 'a',
          projectId: 'p',
          messagingSenderId: 'm',
          storageBucket: 's',
          serviceAccountJson: '{}',
        },
      }),
    );
    flushRegister();
    await tick();
    backend.expectOne(`${URL}/t1`).flush(null, { status: 500, statusText: 'Server Error' });
    await tick();
    backend
      .expectOne(`${URL}/acme/firebase-config`)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    await done;

    backend.expectNone(`${URL}/register`);
    expect(navigate).toHaveBeenCalledWith(['/tenants', 't1'], {
      replaceUrl: true,
      state: {
        unfinished: ['settings', 'firebase'],
        modules: { events: false, inventory: true, clients: false },
        featureFlags: { themeChange: true, language: true },
      },
    });
  });

  it('rethrows a register failure and does not navigate', async () => {
    const done = flow.submit(draft());
    backend
      .expectOne(`${URL}/register`)
      .flush(
        { title: "Slug 'acme' is already taken.", status: 400 },
        { status: 400, statusText: 'Bad Request' },
      );

    await expect(done).rejects.toMatchObject({ status: 400 });
    expect(navigate).not.toHaveBeenCalled();
  });
});
