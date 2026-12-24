import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ColorField, hexColorValidator } from './color-field';

@Component({
  imports: [ColorField],
  template: `<lib-color-field [control]="control" label="color" />`,
})
class Host {
  readonly control = new FormControl('#1a237e', { nonNullable: true });
}

describe('ColorField', () => {
  it('keeps the picker and the hex text in sync with the control', async () => {
    TestBed.configureTestingModule({
      imports: [Host, TranslocoTestingModule.forRoot({ langs: { sr: {} }, preloadLangs: true })],
    });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const picker = el.querySelector<HTMLInputElement>('input[type="color"]')!;
    const text = el.querySelector<HTMLInputElement>('input[matInput]')!;
    expect(picker.value).toBe('#1a237e');
    expect(text.value).toBe('#1a237e');

    text.value = '#ff6f00';
    text.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.control.value).toBe('#ff6f00');
    await fixture.whenStable();
    expect(picker.value).toBe('#ff6f00');

    picker.value = '#00bcd4';
    picker.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.control.value).toBe('#00bcd4');
    expect(fixture.componentInstance.control.dirty).toBe(true);
    expect(text.value).toBe('#00bcd4');

    fixture.componentInstance.control.setValue('#eb2e25');
    await fixture.whenStable();
    expect(picker.value).toBe('#eb2e25');
    expect(text.value).toBe('#eb2e25');

    fixture.componentInstance.control.disable();
    await fixture.whenStable();
    expect(picker.disabled).toBe(true);
    expect(text.disabled).toBe(true);
  });
});

describe('ColorField picker label', () => {
  it('names the picker apart from the text field', async () => {
    TestBed.configureTestingModule({
      imports: [
        Host,
        TranslocoTestingModule.forRoot({
          langs: {
            sr: { color: 'Примарна боја', colorField: { picker: 'Бирач боје: {{ label }}' } },
          },
          translocoConfig: { availableLangs: ['sr'], defaultLang: 'sr' },
          preloadLangs: true,
        }),
      ],
    });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const picker = (fixture.nativeElement as HTMLElement).querySelector('input[type="color"]')!;
    expect(picker.getAttribute('aria-label')).toBe('Бирач боје: Примарна боја');
  });
});

describe('hexColorValidator', () => {
  it('accepts #RRGGBB in either case', () => {
    expect(hexColorValidator(new FormControl('#1A237E', { nonNullable: true }))).toBeNull();
    expect(hexColorValidator(new FormControl('#1a237e', { nonNullable: true }))).toBeNull();
  });

  it('rejects anything else', () => {
    for (const value of ['1A237E', '#1A237', '#1A237EE', '#GGGGGG', '']) {
      expect(hexColorValidator(new FormControl(value, { nonNullable: true }))).toEqual({
        hexColor: true,
      });
    }
  });
});
