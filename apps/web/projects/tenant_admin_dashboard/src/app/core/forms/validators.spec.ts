import { FormControl } from '@angular/forms';
import { notBlank } from './validators';

describe('notBlank', () => {
  it('fails empty and whitespace-only values with the required error', () => {
    expect(notBlank(new FormControl('', { nonNullable: true }))).toEqual({ required: true });
    expect(notBlank(new FormControl('   ', { nonNullable: true }))).toEqual({ required: true });
  });

  it('passes text', () => {
    expect(notBlank(new FormControl(' Шатор ', { nonNullable: true }))).toBeNull();
  });
});
