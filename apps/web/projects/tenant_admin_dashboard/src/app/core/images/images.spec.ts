import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from 'shared/core';
import { imageError, ImagesApi } from './images';

describe('imageError', () => {
  const MB = 1024 * 1024;

  it('accepts JPEG, PNG and WEBP up to 5 MB', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(imageError({ type, size: 5 * MB })).toBeNull();
    }
  });

  it('rejects other types, before the size', () => {
    expect(imageError({ type: 'image/gif', size: 10 })).toBe('type');
    expect(imageError({ type: 'application/pdf', size: 10 * MB })).toBe('type');
  });

  it('rejects images over 5 MB', () => {
    expect(imageError({ type: 'image/png', size: 5 * MB + 1 })).toBe('size');
  });
});

describe('ImagesApi', () => {
  it('uploads the image as multipart `file` and returns the URL', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    const backend = TestBed.inject(HttpTestingController);
    const file = new File(['x'], 'tent.png', { type: 'image/png' });
    let url: string | undefined;
    TestBed.inject(ImagesApi)
      .upload(file)
      .subscribe((u) => (url = u));
    const req = backend.expectOne('http://api/business/images');
    expect(req.request.method).toBe('POST');
    expect((req.request.body as FormData).get('file')).toBe(file);
    req.flush('https://blob/tenant-t/1.png');
    expect(url).toBe('https://blob/tenant-t/1.png');
    backend.verify();
  });
});
