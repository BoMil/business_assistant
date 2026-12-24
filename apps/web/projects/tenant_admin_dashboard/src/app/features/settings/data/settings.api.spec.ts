import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from 'shared/core';
import { SettingsApi } from './settings.api';

describe('SettingsApi', () => {
  it('puts the settings to /identity/tenants/me', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    const backend = TestBed.inject(HttpTestingController);
    const body = {
      name: 'Шатори',
      primaryColor: '#1A237E',
      accentColor: '#FF6F00',
      errorColor: '#EB2E25',
      logoUrl: null,
      currency: 'EUR',
    };
    TestBed.inject(SettingsApi).update(body).subscribe();
    const req = backend.expectOne('http://api/identity/tenants/me');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(body);
    req.flush(null, { status: 204, statusText: 'No Content' });
    backend.verify();
  });
});
