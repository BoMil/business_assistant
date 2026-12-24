import { FormControl } from '@angular/forms';
import { httpUrl } from './validators';

const control = (value: string) => new FormControl(value, { nonNullable: true });

describe('httpUrl', () => {
  it('accepts blank and absolute http/https URLs', () => {
    for (const value of ['', '  ', 'http://x.rs/logo.png', 'https://blob.example/t/1.png']) {
      expect(httpUrl(control(value))).toBeNull();
    }
  });

  it('rejects relative URLs and other schemes', () => {
    for (const value of [
      'logo.png',
      '/img/logo.png',
      'ftp://x.rs/l.png',
      'data:image/png;base64,x',
    ]) {
      expect(httpUrl(control(value))).toEqual({ httpUrl: true });
    }
  });
});
